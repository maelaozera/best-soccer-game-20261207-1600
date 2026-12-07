// Sunset Derby — the entry program for best-soccer-game-20261207-1600.
// Node 22, standard library only. It copies game/ and screenshots/ from
// this repository into the output directory and writes dossier.json there
// with buildDossier from vendor/makefun-game.ts.
//
// Run locally with:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// In the grader MAKEFUN_OUTPUT_DIR is unset and /output is used instead.

import { chmodSync, cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || '/output');

const dossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 256 * 1024 },
  game_max_files: 993,
  game_max_bytes: 48 * 1024 * 1024,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

try {
  const gameDir = join(repoRoot, 'game');
  const shotsDir = join(repoRoot, 'screenshots');
  if (!existsSync(gameDir)) fail(`game/ not found under ${repoRoot}`);
  if (!existsSync(shotsDir)) fail(`screenshots/ not found under ${repoRoot}`);

  // Start from a clean output directory so a stale file can never leak in.
  // Never remove outputDir itself: in the grader it is a mount point the
  // program cannot remove, so clear only the entries inside it.
  mkdirSync(outputDir, { recursive: true });
  for (const entry of readdirSync(outputDir)) {
    rmSync(join(outputDir, entry), { recursive: true, force: true });
  }

  cpSync(gameDir, join(outputDir, 'game'), { recursive: true });
  cpSync(shotsDir, join(outputDir, 'screenshots'), { recursive: true });

  const dossier = buildDossier(outputDir, dossierCaps);
  writeFileSync(join(outputDir, 'dossier.json'), dossier);
  // The grader reads /output as another user: make the dossier readable by all.
  chmodSync(join(outputDir, 'dossier.json'), 0o644);
  console.log(`main.ts: wrote ${outputDir} (dossier.json ${dossier.length} bytes)`);
} catch (error) {
  const detail = error instanceof Error ? error.message : String(error);
  fail(detail);
}
