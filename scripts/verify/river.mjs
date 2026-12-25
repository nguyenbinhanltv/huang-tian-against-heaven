// The river of light that three swords in a row call down: which chains call it, whom it washes along and where to, what it leaves alone, and how it goes again.
import { join } from 'node:path';
import { open, ready } from './browser.mjs';

const stage = () => {
  const { game: g } = window.__HT__, p = g.player, R = g.river, tick = (n = 1) => { for (let i = 0; i < n; i++) g.tick(1 / 60); }, Vec = p.pos.constructor; g.manual = true; cancelAnimationFrame(g.raf); g.input.clear();
  /** A clean field: the hero in the middle, and foes who only stand there. */
  const fresh = (list, x = 0, z = 0) => { g.clearRun(); g.startRun(7); g.director.hold(); g.inFight = true; p.realm = 2; p.hp = p.lag = p.maxHp; p.god = false; p.iframes = 0; p.place(x, z, Math.PI); const L = list.map(([k, x, z]) => { const f = g.spawn(k, x, z, 1); f.hp = f.max = 1e5; return f; }); tick(60); for (const [i, f] of L.entries()) { f.stunT = 99; f.st = 'stun'; f.pos.set(list[i][1], 0, list[i][2]); } tick(); return L; };
  const weave = (chain) => { p.charge = 0; p.woven = []; for (const e of chain) { p.charge = 1; p.weave(e); } p.aim.set(0, 0, -5); g.input.press('release'); };
  window.T = { g, p, R, tick, Vec, fresh, weave };
};
export async function river({ browser, at, check, clean, shots }) {
  const j = JSON.stringify, s = await open(browser, at('scene=stance&lang=en&q=low'), { width: 960, height: 540 }); await ready(s.page); await s.page.evaluate(stage);
  const r = await s.page.evaluate(() => {
    const { g, p, R, tick, Vec, fresh, weave } = window.T, out = {}, B = 'blade', chains = { three: [B, B, B], four: [B, B, B, B], late: ['flame', B, B, B], then: [B, B, B, 'thunder'], two: [B, B], split: [B, B, 'flame', B], fire: ['flame', 'flame', 'flame'] };
    out.calls = {}; for (const k in chains) { fresh([['captain', 0, -5]]); weave(chains[k]); let n = 0, was = false, name = false; for (let i = 0; i < 160; i++) { tick(); if (R.on && !was) n++; was = R.on; name ||= document.querySelector('.toast strong')?.textContent === 'River of Swords'; } out.calls[k] = [n, name]; }
    // Once round: when it strikes, whom, and which way they go.
    let L = fresh([['spear', -4, -4], ['spear', 0, -5], ['spear', 4, -4], ['captain', 0, -8], ['spear', 0, 5], ['spear', 0, -14]]); const hp = L.map((f) => f.hp), when = L.map(() => 0), took = L.map(() => 0); R.call(new Vec(0, 0, -5), 1, -1); const poses = new Set(); let i = 0, calls = 0; while (R.on && i++ < 240) { tick(); poses.add(R.cue); L.forEach((f, k) => { if (!when[k] && f.hp < hp[k]) { when[k] = +R.t.toFixed(2); took[k] = Math.round(hp[k] - f.hp); } }); if (i === 40) { g.render(); const on = g.renderer.info.render.calls; g.fx.torrent.mesh.visible = false; g.render(); calls = on - g.renderer.info.render.calls; g.fx.torrent.mesh.visible = true; } }
    tick(40); out.when = when; out.took = L.map((f, k) => (when[k] ? took[k] : Math.round(hp[k] - f.hp)));
    // One at a time, for those who are thrown into each other stop there.
    out.went = [['spear', -3, -4], ['spear', 0, -5], ['spear', 3, -4], ['captain', 0, -5]].map((q) => { const [f] = fresh([q]); R.call(new Vec(0, 0, -5), 1, -1); for (let i = 0; i < 110; i++) tick(); return [+(f.pos.x - q[1]).toFixed(1), +(f.pos.z - q[2]).toFixed(1)]; }); out.over = i; out.poses = [...poses]; out.calls1 = calls; out.gone = !g.fx.torrent.mesh.visible;
    // It carries them towards the edge of the field, whichever side the hero stands on.
    out.out = [[4, 0], [-4, 0], [0, 4], [0, -4]].map(([x, z]) => { const [f] = fresh([['spear', x * 1.1 + (z ? 3 : 0), z * 1.1 + (x ? 3 : 0)]], x - (x ? 0 : 1.5), z - (z ? 0 : 1.5)); const was = Math.hypot(f.pos.x, f.pos.z); R.call(f.pos.clone(), 1); for (let i = 0; i < 90; i++) tick(); return +(Math.hypot(f.pos.x, f.pos.z) - was).toFixed(1); });
    // What flies through it is gone; what comes from behind him is not.
    const bolt = (z) => { fresh([['spear', 0, -9]]); R.call(new Vec(0, 0, -5), 1, 1); while (R.t < 0.7) tick(); const hp = p.hp; g.shots.fire({ kind: 'orb', from: new Vec(0, 1.1, z), dir: new Vec(0, 0, -z), speed: 14, dmg: 20, hostile: true }); for (let i = 0; i < 40; i++) tick(); return p.hp < hp; }; out.bolts = [bolt(-5), bolt(5)];
    fresh([]); R.call(new Vec(0, 0, -5), 1); tick(20); const mid = R.on; g.clearRun(); out.clear = [mid, R.on, g.fx.torrent.mesh.visible]; return out;
  });
  const c = r.calls; check('river', 'three swords in a row call it, once, wherever they stand in the chain, and it is named', ['three', 'four', 'late', 'then'].every((k) => j(c[k]) === '[1,true]'), j(c)); check('river', 'two do not, nor three with another between them, nor three flames', ['two', 'split', 'fire'].every((k) => j(c[k]) === '[0,false]'), j(c));
  check('river', 'it meets them one after another as it goes round', r.when[0] > 0.4 && r.when[0] < r.when[1] && r.when[1] < r.when[2] && r.when[2] < 1.06, j(r.when)); check('river', 'each of them once and equally hard, near or far', r.took.slice(0, 3).every((n) => n > 90 && Math.abs(n - r.took[0]) <= 2) && r.took[3] > 60, j(r.took)); check('river', 'whoever is behind him or out of reach is left alone', r.took[4] === 0 && r.took[5] === 0, j(r.took));
  check('river', 'soldiers are washed along the way it goes, a captain much less', r.went.slice(0, 3).every(([x, z]) => Math.hypot(x, z) > 1.4) && r.went[1][0] > 1.2 && Math.hypot(...r.went[3]) < Math.hypot(...r.went[1]) * 0.75, j(r.went)); check('river', 'it is over after a second and a half, and nothing of it is left', r.over / 60 > 1.45 && r.over / 60 < 1.85 && r.gone, j([r.over, r.gone])); check('river', 'he gathers it with both arms up, leads it with one palm, and is free again', j(r.poses) === '["up","push",""]', j(r.poses)); check('river', 'it is drawn in one call', r.calls1 === 1, j(r.calls1));
  check('river', 'it carries them away from the middle of the field', r.out.every((d) => d > 0.8), j(r.out)); check('river', 'a bolt that flies into it is gone, one from behind him is not', j(r.bolts) === '[false,true]', j(r.bolts)); check('river', 'a new game ends it', j(r.clear) === '[true,false,false]', j(r.clear));
  await s.page.evaluate(() => { const { g, R, tick, Vec, fresh } = window.T; fresh([['spear', 0, -5], ['captain', 3, -5]]); R.call(new Vec(0, 0, -5), 1, 1); tick(44); g.render(); }); await s.page.screenshot({ path: join(shots, 'river-round.jpg'), type: 'jpeg', quality: 88 });
  await clean('river', s); await s.ctx.close();
}
