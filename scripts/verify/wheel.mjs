// The wheel of mist that three thunders in a row call: which chains call it, how it draws soldiers in and round, how often it strikes, whom it leaves alone, and how it ends.
import { join } from 'node:path';
import { open, ready } from './browser.mjs';

const stage = () => {
  const { game: g } = window.__HT__, p = g.player, W = g.wheel, tick = (n = 1) => { for (let i = 0; i < n; i++) g.tick(1 / 60); }, Vec = p.pos.constructor; g.manual = true; cancelAnimationFrame(g.raf); g.input.clear();
  /** A clean field: the hero up front, and foes who stay as they are. */
  const fresh = (list, awake = false) => { g.clearRun(); g.startRun(7); g.director.hold(); g.inFight = true; p.realm = 2; p.hp = p.lag = p.maxHp; p.god = true; p.place(0, 8, Math.PI); const L = list.map(([k, x, z]) => { const f = g.spawn(k, x, z, 1); f.hp = f.max = 1e5; return f; }); tick(60); for (const [i, f] of L.entries()) { f.stunT = awake ? 0 : 99; f.st = awake ? 'stalk' : 'stun'; f.pos.set(list[i][1], 0, list[i][2]); } tick(); return L; };
  const weave = (chain) => { p.charge = 0; p.woven = []; for (const e of chain) { p.charge = 1; p.weave(e); } p.aim.set(0, 0, 0); g.input.press('release'); }, far = (f) => Math.hypot(f.pos.x, f.pos.z);
  window.T = { g, p, W, tick, Vec, fresh, weave, far };
};
export async function wheel({ browser, at, check, clean, shots }) {
  const j = JSON.stringify, s = await open(browser, at('scene=stance&lang=en&q=low'), { width: 960, height: 540 }); await ready(s.page); await s.page.evaluate(stage);
  const r = await s.page.evaluate(() => {
    const { g, p, W, tick, Vec, fresh, weave, far } = window.T, out = {}, E = 'thunder', chains = { two: [E, E, 'blade'], split: [E, E, 'flame', E], three: [E, E, E], four: [E, E, E, E], then: ['talisman', E, E, E] };
    out.calls = {}; for (const k in chains) { fresh([['captain', 0, 0]]); weave(chains[k]); let n = 0, was = false, name = false; for (let i = 0; i < 160; i++) { tick(); if (W.on && !was) n++; was = W.on; name ||= document.querySelector('.toast strong')?.textContent === 'Wheel of Thunder'; } out.calls[k] = [n, name]; }
    // Its course: one soldier near the rim, a captain, one far outside.
    let [a, b, c] = fresh([['spear', 4, 0], ['captain', -4, 0], ['spear', 0, -9]]); const hp = [a, b, c].map((f) => f.hp), took = []; let turned = 0, ang = Math.atan2(a.pos.z, a.pos.x), i = 0, was = a.hp, calls = 0; W.call(new Vec(0, 0, 0), 1); while (W.on && i++ < 300) { tick(); const q = Math.atan2(a.pos.z, a.pos.x); turned += Math.atan2(Math.sin(q - ang), Math.cos(q - ang)); ang = q; if (a.hp < was) { took.push([+W.t.toFixed(2), Math.round(was - a.hp)]); was = a.hp; } if (W.t < W.last) out.near = [a, b, c].map((f) => +far(f).toFixed(1)); if (i === 50) { g.render(); const on = g.renderer.info.render.calls; g.fx.whirl.mesh.visible = false; g.render(); calls = on - g.renderer.info.render.calls; g.fx.whirl.mesh.visible = true; } }
    out.took = took; out.turned = +turned.toFixed(1); out.over = +(i / 60).toFixed(2); out.lost = [a, b, c].map((f, k) => Math.round(hp[k] - f.hp)); out.calls1 = calls; out.gone = !g.fx.whirl.mesh.visible;
    // Whoever is in it cannot strike; awake or not, he comes to the middle.
    { const [d] = fresh([['spear', 3.5, 0]], true); W.call(new Vec(0, 0, 0), 1); const seen = new Set(); while (W.on && W.t < W.last) { tick(); if (W.t > 0.5) seen.add(d.st); } out.bound = [[...seen].join(' '), +far(d).toFixed(1)]; }
    // The hero walks through it as he likes, and it does not hurt him.
    { fresh([]); p.god = false; p.place(0, 3, Math.PI); const life = p.hp; W.call(new Vec(0, 0, 0), 1); tick(60); out.hero = [+(p.pos.z).toFixed(1), p.hp === life]; }
    // At the edge of the field it stays on the ground there is.
    { fresh([]); W.call(new Vec(0, 0, -60), 1); out.edge = +Math.hypot(W.at.x, W.at.z).toFixed(1) <= g.edge; } fresh([]); W.call(new Vec(0, 0, 0), 1); tick(20); const mid = W.on; g.clearRun(); out.clear = [mid, W.on, g.fx.whirl.mesh.visible]; return out;
  });
  const c = r.calls; check('wheel', 'three thunders in a row call it, once, wherever they stand in the chain, and it is named', ['three', 'four', 'then'].every((k) => j(c[k]) === '[1,true]'), j(c)); check('wheel', 'two do not, nor three with another between them', ['two', 'split'].every((k) => j(c[k]) === '[0,false]'), j(c));
  check('wheel', 'a soldier goes round and in, a captain less, one outside not at all', r.near[0] < 1.8 && Math.abs(r.turned) > 1.5 && r.near[1] < 4 && r.near[1] > r.near[0] + 1 && Math.abs(r.near[2] - 9) < 0.3, j([r.near, r.turned])); check('wheel', 'it strikes five times, then once more and hardest', r.took.length === 6 && r.took[5][1] > r.took[0][1] * 2 && r.took[0][0] >= 0.4 && r.took.every((q, i) => !i || q[0] - r.took[i - 1][0] > 0.2), j(r.took)); check('wheel', 'whoever is outside is left alone', r.lost[2] === 0 && r.lost[1] > 0, j(r.lost));
  check('wheel', 'who is in it does not strike', r.bound[0] === 'stun' && r.bound[1] < 1.8, j(r.bound)); check('wheel', 'the hero stands in it unhurt and unmoved', r.hero[0] === 3 && r.hero[1], j(r.hero)); check('wheel', 'it is over after two and a half seconds, and nothing of it is left', Math.abs(r.over - 2.3) < 0.25 && r.gone, j([r.over, r.gone])); check('wheel', 'mist, sparks, threads and webs are one call', r.calls1 === 1, j(r.calls1)); check('wheel', 'it keeps to the ground of the field', r.edge, j(r.edge)); check('wheel', 'a new game ends it', j(r.clear) === '[true,false,false]', j(r.clear));
  await s.page.evaluate(() => { const { g, W, tick, Vec, fresh } = window.T; fresh([['spear', 2, 0], ['captain', -3, 1]]); W.call(new Vec(0, 0, 1), 1); tick(62); g.render(); }); await s.page.screenshot({ path: join(shots, 'wheel-round.jpg'), type: 'jpeg', quality: 88 });
  await clean('wheel', s); await s.ctx.close();
}
