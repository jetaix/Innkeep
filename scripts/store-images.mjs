#!/usr/bin/env node
/**
 * Makes the store images from `docs/store/images.html` (the look of Innkeep's
 * home page). For the Chrome Web Store: the five screenshots (1280 × 800), the small
 * promotional image (440 × 280) and the large banner (1400 × 560). For the
 * App Store product page: in English and French, the universal image for
 * the header and the search results (5244 × 2950), the header alone
 * (3840 × 1646), the search results alone (3840 × 2560), the Live Activity's feature image (1920 × 1080), the nine screenshots and the
 * first screenshot of each product page test treatment
 * (1206 × 2622, the 6.3-inch iPhone App Store Connect asks for), each a headline over the app's own screen from
 * `mobile/docs/store/raw`. Chrome draws them, so it
 * needs Google Chrome (on a Mac, or named by CHROME, as on Linux:
 * `CHROME=/path/to/chrome node scripts/store-images.mjs`) and a connection
 * for the two typefaces. Run it
 * again only if the wording or the look changes: `node
 * scripts/store-images.mjs`, or `node scripts/store-images.mjs "header|search"` for
 * the images whose path matches (a regular expression). `bun run
 * store:screenshots` draws the App Store screenshots alone.
 */
import { spawnSync } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import sharp from "sharp";

// Google Chrome on a Mac, unless CHROME names another Chrome or Chromium.
const CHROME = process.env.CHROME ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const page = pathToFileURL(path.resolve("docs/store/images.html")).href;
const only = process.argv[2] && new RegExp(process.argv[2]);

// [query, width, height, file, scale]: Chrome draws a window of
// width / scale by height / scale at that many pixels per point.
const images = [
  ...[1, 2, 3, 4, 5].map((n) => [`v=shot&n=${n}`, 1280, 800, `docs/store/screenshot-${n}.png`, 1]),
  ["v=small", 440, 280, "docs/store/promo-small.png", 1],
  ["v=marquee", 1400, 560, "docs/store/promo-marquee.png", 1],
  ...["en", "fr"].flatMap((lang) => [
    [`v=header&lang=${lang}`, 5244, 2950, `mobile/docs/store/${lang}/header.png`, 2],
    [`v=header-wide&lang=${lang}`, 3840, 1646, `mobile/docs/store/${lang}/header-wide.png`, 2],
    [`v=search&lang=${lang}`, 3840, 2560, `mobile/docs/store/${lang}/search.png`, 2],
    [`v=feature&lang=${lang}`, 1920, 1080, `mobile/docs/store/${lang}/live-activity.png`, 2],
    ...["today", "stays", "stay", "cleaning", "private", "revenue", "pricing", "reviews", "lockscreen"].map(
      (name, i) => [
        `v=panel&n=${i + 1}&lang=${lang}`,
        1206,
        2622,
        `mobile/docs/store/${lang}/${i + 1}-${name}.png`,
        2, // not 3: Chrome's window is never narrower than 500 points
      ],
    ),
    // The first screenshot of each product page test treatment (mobile/docs/store/PRODUCT-PAGES.md).
    [`v=panel&n=a1&lang=${lang}`, 1206, 2622, `mobile/docs/store/ppo/a/${lang}/1-money.png`, 2],
    [`v=panel&n=b1&lang=${lang}`, 1206, 2622, `mobile/docs/store/ppo/b/${lang}/1-lockscreen.png`, 2],
  ]),
];

for (const [query, width, height, file, scale] of images) {
  if (only && !only.test(file)) continue;
  mkdirSync(path.dirname(file), { recursive: true });
  const raw = path.resolve(`${file}.raw.png`);
  const run = spawnSync(
    CHROME,
    [
      "--headless=new",
      // It draws this repository's own page, and a Linux container runs it as root.
      "--no-sandbox",
      "--hide-scrollbars",
      `--force-device-scale-factor=${scale}`,
      `--window-size=${width / scale},${height / scale}`,
      "--virtual-time-budget=8000",
      `--screenshot=${raw}`,
      `${page}?${query}`,
    ],
    { stdio: "ignore" },
  );
  if (run.error || run.status !== 0) {
    console.error("Could not draw the images. Is Google Chrome installed?");
    process.exit(1);
  }
  // The stores refuse a PNG with transparency.
  await sharp(raw).resize(width, height).flatten({ background: "#0b0c10" }).removeAlpha().png().toFile(file);
  rmSync(raw);
  console.log(file);
}
