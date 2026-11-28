// SPROUTSPIRE — the hand-in program (Node 22/24, standard library only).
// The game itself is plain static files in game/ (index.html and its ES modules, no build step and no
// network). This program copies game/ and screenshots/ to /output and writes /output/dossier.json with
// the kit's vendored library, which is the one artefact the judge reads.
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Play it locally with `node serve.ts` and open http://localhost:8080.

import { cpSync, existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const gameDir = join(here, 'game');
const shotsDir = join(here, 'screenshots');

// The scorer's caps (its gate.json): game/ at most 993 files and directories, 48 MiB and 1,000-byte
// paths; screenshots 3-4 images of at most 256 KiB each; dossier text at most 160 KiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

if (!existsSync(gameDir)) {
  console.error('main.ts: game/ is missing: the hand-in needs the playable game as static files.');
  process.exit(1);
}
if (!existsSync(join(gameDir, 'index.html'))) {
  console.error('main.ts: game/index.html is missing: it is the page a browser opens.');
  process.exit(1);
}
if (!existsSync(shotsDir)) {
  console.error('main.ts: screenshots/ is missing: 3 or 4 real renders of the game belong there.');
  process.exit(1);
}

mkdirSync(outputDir, { recursive: true });
for (const dir of ['game', 'screenshots']) {
  rmSync(join(outputDir, dir), { recursive: true, force: true });
  cpSync(join(here, dir), join(outputDir, dir), { recursive: true });
}

let dossier: Uint8Array;
try {
  dossier = buildDossier(outputDir, caps);
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  console.error(`main.ts: dossier.json was not written: buildDossier refuses the entry: ${error.message}`);
  process.exit(1);
}
writeFileSync(join(outputDir, 'dossier.json'), dossier);

const bytes = dossier.byteLength;
console.log(`SPROUTSPIRE handed in: game/ and screenshots/ copied to ${outputDir}`);
console.log(`dossier.json written: ${bytes} bytes`);
