#!/usr/bin/env node
// End-to-end check of the production build in headless Chromium with real WebGL. `pnpm verify` runs every part in parallel.
//   --only scenes,input,loop,skill,lifecycle,perf,dist   run some parts      --url <base>   test a running deployment instead of ./dist
import { createServer } from 'node:http';
import { createReadStream, existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, open, ready } from './browser.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..'), arg = (n) => { const i = process.argv.indexOf('--' + n); return i > 0 ? process.argv[i + 1] : undefined; };
const shots = join(root, 'artifacts/screenshots'); mkdirSync(shots, { recursive: true });
const results = [], notes = {}, t0 = Date.now();
const check = (part, name, ok, detail = '') => { results.push({ part, name, ok: !!ok, detail: String(detail) }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${part.padEnd(9)} ${name}${detail === '' ? '' : '  (' + detail + ')'}`); };
const clean = (part, s) => check(part, 'no console, page or request errors', s.problems.length === 0, s.problems.slice(0, 2).join(' | ').slice(0, 400));

let base = arg('url'), server;
if (!base) {
  if (!existsSync(join(root, 'dist/index.html'))) { console.error('dist/ is missing. Run `pnpm build` first.'); process.exit(2); }
  // A tiny static server on a free port, so several runs (or an open `pnpm preview`) never collide.
  const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.glb': 'model/gltf-binary', '.svg': 'image/svg+xml' }, dist = join(root, 'dist');
  server = createServer((q, r) => { const f = normalize(join(dist, decodeURIComponent(new URL(q.url, 'http://x').pathname))), file = f === dist || f === dist + '/' ? join(dist, 'index.html') : f; if (!file.startsWith(dist + '/') || !existsSync(file) || !statSync(file).isFile()) { r.writeHead(404).end(); return; } r.writeHead(200, { 'content-type': types[extname(file)] ?? 'application/octet-stream' }); createReadStream(file).pipe(r); });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok)); base = `http://127.0.0.1:${server.address().port}/`;
}
const at = (q) => base.replace(/\/?$/, '/') + (q ? '?' + q : '');
const browser = arg('only') === 'dist' ? null : await launch(); // the dist checks need no browser, so CI can run them

const parts = {
  // Staged, seeded moments. The first five are the ones the brief asks for.
  async scenes() {
    const want = { stance: (s) => s.foes === 2, parry: (s) => s.stats.parries === 1, chain: (s) => s.stats.chains === 1, tribulation: (s) => s.boltsLeft > 0 && s.boltsLeft < 26, boss: (s) => s.bossState === 'stalk', combo: (s) => s.state === 'attack', dash: (s) => s.state === 'dash', bladerain: (s) => s.stats.chains === 1, elite: (s) => s.foes === 1, tidal: (s) => s.bossState === 'tide' && s.bossPhase === 2, reveal: (s) => s.bossState === 'intro', breakthrough: (s) => s.state === 'rite' };
    const names = Object.keys(want);
    await Promise.all([0, 1].map(async () => { for (let n; (n = names.shift()); ) {
      const s = await open(browser, at('scene=' + n)); await ready(s.page); await s.page.waitForTimeout(450); await s.page.screenshot({ path: join(shots, n + '.png') });
      const r = await s.page.evaluate(() => { const g = window.__HT__.game, c = document.querySelector('canvas'), o = new OffscreenCanvas(64, 36), x = o.getContext('2d'); g.render(); x.drawImage(c, 0, 0, 64, 36); const d = x.getImageData(0, 0, 64, 36).data; let a = 0, b = 0; for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; a += l; b += l * l; } const N = d.length / 4; return { ...g.snapshot(), mean: a / N, dev: Math.sqrt(Math.max(0, b / N - (a / N) ** 2)) }; });
      check('scenes', n, want[n](r) && r.mean > 8 && r.mean < 215 && r.dev > 8 && !s.problems.length, `${r.calls} draws, ${(r.triangles / 1000).toFixed(0)}k tris, luma ${r.mean.toFixed(0)}±${r.dev.toFixed(0)}${s.problems.length ? ' ' + s.problems[0].slice(0, 200) : ''}`); await s.ctx.close(); } }));
  },
  // Real key and mouse events against the running game, from the menu button onward.
  async input() {
    const s = await open(browser, at('seed=5'), { width: 960, height: 540 }), p = s.page; await ready(p); const snap = () => p.evaluate(() => { const g = window.__HT__.game; return { ...g.snapshot(), x: g.player.pos.x, z: g.player.pos.z }; }), until = (f, ms = 6000) => p.waitForFunction(f, null, { timeout: ms }).then(() => true, () => false);
    await p.screenshot({ path: join(shots, 'menu.png') }); await p.getByRole('button', { name: 'Begin the climb' }).click(); check('input', 'menu button starts a run', await until(() => window.__HT__.ui.get().phase === 'run')); await p.evaluate(() => { const g = window.__HT__.game; g.player.god = true; g.player.charge = 2; });
    const a = await snap(); await p.keyboard.down('d'); await p.waitForTimeout(500); await p.keyboard.up('d'); const b = await snap(); check('input', 'D moves right', b.x - a.x > 0.8, `${(b.x - a.x).toFixed(2)} m`);
    await p.waitForTimeout(250); const seen = (st) => p.evaluate((st) => new Promise((r) => { const t = performance.now(), f = () => (window.__HT__.game.player.state === st ? r(true) : performance.now() - t > 2500 ? r(false) : requestAnimationFrame(f)); f(); }), st);
    const press = async (name, st, act) => { await until(() => window.__HT__.game.player.state === 'free'); const w = seen(st); await act(); check('input', name, await w); };
    await press('Space dashes', 'dash', () => p.keyboard.press('Space')); await press('K parries', 'parry', () => p.keyboard.press('k')); await press('left click attacks', 'attack', () => p.mouse.click(480, 200)); await press('right click parries', 'parry', () => p.mouse.click(480, 200, { button: 'right' }));
    await until(() => window.__HT__.game.player.state === 'free'); await p.evaluate(() => { window.__HT__.game.player.charge = 2; }); await p.keyboard.press('1'); await p.waitForTimeout(150); await p.keyboard.press('3'); check('input', '1 then 3 weave two nodes', await until(() => window.__HT__.game.player.woven.join() === 'talisman,thunder')); await p.keyboard.press('e'); check('input', 'E releases the chain', await until(() => window.__HT__.game.stats.chains > 0));
    await p.keyboard.press('Escape'); check('input', 'Esc pauses', await until(() => window.__HT__.ui.get().phase === 'paused')); const t1 = (await snap()).time; await p.waitForTimeout(300); check('input', 'time stops while paused', (await snap()).time === t1); await p.getByRole('button', { name: 'Resume' }).click(); check('input', 'Resume returns to play', await until(() => window.__HT__.ui.get().phase === 'run'));
    await p.keyboard.press('c'); check('input', 'C toggles free camera', await until(() => !!window.__HT__.game.rig.orbit)); await p.keyboard.press('c'); await p.keyboard.press('`'); check('input', '` shows the debug overlay', await until(() => /fps[\s\S]*draws/.test(document.querySelector('.dbg').textContent) && getComputedStyle(document.querySelector('.dbg')).display === 'block'));
    await p.evaluate(() => { const g = window.__HT__.game; g.player.gauge = g.player.gaugeMax; }); await p.keyboard.press('f'); check('input', 'F triggers the breakthrough tribulation', await until(() => window.__HT__.game.director.inTrial)); clean('input', s); await s.ctx.close();
  },
  // The whole roguelike loop, played by the bot through the normal input buffer.
  async loop() {
    await Promise.all([7, 99].map(async (seed) => { const s = await open(browser, at(`bot=1&q=low&seed=${seed}`), { width: 640, height: 360 }); await ready(s.page);
      const r = await s.page.evaluate(async () => { const g = window.__HT__.game, ui = window.__HT__.ui, log = [], see = new Set(); g.manual = true; const T = performance.now(); while (performance.now() - T < 40000) { const u = ui.get(); if (u.phase === 'draft') { see.add('draft'); await new Promise((r) => setTimeout(r, 70)); continue; } if (u.phase !== 'run') break; for (let i = 0; i < 20; i++) g.tick(1 / 60); g.render(); const n = g.snapshot(), k = `${n.wave}/${n.realm}`; if (log.at(-1) !== k) log.push(k); if (n.boltsLeft > 0) see.add('tribulation'); if (n.bossState === 'tide') see.add('tide'); if (n.bossPhase === 2) see.add('phase 2'); await new Promise((r) => setTimeout(r)); } const n = g.snapshot(); return { log, see: [...see], ...n, end: ui.get().phase, cards: ui.get().taken.length }; });
      check('loop', `seed ${seed} clears the run`, r.end === 'victory', `${r.end}, ${r.stats.time.toFixed(0)} s played, ${r.stats.kills} kills, ${r.stats.parries} parries, ${r.stats.chains} chains`); check('loop', `seed ${seed} sees every set-piece`, ['draft', 'tribulation', 'tide', 'phase 2'].every((x) => r.see.includes(x)) && r.realm === 'Nascent Soul' && r.cards >= 4, r.see.join(', ')); clean('loop', s); notes['loop' + seed] = r.log;
      if (seed === 7) { await s.page.screenshot({ path: join(shots, 'victory.png') }); await s.page.evaluate(() => { window.__HT__.game.manual = false; }); await s.page.getByRole('button', { name: /Climb higher/ }).click(); check('loop', 'the next cycle starts', await s.page.waitForFunction(() => window.__HT__.ui.get().phase === 'run' && window.__HT__.ui.get().cycle === 2, null, { timeout: 5000 }).then(() => true, () => false)); }
      await s.ctx.close(); }));
  },
  // The game must also be losable, and the death and draft screens must work.
  async skill() {
    const s = await open(browser, at('bot=1&q=low&seed=21'), { width: 960, height: 540 }); await ready(s.page); const r = await s.page.evaluate(async () => { const g = window.__HT__.game, ui = window.__HT__.ui; g.manual = true; g.bot.skill = 0; const T = performance.now(); while (performance.now() - T < 25000 && ui.get().phase !== 'dead') { if (ui.get().phase === 'draft') { await new Promise((r) => setTimeout(r, 70)); continue; } for (let i = 0; i < 20; i++) g.tick(1 / 60); } g.render(); return { end: ui.get().phase, hp: g.player.hp, t: g.stats.time }; });
    check('skill', 'a player who never defends dies', r.end === 'dead' && r.hp === 0, `${r.t.toFixed(0)} s`); await s.page.screenshot({ path: join(shots, 'death.png') }); await s.page.evaluate(() => { const g = window.__HT__.game; g.bot = null; g.manual = false; }); await s.page.getByRole('button', { name: 'Rise again' }).click(); check('skill', 'Rise again restarts at full health', await s.page.waitForFunction(() => window.__HT__.ui.get().phase === 'run' && window.__HT__.game.player.hp === 300, null, { timeout: 5000 }).then(() => true, () => false)); clean('skill', s); await s.ctx.close();
    const d = await open(browser, at('seed=3'), { width: 1280, height: 720 }); await ready(d.page); await d.page.evaluate(() => { const g = window.__HT__.game; g.startRun(3); g.player.god = true; for (let i = 0; i < 1500 && window.__HT__.ui.get().phase === 'run'; i++) { g.tick(1 / 60); for (const f of [...g.foes]) if (f.alive && f.st !== 'enter') f.takeHit({ dmg: 9999, dir: { x: 0, y: 0, z: 1, clone() { return this; } }, kind: 'melee' }); } }).catch((e) => check('skill', 'reach the first draft', false, e.message.split('\n')[0]));
    const cards = await d.page.locator('.card').count(); await d.page.waitForTimeout(300); await d.page.screenshot({ path: join(shots, 'draft.png') }); check('skill', 'the draft offers three cards', cards === 3, cards); if (cards) { await d.page.keyboard.press('Digit2'); check('skill', 'key 2 picks a card and play resumes', await d.page.waitForFunction(() => window.__HT__.ui.get().phase === 'run' && window.__HT__.ui.get().taken.length === 1, null, { timeout: 5000 }).then(() => true, () => false)); } clean('skill', d); await d.ctx.close();
  },
  // Restarting must not grow GPU memory, unmounting must free it, and React must stay idle during combat.
  async lifecycle() {
    const hook = () => { let n = 0; window.__commits = () => n; window.__REACT_DEVTOOLS_GLOBAL_HOOK__ = { supportsFiber: true, renderers: new Map(), inject: () => 1, onCommitFiberRoot: () => { n++; }, onCommitFiberUnmount() {}, onPostCommitFiberRoot() {}, checkDCE() {} }; };
    const ctx = await browser.newContext({ viewport: { width: 960, height: 540 } }), page = await ctx.newPage(), problems = []; await page.addInitScript(hook); page.on('console', (m) => m.type() === 'error' && problems.push(m.text())); page.on('pageerror', (e) => problems.push(e.message)); await page.goto(at('seed=11')); await ready(page);
    const boot = await page.evaluate(() => window.__commits()); const r = await page.evaluate(async () => { const g = window.__HT__.game; g.startRun(11); g.player.god = true; await new Promise((r) => setTimeout(r, 700)); const c0 = window.__commits(), f0 = g.time; let frames = 0; const end = performance.now() + 4000; await new Promise((done) => { const f = () => { frames++; g.input.press(frames % 40 === 0 ? 'dash' : 'attack'); if (performance.now() < end && window.__HT__.ui.get().phase === 'run') requestAnimationFrame(f); else done(); }; f(); }); return { commits: window.__commits() - c0, frames, played: g.time - f0 }; });
    check('lifecycle', 'zero React commits during combat frames', boot > 0 && r.commits === 0 && r.frames > 20, `${r.commits} commits over ${r.frames} frames, ${boot} at boot`);
    const mem = await page.evaluate(() => { const g = window.__HT__.game, out = []; g.manual = true;
      // Draw everything once, hidden and off-screen objects included, so first-time uploads (a pooled foe's first weapon trail, a new grass cell) cannot pass for a leak.
      const uploadAll = () => { const back = []; g.scene.traverse((o) => { back.push([o, o.frustumCulled, o.visible]); o.frustumCulled = false; o.visible = true; }); g.render(); for (const [o, f, v] of back) { o.frustumCulled = f; o.visible = v; } };
      for (let i = 0; i < 8; i++) { for (const n of ['chain', 'boss', 'tribulation']) { g.step(g.scene_(n)); if (i === 0) uploadAll(); } g.toMenu(); g.step(2); if (i === 0) uploadAll(); const m = g.snapshot(); out.push([m.geometries, m.textures, m.programs]); } return out; }), a = mem[1], z = mem.at(-1);
    check('lifecycle', 'GPU objects stay flat over repeated runs', z[0] <= a[0] && z[1] <= a[1] && z[2] <= a[2], `geometries/textures/programs ${a.join('/')} then ${z.join('/')}`); const left = await page.evaluate(() => { const m = window.__HT__.game.dispose(); return { g: m.geometries, t: m.textures }; }); // three.js keeps one shared BRDF lookup texture (DFG_LUT) for the life of the page; anything beyond it would be ours.
    check('lifecycle', 'dispose frees every geometry and texture', left.g === 0 && left.t <= 1, `${left.g} geometries, ${left.t} textures left; 1 is the three.js lookup table`); check('lifecycle', 'no console or page errors', !problems.length, problems.slice(0, 2).join(' | ').slice(0, 400)); await ctx.close();
  },
  async dist() {
    const files = []; const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else files.push(p); } }; walk(join(root, 'dist')); const rel = files.map((f) => f.slice(root.length + 6)); check('dist', 'no reference footage in the build', !rel.some((f) => /refs\/|huang-tian|\.mp4$|\.jpe?g$/i.test(f)), `${rel.length} files`); const man = JSON.parse(readFileSync(join(root, 'dist/assets/manifest.json'), 'utf8')); check('dist', 'every asset in the manifest ships', Object.values(man.assets).every((a) => rel.some((f) => f.endsWith((a.file ?? a.url ?? '').split('/').pop()))), Object.keys(man.assets).join(', ')); notes.distBytes = files.reduce((n, f) => n + statSync(f).size, 0);
  },
  // Runs alone, after the rest, so other tabs do not distort it. Reported, and only a very low rate fails.
  async perf() {
    const gl = await (async () => { const s = await open(browser, 'about:blank'); const v = await s.page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : String(!!g); }); await s.ctx.close(); return v; })(); notes.gpu = gl; const soft = /swiftshader|llvmpipe/i.test(gl);
    for (const [name, w, h] of [['1280x720', 1280, 720], ['1920x1080', 1920, 1080]]) { const s = await open(browser, at('bot=1&seed=21'), { width: w, height: h }); await ready(s.page);
      const r = await s.page.evaluate(() => new Promise((done) => { const g = window.__HT__.game, d = []; let l = performance.now(), calls = 0, tris = 0; const end = l + 9000, f = (t) => { d.push(t - l); l = t; const i = g.renderer.info.render; calls = Math.max(calls, i.calls); tris = Math.max(tris, i.triangles); if (t < end) requestAnimationFrame(f); else { d.splice(0, 30); d.sort((a, b) => a - b); const q = (p) => d[Math.floor((d.length - 1) * p)]; done({ fps: 1000 / (d.reduce((a, b) => a + b, 0) / d.length), p50: q(0.5), p95: q(0.95), p99: q(0.99), calls, tris, dpr: g.snapshot().dpr }); } }; requestAnimationFrame(f); }));
      notes['perf' + name] = r; check('perf', `${name} combat`, soft || r.fps > 40, `${r.fps.toFixed(0)} fps, p95 ${r.p95.toFixed(1)} ms, p99 ${r.p99.toFixed(1)} ms, up to ${r.calls} draws, ${(r.tris / 1e6).toFixed(2)}M tris, dpr ${r.dpr}`); clean('perf', s); await s.ctx.close(); }
  },
};
const only = arg('only')?.split(',') ?? Object.keys(parts), guard = (n) => parts[n]().catch((e) => check(n, 'part completed', false, e.message.split('\n')[0]));
if (arg('url')) only.splice(0, only.length, ...only.filter((n) => n !== 'dist'));
await Promise.all(only.filter((n) => n !== 'perf').map(guard)); if (only.includes('perf')) await guard('perf');
await browser?.close(); server?.close();
const failed = results.filter((r) => !r.ok); writeFileSync(join(root, 'artifacts/verify-report.json'), JSON.stringify({ when: new Date().toISOString(), base: arg('url') ?? 'dist', seconds: (Date.now() - t0) / 1000, passed: results.length - failed.length, failed: failed.length, notes, results }, null, 2));
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed in ${((Date.now() - t0) / 1000).toFixed(0)} s. Screenshots: artifacts/screenshots`); process.exit(failed.length ? 1 : 0);
