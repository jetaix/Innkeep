/**
 * The welcome's film: `assets/welcome.mp4` and its poster `assets/welcome.jpg`,
 * which the welcome shows behind its sentence and, under Reduce Motion or Low
 * Power Mode, alone (as a still).
 *
 * The film is drawn, not filmed: `tools/welcome-film/film.html` is a ten-second
 * loop of the app's own screens in the mark's colours (a month of stays from
 * Airbnb and Booking.com, cleanings ticking themselves off, the months' revenue
 * growing), over the welcome's night. It has no words, so one film serves every
 * language, and no logos. Its last frame is its first, so the loop never jumps,
 * and that frame is the poster.
 *
 * `bun tools/welcome-film.mjs` renders it frame by frame in Chromium and
 * encodes it with ffmpeg. Set CHROME to a Chromium binary if Playwright has
 * none of its own. Keep the film under 2 MB: it ships inside the app.
 */
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.join(here, "..", "assets");
const page = pathToFileURL(path.join(here, "welcome-film", "film.html")).href;
const FPS = 24;
const SECONDS = 10;
const film = path.join(assets, "welcome.mp4");
const still = path.join(assets, "welcome.jpg");
const frames = mkdtempSync(path.join(tmpdir(), "welcome-film-"));

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const tab = await browser.newPage({ viewport: { width: 720, height: 1560 } });
await tab.goto(page);
for (let i = 0; i < FPS * SECONDS; i++) {
  await tab.evaluate((t) => window.draw(t), i / FPS);
  await tab.screenshot({
    path: path.join(frames, `${String(i).padStart(4, "0")}.jpg`),
    type: "jpeg",
    quality: 92,
  });
}
await browser.close();

const run = (args) => {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};
run([
  "-framerate",
  String(FPS),
  "-i",
  path.join(frames, "%04d.jpg"),
  "-an",
  "-c:v",
  "libx264",
  "-profile:v",
  "high",
  "-pix_fmt",
  "yuv420p",
  "-crf",
  "24",
  "-tune",
  "animation",
  "-movflags",
  "+faststart",
  film,
]);
run(["-i", path.join(frames, "0000.jpg"), "-q:v", "3", still]);
rmSync(frames, { recursive: true });
const mb = statSync(film).size / 1e6;
console.log(
  `assets/welcome.mp4 ${mb.toFixed(2)} MB, assets/welcome.jpg ${(statSync(still).size / 1e3).toFixed(0)} KB`,
);
if (mb > 2) console.warn("Over 2 MB: raise -crf.");
