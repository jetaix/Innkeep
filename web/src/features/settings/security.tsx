import * as stylex from "@stylexjs/stylex";
import { useQuery } from "@tanstack/react-query";
import { Check, Clock, Database, KeyRound, Lock, Mail, ShieldCheck } from "lucide-react";
import type { ReactNode } from "react";
import { securityQuery } from "../../api/queries";
import { useI18n } from "../../i18n";
import { color, radius, text } from "../../tokens.stylex";
import { Badge } from "../../ui/primitives";

const REPO = "https://github.com/jetaix/Innkeep";
const CLERK_SECURITY = "https://clerk.com/security";
const SUPABASE_SECURITY = "https://supabase.com/security";

const WIDE = "@media (min-width: 40rem)";

const styles = stylex.create({
  parts: { display: "flex", flexDirection: "column", gap: "1.75rem" },
  label: {
    margin: "0 0 0.5rem",
    color: color.muted,
    fontSize: text.sm,
    fontWeight: 500,
  },
  list: { margin: 0, padding: 0, listStyle: "none" },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: "0.75rem",
    rowGap: "0.25rem",
    paddingBlock: "0.75rem",
    borderTopWidth: { default: 1, ":first-child": 0 },
    borderTopStyle: "solid",
    borderTopColor: color.line,
  },
  mark: {
    display: "grid",
    placeItems: "center",
    flexShrink: 0,
    width: "2rem",
    height: "2rem",
    borderRadius: radius.full,
    backgroundColor: color.sunken,
    color: color.ink,
  },
  what: { flexGrow: 1, flexBasis: "10rem", minWidth: 0 },
  name: { margin: 0, fontWeight: 500 },
  small: { margin: 0, color: color.muted, fontSize: text.sm, overflowWrap: "anywhere" },
  facts: {
    display: "grid",
    gridTemplateColumns: { default: "minmax(0, 1fr)", [WIDE]: "repeat(2, minmax(0, 1fr))" },
    gap: "0.75rem",
    margin: 0,
    padding: 0,
    listStyle: "none",
  },
  fact: {
    display: "flex",
    gap: "0.625rem",
    padding: "0.875rem 1rem",
    borderRadius: radius.slab,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.line,
    lineHeight: 1.55,
    // Each card arrives a beat after the one before: calm, and over before it is noticed.
    animationName: stylex.keyframes({
      from: { opacity: 0, transform: "translateY(4px)" },
      to: { opacity: 1, transform: "none" },
    }),
    animationDuration: "320ms",
    animationTimingFunction: "cubic-bezier(0.2, 0.8, 0.2, 1)",
    animationFillMode: "both",
    "@media (prefers-reduced-motion: reduce)": { animationName: "none" },
  },
  factIcon: { flexShrink: 0, marginTop: "0.1875rem", color: color.good },
  links: {
    display: "flex",
    flexWrap: "wrap",
    gap: "0.5rem 1.25rem",
    margin: 0,
    fontSize: text.sm,
  },
  link: {
    color: color.ink,
    textDecorationColor: { default: color.lineStrong, ":hover": color.ink },
    textUnderlineOffset: 4,
  },
});

/**
 * How the person signs in and how their account and data are protected.
 * Each line is something the server read or the code does: on the hosted
 * Innkeep, Clerk's record of the person and the database's region; on a
 * self-hosted one, its own password and its own server.
 */
export function Security() {
  const { m, fmt } = useI18n("settings");
  const t = m.settings.security;
  const security = useQuery(securityQuery).data;
  if (!security) return null;
  const clerk = security.provider === "clerk";
  const region = security.data.kind === "postgres" ? security.data.region : null;
  const where = region ? (t.regions[region] ?? region) : null;

  const facts: { key: string; icon: ReactNode; text: string }[] = [
    ...(clerk
      ? [
          { key: "clerk", icon: <ShieldCheck size={16} />, text: t.facts.clerk },
          { key: "code", icon: <Mail size={16} />, text: t.facts.code },
          { key: "session", icon: <Lock size={16} />, text: t.facts.session },
        ]
      : [
          { key: "hash", icon: <KeyRound size={16} />, text: t.facts.hash },
          { key: "changed", icon: <Lock size={16} />, text: t.facts.changed },
        ]),
    {
      key: "data",
      icon: <Database size={16} />,
      text: security.data.kind === "local" ? t.dataLocal : clerk || region ? t.data(where) : t.dataOwn,
    },
    ...(clerk ? [{ key: "clerkData", icon: <ShieldCheck size={16} />, text: t.facts.clerkData }] : []),
    { key: "open", icon: <Check size={16} />, text: t.facts.open },
  ];

  return (
    <div {...stylex.props(styles.parts)}>
      {clerk && security.methods.length > 0 && (
        <div>
          <h3 {...stylex.props(styles.label)}>{t.ways}</h3>
          <ul {...stylex.props(styles.list)}>
            {security.methods.map((method) => (
              <li
                key={`${method.kind}-${"address" in method ? method.address : ""}`}
                {...stylex.props(styles.row)}
              >
                <span aria-hidden {...stylex.props(styles.mark)}>
                  {method.kind === "password" ? (
                    <KeyRound size={16} />
                  ) : method.kind === "email" ? (
                    <Mail size={16} />
                  ) : (
                    <BrandMark kind={method.kind} />
                  )}
                </span>
                <span {...stylex.props(styles.what)}>
                  <p {...stylex.props(styles.name)}>{t.method[method.kind]}</p>
                  {"address" in method && method.address && (
                    <p {...stylex.props(styles.small)}>{method.address}</p>
                  )}
                </span>
                {method.kind === "email" && (
                  <Badge tone={method.verified ? "good" : "neutral"}>
                    {method.verified ? t.verified : t.unverified}
                  </Badge>
                )}
              </li>
            ))}
            {security.lastSignInAt && (
              <li {...stylex.props(styles.row)}>
                <span aria-hidden {...stylex.props(styles.mark)}>
                  <Clock size={16} />
                </span>
                <span {...stylex.props(styles.what)}>
                  <p {...stylex.props(styles.name)}>{t.lastSignIn}</p>
                  <p {...stylex.props(styles.small)}>{fmt.dateTime(security.lastSignInAt)}</p>
                </span>
              </li>
            )}
          </ul>
        </div>
      )}

      <div>
        <h3 {...stylex.props(styles.label)}>{t.protection}</h3>
        <ul {...stylex.props(styles.facts)}>
          {facts.map((fact, index) => (
            <li key={fact.key} style={{ animationDelay: `${index * 45}ms` }} {...stylex.props(styles.fact)}>
              <span aria-hidden {...stylex.props(styles.factIcon)}>
                {fact.icon}
              </span>
              <span>{fact.text}</span>
            </li>
          ))}
        </ul>
      </div>

      <p {...stylex.props(styles.links)}>
        {clerk && (
          <a href={CLERK_SECURITY} target="_blank" rel="noreferrer" {...stylex.props(styles.link)}>
            {t.links.clerk}
          </a>
        )}
        {region && (
          <a href={SUPABASE_SECURITY} target="_blank" rel="noreferrer" {...stylex.props(styles.link)}>
            {t.links.supabase}
          </a>
        )}
        <a href={REPO} target="_blank" rel="noreferrer" {...stylex.props(styles.link)}>
          {t.links.code}
        </a>
      </p>
    </div>
  );
}

/** Google's and Apple's own marks, small, in the text colour. */
function BrandMark({ kind }: { kind: "google" | "apple" }) {
  return kind === "google" ? (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.64 4.1-5.35 4.1-3.22 0-5.85-2.67-5.85-5.96S8.78 6.26 12 6.26c1.83 0 3.06.78 3.76 1.45l2.56-2.47C16.68 3.7 14.55 2.75 12 2.75 6.9 2.75 2.75 6.9 2.75 12S6.9 21.25 12 21.25c5.34 0 8.88-3.75 8.88-9.04 0-.61-.07-1.07-.15-1.11z" />
    </svg>
  ) : (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
      <path d="M16.37 12.6c-.02-2.2 1.8-3.27 1.88-3.32-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.64.8-3.33.8-.69 0-1.74-.78-2.87-.76-1.47.02-2.83.86-3.59 2.18-1.54 2.66-.39 6.6 1.1 8.76.73 1.06 1.6 2.24 2.74 2.2 1.1-.04 1.51-.71 2.84-.71 1.33 0 1.7.71 2.86.69 1.18-.02 1.93-1.07 2.65-2.13.84-1.22 1.18-2.41 1.2-2.47-.03-.01-2.29-.88-2.3-3.5zM14.2 6.13c.6-.73 1.01-1.75.9-2.76-.87.04-1.92.58-2.54 1.31-.56.64-1.05 1.67-.92 2.66.97.08 1.96-.49 2.56-1.21z" />
    </svg>
  );
}
