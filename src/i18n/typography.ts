/**
 * French typography for text written with ordinary spaces. French puts a
 * non-breaking space before `: ; ? !` and inside « », so the mark never wraps
 * to a line of its own (docs/FRENCH.md, "Typography"). Writers type a normal
 * space; this turns it into the right one when the text is shown.
 */
const NARROW = " "; // espace fine insécable, before ; ? !
const NBSP = " "; // espace insécable, before : and inside « »

export function frenchSpaces(text: string): string {
  return text
    .replace(/(\S) ([?!;])(?=[\s"'»)\]]|$)/g, `$1${NARROW}$2`)
    .replace(/(\S) :(?=\s|$)/g, `$1${NBSP}:`)
    .replace(/« /g, `«${NBSP}`)
    .replace(/(\S) »/g, `$1${NBSP}»`);
}

/**
 * The same messages, with every string they hold or return set in French
 * typography: strings, lists, nested groups and the functions that build a
 * sentence from values.
 */
export function french<T>(value: T): T {
  if (typeof value === "string") return frenchSpaces(value) as T;
  if (typeof value === "function") {
    const build = value as (...args: unknown[]) => unknown;
    return ((...args: unknown[]) => french(build(...args))) as T;
  }
  if (Array.isArray(value)) return value.map(french) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype) {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, french(item)])) as T;
  }
  return value;
}

/** One area of the interface with its French spaced: what `src/i18n/messages` files export. */
export function withFrenchSpaces<T extends { en: unknown; fr: unknown }>(area: T): T {
  return { ...area, fr: french(area.fr) };
}
