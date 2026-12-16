// TWIN MARKET — Spot the Difference (make.fun entry, Node 22).
//
// The game lives in game/ as plain static files (index.html, style.css,
// main.js) that play offline in a desktop browser: two procedurally
// painted market scenes, six seeded levels, 48 differences in total,
// click-or-keyboard marking, hints, streak scoring and WebAudio synth
// sound. No images, no libraries, no network requests.
//
// This program is the hand-in: it copies game/ and screenshots/ beside
// itself into the output directory and writes dossier.json with the
// vendored make.fun library, which is what the judge reads.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
//   node main.ts --self-test
//   node serve.ts        (play it at http://localhost:8080)

import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));

// ------------------------------------------------------------- self-test
// Re-derive the game's level table from its source and check the
// invariants the brief cares about, without a browser.
function selfTest(): number {
  const src = readFileSync(join(here, 'game', 'main.js'), 'utf8');
  const html = readFileSync(join(here, 'game', 'index.html'), 'utf8');
  const checks: Array<[string, boolean]> = [];
  const check = (name: string, ok: boolean) => checks.push([name, ok]);

  const diffCounts = [...src.matchAll(/diffs: (\d+)/g)].map((m) => Number(m[1]));
  check('six levels declared', diffCounts.length === 6);
  check('48 differences in total', diffCounts.reduce((a, b) => a + b, 0) === 48);
  check('difficulty rises every level',
    diffCounts.every((n, i) => i === 0 || n > diffCounts[i - 1]));
  check('seeded rng present', src.includes('mulberry32'));
  check('six mutation kinds', ['recolor', 'vanish', 'flip', 'count', 'shift', 'grow']
    .every((k) => src.includes(`"${k}"`)));
  check('both panels clickable', src.includes('leftCanvas') && src.includes('rightCanvas'));
  check('remaining counter wired', html.includes('id="remaining"'));
  check('markers drawn on both panels', src.includes('drawMarkers(leftCtx)')
    && src.includes('drawMarkers(rightCtx)'));
  check('hint system present', src.includes('hintPulse') && html.includes('hintBtn'));
  check('keyboard ring present', src.includes('ArrowLeft') && src.includes('Enter'));
  check('webaudio synth, no audio files', src.includes('AudioContext')
    && !/\.(mp3|wav|ogg)/.test(src + html));
  check('no network references in game/', !/https?:\/\//.test(src + html));
  check('no external images', !/\.(png|jpe?g|gif|webp)/.test(src + html));
  check('screenshot staging present', src.includes('stageShot'));

  let failed = 0;
  for (const [name, ok] of checks) {
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}`);
    if (!ok) failed++;
  }
  console.log(`self-test: ${checks.length - failed}/${checks.length} passed`);
  return failed === 0 ? 0 : 1;
}

if (process.argv.includes('--self-test')) {
  process.exit(selfTest());
}

// ---------------------------------------------------------------- hand-in
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  console.log(`dossier.json written (${Buffer.byteLength(dossier)} bytes) to ${out}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exit(1);
  }
  throw err;
}
