#!/usr/bin/env node
/**
 * Draws the logos the sign-in providers ask for, from the Innkeep mark:
 * Google's OAuth consent screen (120 px, on white, cropped to a circle) and
 * Clerk's logo and favicon. Run it again only if the mark changes:
 * `node scripts/sign-in-logos.mjs`. The files it writes (`docs/brand/*.png`)
 * are committed, ready to upload in each dashboard.
 */
import sharp from "sharp";

const LEFT = "M4 21a1.5 1.5 0 0 1-1.5-1.5V8.5a5.5 5.5 0 0 1 11 0v11A1.5 1.5 0 0 1 12 21Z";
const RIGHT = "M12 21a1.5 1.5 0 0 1-1.5-1.5V8.5a5.5 5.5 0 0 1 11 0v11A1.5 1.5 0 0 1 20 21Z";
const mark = (padding, plate) => `
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-padding} ${-padding} ${24 + padding * 2} ${24 + padding * 2}">
  <defs><clipPath id="a"><path d="${LEFT}"/></clipPath></defs>
  ${plate ? `<rect x="${-padding}" y="${-padding}" width="${24 + padding * 2}" height="${24 + padding * 2}" fill="${plate}"/>` : ""}
  <path fill="#ff5d73" d="${LEFT}"/>
  <path fill="#3d6df2" d="${RIGHT}"/>
  <path fill="#4b2bbd" clip-path="url(#a)" d="${RIGHT}"/>
</svg>`;

// Google shows its logo in a circle, so the mark keeps clear of the corners.
for (const [file, size, padding, plate] of [
  ["google-oauth-logo-120.png", 120, 4.5, "#ffffff"],
  ["clerk-logo-512.png", 512, 0, null],
  ["clerk-favicon-48.png", 48, 0, null],
]) {
  await sharp(Buffer.from(mark(padding, plate)), { density: 1200 })
    .resize(size, size)
    .png()
    .toFile(`docs/brand/${file}`);
  console.log(`docs/brand/${file}`);
}
