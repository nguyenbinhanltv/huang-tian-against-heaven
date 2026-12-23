#!/usr/bin/env node
// pnpm refs:ingest <path-to-mp4> [--id <youtubeId>] [--interval <seconds>] [--rescan]
// Extracts keyframes + contact sheets into refs/huang-tian/<id>/ (git-ignored) and merges docs/reference-manifest.json.
import { execFile, execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync, rmSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { promisify } from 'node:util';

const args = process.argv.slice(2), run = promisify(execFile);
const rescan = args.includes('--rescan'); if (rescan) args.splice(args.indexOf('--rescan'), 1);
const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const idArg = opt('--id'); const interval = Number(opt('--interval', 3));
const input = args[0] && resolve(args[0]);
const root = resolve(import.meta.dirname, '../..');
const manifestPath = join(root, 'docs/reference-manifest.json');
const EXPECTED = {
  'X-ExsgwHKQ8': 'https://www.youtube.com/watch?v=X-ExsgwHKQ8',
  '_aq-Wb1Dlec': 'https://www.youtube.com/watch?v=_aq-Wb1Dlec',
  'UeINBNgiOGY': 'https://www.youtube.com/watch?v=UeINBNgiOGY',
  'c3yhmKDMYcw': 'https://www.youtube.com/watch?v=c3yhmKDMYcw',
};
const manifest = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, 'utf8')) : { version: 1, sources: {} };
for (const [id, url] of Object.entries(EXPECTED)) {
  manifest.sources[id] ??= {
    url, status: 'missing',
    blocker: 'No local media file. The YouTube page is reachable, but it offers no direct download and no downloader is part of this toolchain. Save the video yourself, then run: pnpm refs:ingest <path-to-mp4> --id ' + id,
    shots: [],
  };
}
const save = () => { mkdirSync(join(root, 'docs'), { recursive: true }); writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n'); };
const allNotes = JSON.parse(readFileSync(join(import.meta.dirname, 'annotations.json'), 'utf8'));
for (const [id, n] of Object.entries(allNotes)) if (manifest.sources[id]?.status === 'ingested') Object.assign(manifest.sources[id], { title: n.title, summary: n.summary, measurements: n.measurements });
if (!input) { save(); console.log('No input given. Refreshed notes and placeholders in docs/reference-manifest.json.\nUsage: pnpm refs:ingest <path-to-mp4> [--id <youtubeId>]'); process.exit(0); }
if (!existsSync(input)) { console.error('File not found: ' + input); process.exit(1); }

const id = idArg ?? Object.keys(EXPECTED).find((k) => basename(input).includes(k)) ?? basename(input).replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '_').slice(0, 40);
const probe = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,width,height,r_frame_rate:format=duration', '-of', 'json', input], { encoding: 'utf8' }));
const v = probe.streams.find((s) => s.codec_type === 'video'); const duration = Number(probe.format.duration);
const out = join(root, 'refs/huang-tian', id);
// The whole film is read once. After that only the notes change, so the cuts and the sheets of the same file are kept.
const old = manifest.sources[id], size = statSync(input).size, known = !rescan && old?.status === 'ingested' && old.file === basename(input) && (old.bytes ?? size) === size && old.contactSheets?.secondsPerTile === interval && existsSync(join(out, 'sheets/sheet_01.jpg'));
rmSync(known ? join(out, 'frames') : out, { recursive: true, force: true }); mkdirSync(join(out, 'frames'), { recursive: true }); mkdirSync(join(out, 'sheets'), { recursive: true });
console.log(`Ingest ${id}: ${v.width}x${v.height}, ${duration.toFixed(1)} s${known ? ', cuts and contact sheets kept' : ''}`);

// One decode feeds both the cut detector and the contact sheets; 4K sources are slow to read twice.
const scan = known ? null : spawnSync('ffmpeg', ['-hide_banner', '-y', '-hwaccel', 'auto', '-i', input, '-filter_complex', `[0:v]scale=480:-2,split[a][b];[a]select='gt(scene,0.3)',showinfo[cuts];[b]fps=1/${interval},scale=400:-2,tile=4x6:padding=4[sheet]`, '-map', '[cuts]', '-f', 'null', '-', '-map', '[sheet]', '-q:v', '4', join(out, 'sheets/sheet_%02d.jpg')], { encoding: 'utf8', maxBuffer: 1 << 28 });
if (scan && scan.status !== 0) { console.error(scan.stderr.slice(-2000)); process.exit(1); }
const cuts = scan ? [...scan.stderr.matchAll(/pts_time:([\d.]+)/g)].map((m) => +Number(m[1]).toFixed(2)) : old.sceneCuts;

const hex = (c) => '#' + c.map((x) => Math.round(x).toString(16).padStart(2, '0')).join('');
async function palette(t, k = 6) { // k-means on a 48x27 thumbnail, HUD strip cropped away
  const { stdout: px } = await run('ffmpeg', ['-v', 'error', '-ss', String(t), '-i', input, '-frames:v', '1', '-vf', 'crop=iw:ih*0.78:0:ih*0.06,scale=48:27', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { encoding: 'buffer', maxBuffer: 1 << 24 });
  const pts = []; for (let i = 0; i < px.length; i += 3) pts.push([px[i], px[i + 1], px[i + 2]]);
  const lum = (p) => 0.2126 * p[0] + 0.7152 * p[1] + 0.0722 * p[2];
  const sorted = [...pts].sort((a, b) => lum(a) - lum(b));
  let c = Array.from({ length: k }, (_, i) => [...sorted[Math.floor(((i + 0.5) / k) * sorted.length)]]);
  let n;
  for (let it = 0; it < 14; it++) {
    const sum = c.map(() => [0, 0, 0]); n = c.map(() => 0);
    for (const p of pts) { let b = 0, bd = 1e9; c.forEach((q, j) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < bd) { bd = d; b = j; } }); n[b]++; for (let a = 0; a < 3; a++) sum[b][a] += p[a]; }
    c = c.map((q, j) => (n[j] ? sum[j].map((s) => s / n[j]) : q));
  }
  return { meanLuma: +(pts.reduce((s, p) => s + lum(p), 0) / pts.length / 255).toFixed(3), colors: c.map((q, j) => ({ hex: hex(q), share: +(n[j] / pts.length).toFixed(2) })).sort((a, b) => b.share - a.share) };
}
const notes = allNotes[id];
const shotDefs = notes?.shots ?? cuts.filter((t, i) => i === 0 || t - cuts[i - 1] > 1.5).slice(0, 24).map((t, i) => ({ id: `cut-${String(i + 1).padStart(2, '0')}`, t: +(t + 0.6).toFixed(2), beat: 'unannotated', camera: null, lighting: null, vfx: [], use: null }));
const todo = shotDefs.filter((s) => s.t <= duration), shots = [];
async function take(s, i) {
  const file = `frames/${s.id}.jpg`;
  await run('ffmpeg', ['-v', 'error', '-y', '-ss', String(s.t), '-i', input, '-frames:v', '1', '-vf', 'scale=1280:-2', '-q:v', '3', join(out, file)]);
  const tc = `${String(Math.floor(s.t / 60)).padStart(2, '0')}:${(s.t % 60).toFixed(2).padStart(5, '0')}`;
  shots[i] = { ...s, timecode: tc, frame: `refs/huang-tian/${id}/${file}`, palette: await palette(s.t) };
  process.stdout.write('.');
}
let next = 0; await Promise.all(Array.from({ length: 4 }, async () => { while (next < todo.length) { const i = next++; await take(todo[i], i); } }));
manifest.sources[id] = {
  url: EXPECTED[id] ?? null, status: 'ingested', title: notes?.title ?? null, file: basename(input), bytes: size,
  video: { width: v.width, height: v.height, fps: v.r_frame_rate, duration: +duration.toFixed(2) },
  summary: notes?.summary ?? null, measurements: notes?.measurements ?? null, sceneCuts: cuts,
  contactSheets: { dir: `refs/huang-tian/${id}/sheets`, secondsPerTile: interval, layout: '4x6, left to right' }, shots,
};
save();
writeFileSync(join(root, 'refs/huang-tian/index.json'), JSON.stringify(Object.entries(manifest.sources).flatMap(([src, m]) => m.shots.map((s) => ({ source: src, id: s.id, timecode: s.timecode, beat: s.beat, camera: s.camera, lighting: s.lighting, src: '/' + s.frame }))), null, 2));
console.log(`\nWrote ${shots.length} keyframes, contact sheets and docs/reference-manifest.json`);
