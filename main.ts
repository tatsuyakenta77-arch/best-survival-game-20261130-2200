// Emberwild — the hand-in program (Node 22, standard library only).
//
// The game is this directory's game/ folder: plain static files a desktop
// browser loads offline (game/index.html and its ES modules, no library and
// no network request). This program copies game/ and screenshots/ from beside
// itself to /output and writes /output/dossier.json — the summary the judge
// reads — with the vendored make.fun library.
//
// Serve it locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//
// The run is deterministic: the same repository always writes the same bytes
// to /output, so the grader's two runs match.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Copy the game in whole, then the screenshots beside it.
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's own caps: only text_max_bytes shapes the bytes; the others
// refuse an entry the scorer would refuse (more than 4 screenshots or one
// over 256 KiB; more than 993 files in game/ or 48 MiB of game files in all).
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  console.error(`main.ts: no dossier.json written: ${err.message}`);
  console.error(checkOutput(out));
  process.exitCode = 1;
}

// A short report of what is actually in /output, so a local run shows the
// problem in plain words instead of only the library's first refusal.
function checkOutput(dir) {
  const lines = [];
  const gameDir = join(dir, 'game');
  const shotsDir = join(dir, 'screenshots');
  try {
    const gameFiles = walk(gameDir);
    lines.push(`game/: ${gameFiles.length} files, ${gameFiles.reduce((n, f) => n + f.bytes, 0)} bytes`);
    if (!gameFiles.some((f) => f.path === 'index.html')) lines.push('game/index.html is missing');
  } catch {
    lines.push('game/ cannot be read');
  }
  try {
    const shots = readdirSync(shotsDir).filter((n) => !n.startsWith('.')).sort();
    lines.push(`screenshots/: ${shots.length} files: ${shots.join(', ')}`);
    for (const name of shots) {
      const bytes = statSync(join(shotsDir, name)).size;
      if (bytes > 262144) lines.push(`screenshots/${name} is ${bytes} bytes (max 262144)`);
    }
    if (shots.length === 0) lines.push('screenshots/ holds no image');
    if (shots.length > 4) lines.push(`screenshots/ holds ${shots.length} images (max 4)`);
  } catch {
    lines.push('screenshots/ cannot be read');
  }
  return lines.join('\n');
}

function walk(dir, rel = '') {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    if (entry.isDirectory()) found.push(...walk(join(dir, entry.name), path));
    else if (entry.isFile()) found.push({ path, bytes: statSync(join(dir, entry.name)).size });
  }
  return found;
}
