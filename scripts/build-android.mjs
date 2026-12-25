// Builds the static web bundle that ships inside an Android app.
//
//   node scripts/build-android.mjs handheld   -> out/       phones and tablets: the whole game
//   node scripts/build-android.mjs board      -> tv/www/    big screens: only The Board
//
// The build pipeline runs this through each project's `npm run build:android`. The normal
// `npm run build` is unaffected: a static export can't contain server routes, so they are moved
// aside for the duration of the build and always put back.
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import path from "node:path";

const app = process.argv[2] ?? "handheld";
if (!["handheld", "board"].includes(app)) throw new Error(`Unknown app "${app}": use handheld or board.`);
if (!/^https:\/\/[^/]+$/.test(process.env.API_BASE_URL ?? "")) {
  throw new Error("Set API_BASE_URL to the hosted game, e.g. https://blobs.example.com (see .build/android.yml).");
}

const root = path.resolve(import.meta.dirname, "..");
const at = (...p) => path.join(root, ...p);

const SERVER_ONLY = ["app/api", "app/room/[code]", "app/board/[code]", "app/manifest.ts"];
const PHONE_ONLY = ["app/room", "app/solo", "app/privacy"];
const aside = [...SERVER_ONLY, "app/board", ...(app === "board" ? PHONE_ONLY : [])];

function run(cmd, args, env = {}) {
  const r = spawnSync(cmd, args, { cwd: root, stdio: "inherit", env: { ...process.env, ...env } });
  if (r.status !== 0) throw new Error(`${cmd} ${args.join(" ")} failed`);
}

// The TV project only installs its own Android shell, so the game's packages may be missing.
// This has to come before the stash below: `npm ci` empties node_modules.
if (!existsSync(at("node_modules/next"))) run("npm", ["ci"]);

// Same disk as the project, so moving is a rename and can't half-finish.
const stash = mkdtempSync(at("node_modules", ".android-stash-"));
const moved = [];

function restore() {
  while (moved.length > 0) {
    const [from, to] = moved.pop();
    renameSync(to, from);
  }
  rmSync(stash, { recursive: true, force: true });
}
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => {
    restore();
    process.exit(1);
  });
}

try {
  for (const rel of aside) {
    if (!existsSync(at(rel))) continue; // its parent folder has already gone
    const to = path.join(stash, String(moved.length));
    renameSync(at(rel), to);
    moved.push([at(rel), to]);
  }
  for (const dir of ["out", ".next"]) rmSync(at(dir), { recursive: true, force: true });
  run("npx", ["next", "build"], { CAPACITOR_BUILD: "android", BLOBS_APP: app });
} finally {
  restore();
  // Never leave an app build where `next start` would find it.
  rmSync(at(".next"), { recursive: true, force: true });
}

// The app is already on the device, so it needs neither the offline worker nor the web icons.
for (const extra of ["sw.js", "icons", ...(app === "board" ? ["audio", "art/home.webp", "art/gift.webp"] : [])]) {
  rmSync(at("out", extra), { recursive: true, force: true });
}
if (app === "board") {
  rmSync(at("tv/www"), { recursive: true, force: true });
  cpSync(at("out"), at("tv/www"), { recursive: true });
  rmSync(at("out"), { recursive: true, force: true });
}
