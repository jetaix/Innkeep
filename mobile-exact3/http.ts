import { request } from "local/http";

/*
 * The little of `fetch` the app uses, over the app's own network module (modules/http): Exact 3
 * gives the app's TypeScript no network, and an Innkeep can live at any address its host chooses.
 */

export type Ask = {
  method?: string;
  headers?: Record<string, string>;
  body?: string;
  /** "manual" hands a redirect back, as a browser's `fetch` does. */
  redirect?: "follow" | "manual";
  /** How long to wait for the whole answer. */
  exactTimeout?: number;
  credentials?: "omit";
};

export type Reply = {
  ok: boolean;
  status: number;
  url: string;
  headers: { get(name: string): string | null };
  json(): Promise<unknown>;
  text(): Promise<string>;
};

export async function fetch(url: string, ask: Ask = {}): Promise<Reply> {
  const headers = Object.entries(ask.headers ?? {}).map(([name, value]) => ({ name, value }));
  const answer = await request({
    url,
    method: ask.method ?? "GET",
    headers,
    body: ask.body ?? null,
    timeoutMs: ask.exactTimeout ?? 15000,
    follow: ask.redirect !== "manual",
  });
  const named = new Map(answer.headers.map((h) => [h.name.toLowerCase(), h.value]));
  return {
    ok: answer.status >= 200 && answer.status < 300,
    status: answer.status,
    url: answer.url,
    headers: { get: (name) => named.get(name.toLowerCase()) ?? null },
    json: async () => JSON.parse(answer.body),
    text: async () => answer.body,
  };
}

/** `{a: "1 2"}` as `a=1+2`: a form body, or a query. */
export const formEncode = (fields: Record<string, string>) =>
  Object.entries(fields)
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`.replace(/%20/g, "+"))
    .join("&");

/** One query parameter of an address, decoded, or null. */
export function queryParam(url: string, name: string): string | null {
  const query = url.split("#")[0].split("?").slice(1).join("?");
  for (const pair of query.split("&")) {
    const [key, ...rest] = pair.split("=");
    if (decodeURIComponent(key.replace(/\+/g, " ")) === name)
      return decodeURIComponent(rest.join("=").replace(/\+/g, " "));
  }
  return null;
}

/** `https://Host.example:8443/path` as `https://host.example:8443`; null when it is not http(s). */
export function originOf(url: string): string | null {
  const m = /^(https?):\/\/([^/?#@\s]+@)?([^/?#:\s]+|\[[0-9a-f:.]+\])(:\d{1,5})?(?:[/?#]|$)/i.exec(url);
  if (!m) return null;
  const scheme = m[1].toLowerCase();
  const host = m[3].toLowerCase();
  const port = m[4] ?? "";
  const plain = (scheme === "https" && port === ":443") || (scheme === "http" && port === ":80");
  return `${scheme}://${host}${plain ? "" : port}`;
}
