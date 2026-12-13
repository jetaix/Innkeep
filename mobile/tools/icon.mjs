#!/usr/bin/env node
/**
 * Draws the app icon from the Innkeep mark: the same two doorways as the
 * website and the extension. Run it again only if the mark changes, from the
 * repository root: `node mobile/tools/icon.mjs`. Both outputs are committed.
 *
 * 1. `mobile/assets/Innkeep.icon`, an Icon Composer project (`host.ios.icon` in
 *    app.json): on iOS 26 and later the system draws each doorway as Liquid
 *    Glass and makes the light, dark and tinted icons from it. The left doorway
 *    sits at the back; the right one and the overlap are in front, so the
 *    glass lifts the right door off the left one. Open it in Icon Composer
 *    (developer.apple.com/icon-composer) to see or tune it; a change made there
 *    is kept only if this script is not run again afterwards.
 * 2. `mobile/assets/icon-1024.png`, the same picture flat on the pale plate with
 *    no transparency: iOS 17 to 25 and the web use it.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import sharp from "sharp";

// The mark, drawn on a 24-unit grid (docs/brand/innkeep-mark.svg).
const LEFT = "M4 21a1.5 1.5 0 0 1-1.5-1.5V8.5a5.5 5.5 0 0 1 11 0v11A1.5 1.5 0 0 1 12 21Z";
const RIGHT = "M12 21a1.5 1.5 0 0 1-1.5-1.5V8.5a5.5 5.5 0 0 1 11 0v11A1.5 1.5 0 0 1 20 21Z";
// Where the two doorways cross: drawn as its own shape (not a clip path) so
// Icon Composer can give it its own glass and colours.
const OVERLAP = "M10.5 8.5A5.5 5.5 0 0 1 12 4.725A5.5 5.5 0 0 1 13.5 8.5V19.5A1.5 1.5 0 0 1 10.5 19.5Z";

const COLOURS = { plate: "#f3f4ef", left: "#ff5d73", right: "#3d6df2", overlap: "#4b2bbd" };
// Icon Composer's canvas is 1024 points; the mark (19 x 18 units) spans about
// 610 of them, centred, inside the area the system keeps clear of the corners.
const CANVAS = 1024;
const UNIT = 32;
const at = `translate(${CANVAS / 2 - 12 * UNIT} ${CANVAS / 2 - 12 * UNIT}) scale(${UNIT})`;
const layer = (path, fill) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${CANVAS}" height="${CANVAS}" viewBox="0 0 ${CANVAS} ${CANVAS}">` +
  `<path transform="${at}" fill="${fill}" d="${path}"/></svg>\n`;

const srgb = (hex, alpha = 1) =>
  `srgb:${[1, 3, 5].map((i) => (Number.parseInt(hex.slice(i, i + 2), 16) / 255).toFixed(5)).join(",")},${alpha.toFixed(5)}`;
const gray = (value) => `extended-gray:${value.toFixed(5)},1.00000`;
/** A layer whose colour changes in the dark and tinted icons. */
const glassLayer = (name, light, dark, tinted) => ({
  "fill-specializations": [
    { value: { solid: srgb(light) } },
    { appearance: "dark", value: { solid: srgb(dark) } },
    { appearance: "tinted", value: { solid: gray(tinted) } },
  ],
  glass: true,
  "image-name": `${name}.svg`,
  name,
});
const group = (name, layers) => ({
  layers,
  name,
  shadow: { kind: "neutral", opacity: 0.5 },
  specular: true,
  translucency: { enabled: true, value: 0.3 },
});

// The first group is the frontmost, as Icon Composer writes them.
const document = {
  "fill-specializations": [
    { value: { "automatic-gradient": srgb(COLOURS.plate) } },
    { appearance: "dark", value: "system-dark" },
  ],
  groups: [
    group("Front", [
      glassLayer("Overlap", COLOURS.overlap, "#6b4ce6", 0.55),
      glassLayer("Right", COLOURS.right, "#5b86ff", 1),
    ]),
    group("Back", [glassLayer("Left", COLOURS.left, "#ff6f83", 0.78)]),
  ],
  "supported-platforms": { squares: "shared" },
};

const project = new URL("../assets/Innkeep.icon/", import.meta.url).pathname;
rmSync(project, { recursive: true, force: true });
mkdirSync(`${project}Assets`, { recursive: true });
writeFileSync(`${project}icon.json`, `${JSON.stringify(document, null, 2)}\n`);
writeFileSync(`${project}Assets/Left.svg`, layer(LEFT, COLOURS.left));
writeFileSync(`${project}Assets/Right.svg`, layer(RIGHT, COLOURS.right));
writeFileSync(`${project}Assets/Overlap.svg`, layer(OVERLAP, COLOURS.overlap));
console.log(project);

const flat = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}">
  <rect width="${CANVAS}" height="${CANVAS}" fill="${COLOURS.plate}"/>
  <g transform="${at}">
    <path fill="${COLOURS.left}" d="${LEFT}"/>
    <path fill="${COLOURS.right}" d="${RIGHT}"/>
    <path fill="${COLOURS.overlap}" d="${OVERLAP}"/>
  </g>
</svg>`;
const png = new URL("../assets/icon-1024.png", import.meta.url).pathname;
await sharp(Buffer.from(flat))
  .resize(CANVAS, CANVAS)
  .flatten({ background: COLOURS.plate })
  .png()
  .toFile(png);
console.log(png);
