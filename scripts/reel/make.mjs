// Makes the README's reel, public/demo.mp4.
// Needs ffmpeg and a Chrome. Everything runs here and the backend is made up,
// so nobody's words or scores are in it.
//
//   node scripts/reel/make.mjs            everything, about 3 minutes
//   node scripts/reel/make.mjs --keep     reuse the last recordings of the app

import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { record } from "./record.mjs";
import { render } from "./render.mjs";
import { makeSound } from "./sound.mjs";
import { FPS, LENGTH } from "./timeline.mjs";

const REPO = join(import.meta.dirname, "../..");
const work = process.env.REEL_WORK ?? join(tmpdir(), "chinese-reel");
const clips = join(work, "clips");
const frames = join(work, "frames");
const run = (cmd, args, env) =>
  execFileSync(cmd, args, { cwd: REPO, stdio: ["ignore", "ignore", "inherit"], env: { ...process.env, ...env } });
const ffmpeg = (...args) => run("ffmpeg", ["-y", "-v", "error", ...args]);

if (!process.argv.includes("--keep")) {
  rmSync(clips, { recursive: true, force: true });
  mkdirSync(clips, { recursive: true });
  run("npx", ["vite", "build", "--outDir", join(work, "app"), "--emptyOutDir", "--logLevel", "error"], {
    VITE_LEADERBOARD_URL: "https://leaderboard.invalid/exec",
  });
  await record({ app: join(work, "app"), out: clips });
}

rmSync(frames, { recursive: true, force: true });
await render({ clips, out: frames, frames: Array.from({ length: LENGTH }, (_, f) => f) });
const sound = join(work, "sound.wav");
makeSound(sound, JSON.parse(readFileSync(join(clips, "clips.json"), "utf8")));

ffmpeg(
  "-framerate", String(FPS), "-i", join(frames, "%04d.jpg"), "-i", sound,
  "-vf", "scale=out_range=tv:out_color_matrix=bt709,format=yuv420p",
  "-c:v", "libx264", "-preset", "slow", "-crf", "23", "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709",
  "-af", "volume=-2.5dB", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", "-shortest",
  join(REPO, "public/demo.mp4"),
);
console.log("made public/demo.mp4");
