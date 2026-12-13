// Lantern Tide — entry program for the make.fun fishing-game bounty.
//
// The game itself is the static site in game/ (index.html plus ES modules,
// no build step, no network). This program hands it in: it copies game/ and
// screenshots/ next to itself into the output directory (/output in the
// grader, or $MAKEFUN_OUTPUT_DIR locally) and writes dossier.json there
// using the vendored make.fun library in vendor/makefun-game.ts.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play locally: node serve.ts   (then open http://localhost:8080)

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Caps published by the bounty: they bound the dossier text the judge reads,
// the screenshot count/size, and the size of the game tree.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });

const shotsHere = join(here, 'screenshots');
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(shotsHere)) {
  cpSync(shotsHere, join(out, 'screenshots'), { recursive: true });
} else {
  console.error('Lantern Tide: warning — no screenshots/ folder beside main.ts');
}

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`Lantern Tide: wrote ${join(out, 'dossier.json')} (${dossier.length} bytes)`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`Lantern Tide: dossier refused — ${err.message}`);
    console.error('Fix the entry (screenshot size/count, game tree) and run again.');
    process.exitCode = 1;
  } else {
    throw err;
  }
}
