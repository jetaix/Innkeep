/**
 * The privacy policies published under `/privacy`: the website's own at
 * `/privacy`, and one page for each thing a store asks a policy for. The text
 * lives in `src/i18n/messages/privacy.ts`, keyed by `slug`, in both languages.
 */
export const POLICY_SLUGS = ["app", "extension"] as const;

export type PolicySlug = (typeof POLICY_SLUGS)[number];

/** The day the policies last changed. Change it with the text. */
export const PRIVACY_UPDATED_ON = "2026-11-26";

export const isPolicy = (slug: string): slug is PolicySlug =>
  (POLICY_SLUGS as readonly string[]).includes(slug);
