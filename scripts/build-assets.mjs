#!/usr/bin/env node
// pnpm assets:build [--force] [--only a,b]
// Runs the Blender scripts (one process per asset, in parallel), optimises the GLBs and writes public/assets/manifest.json.
// `skin` is a picture kept with the scripts that the model wears; it ships beside the model, and once more at half the size for machines that never show anybody large enough to need all of it.
// `images` jobs make pictures instead of exporting a model: for the interface, or (kind `relief`) height maps for the game's shaders, or (kind `late`) textures fetched after the menu is up.
// Assets whose scripts have not changed are reused from .assets-cache.
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dedup, prune, resample, quantize } from '@gltf-transform/functions';

const root = resolve(import.meta.dirname, '..');
const S = join(root, 'scripts/blender'), CACHE = join(root, '.assets-cache'), OUT = join(root, 'public/assets');
const args = process.argv.slice(2), force = args.includes('--force');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
mkdirSync(CACHE, { recursive: true }); mkdirSync(OUT, { recursive: true });
const JOBS = [
  { id: 'hero', script: 'hero.py', args: [], deps: ['htlib.py', 'rig.py', 'hero_moves.py', 'bind.py', 'hero/inner.npz'], skin: 'hero/atlas.webp', sleeves: true }, // his sleeves swing with the moves they were made for
  { id: 'moves', script: 'moves.py', args: [], deps: ['htlib.py', 'rig.py'] },
  ...['soldier', 'captain', 'boss', 'elder'].map((k) => ({ id: k, script: 'character.py', args: [k], deps: ['htlib.py', 'rig.py', 'costume.py'] })),
  { id: 'weapons', script: 'weapons.py', args: [], deps: ['htlib.py', 'armoury.py'] },
  { id: 'treasures', script: 'weapons.py', args: ['treasures'], deps: ['htlib.py', 'armoury.py'] },
  { id: 'arena', script: 'arena.py', args: [], deps: ['htlib.py'] },
  { id: 'peak', script: 'peak.py', args: [], deps: ['htlib.py'] },
  { id: 'flora', script: 'flora.py', args: [], deps: ['htlib.py'] },
  { id: 'herbs', script: 'herbs.py', args: [], deps: ['htlib.py'] },
  { id: 'backdrop', script: 'backdrop.py', args: [], deps: ['htlib.py'] },
  { id: 'altar', script: 'altar.py', args: [], deps: ['htlib.py'] },
  { id: 'relics', script: 'relics.py', args: [], deps: ['htlib.py'], images: ['slips.webp', 'scroll.webp'] },
  { id: 'arms', script: 'arms.py', args: [], deps: ['htlib.py', 'armoury.py'], images: ['parts.webp', 'hot.webp', 'slots.webp'] },
  { id: 'forge', script: 'forge.py', args: [], deps: ['htlib.py'], images: ['table.webp'] },
  { id: 'dell', script: 'dell.py', args: [], deps: ['htlib.py'] },
  { id: 'carving', script: 'carving.py', args: [], deps: ['htlib.py'], images: ['paving.webp', 'seal.webp'], kind: 'relief' },
  { id: 'beast', script: 'beast.py', args: [], deps: ['htlib.py'] },
  { id: 'ledge', script: 'ledge.py', args: ['model'], deps: ['htlib.py'] },
  { id: 'strata', script: 'ledge.py', args: ['relief'], deps: ['htlib.py'], images: ['strata.webp'], kind: 'relief' },
  { id: 'court', script: 'plaza.py', args: ['model'], deps: ['htlib.py'] },
  { id: 'cloud', script: 'plaza.py', args: ['relief'], deps: ['htlib.py'], images: ['cloud.webp'], kind: 'relief' },
  { id: 'wall', script: 'wall.py', args: [], deps: ['htlib.py'] },
  { id: 'marsh', script: 'marsh.py', args: [], deps: ['htlib.py'] },
  { id: 'pavilion', script: 'pavilion.py', args: [], deps: ['htlib.py'] },
  { id: 'well', script: 'well.py', args: [], deps: ['htlib.py'], images: ['well.webp', 'depth.webp', 'slip.webp'], kind: 'late' },
  { id: 'trove', script: 'trove.py', args: [], deps: ['htlib.py'], images: ['trove.webp'] },
];
const BLENDER = [process.env.BLENDER_BIN, '/opt/homebrew/bin/blender', '/usr/bin/blender', '/usr/local/bin/blender', '/Applications/Blender.app/Contents/MacOS/Blender'].find((p) => p && existsSync(p)) ?? 'blender';
const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const made = (j) => (j.images ?? [j.id + '.glb']).every((f) => existsSync(join(CACHE, f)));
const keyOf = (j) => sha([j.script, ...j.deps].map((f) => readFileSync(join(S, f), f.endsWith('.npz') ? 'latin1' : 'utf8')).join('\0') + j.args.join());

function blender(j, to = CACHE) {
  return new Promise((ok, bad) => {
    const p = spawn(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '3', '-P', join(S, j.script), '--', ...(to ? [to] : []), ...j.args]);
    let log = ''; p.stdout.on('data', (d) => (log += d)); p.stderr.on('data', (d) => (log += d));
    p.on('error', (e) => bad(new Error(`Could not start Blender (${BLENDER}): ${e.message}. Run pnpm run setup.`)));
    p.on('close', (c) => (c === 0 && made(j) ? ok() : bad(new Error(`${j.id} failed (exit ${c})\n${log.slice(-2500)}`))));
  });
}
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const times = (a, b) => Array.from({ length: 16 }, (_, k) => { const c = k >> 2, r = k & 3; return a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; }); // columns first
const PROCEDURAL = /^(cape|skirt|hair|sleeve|socket)_/; // driven at runtime, so their baked tracks are dropped

async function finish(j) {
  if (j.images) { for (const f of j.images) copyFileSync(join(CACHE, f), join(OUT, f)); const all = j.images.map((f) => readFileSync(join(OUT, f))), about = join(CACHE, j.id + '.meta.json'); return { ...(existsSync(about) ? JSON.parse(readFileSync(about, 'utf8')) : {}), id: j.id, kind: j.kind ?? 'image', url: `assets/${j.images[0]}`, files: j.images.map((f) => `assets/${f}`), bytes: all.reduce((n, b) => n + b.length, 0), hash: sha(Buffer.concat(all)) }; }
  const doc = await io.read(join(CACHE, j.id + '.glb')), { bind, ...meta } = JSON.parse(readFileSync(join(CACHE, j.id + '.meta.json'), 'utf8'));
  const r = doc.getRoot();
  if (bind) for (const [a, s] of new Map(r.listSkins().map((s) => [s.getInverseBindMatrices(), s]))) { const m = []; s.listJoints().forEach((b, i) => { const d = bind[b.getName()]; if (d) a.setElement(i, times(a.getElement(i, m), d)); }); } // a mesh modelled in another pose than the skeleton rests in: see scripts/blender/bind.py
  for (const an of r.listAnimations()) for (const ch of an.listChannels()) {
    const n = ch.getTargetNode()?.getName() ?? '', path = ch.getTargetPath();
    if ((PROCEDURAL.test(n) && !(j.sleeves && n.startsWith('sleeve_'))) || path === 'scale' || (path === 'translation' && n !== 'hips')) { const s = ch.getSampler(); ch.dispose(); s?.dispose(); }
  }
  await doc.transform(dedup(), resample(), prune({ keepLeaves: true, keepAttributes: true }), quantize({ quantizePosition: 14, quantizeNormal: 10, quantizeColor: 8, quantizeTexcoord: 16, quantizeWeight: 8 }));
  const file = join(OUT, j.id + '.glb');
  await io.write(file, doc);
  const skin = j.skin && `${j.id}.webp`, half = j.skin && `${j.id}-half.webp`, size = (f) => statSync(join(OUT, f)).size, print = (f) => sha(readFileSync(join(OUT, f))); if (skin) {
    copyFileSync(join(S, j.skin), join(OUT, skin)); const kept = `${j.id}-half-${print(skin)}.webp`; if (!existsSync(join(CACHE, kept))) await blender({ id: kept, script: 'half.py', args: [join(S, j.skin), join(CACHE, kept)], images: [kept] }, ''); copyFileSync(join(CACHE, kept), join(OUT, half));
  }
  return { id: j.id, url: `assets/${j.id}.glb`, ...(skin && { skin: `assets/${skin}`, half: `assets/${half}`, spare: size(skin) - size(half) }), bytes: statSync(file).size + (skin ? size(skin) : 0), hash: sha(readFileSync(file)), ...(skin && { skinHash: print(skin), halfHash: print(half) }), nodes: r.listNodes().filter((n) => n.getMesh()).map((n) => n.getName()), materials: r.listMaterials().map((m) => m.getName()), animations: r.listAnimations().map((a) => a.getName()), ...meta };
}
const t0 = Date.now(), jobs = JOBS.filter((j) => !only || only.includes(j.id)), entries = {};
const prev = existsSync(join(OUT, 'manifest.json')) ? JSON.parse(readFileSync(join(OUT, 'manifest.json'), 'utf8')).assets : {};
const queue = [...jobs]; let failed = 0;
await Promise.all(Array.from({ length: Math.min(4, Math.max(1, cpus().length - 2)) }, async () => {
  for (let j; (j = queue.shift()); ) {
    const stamp = join(CACHE, j.id + '.key'), key = keyOf(j), hit = !force && existsSync(stamp) && made(j) && readFileSync(stamp, 'utf8') === key;
    try {
      if (!hit) { await blender(j); writeFileSync(stamp, key); }
      const e = (entries[j.id] = await finish(j));
      console.log(`${hit ? 'cached' : 'built '}  ${j.id.padEnd(9)} ${String(e.tris ?? '-').padStart(6)} tris  ${(e.bytes / 1024).toFixed(0).padStart(5)} KB  ${e.animations?.length ? e.animations.length + ' clips' : ''}`);
    } catch (e) { failed++; console.error('FAILED  ' + e.message); }
  }
}));
if (failed) process.exit(1);
const assets = Object.fromEntries(JOBS.map((j) => [j.id, entries[j.id] ?? prev[j.id]]).filter(([, v]) => v));
writeFileSync(join(OUT, 'manifest.json'), JSON.stringify({ version: 1, generator: 'scripts/build-assets.mjs', assets }, null, 1).replace(/\[[-\d.,\s]+\]/g, (m) => m.replace(/\s+/g, '')) + '\n'); // rows of numbers stay on one line
console.log(`manifest.json written, ${Object.keys(assets).length} assets, ${((Date.now() - t0) / 1000).toFixed(1)} s`);
