/**
 * LASTLIGHT — Survive the Valley: a 3D survival game for make.fun.
 * Entry point: copies game/ and screenshots/ into the output directory and
 * writes dossier.json via buildDossier from the vendored make.fun library.
 * Node 22 standard library only; deterministic across runs.
 */
import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier, DossierError, type DossierCaps } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? "/output";

mkdirSync(out, { recursive: true });
for (const entry of readdirSync(out)) {
  rmSync(join(out, entry), { recursive: true, force: true });
}
mkdirSync(join(out, "screenshots"), { recursive: true });
cpSync(join(here, "game"), join(out, "game"), { recursive: true });
if (existsSync(join(here, "screenshots"))) {
  cpSync(join(here, "screenshots"), join(out, "screenshots"), { recursive: true });
}

/* The scorer's caps: at most 4 screenshots of 256 KiB each, at most 993 game
   files / 48 MiB in game/, no game path over 1000 bytes, dossier text capped. */
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, "dossier.json"), dossier);
  console.log("wrote " + join(out, "dossier.json") + " (" + dossier.length + " bytes)");
} catch (err) {
  if (err instanceof DossierError) {
    console.error("dossier refused: " + err.message);
    process.exit(1);
  }
  throw err;
}
