// The lens (`?lens=1`): it costs the game nothing, and what it paints on the ground is what the rules strike. Every kind of blow is struck at hundreds of places and both have to agree on each.
import { join } from 'node:path';
import { open, ready } from './browser.mjs';

export async function lens({ browser, at, check, clean, shots }) {
  let plain, drawn;
  await Promise.all([
    (async () => { // nobody asked for it
      const s = await open(browser, at('scene=stance&lang=en&q=high'), { width: 960, height: 540 }); await ready(s.page);
      const r = await s.page.evaluate(() => { const g = window.__HT__.game; g.render(); const i = g.snapshot(); return { files: performance.getEntriesByType('resource').filter((e) => /lens/.test(e.name)).length, sheets: document.querySelectorAll('canvas').length, i: [i.calls, i.triangles].join() }; }); await s.ctx.close();
      check('lens', 'is not even loaded unless asked for', !r.files && r.sheets === 1, JSON.stringify(r)); plain = r.i;
    })(),
    (async () => {
      const s = await open(browser, at('scene=stance&lang=en&q=high&lens=1'), { width: 960, height: 540 }); await ready(s.page);
      const r = await s.page.evaluate(() => { const g = window.__HT__.game, L = window.__HT__.lens; g.step(1, 0); const i = g.snapshot(), P = Object.values(L.passes), sum = (k) => P.reduce((n, p) => n + p[k], 0); return { i: [i.calls, i.triangles].join(), sum: [sum('draws'), sum('tris')].join(), each: Object.entries(L.passes).map(([k, p]) => `${k} ${p.draws}`).join(', '), parts: P.slice(1).every((p) => p.draws > 0) }; });
      drawn = r.i; check('lens', 'the passes add up to the whole frame', r.sum === r.i && r.parts, `${r.each}; ${r.sum} of ${r.i}`);
      const rules = await s.page.evaluate(strikes); for (const [n, x] of Object.entries(rules)) check('lens', n, !x.wrong.length && x.in >= 20 && x.out >= 20, `${x.in} struck, ${x.out} missed${x.wrong.length ? `, ${x.wrong.length} not as painted, first at ${x.wrong[0]}` : ''}`);
      const after = await s.page.evaluate(() => { const g = window.__HT__.game, L = window.__HT__.lens; L.dispose(); const own = [g, g.shades, ...g.post.composer.passes].filter((o) => Object.hasOwn(o, 'tick') || Object.hasOwn(o, 'render')).length, n = L.span.reduce((a, b) => a + b); g.step(3); return { own, sheets: document.querySelectorAll('canvas').length, quiet: n === L.span.reduce((a, b) => a + b) }; });
      check('lens', 'leaves the game as it found it', !after.own && after.sheets === 1 && after.quiet, JSON.stringify(after)); clean('lens', s); await s.ctx.close();
    })(),
    (async () => { // a real fight under it, and the picture
      const s = await open(browser, at('bot=1&seed=7&speed=2&lang=en&q=low&lens=1'), { width: 1280, height: 720 }); await ready(s.page); const seen = await s.page.evaluate(() => new Promise((done) => { const L = window.__HT__.lens, g = window.__HT__.game, kinds = new Set(), t0 = performance.now(), f = () => { for (const b of L.blows()) kinds.add((b.mine ? 'hero ' : 'foe ') + b.shape); if ((kinds.has('hero fan') && kinds.has('foe fan') && g.foes.length) || performance.now() - t0 > 40000) done([...kinds]); else requestAnimationFrame(f); }; f(); }));
      await s.page.screenshot({ path: join(shots, 'lens.jpg'), type: 'jpeg', quality: 88 }); const c = await s.page.evaluate(() => { const L = window.__HT__.lens, x = L.sheet.getContext('2d').getImageData(0, 0, L.sheet.width, L.sheet.height).data; let n = 0; for (let i = 3; i < x.length; i += 4) if (x[i]) n++; return { ink: n, through: getComputedStyle(L.sheet).pointerEvents, timer: L.card.some((v) => v > 0) }; });
      check('lens', 'paints a fight as it goes', seen.includes('hero fan') && seen.includes('foe fan') && c.ink > 5000 && c.through === 'none', `${seen.join(', ')}; ${c.timer ? 'the card tells its time' : 'no word from the card about its time'}`);
      const rest = await s.page.evaluate(async () => { const g = window.__HT__.game, L = window.__HT__.lens, nap = (ms) => new Promise((r) => setTimeout(r, ms)), drawn = () => g.renderer.info.render.frame; window.__HT__.ui.set({ phase: 'paused' }); for (let i = 0; i < 150 && !g.pace.resting; i++) await nap(100); await nap(200); const n = L.n, was = L.span.join(), d = drawn(); await nap(1000); return { rests: g.pace.resting, drawn: drawn() - d, kept: n === L.n && was === L.span.join() }; });
      check('lens', 'a paused picture leaves the graph as it was', rest.rests && rest.drawn > 0 && rest.kept, JSON.stringify(rest)); clean('lens', s); await s.ctx.close();
    })(),
  ]);
  check('lens', 'adds no draw to the ones it counts', plain === drawn, `${plain} without, ${drawn} with`);
}

/** Runs in the page. Each case sets a blow up a moment before it lands, with somebody at a place picked at random, asks the lens, then lets the rules strike. */
function strikes() {
  const g = window.__HT__.game, L = window.__HT__.lens, p = g.player, b = g.boss, out = {}; g.manual = true; g.input.clear(); let seed = 9, hit = 0; const rnd = (a, z) => { seed = (seed * 16807) % 2147483647; return a + ((z - a) * seed) / 2147483647; }, E = 0.001; p.hurt = () => { hit++; return 'none'; };
  const run = (name, far, set, strike, o = {}) => { const r = (out[name] = { in: 0, out: 0, wrong: [] }); for (let i = 0; i < (o.n ?? 320); i++) {
    const yaw = rnd(-3.1, 3.1), a = rnd(-3.14, 3.14), d = far * Math.sqrt(rnd(0, 1)), x = Math.sin(a) * d, z = Math.cos(a) * d, who = o.whom?.(); if (who) who.pos.set(x, 0, z); else p.pos.set(x, 0, z); p.vel.set(0, 0, 0); hit = 0; set(yaw, i);
    const sees = (q) => L.finds(q, (who ?? p).pos, who?.radius), all = L.blows().filter((q) => q.mine === !!who), told = all.some(sees), edge = o.rough && all.some((q) => { const was = sees(q); q.half += o.rough; const more = sees(q); q.half -= 2 * o.rough; return was !== more || was !== sees(q); }); strike(yaw, i); if (edge) continue; r[told ? 'in' : 'out']++; if (told !== hit > 0) r.wrong.push(`${x.toFixed(2)}, ${z.toFixed(2)} (${told ? 'painted' : 'not painted'})`);
  } };
  const hush = () => { for (const f of [...g.foes]) { f.park(); g.keep(f); } g.foes = []; g.shots.clear(); g.rifts.clear(); g.tribulation.pending = []; p.state = 'free'; b.park(); }, stand = (kind) => { hush(); const f = g.spawn(kind, 0, 0, 1); f.alive = true; return f; };
  // the host
  for (const [name, kind, move] of [['a thrust', 'spear', 'e_thrust'], ['a sweep', 'spear', 'e_sweep'], ["a captain's sweep", 'captain', 'e_sweep'], ["a captain's thrust", 'captain', 'e_thrust'], ['the long thrust', 'spear', 'lance'], ['a blow with the shield', 'bearer', 'e_bash'], ["a shieldbearer's thrust", 'bearer', 'e_thrust']]) { const f = stand(kind); run(name, move === 'lance' ? 7.6 : 5, (yaw) => { g.rifts.clear(); f.pos.set(0, 0, 0); f.vel.set(0, 0, 0); f.stunT = 0; if (move === 'lance') f.lance(); else f.begin(move, 1); f.t = f.strikeAt - E; f.lockYaw = f.yaw = yaw; }, () => f.update(2 * E), { n: move === 'lance' ? 700 : 320 }); }
  { const f = stand('beast'); for (const [name, move] of [["the beast's sweep", 'q_sweep'], ["the beast's slam", 'q_slam']]) run(name, 7, (yaw) => { f.pos.set(0, 0, 0); f.vel.set(0, 0, 0); f.begin(move); f.t = f.strikeAt - E; f.lock = f.yaw = yaw; }, () => f.update(2 * E), { n: 600 }); }
  // what comes from above, below and afar
  hush(); run('a strike from heaven', 5, (_, i) => { g.tribulation.pending = []; g.tribulation.call(rnd(-1, 1), rnd(-1, 1), i % 2 ? 2.9 : 1.7, 1, 1, i % 3 ? 'bolt' : 'sword'); g.tribulation.pending[0].t = 1 - E; }, () => g.tribulation.update(2 * E));
  hush(); { const w = g.shared.uWet.value; run('a strike into standing water', 5, (_, i) => { g.pools.clear(); g.pools.lay(rnd(-1, 1), rnd(-1, 1), i % 2 ? 2.2 : 1.5); w.x = 1; g.tribulation.pending = []; g.pools.update(E); const q = g.pools.list[0]; g.tribulation.call(q.x + rnd(-1, 1), q.z + 1.6, 1.7, 1, 1, 'bolt'); g.tribulation.pending[0].t = 1 - E; }, () => g.tribulation.update(2 * E)); g.pools.clear(); w.x = 0; }
  hush(); run('an orb', 1.4, () => { g.shots.clear(); g.shots.fire({ kind: 'orb', from: p.pos.clone().set(0, 1.1, 0), dir: p.pos.clone().set(0, 0, 1), speed: 0, dmg: 1, hostile: true }); }, () => g.shots.update(E));
  { const f = stand('captain'); run('a groove that bursts', 3.6, (yaw, i) => { g.rifts.clear(); g.rifts.lay(f, yaw, 2.6, 1.75, 1); const q = g.rifts.list[0], n = i % 6; q.n = n; q.told = 9; q.t = 1.5 + n * 0.12 - E; f.stunT = 0; }, () => { const q = g.rifts.list[0], n = q.n; for (; g.rifts.list.length && q.t < 1.5 + 5 * 0.12 + E; ) g.rifts.update(0.02); return n; }); }
  { const f = stand('caster'); run('a light out of the sky', 5, () => { g.pillars.clear(); g.pillars.call(f, 1); const c = g.pillars.list[0]; c.at.set(rnd(-1, 1), 0, rnd(-1, 1)); c.t = 0.75 - E; f.pos.set(9, 0, 0); }, () => g.pillars.update(2 * E)); g.pillars.clear(); }
  { const home = stand('caster'), f = g.spawn('spear', 3, 3, 1); f.alive = true; f.st = 'stalk'; f.takeHit = () => { hit++; }; home.takeHit = () => {}; run('the same light on its way home', 7, (yaw) => { g.pillars.clear(); home.pos.set(Math.sin(yaw) * 6, 0, Math.cos(yaw) * 6); g.pillars.turn({ by: home, at: home.pos.clone(), t: 0, dmg: 1, lit: true, dust: 0 }); g.pillars.way.at.set(0, 0, 0); }, () => { for (let k = 0; k < 400 && g.pillars.way; k++) g.pillars.update(1 / 240); }, { whom: () => f, rough: 0.07 }); g.pillars.clear(); }
  { const f = stand('spear'); f.st = 'stalk'; f.takeHit = () => { hit++; }; run('the light he borrowed', 5, () => { g.pillars.clear(); g.pillars.lent.call(null, p.pos.clone().set(rnd(-1, 1), 0, rnd(-1, 1)), 1); g.pillars.lent.list[0].t = 0.42 - E; }, () => g.pillars.update(2 * E), { whom: () => f }); g.pillars.clear(); }
  // the hero
  for (const arm of ['jian', 'cleaver', 'thorn']) { const f = stand('spear'); f.st = 'stalk'; f.takeHit = () => { hit++; }; p.arm = arm; p.combo = 0; const set = p.w.attacks; run(`the hero's ${arm}`, 5.5, (yaw, i) => { p.pos.set(0, 0, 0); p.yaw = yaw; p.atk = set[i % set.length]; p.state = 'attack'; p.struck = false; p.hitT = 0.1; p.t = 0.1 - E; }, () => p.strike(), { whom: () => f, n: 80 * set.length }); delete f.takeHit; } p.arm = 'jian';
  { const f = stand('spear'), was = g.mods.sweep; f.st = 'stalk'; f.takeHit = () => { hit++; }; g.mods.sweep = 1; run("the hero's dash", 3, () => { p.pos.set(0, 0, 0); p.state = 'dash'; p.swept.clear(); }, () => p.sweep(), { whom: () => f }); g.mods.sweep = was; delete f.takeHit; }
  // the duelist, on his own ground
  g.scene_('boss'); hush(); b.spawn(0, 0, 1); b.engage(); const pose = (st, yaw) => { b.pos.set(0, 0, 0); b.vel.set(0, 0, 0); b.from.set(0, 0, 0); b.to.set(0, 0, 0); b.dir.set(Math.sin(yaw), 0, Math.cos(yaw)); b.aim.copy(b.dir); b.st = st; b.yaw = yaw; b.struck = false; b.hitT = 1; b.t = 1 - E; };
  for (const k of [0, 1, 2]) run(`the duelist's cut ${k + 1}`, 5, (yaw) => { pose('combo', yaw); b.i = k; }, () => b.update(2 * E)); run('his glass step', 7, (yaw) => { pose('sever', yaw); b.i = 0; b.cuts = 1; }, () => b.update(2 * E)); run('his leap', 5, (yaw) => pose('slam', yaw), () => b.update(2 * E)); run('his shadow', 6, (yaw) => { pose('shade', yaw); b.goer = 0; b.moves = [true]; }, () => { b.update(2 * E); b.goer = -1; }); run('the great cut', 8, (yaw) => { pose('tide', yaw); b.tideN = 1; }, () => b.update(2 * E)); g.flood.calm();
  run('his charge', 15, (yaw) => { pose('charge', yaw); b.i = 0; b.t = 1; }, () => { for (let k = 0; k < 24 && b.st === 'charge'; k++) { b.st = 'charge'; b.update(1 / 60); } }, { rough: 0.35, n: 700 });
  hush(); delete p.hurt; return out;
}
