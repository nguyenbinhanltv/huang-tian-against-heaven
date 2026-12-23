#!/usr/bin/env node
// Measures the game against the numbers in docs/reference-manifest.json and writes docs/parity.json.
//   node scripts/verify/parity.mjs [baseUrl]   (default http://127.0.0.1:5173/, i.e. `pnpm dev`)
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, open, ready } from './browser.mjs';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), base = process.argv[2] ?? 'http://127.0.0.1:5173/', M = JSON.parse(readFileSync(join(root, 'docs/reference-manifest.json'), 'utf8')), ref = M.sources['X-ExsgwHKQ8'].measurements, ref2 = M.sources.UeINBNgiOGY.measurements;
const b = await launch(), rows = [], add = (what, target, got, tol) => rows.push({ what, target, got: +(+got).toFixed(3), within: Math.abs(got - target) <= tol, tolerance: tol });
const body = () => { const g = window.__HT__.game, p = g.player, v = p.pos.clone(), y = (h) => { v.copy(p.pos); v.y += h; v.project(g.rig.cam); return 0.5 - v.y / 2; }; const top = y(1.95), feet = y(0); return { h: feet - top, y: (feet + top) / 2 }; };
const one = async (scene, fn, arg) => { const s = await open(b, `${base}?scene=${scene}`); await ready(s.page); await s.page.waitForTimeout(500); await s.page.screenshot({ path: join(root, 'artifacts/screenshots', scene + '.png') }); const r = await s.page.evaluate(fn, arg); await s.ctx.close(); return r; };
const [stance, boss, trib, hit, parry, tidal, , pace, sever, sunder, blood] = await Promise.all([one('stance', body), one('boss', body),
  one('tribulation', () => { const g = window.__HT__.game, t = g.time; g.tribulation.left = 90; for (let i = 0; i < 1200; i++) g.tick(1 / 60); return (90 - g.tribulation.left) / (g.time - t); /* 20 s: strikes are randomly spaced */ }),
  one('combo', () => { const g = window.__HT__.game, s = g.fx.streaks.s; let n = 0; g.input.clear(); const q = s.filter((x) => x.on && x.kind === 0).sort((x, y) => y.len - x.len)[0]; return q ? q.life : 0; }),
  one('parry', () => { const g = window.__HT__.game; return 0.85 / g.post.smearRate; }), one('tidal', body), one('reveal', () => 0),
  one('elite', () => { // glint-to-contact and how long poses hold on a parry, in real time
    const g = window.__HT__.game, f = g.foes[0], dt = 1 / 240, tick = (n = 1) => { for (let i = 0; i < n; i++) g.tick(dt); }; g.fx.streaks.clear(); f.begin('e_sweep', 0.95); let lead = 0, hold = 0;
    for (let i = 0; i < 480 && !f.struck; i++) { tick(); if (lead || g.fx.streaks.s.some((x) => x.on && x.kind === 1)) lead += dt; }
    tick(120); g.player.onParry(f.pos.clone().sub(g.player.pos).setY(0).normalize(), f); for (let i = 0; i < 240; i++) { const t = g.time; tick(); if (g.time - t > dt * 0.1) break; hold += dt; } return { lead, hold }; }),
  one('sever', () => { // fan of light to contact, seen from the hero's side
    const g = window.__HT__.game, b = g.boss, dt = 1 / 240, fan = g.fx.fan.bind(g.fx); let t = 0, at = -1; g.fx.fan = (p) => { at = t; fan(p); }; b.sever(1); while (t < 3 && !b.struck) { g.tick(dt); t += dt; } return t - at; }),
  one('boss', () => { // first dimming of the great cut to contact
    const g = window.__HT__.game, b = g.boss, dt = 1 / 240; let t = 0, at = -1; g.player.god = true; b.phase = 2; b.tide(); while (t < 8 && !b.struck) { b.update(dt); t += dt; if (at < 0 && g.post.dim > 0) at = t; } return t - at; }),
  one('elite', () => { // first needle to glaive contact
    const g = window.__HT__.game, f = g.foes[0], dt = 1 / 240; let t = 0; f.bloodArt(); f.struck = false; while (t < 4 && !(f.st === 'wind' && f.struck)) { g.tick(dt); t += dt; } return t; })]);
await b.close();
add('Field: player height, share of frame', ref.playerHeightFrac.field, stance.h, 0.02); add('Boss: player height, share of frame', ref.playerHeightFrac.boss, boss.h, 0.015); add('Field: player centre, from top', ref.playerScreenY, stance.y, 0.06); add('Boss: player centre, from top', ref.playerScreenY, boss.y, 0.08);
add('Tribulation bolts per second', ref.tribulation.boltsPerSecond, trib, 0.5); add('Finisher streak, seconds', ref.hitStreakSeconds, hit, 0.08); add('Parry smear, seconds', ref.burstSmearSeconds, parry, 0.05);
add('Needles to blood thrust, seconds', ref.bloodArtSeconds, blood, 0.12); add('Boss fan of light to contact, seconds', ref.bossFanSeconds, sever, 0.04); add('Great cut: red lightning to contact, seconds', ref.bossSunderSeconds, sunder, 0.08); add('Great cut: player height, share of frame', ref.playerHeightFrac.tidal, tidal.h, 0.012); add('Great cut: player centre, from top', 0.66, tidal.y, 0.04); add('Blade glint to contact, seconds', ref2.tellLeadSeconds, pace.lead, 0.04); add('Parry hold, seconds', ref2.parryHoldSeconds, pace.hold, 0.03);
// Palette: mean lightness and saturation of matching frames, on 0-1 scales.
const mean = (f) => { const d = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-vf', 'scale=64:36:flags=area', '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-']); let r = 0, g = 0, l = 0, B = 0, s = 0; const N = d.length / 3; for (let i = 0; i < d.length; i += 3) { const [x, y, z] = [d[i], d[i + 1], d[i + 2]], hi = Math.max(x, y, z), lo = Math.min(x, y, z); r += x; g += y; B += z; l += (0.2126 * x + 0.7152 * y + 0.0722 * z) / 255; s += hi ? (hi - lo) / hi : 0; } return { luma: +(l / N).toFixed(3), sat: +(s / N).toFixed(3), rgb: [r, g, B].map((v) => Math.round(v / N)) }; };
const pairs = [['field-stance', 'stance'], ['boss-duel', 'boss'], ['tribulation-start', 'tribulation'], ['boss-reveal', 'reveal'], ['counter-smear', 'parry'], ['boss-wave', 'tidal'], ['hit-streak', 'combo']], palette = [];
for (const [r, s] of pairs) { const a = join(root, 'refs/huang-tian/X-ExsgwHKQ8/frames', r + '.jpg'), c = join(root, 'artifacts/screenshots', s + '.png'); if (existsSync(a) && existsSync(c)) palette.push({ trailer: r, scene: s, ref: mean(a), game: mean(c) }); }
for (const r of rows) console.log(`${r.within ? 'OK  ' : 'OFF '} ${r.what.padEnd(40)} trailer ${r.target}   game ${r.got}`); for (const p of palette) console.log(`     ${p.scene.padEnd(12)} luma ${p.ref.luma} -> ${p.game.luma}   sat ${p.ref.sat} -> ${p.game.sat}   rgb ${p.ref.rgb} -> ${p.game.rgb}`);
writeFileSync(join(root, 'docs/parity.json'), JSON.stringify({ when: new Date().toISOString(), measurements: rows, palette }, null, 2));
