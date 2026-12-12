// Salt & Starlight Atlas — entry program (Node 22, standard library only).
//
// The game is the game/ folder beside this file: three static files
// (index.html, style.css, game.js) a desktop browser loads offline —
// no library, no network request, all art drawn in CSS/SVG.
//
// It is an original roguelike deckbuilder. You are Wren Halloway,
// cartographer of a starlit salt sea. Chart a branching map of nine rows
// of islands (battles, elites, harbours, traders, strange isles, caches),
// build a deck of charts, tides and lantern-light from card rewards, spend
// 3 Energy a turn against enemies whose intents are shown in advance, and
// face Vesskar, the Unmapped Leviathan, at the top of the chart. Win and
// the atlas is complete; die and the run ends. Seeded runs (?seed=N),
// mouse and keyboard (1-9 play cards, Enter ends the turn, D deck, M chart).
//
// This program copies game/ and screenshots/ to /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes dossier.json there
// with the vendored make.fun library, under the bounty's caps.

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

writeFileSync(
  join(out, 'dossier.json'),
  buildDossier(out, {
    text_max_bytes: 163840,
    screenshots: { max: 4, max_bytes: 262144 },
    game_max_files: 993,
    game_max_bytes: 50331648,
    game_path_max_bytes: 1000,
  }),
);
console.log(`Salt & Starlight Atlas: game, screenshots and dossier.json written to ${out}`);
