/**
 * A name no earlier attempt has used: "Odile Marchand k3f9a".
 *
 * Every test of a run shares one Innkeep, and a retry runs against what the
 * failed attempt left behind. A name of its own keeps a test's row the only match.
 */
export const fresh = (name: string): string => `${name} ${Math.random().toString(36).slice(2, 7)}`;
