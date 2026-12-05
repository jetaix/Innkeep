/**
 * The short film that shows a host how to turn on the Safari extension on
 * their iPhone: `assets/guide-en.mp4` and `assets/guide-fr.mp4`, which the
 * setup checklist floats over Safari in picture in picture
 * (modules/apple/Safari.swift).
 *
 * It is made from screenshots of Safari itself, taken in the iOS Simulator
 * with the extension's wrapper app (../safari) installed and kept in
 * `docs/guide/raw/<language>/`. Each step shows the part of the screen that
 * matters, a ring where to tap, and one line of words underneath. To make it
 * again after Safari changes: take the seven screenshots again, correct the
 * points below, and run `bun tools/guide-video.mjs` (needs ffmpeg).
 */
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");

const FPS = 30;
const WIDTH = 720;
/** The picture is a square; the words sit on the band under it. */
const BAND = 260;
const HEIGHT = WIDTH + BAND;
const FADE = 0.35;
const NIGHT = { r: 11, g: 13, b: 19 };
const CORAL = "#ff5d73";

/**
 * A step: the screenshots it shows (`shots`, each from a moment on), what part
 * of them (`cam`, squares in the screenshot's own pixels, eased from one to
 * the next) and where the ring is (`taps`). Times are seconds into the step.
 */
const steps = (l) => [
  {
    words: { en: "Tap the menu button", fr: "Touchez le bouton du menu" },
    seconds: 3.6,
    shots: [{ from: 0, file: "01-page" }],
    cam: [
      { at: 0.5, x: 0, y: 1416, size: 1206 },
      { at: 1.4, x: 0, y: 1782, size: 840 },
    ],
    taps: [{ from: 0.4, to: 9, x: 345, y: 2453 }],
  },
  {
    words: {
      en: "Scroll down, then tap Manage Extensions",
      fr: "Faites défiler, puis touchez Gérer les extensions",
    },
    seconds: 4,
    shots: [{ from: 0, file: "02-menu-manage" }],
    cam: [{ at: 0, x: 0, y: l === "fr" ? 600 : 1416, size: 1206 }],
    taps: [{ from: 0.5, to: 9, x: l === "fr" ? 694 : 665, y: l === "fr" ? 1209 : 2252 }],
  },
  {
    words: {
      en: "Turn on Innkeep Club, then tap the blue check",
      fr: "Activez Innkeep Club, puis touchez la coche bleue",
    },
    seconds: 5,
    shots: [
      { from: 0, file: "03-toggle-off" },
      { from: 1.8, file: "04-toggle-on" },
    ],
    cam: [{ at: 0, x: 0, y: 150, size: 1206 }],
    taps: [
      { from: 0.5, to: 2.5, x: 1005, y: 667 },
      { from: 2.9, to: 9, x: 1093, y: 301 },
    ],
  },
  {
    words: {
      en: "Open the menu again, tap Innkeep Club",
      fr: "Rouvrez le menu, touchez Innkeep Club",
    },
    seconds: 4,
    shots: [{ from: 0, file: "05-menu-innkeep" }],
    cam: [{ at: 0, x: 0, y: 1416, size: 1206 }],
    taps: [{ from: 0.5, to: 9, x: l === "fr" ? 590 : 612, y: l === "fr" ? 2186 : 2126 }],
  },
  {
    words: { en: "Tap Settings", fr: "Touchez Settings" },
    seconds: 3.4,
    shots: [{ from: 0, file: "06-popup" }],
    cam: [{ at: 0, x: 0, y: 1250, size: 1206 }],
    taps: [{ from: 0.5, to: 9, x: 1025, y: 1553 }],
  },
  {
    words: {
      en: "Paste your Innkeep address and token, then Save and test",
      fr: "Collez l’adresse et le jeton de votre Innkeep, puis Save and test",
    },
    seconds: 7,
    shots: [{ from: 0, file: "07-settings" }],
    cam: [
      { at: 3.4, x: 0, y: 850, size: 1206 },
      { at: 4.3, x: 0, y: 1180, size: 1206 },
    ],
    taps: [
      { from: 0.5, to: 1.9, x: 603, y: 1135 },
      { from: 2.1, to: 3.4, x: 603, y: 1466 },
      { from: 4.5, to: 9, x: 273, y: 2203 },
    ],
  },
  {
    words: {
      en: "On Airbnb and Booking.com: menu, Innkeep Club, Always Allow on This Website",
      fr: "Sur Airbnb et Booking.com : menu, Innkeep Club, Toujours autoriser sur ce site web",
    },
    seconds: 6,
    shots: [{ from: 0, file: "06-popup" }],
    cam: [{ at: 0, x: 0, y: 1250, size: 1206 }],
    taps: [],
  },
];

const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t));
const mix = (a, b, t) => a + (b - a) * t;

/** The square of the screenshot shown at `u` seconds into a step. */
function camAt(step, u) {
  const cam = step.cam;
  if (u <= cam[0].at) return cam[0];
  for (let i = 1; i < cam.length; i += 1) {
    if (u <= cam[i].at) {
      const t = ease((u - cam[i - 1].at) / (cam[i].at - cam[i - 1].at));
      return {
        x: mix(cam[i - 1].x, cam[i].x, t),
        y: mix(cam[i - 1].y, cam[i].y, t),
        size: mix(cam[i - 1].size, cam[i].size, t),
      };
    }
  }
  return cam[cam.length - 1];
}

/** The ring: a dot where the finger goes, and a circle that opens from it every 1.2 s. */
function ring(x, y, since) {
  const beat = (since % 1.2) / 1.2;
  const shown = ease(since / 0.25);
  const radius = 22 + 46 * ease(beat);
  const fade = (1 - beat) * 0.9 * shown;
  return Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${WIDTH}">` +
      `<circle cx="${x}" cy="${y}" r="${radius}" fill="none" stroke="${CORAL}" stroke-width="6" opacity="${fade.toFixed(3)}"/>` +
      `<circle cx="${x}" cy="${y}" r="20" fill="${CORAL}" opacity="${(0.55 * shown).toFixed(3)}"/>` +
      `<circle cx="${x}" cy="${y}" r="20" fill="none" stroke="#ffffff" stroke-width="3" opacity="${(0.95 * shown).toFixed(3)}"/>` +
      "</svg>",
  );
}

const markup = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");

/** The band of words under the picture: the step's number, its line, and how far along the film is. */
async function band(step, at, count, language) {
  const words = await sharp({
    text: {
      text: `<span foreground="#ffffff">${markup(step.words[language])}</span>`,
      font: "Helvetica Neue 42",
      width: WIDTH - 80,
      dpi: 72,
      rgba: true,
      spacing: 6,
    },
  })
    .png()
    .toBuffer({ resolveWithObject: true });
  const number = await sharp({
    text: {
      text: `<span foreground="#c9cdd8">${at + 1} / ${count}</span>`,
      font: "Helvetica Neue 26",
      dpi: 72,
      rgba: true,
    },
  })
    .png()
    .toBuffer();
  const dots = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="8">${Array.from(
      { length: count },
      (_, i) => {
        const w = (WIDTH - 80 - (count - 1) * 8) / count;
        return `<rect x="${40 + i * (w + 8)}" y="0" width="${w}" height="6" rx="3" fill="${i <= at ? CORAL : "#2a2e3a"}"/>`;
      },
    ).join("")}</svg>`,
  );
  if (words.info.height > BAND - 92) {
    throw new Error(`"${step.words[language]}" takes ${words.info.height}px: too tall for the band.`);
  }
  return sharp({ create: { width: WIDTH, height: BAND, channels: 3, background: NIGHT } })
    .composite([
      { input: dots, left: 0, top: 18 },
      { input: number, left: 40, top: 40 },
      { input: words.data, left: 40, top: 82 },
    ])
    .removeAlpha()
    .raw()
    .toBuffer();
}

async function film(language) {
  const list = steps(language);
  const shots = new Map();
  for (const step of list) {
    for (const { file } of step.shots) {
      if (shots.has(file)) continue;
      const { data, info } = await sharp(path.join(root, "docs", "guide", "raw", language, `${file}.png`))
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });
      shots.set(file, { data, raw: { width: info.width, height: info.height, channels: info.channels } });
    }
  }
  const bands = await Promise.all(list.map((step, at) => band(step, at, list.length, language)));

  /** One frame of a step, as raw RGB. */
  async function frame(at, u) {
    const step = list[at];
    const shot = shots.get(step.shots.findLast((s) => u >= s.from).file);
    const cam = camAt(step, u);
    const size = Math.round(cam.size);
    const left = Math.round(cam.x);
    const top = Math.min(Math.round(cam.y), shot.raw.height - size);
    const over = [];
    const tap = step.taps.find((t) => u >= t.from && u < t.to);
    if (tap) {
      const scale = WIDTH / size;
      over.push({
        input: ring((tap.x - left) * scale, (tap.y - top) * scale, u - tap.from),
        left: 0,
        top: 0,
      });
    }
    const picture = await sharp(shot.data, { raw: shot.raw })
      .extract({ left, top, width: size, height: size })
      .resize(WIDTH, WIDTH)
      .composite(over)
      .removeAlpha()
      .raw()
      .toBuffer();
    return Buffer.concat([picture, bands[at]]);
  }

  const out = path.join(root, "assets", `guide-${language}.mp4`);
  const ffmpeg = spawn(
    "ffmpeg",
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "rawvideo",
      "-pix_fmt",
      "rgb24",
      "-s",
      `${WIDTH}x${HEIGHT}`,
      "-r",
      `${FPS}`,
      "-i",
      "-",
      "-an",
      "-c:v",
      "libx264",
      "-profile:v",
      "high",
      "-pix_fmt",
      "yuv420p",
      "-preset",
      "slow",
      "-crf",
      "26",
      "-movflags",
      "+faststart",
      out,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const done = new Promise((resolve, reject) => {
    ffmpeg.on("error", reject);
    ffmpeg.on("close", (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg left with ${code}`))));
  });

  let last = null;
  for (let at = 0; at < list.length; at += 1) {
    const frames = Math.round(list[at].seconds * FPS);
    for (let f = 0; f < frames; f += 1) {
      const u = f / FPS;
      let pixels = await frame(at, u);
      // Each step fades in over the last frame of the one before.
      if (last && u < FADE) {
        const t = ease(u / FADE);
        const mixed = Buffer.allocUnsafe(pixels.length);
        for (let i = 0; i < pixels.length; i += 1) mixed[i] = last[i] + (pixels[i] - last[i]) * t;
        pixels = mixed;
      } else if (f === frames - 1) {
        last = pixels;
      }
      if (!ffmpeg.stdin.write(pixels)) await new Promise((resolve) => ffmpeg.stdin.once("drain", resolve));
    }
  }
  ffmpeg.stdin.end();
  await done;
  return out;
}

for (const language of ["en", "fr"]) {
  console.log(await film(language));
}
