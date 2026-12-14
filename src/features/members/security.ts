import "server-only";
import { createClerkClient } from "@clerk/backend";
import { eq } from "drizzle-orm";
import { central, getDb, identities } from "@/db";
import { clerkEnabled } from "./clerk";

/**
 * What the Account tab says about how a member signs in and where their data
 * is. Every line is read from where it is true: Clerk's own record of the
 * person, and the server's database address. Nothing is assumed.
 */

/** A way the person can sign in. */
export type SignInMethod =
  | { kind: "email"; address: string; verified: boolean }
  | { kind: "google" | "apple"; address: string | null }
  | { kind: "password" };

export type AccountSecurity = {
  /** Who checks the person at the door: Clerk on the hosted Innkeep, the Innkeep itself otherwise. */
  provider: "clerk" | "innkeep";
  /** Clerk's ways in for this person; empty for an Innkeep password (the form shows it). */
  methods: SignInMethod[];
  /** When Clerk last let them in, in ms; null when it does not say or Clerk is off. */
  lastSignInAt: number | null;
  /** Whether Clerk asks for a second step (an authenticator app or backup code). */
  twoFactor: boolean;
  /** Where the data is kept. */
  data: { kind: "postgres"; region: string | null } | { kind: "local" };
};

/** Clerk's record of a person, as far as this page needs it. */
export type ClerkRecord = {
  emails: { address: string; verified: boolean }[];
  external: { provider: string; address: string | null }[];
  password: boolean;
  twoFactor: boolean;
  lastSignInAt: number | null;
};
export type ClerkLookup = (userId: string) => Promise<ClerkRecord>;

const clerkLookup: ClerkLookup = async (userId) => {
  const user = await createClerkClient({
    secretKey: process.env.CLERK_SECRET_KEY?.trim() ?? "",
  }).users.getUser(userId);
  return {
    emails: user.emailAddresses.map((email) => ({
      address: email.emailAddress,
      verified: email.verification?.status === "verified",
    })),
    external: user.externalAccounts.map((account) => ({
      provider: account.provider,
      address: account.emailAddress || null,
    })),
    password: user.passwordEnabled,
    twoFactor: user.twoFactorEnabled,
    lastSignInAt: user.lastSignInAt ?? null,
  };
};

/**
 * The region of a Supabase project, read from its pooler's host name
 * (`aws-0-eu-west-1.pooler.supabase.com`); null for any other server.
 */
export function regionOf(databaseUrl: string | undefined): string | null {
  if (!databaseUrl) return null;
  try {
    const host = new URL(databaseUrl).hostname;
    return /^aws-\d+-([a-z]+-[a-z]+-\d+)\.pooler\.supabase\.com$/.exec(host)?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Clerk's provider names (`oauth_google`, or `google` in newer records) as the page's. */
const externalKind = (provider: string) =>
  provider.replace(/^oauth_/, "") === "google"
    ? ("google" as const)
    : provider.replace(/^oauth_/, "") === "apple"
      ? ("apple" as const)
      : null;

export async function accountSecurity(
  userId: number,
  { lookup = clerkLookup }: { lookup?: ClerkLookup } = {},
): Promise<AccountSecurity> {
  const databaseUrl = process.env.DATABASE_URL;
  const data: AccountSecurity["data"] = databaseUrl
    ? { kind: "postgres", region: regionOf(databaseUrl) }
    : { kind: "local" };
  const plain: AccountSecurity = {
    provider: "innkeep",
    methods: [],
    lastSignInAt: null,
    twoFactor: false,
    data,
  };
  if (!clerkEnabled()) return plain;

  const tie = await central(() =>
    getDb()
      .select({ subject: identities.subject })
      .from(identities)
      .where(eq(identities.userId, userId))
      .then((rows) => rows.find(Boolean)),
  );
  // Someone invited with a password before Clerk was turned on: still the Innkeep's own door.
  if (!tie) return plain;

  let record: ClerkRecord;
  try {
    record = await lookup(tie.subject);
  } catch (error) {
    // Clerk out of reach: the page still says who keeps the door, without the details.
    console.error("[account] could not read the Clerk user", error);
    return { ...plain, provider: "clerk" };
  }
  const methods: SignInMethod[] = [
    ...record.emails.map((email) => ({ kind: "email" as const, ...email })),
    ...record.external.flatMap((account) => {
      const kind = externalKind(account.provider);
      return kind ? [{ kind, address: account.address }] : [];
    }),
    ...(record.password ? [{ kind: "password" as const }] : []),
  ];
  return { provider: "clerk", methods, lastSignInAt: record.lastSignInAt, twoFactor: record.twoFactor, data };
}
