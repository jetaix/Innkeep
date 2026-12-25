/**
 * What the public pages need to know about this deployment, read once at
 * build from the same variables the server reads, so the static pages, the
 * app and the files written for search engines all agree.
 */
import { readFileSync } from "node:fs";

/** Innkeep's version: the root package.json, raised by `bun run release:web`. */
const version: string = JSON.parse(readFileSync(new URL("../package.json", import.meta.url), "utf8")).version;

const landingOnly = process.env.LANDING_ONLY === "1";
const demo = !landingOnly && process.env.PUBLIC_DEMO === "1";

// The same rule as `storeUrl` in `src/features/extension/install.ts`: any other address is ignored.
const store = process.env.EXTENSION_STORE_URL?.trim();
const extensionStore =
  store && /^https:\/\/chromewebstore\.google\.com\/detail\/[\w./-]+$/.test(store) ? store : null;

// Safari's extension comes inside Innkeep for iPhone: its App Store page, or a
// public TestFlight invitation until then. Any other address is ignored.
const safari = process.env.SAFARI_EXTENSION_URL?.trim();
const safariStore =
  safari && /^https:\/\/(apps\.apple\.com\/[\w./-]+|testflight\.apple\.com\/join\/\w+)$/.test(safari)
    ? safari
    : null;

export const siteEnv = {
  url: (
    process.env.APP_URL ??
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : "http://localhost:3000")
  ).replace(/\/$/, ""),
  /** Only the public pages are published; there is no dashboard to open. */
  landingOnly,
  /** Visitors who are not signed in get a dashboard on sample data. */
  demo,
  /** The public website presents the hosted version and its free trial. */
  hostedSite: landingOnly || demo,
  /** The version this build was made from; its GitHub Release is tagged `web-v<version>`. */
  version,
  /** Where the browser extension is on the Chrome Web Store, once `EXTENSION_STORE_URL` says so. */
  extensionStore,
  /** Where to get the Safari extension, once `SAFARI_EXTENSION_URL` says so. */
  safariStore,
};
