// The serpent of fire that three flames in a row call: which chains call it, whom it bites and in what order, how often, whom it leaves alone, and how it ends.
import { join } from 'node:path';
import { open, ready } from './browser.mjs';

const stage = () => {
  const { game: g } = window.__HT__, p = g.player, S = g.serpent, tick = (n = 1, dt = 1 / 60) => { for (let i = 0; i < n; i++) g.tick(dt); }, Vec = p.pos.constructor; g.manual = true; cancelAnimationFrame(g.raf); g.input.clear();
  /** A clean field: the hero up front, and foes who stay as they are. */
  const fresh = (list) => { g.clearRun(); g.startRun(7); g.director.hold(); g.inFight = true; p.realm = 2; p.hp = p.lag = p.maxHp; p.god = true; p.place(0, 8, Math.PI); const L = list.map(([k, x, z]) => g.spawn(k, x, z, 1)); tick(60); for (const [i, f] of L.entries()) { f.hp = f.max = 1e5; f.stunT = 99; f.st = 'stun'; f.pos.set(list[i][1], 0, list[i][2]); } tick(); return L; };
  const weave = (chain) => { p.charge = 0; p.woven = []; for (const e of chain) { p.charge = 1; p.weave(e); } p.aim.set(0, 0, 0); g.input.press('release'); };
  /** Follows it from the call to its end: whom it bit, when, and for how much. */
  const follow = (L, { dt = 1 / 60, from = [0, 0, 0], each } = {}) => { const bites = []; let was = 0, i = 0, long = 0; S.call(new Vec(...from), 1, 1); while (S.on && i++ < 1200) { const hp = L.map((f) => f.hp); tick(1, dt); each?.(i); long = Math.max(long, g.fx.blaze.mesh.visible ? g.fx.blaze.mesh.material.uniforms.uLong.value : 0); if (S.bit > was) { was = S.bit; let k = -1, most = 0; L.forEach((f, q) => { const lost = hp[q] - f.hp; if (lost > most) { most = lost; k = q; } }); bites.push([k, +S.t.toFixed(2), Math.round(most)]); } } return { bites, over: +(i * dt).toFixed(2), long: +long.toFixed(1) }; };
  window.T = { g, p, S, tick, Vec, fresh, weave, follow };
};
export async function serpent({ browser, at, check, clean, shots }) {
  const j = JSON.stringify, s = await open(browser, at('scene=stance&lang=en&q=low'), { width: 960, height: 540 }); await ready(s.page); await s.page.evaluate(stage);
  const r = await s.page.evaluate(() => {
    const { g, p, S, tick, Vec, fresh, weave, follow } = window.T, out = {}, E = 'flame', chains = { two: [E, E, 'blade'], split: [E, E, 'thunder', E], three: [E, E, E], four: [E, E, E, E], then: ['talisman', E, E, E] };
    out.calls = {}; for (const k in chains) { fresh([['captain', 0, 0]]); weave(chains[k]); let n = 0, was = false, name = false; for (let i = 0; i < 160; i++) { tick(); if (S.on && !was) n++; was = S.on; name ||= document.querySelector('.toast strong')?.textContent === 'Serpent of Fire'; } out.calls[k] = [n, name]; }
    const row = [['spear', 0, 1], ['spear', 3, 0], ['captain', -3, -1], ['caster', 1, -3], ['spear', -1, -5], ['spear', 4, -4]];
    { const L = fresh(row); let calls = 0; const f = follow(L, { each: (i) => { if (i !== 40) return; g.render(); const on = g.renderer.info.render.calls; g.fx.blaze.mesh.visible = false; g.render(); calls = on - g.renderer.info.render.calls; g.fx.blaze.mesh.visible = true; } }); out.many = f; out.calls1 = calls; out.lit = L.map((q) => q.burnT > 0 || q.hp < 1e5 - 74); out.gone = !g.fx.blaze.mesh.visible; }
    out.alone = follow(fresh([['captain', 0, 0]])); { const L = fresh([['spear', 0, 0], ['spear', 0, -16]]); out.far = [follow(L).bites.map((b) => b[0]), L[1].hp === 1e5]; } out.none = follow(fresh([])); out.none.life = p.hp === p.maxHp;
    { const L = fresh([['spear', 0, 0], ['spear', 3, -2]]); L[0].hp = 1; const f = follow(L); out.kill = [L[0].alive, L[1].hp < 1e5, f.bites.length]; }
    out.rates = [30, 60, 144, 240].map((hz) => { const f = follow(fresh(row), { dt: 1 / hz }); return [hz, new Set(f.bites.map((b) => b[0])).size, f.bites.length, f.long]; });
    { fresh([['spear', 0, 0]]); S.call(new Vec(0, 0, 0), 1); tick(14); const mid = S.on; g.clearRun(); out.clear = [mid, S.on, g.fx.blaze.mesh.visible]; } return out;
  });
  const c = r.calls, m = r.many.bites; check('serpent', 'three flames in a row call it, once, wherever they stand in the chain, and it is named', ['three', 'four', 'then'].every((k) => j(c[k]) === '[1,true]'), j(c)); check('serpent', 'two do not, nor three with another between them', ['two', 'split'].every((k) => j(c[k]) === '[0,false]'), j(c));
  check('serpent', 'it goes from one to the next, and nobody is bitten twice while there is somebody new', new Set(m.slice(0, 6).map((b) => b[0])).size === 6 && m[0][0] === 0, j(m)); check('serpent', 'seven bites are all it has', m.length === 7, j(m)); check('serpent', 'a first bite is worth twice a second', m[0][2] > 60 && m[6]?.[2] < m[0][2] * 0.65, j(m)); check('serpent', 'whoever it bites burns', r.lit.every(Boolean), j(r.lit));
  check('serpent', 'one who is alone is bitten three times, and each time it flies past him and comes back', r.alone.bites.length === 3 && r.alone.bites.every((b, i, a) => !i || b[1] - a[i - 1][1] > 0.35), j(r.alone)); check('serpent', 'it does not go after anybody too far off', r.far[1] && r.far[0].every((k) => k === 0), j(r.far)); check('serpent', 'with nobody there it burns out by itself and does the hero no harm', !r.none.bites.length && r.none.over < 0.8 && r.none.life, j(r.none)); check('serpent', 'one who falls to it does not hold it up', !r.kill[0] && r.kill[1] && r.kill[2] >= 3, j(r.kill));
  check('serpent', 'it is over within four and a half seconds, and nothing of it is left', r.many.over < 4.5 && r.gone, j([r.many.over, r.gone])); check('serpent', 'on a screen of 30, 60, 144 or 240 Hz it is as long and finds as many', r.rates.every((q) => q[1] === 6 && q[2] >= 6 && Math.abs(q[3] - 9) < 0.5), j(r.rates)); check('serpent', 'smoke, gold and fibres are one call', r.calls1 === 1, j(r.calls1)); check('serpent', 'a new game ends it', j(r.clear) === '[true,false,false]', j(r.clear));
  await s.page.evaluate(() => { const { g, S, tick, Vec, fresh } = window.T; fresh([['spear', 2, 0], ['captain', -3, 1], ['caster', 0, -3]]); S.call(new Vec(0, 0, 1), 1, 1); tick(50); g.render(); }); await s.page.screenshot({ path: join(shots, 'serpent-flight.jpg'), type: 'jpeg', quality: 88 });
  await clean('serpent', s); await s.ctx.close();
}
