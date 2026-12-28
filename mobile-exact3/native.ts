import {
  customerCenter,
  deleteWave,
  inClip,
  offerFullApp,
  openPage,
  safariStatus,
  showGuide,
} from "local/apple";

/*
 * The asks Exact 2's native module took (`{ask: "guide", url, …}`), answered by the app's own
 * module, local/apple (modules/apple). Each source keeps its Exact 2 shape and gets this as its
 * `native` argument; the web build's provider answers that there is nothing to do.
 */
type Ask = Record<string, unknown>;

const word = (value: unknown) => (typeof value === "string" ? value : "");

async function later(request: Ask): Promise<Ask> {
  const ask = word(request.ask);
  const locale = word(request.locale) === "fr" ? "fr" : "en";
  if (ask === "safari") {
    const seen = await safariStatus();
    return { carried: seen.carried, seenAt: seen.seenAt };
  }
  if (ask === "guide") return { ok: await showGuide({ url: word(request.url), locale }) };
  if (ask === "page") return { ok: await openPage({ url: word(request.url) }) };
  if (ask === "wave-before" || ask === "wave")
    return { ok: await deleteWave({ step: ask === "wave" ? "after" : "before" }) };
  if (ask === "clip") return { clip: await inClip() };
  if (ask === "full-app") return { ok: await offerFullApp() };
  if (ask === "customer-center")
    return {
      ok: await customerCenter({ key: word(request.key), customer: word(request.customer), locale }),
    };
  return {};
}

export function appNative() {
  return { available: true, later };
}
