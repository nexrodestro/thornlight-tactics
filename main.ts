// Thornlight Tactics — make.fun hand-in program (Node 22, standard library only).
// Copies the static game/ and screenshots/ beside this file into the output
// directory (MAKEFUN_OUTPUT_DIR outside the grader, /output inside it) and
// writes dossier.json with the vendored make.fun library, byte for byte the
// way the scorer rebuilds it. Two runs write identical bytes: no timestamps,
// no randomness, sorted nothing — the library owns ordering.

import { cpSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = fileURLToPath(new URL(".", import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

export const GAME_TITLE = "Thornlight Tactics — Banner of the Verdant Rift";
export const SCREENSHOT_NAMES = [
  "1-mire-of-bells-forecast.jpg",
  "2-throne-of-thorns-cinderfall.jpg",
  "3-frostmere-danger-zone.jpg",
  "4-victory-thornmother-falls.jpg",
];

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

export function handIn(outputDir: string): void {
  mkdirSync(outputDir, { recursive: true });
  cpSync(join(here, "game"), join(outputDir, "game"), { recursive: true });
  mkdirSync(join(outputDir, "screenshots"), { recursive: true });
  if (existsSync(join(here, "screenshots"))) {
    cpSync(join(here, "screenshots"), join(outputDir, "screenshots"), { recursive: true });
  }
  writeFileSync(join(outputDir, "dossier.json"), buildDossier(outputDir, caps));
}

try {
  handIn(out);
  console.log(GAME_TITLE + ": wrote game/, screenshots/ and dossier.json to " + out);
} catch (err) {
  if (err instanceof DossierError) {
    console.error("dossier refused: " + err.message);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
