/**
 * The welcome's film: `assets/welcome.mp4` and its first frame
 * `assets/welcome.jpg`, which the welcome shows as the film's poster and, under
 * Reduce Motion or Low Power Mode, alone.
 *
 * Give it a clip filmed upright on an iPhone (8 to 10 seconds, held still, no
 * people's faces, no guest's belongings): `bun tools/welcome-film.mjs
 * ~/Movies/rental.mov`. It keeps the first 8 seconds, crops to the phone's
 * shape, drops the sound, and fades the end into the start so the loop has no
 * jump. Needs ffmpeg. Keep the film under 2 MB: it ships inside the app.
 */
import { spawnSync } from "node:child_process";
import { statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const assets = path.join(here, "..", "assets");
const input = process.argv[2];
if (!input) {
  console.error("usage: bun tools/welcome-film.mjs <clip.mov|mp4> [seconds=8]");
  process.exit(1);
}
const seconds = Number(process.argv[3] ?? 8);
const fade = 0.8;
const film = path.join(assets, "welcome.mp4");
const still = path.join(assets, "welcome.jpg");

const run = (args) => {
  const r = spawnSync("ffmpeg", ["-y", "-loglevel", "error", ...args], { stdio: "inherit" });
  if (r.status !== 0) process.exit(r.status ?? 1);
};

// 720 x 1560 (an iPhone's 19.5:9), 24 fps; the last `fade` seconds cross into the first.
const shape = "scale=720:1560:force_original_aspect_ratio=increase,crop=720:1560,fps=24,setsar=1";
run([
  "-i",
  input,
  "-filter_complex",
  `[0:v]trim=0:${seconds},setpts=PTS-STARTPTS,${shape},split[a][b];` +
    `[a]trim=${fade}:${seconds},setpts=PTS-STARTPTS[body];` +
    `[b]trim=0:${fade},setpts=PTS-STARTPTS[head];` +
    `[body][head]xfade=transition=fade:duration=${fade}:offset=${seconds - 2 * fade},format=yuv420p[v]`,
  "-map",
  "[v]",
  "-an",
  "-c:v",
  "libx264",
  "-profile:v",
  "high",
  "-crf",
  "26",
  "-maxrate",
  "1800k",
  "-bufsize",
  "3600k",
  "-movflags",
  "+faststart",
  film,
]);
run(["-i", film, "-frames:v", "1", "-q:v", "4", still]);
const mb = statSync(film).size / 1e6;
console.log(
  `assets/welcome.mp4 ${mb.toFixed(2)} MB, assets/welcome.jpg ${(statSync(still).size / 1e3).toFixed(0)} KB`,
);
if (mb > 2) console.warn("Over 2 MB: shorten the clip or raise -crf.");
