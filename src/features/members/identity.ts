import "server-only";
import { randomBytes } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { central, getDb, identities, users } from "@/db";
import { createAccount } from "./mutations";
import { hashPassword } from "./password";

/**
 * Outside accounts a member signs in with, tied to their Innkeep user: on the
 * hosted version, Clerk (`clerk.ts`), which itself offers Google, Apple,
 * passkeys and email. A self-hosted Innkeep has none and keeps email and
 * password alone.
 */
export type Provider = "clerk";

export type Person = {
  provider: Provider;
  subject: string;
  email: string | null;
  verified: boolean;
  name: string;
};

/** The member already tied to an outside account, if any. */
export async function memberOfIdentity(provider: Provider, subject: string) {
  const found = await central(() =>
    getDb()
      .select({ user: users })
      .from(identities)
      .innerJoin(users, eq(users.id, identities.userId))
      .where(and(eq(identities.provider, provider), eq(identities.subject, subject)))
      .then((rows) => rows[0]),
  );
  return found?.user ?? null;
}

/**
 * The member an outside account signs in as: the one tied to it; or the
 * member with its address, which it gets tied to, when the provider verified
 * that address; or a new account, under the same rules as signing up with a
 * password (`createAccount`).
 */
export async function signInWith(person: Person) {
  const known = await memberOfIdentity(person.provider, person.subject);
  if (known) return known;
  if (!person.email || !person.verified) throw new UnverifiedEmailError();
  const email = person.email;
  const existing = await central(() =>
    getDb()
      .select()
      .from(users)
      .where(eq(users.email, email))
      .then((rows) => rows[0]),
  );
  const member =
    existing ??
    (
      await createAccount({
        name: person.name,
        email,
        passwordHash: hashPassword(randomBytes(32).toString("hex")),
      })
    ).user;
  await central(() =>
    getDb()
      .insert(identities)
      .values({
        provider: person.provider,
        subject: person.subject,
        userId: member.id,
        createdAt: Date.now(),
      })
      .onConflictDoNothing(),
  );
  return member;
}

/** The provider gave no address it vouches for: nothing to tie an account to. */
export class UnverifiedEmailError extends Error {
  constructor() {
    super("This account has no verified email address.");
    this.name = "UnverifiedEmailError";
  }
}
