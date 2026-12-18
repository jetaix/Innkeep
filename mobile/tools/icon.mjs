#!/usr/bin/env node
/**
 * Draws the app icons from the Innkeep mark: the same two doorways as the
 * website and the extension, on Innkeep's pale plate and on the alternates a
 * person can pick under More › App Icon (Night, Sunrise). Run it again only if the
 * mark or a colour changes, from the repository root: `node mobile/tools/icon.mjs`,
 * then `bun run format`.
 * Every output is committed. For each icon:
 *
 * 1. `mobile/assets/<Name>.icon`, an Icon Composer project (`host.ios.icon` in
 *    app.json, or the alternate's own): on iOS 26 and later the system draws each doorway as Liquid
 *    Glass and makes the light, dark and tinted icons from it. The left doorway
 *    sits at the back; the right one and the overlap are in front, so the
 *    glass lifts the right door off the left one. Open it in Icon Composer
 *    (developer.apple.com/icon-composer) to see or tune it; a change made there
 *    is kept only if this script is not run again afterwards.
 * 2. `mobile/assets/icon-1024.png` (or `icon-night.png`, `icon-sunrise.png`), the same picture flat on its plate
 *    with no transparency: iOS 17 to 25 and the web use it.
 */
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import sharp from "sharp";

// The mark, drawn on a 24-unit grid (docs/brand/innkeep-mark.svg).
const LEFT = "M4 21a1.5 1.5 0 0 1-1.5-1.5V8.5a5.5 5.5 0 0 1 11 0v11A1.5 1.5 0 0 1 12 21Z";
const RIGHT = "M12 21a1.5 1.5 0 0 1-1.5-1.5V8.5a5.5 5.5 0 0 1 11 0v11A1.5 1.5 0 0 1 20 21Z";
// Where the two doorways cross: drawn as its own shape (not a clip path) so
// Icon Composer can give it its own glass and colours.
const OVERLAP = "M10.5 8.5A5.5 5.5 0 0 1 12 4.725A5.5 5.5 0 0 1 13.5 8.5V19.5A1.5 1.5 0 0 1 10.5 19.5Z";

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

// The icons: Innkeep's own (the primary), then the alternates a person can pick
// under More › App Icon (app.json `alternate_icons`, in the same order). Each
// gives its plate, and each doorway's colour in the light, dark and tinted icons.
const ICONS = [
  {
    name: "Innkeep",
    png: "icon-1024.png",
    plate: "#f3f4ef",
    // The pale plate gets the system's gentle gradient, and its dark plate in the dark icon.
    fill: [
      { value: { "automatic-gradient": srgb("#f3f4ef") } },
      { appearance: "dark", value: "system-dark" },
    ],
    left: ["#ff5d73", "#ff6f83", 0.78],
    right: ["#3d6df2", "#5b86ff", 1],
    overlap: ["#4b2bbd", "#6b4ce6", 0.55],
  },
  {
    name: "Night",
    png: "icon-night.png",
    plate: "#141729",
    fill: [{ value: { solid: srgb("#141729") } }],
    left: ["#ff6f83", "#ff6f83", 0.78],
    right: ["#5b86ff", "#5b86ff", 1],
    overlap: ["#8f73ff", "#8f73ff", 0.55],
  },
  {
    name: "Sunrise",
    png: "icon-sunrise.png",
    plate: "#ff7a8a",
    // Coral at the top to Innkeep's blue at the foot, as in the light; deeper in the dark icon.
    gradient: ["#ff7a8a", "#4b5ff0"],
    fill: [
      { value: { "linear-gradient": [srgb("#ff7a8a"), srgb("#4b5ff0")] } },
      { appearance: "dark", value: { "linear-gradient": [srgb("#b8475a"), srgb("#2a3596")] } },
    ],
    left: ["#ffffff", "#ffffff", 1],
    right: ["#ffffff", "#ffffff", 1],
    overlap: ["#ffd6dc", "#ffd6dc", 0.78],
  },
];

for (const icon of ICONS) {
  // The first group is the frontmost, as Icon Composer writes them.
  const document = {
    "fill-specializations": icon.fill,
    groups: [
      group("Front", [glassLayer("Overlap", ...icon.overlap), glassLayer("Right", ...icon.right)]),
      group("Back", [glassLayer("Left", ...icon.left)]),
    ],
    "supported-platforms": { squares: "shared" },
  };
  const project = new URL(`../assets/${icon.name}.icon/`, import.meta.url).pathname;
  rmSync(project, { recursive: true, force: true });
  mkdirSync(`${project}Assets`, { recursive: true });
  writeFileSync(`${project}icon.json`, `${JSON.stringify(document, null, 2)}\n`);
  writeFileSync(`${project}Assets/Left.svg`, layer(LEFT, icon.left[0]));
  writeFileSync(`${project}Assets/Right.svg`, layer(RIGHT, icon.right[0]));
  writeFileSync(`${project}Assets/Overlap.svg`, layer(OVERLAP, icon.overlap[0]));
  console.log(project);

  const plate = icon.gradient
    ? `<defs><linearGradient id="plate" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${icon.gradient[0]}"/><stop offset="1" stop-color="${icon.gradient[1]}"/></linearGradient></defs>
  <rect width="${CANVAS}" height="${CANVAS}" fill="url(#plate)"/>`
    : `<rect width="${CANVAS}" height="${CANVAS}" fill="${icon.plate}"/>`;
  const flat = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${CANVAS} ${CANVAS}">
  ${plate}
  <g transform="${at}">
    <path fill="${icon.left[0]}" d="${LEFT}"/>
    <path fill="${icon.right[0]}" d="${RIGHT}"/>
    <path fill="${icon.overlap[0]}" d="${OVERLAP}"/>
  </g>
</svg>`;
  const png = new URL(`../assets/${icon.png}`, import.meta.url).pathname;
  await sharp(Buffer.from(flat)).resize(CANVAS, CANVAS).flatten({ background: icon.plate }).png().toFile(png);
  console.log(png);
}
