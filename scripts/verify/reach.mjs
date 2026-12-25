// The lit edge: whoever has it is the one the next cut finds. Every cut of every weapon is struck at somebody at every distance, then into a crowd from every side, and after a fight nobody may keep a light that is not his own.
import { open, ready } from './browser.mjs';

export async function reach({ browser, at, check, clean }) {
  await Promise.all([
    (async () => {
      const s = await open(browser, at('scene=stance&lang=en&q=low'), { width: 960, height: 540 }); await ready(s.page); const r = await s.page.evaluate(cuts);
      check('reach', 'the rule knows how far every cut of every weapon goes', r.cuts.length === 11 && r.cuts.every((c) => c.off <= 0.26 && c.lands > 3), r.cuts.map((c) => `${c.name} ${c.lands.toFixed(1)} m${c.off ? ` (off by ${c.off.toFixed(2)})` : ''}`).join(', '));
      check('reach', 'in a crowd one of them is lit, and the cut finds him', r.lit === r.tries && r.found === r.tries && r.one, `${r.found} of ${r.tries}; ${r.others} others stayed as they were`); check('reach', 'nobody is lit by himself, out of reach, or while the spirit is out, and the spirit gives back what it took', r.alone && r.far && r.spirit && r.back, JSON.stringify({ alone: r.alone, far: r.far, spirit: r.spirit, back: r.back })); clean('reach', s); await s.ctx.close();
    })(),
    (async () => {
      const s = await open(browser, at('bot=1&seed=14&lang=en&q=low'), { width: 960, height: 540 }); await ready(s.page); const r = await s.page.evaluate(fight); check('reach', 'after a fight everybody has his own light again', r.lit > 20 && !r.odd.length && r.left === 0, `${r.lit} times lit in ${r.secs.toFixed(0)} s, ${r.men} figures looked at${r.odd.length ? `, ${r.odd.slice(0, 3).join(' | ')}` : ''}`); clean('reach', s); await s.ctx.close();
    })(),
  ]);
}

/** Runs in the page. */
function cuts() {
  const g = window.__HT__.game, p = g.player, R = g.reach, out = { cuts: [], tries: 0, lit: 0, found: 0, others: 0, one: true }; g.manual = true; g.input.clear(); g.director.hold(); p.god = true; const rim = (f) => f.h.uniforms.uRim.value, clear = () => { for (const f of [...g.foes]) { f.park(); g.keep(f); } g.foes = []; g.shots.clear(); };
  const hold = (L) => { g.freeze = g.slowT = 0; for (const [f, x, z] of L) { f.alive = true; f.st = 'stun'; f.stunT = 9; f.fly = 0; f.air = false; f.vel.set(0, 0, 0); f.pos.set(x, 0, z); f.h.uniforms.uDissolve.value = 0; } }, man = (kind, x, z) => { const f = g.spawn(kind, x, z, 1); f.takeHit = () => { f.struckBy = true; }; return [f, x, z]; }, stand = (L, a) => { p.state = 'free'; p.place(0, 0, a); p.vel.set(0, 0, 0); p.aim.set(Math.sin(a) * 5, 0, Math.cos(a) * 5); hold(L); };
  const cut = (L) => { for (const [f] of L) f.struckBy = false; p.startAttack(); for (let i = 0; i < 160 && p.state === 'attack' && !p.struck; i++) { hold(L); g.tick(1 / 120); } };
  clear(); { const L = [man('spear', 0, -3)]; for (const arm of ['jian', 'cleaver', 'thorn']) { p.arm = arm; for (let c = 0; c < p.w.attacks.length; c++) { let lands = 0, says = 0; for (let d = 1.5; d < 8.6; d += 0.25) { L[0][2] = -d; stand(L, Math.PI); g.tick(1 / 120); stand(L, Math.PI); p.combo = c; p.comboT = 1; if (p.next()) says = d; cut(L); if (L[0][0].struckBy) lands = d; } out.cuts.push({ name: `${arm} ${c + 1}`, lands, off: Math.abs(lands - says) }); } } p.arm = 'jian'; }
  // Three round him, and he turns from one to the next.
  clear(); { const L = [man('spear', -2.4, -2), man('caster', 0.4, -3.2), man('captain', 2.8, 1)], own = L.map(([f]) => rim(f).w); for (let k = 0; k < 24; k++) { const a = (k / 24) * Math.PI * 2; for (let i = 0; i < 40; i++) { stand(L, a); p.combo = 0; g.tick(1 / 60); } const up = L.map(([f], i) => rim(f).w > own[i] * 3.5); out.tries++; if (R.who && up[L.findIndex(([f]) => f === R.who)]) out.lit++; if (up.filter(Boolean).length !== 1) out.one = false; out.others += up.filter((x) => !x).length; const who = R.who; stand(L, a); cut(L); if (who?.struckBy) out.found++; }
    // The spirit goes out while one of them is lit.
    for (let i = 0; i < 40; i++) { stand(L, 0); g.tick(1 / 60); } const lit = L.some(([f], i) => rim(f).w > own[i] * 2); g.sense.cool = 0; g.input.press('sense'); for (let i = 0; i < 30; i++) { hold(L); g.tick(1 / 60); } out.spirit = lit && g.sense.on && !R.who && L.every(([f], i) => Math.abs(rim(f).w - own[i]) < 1e-6); g.sense.mark(L[0][0]); const red = rim(L[0][0]).w; g.sense.cut(); g.syncHud(0, 'paused'); out.back = red > 2 && L.every(([f], i) => Math.abs(rim(f).w - own[i]) < 1e-6); for (const [f] of L) delete f.takeHit; }
  const quiet = (L) => { const own = L.map(([f]) => rim(f).w); let ever = false; for (let i = 0; i < 40; i++) { stand(L, Math.PI); g.tick(1 / 60); ever ||= !!R.who; } return !ever && L.every(([f], i) => rim(f).w === own[i]); }; for (let i = 0; i < 60; i++) { p.state = 'free'; g.tick(1 / 60); }
  clear(); out.alone = quiet([man('spear', 0, -3)]); clear(); out.far = quiet([man('spear', -1, -8.4), man('spear', 1, -8.4)]); return out;
}
/** Runs in the page: the bot plays, then everybody it met is looked at. */
async function fight() {
  const { game: g, ui } = window.__HT__, own = { spear: 0.55, caster: 0.55, captain: 0.55, elder: 0.55, beast: 0.22 }, r = { lit: 0, secs: 0, odd: [], men: 0, left: 0 }; g.manual = true; g.bot.skill = 0.7; g.startRun(14); let was = null; const T = performance.now();
  while (performance.now() - T < 20000) { const u = ui.get(); if (['draft', 'loot', 'talk'].includes(u.phase)) { await new Promise((ok) => setTimeout(ok, 60)); continue; } if (u.phase !== 'run') break; if (g.player.hp < g.player.maxHp * 0.4) g.player.hp = g.player.maxHp; for (let i = 0; i < 60; i++) { g.tick(1 / 60); r.secs += 1 / 60; if (g.reach.who && g.reach.who !== was) r.lit++; was = g.reach.who; } await new Promise((ok) => setTimeout(ok)); }
  const all = new Set([...g.foes, ...g.pool]); ui.set({ phase: 'paused' }); for (let i = 0; i < 90; i++) g.tick(1 / 60); r.left = g.reach.rims.size; for (const f of all) { r.men++; const w = f.h.uniforms.uRim.value.w; if (Math.abs(w - own[f.kind]) > 1e-6) r.odd.push(`${f.kind} has ${w.toFixed(2)} for ${own[f.kind]}`); } return r;
}
