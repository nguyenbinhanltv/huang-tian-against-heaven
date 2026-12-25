// The spearman's long thrust: when he takes it, how long he warns, whom it reaches, and how long he stands open after it.
import { join } from 'node:path';
import { open, ready } from './browser.mjs';

export async function lance({ browser, at, check, clean, shots }) {
  const j = JSON.stringify, near = (a, b, t) => Math.abs(a - b) <= t, s = await open(browser, at('scene=stance&lang=en'), { width: 960, height: 540 }); await ready(s.page);
  const r = await s.page.evaluate(() => {
    const g = window.__HT__.game, p = g.player, T = 1 / 120, out = {}, tick = (n = 1) => { for (let i = 0; i < n; i++) g.tick(T); }, wait = (t) => tick(Math.round(t / T)), N = p.pos.clone().set(0, 0, 1); g.manual = true; g.input.clear();
    /** One spearman at (0, 0) looking down the field, awake and in his turn, and the hero whole at (x, z). */
    const fresh = (x, z) => { g.startRun(7); g.director.hold(); g.inFight = true; p.realm = 1; p.hp = p.lag = p.maxHp; p.god = false; p.place(x, z, Math.PI); p.iframes = p.parryT = 0; const f = g.spawn('spear', 0, 0, 1); wait(1); p.place(x, z, Math.PI); p.hp = p.maxHp; f.pos.set(0, 0, 0); f.vel.set(0, 0, 0); f.yaw = f.lockYaw = f.h.root.rotation.y = 0; f.st = 'stalk'; f.cd = 9; f.lanceCd = 99; f.token = true; g.tokens = 1; return f; };
    /** He thrusts straight down the field, whatever the hero does, who is put at (x, z) a moment before it lands. */
    const thrust = (x, z, each = () => {}) => { const f = fresh(x, z), hp = p.hp; f.lance(); let t = 0; while (!f.struck && t < 2) { each(f, t); tick(); if (f.committed) f.yaw = f.lockYaw = 0; t += T; if (f.strikeAt - f.t < 0.05) { p.pos.set(x, 0, z); p.vel.set(0, 0, 0); } } return { f, t: +t.toFixed(3), lost: +(hp - p.hp).toFixed(1), z: f.pos.z }; };

    { const f = fresh(0, 5); p.hurt(f.dmg, f.pos, false); out.one = +(p.maxHp - p.hp).toFixed(1); }
    { const q = thrust(0, 5); out.ahead = [q.t, q.lost]; } { const q = thrust(0, 6.6); out.far = [q.lost, +(q.f.pos.z).toFixed(2)]; } out.beyond = thrust(0, 9).lost; out.beside = [thrust(0.45, 4).lost, thrust(0.95, 4).lost, thrust(-0.95, 4).lost]; out.behind = thrust(0, -1.2).lost;
    // He follows the hero until he has made up his mind; a walk aside from the star on is enough, and so is a step after he has settled.
    const walk = (from) => { const f = fresh(0, 5), hp = p.hp; f.lance(); g.input.clear(); while (!f.struck) { g.input.virtual = f.t >= from ? { x: 1, y: 0 } : null; tick(); } g.input.virtual = null; return [hp - p.hp, +p.pos.x.toFixed(2)]; }; out.walk = walk(0); out.late = walk(0.38); out.still = walk(9)[0] > 0;
    { const f = fresh(3.6, 3.6); f.lance(); wait(0.3); out.turns = +f.lockYaw.toFixed(2); const y = (wait(0.1), f.lockYaw); p.pos.set(-4, 0, 3); wait(0.12); out.settled = f.lockYaw === y; }
    // Turned aside he is thrown off his feet, however far away he stands; a dash goes through it.
    { const n = g.stats.parries, q = thrust(0, 5, () => { p.parryT = 0.1; }); out.parry = [g.stats.parries >= 1, q.lost, q.f.stunT > 1, q.f.st, n >= 0]; } { const q = thrust(0, 5, () => { p.iframes = 0.1; }); out.dash = q.lost; }
    // Afterwards: the light is soon gone, the man stays in his lunge, a blow then staggers him, and he gives up his turn.
    { const q = thrust(3, 4), f = q.f; tick(); out.light = g.fx.threads.count; p.god = true; f.lanceCd = f.cd = 99; const z = f.pos.z; wait(0.5); out.dark = g.fx.threads.count; wait(0.55); out.open = [f.st, f.committed, Math.abs(f.pos.z - z) < 1.2, g.tokens]; wait(0.75); out.done = [f.st, f.token]; }
    { const q = thrust(3, 4), f = q.f; wait(0.4); f.takeHit({ dmg: 5, dir: N.clone(), kind: 'melee' }); out.punished = f.st; }
    // Who may: a spearman, whether or not it is his turn, from three to seven metres away, one at a time, and never the others.
    const may = (kind, d, token = true) => { g.startRun(7); g.director.hold(); g.inFight = true; p.god = true; p.place(0, d, Math.PI); const f = g.spawn(kind, 0, 0, 1); wait(0.95); f.pos.set(0, 0, 0); f.st = 'stalk'; f.lanceCd = f.cd = 0; f.constructor.next = 0; f.bloodCd = 99; f.token = token; g.tokens = token ? 1 : 0; if (!token) g.maxTokens = 0; tick(); return !!f.long && f.st === 'wind'; }; out.may = [may('spear', 5), may('spear', 2.4), may('spear', 9), may('spear', 5, false), may('caster', 5), may('captain', 5)]; g.maxTokens = 2;
    { g.startRun(7); g.director.hold(); g.inFight = true; p.god = true; p.place(0, 5, Math.PI); const L = [-2, 0, 2].map((x) => g.spawn('spear', x, 0, 1)); wait(0.95); for (const f of L) { f.pos.setZ(0); f.st = 'stalk'; f.lanceCd = 0; f.cd = 99; f.token = true; } g.tokens = 3; L[0].constructor.next = 0; tick(); out.together = L.filter((f) => f.long).length; let t = 0; while (L.filter((f) => f.long).length < 2 && t < 6) { for (const f of L) if (f.st === 'stalk') f.pos.setZ(0); /* else they walk in too close for it */ tick(); t += T; } out.gap = +t.toFixed(2); }
    // What it costs to draw.
    { const q = thrust(3, 4); tick(2); g.fx.threads.mesh.visible = false; g.render(); const n = g.renderer.info.render.calls; g.fx.threads.mesh.visible = true; g.render(); out.calls = g.renderer.info.render.calls - n; void q; } g.toMenu(); return out;
  });
  check('lance', 'the star stands 0.57 s before the thrust', near(r.ahead[0], 0.57, 0.02), r.ahead[0]); check('lance', 'it costs a third more than a common thrust', near(r.ahead[1] / r.one, 1.35, 0.02), j([r.one, r.ahead[1]])); check('lance', 'it runs seven metres, a hand wider than a man, and only forward', r.far[0] === r.ahead[1] && r.beyond === 0 && r.beside[0] === r.ahead[1] && r.beside[1] === 0 && r.beside[2] === 0 && r.behind === 0, j([r.far, r.beyond, r.beside, r.behind]));
  check('lance', 'he aims at the hero, then holds his line', near(r.turns, 0.785, 0.15) && r.settled, j([r.turns, r.settled])); check('lance', 'walking on is enough to be clear of it, standing still is not', r.walk[0] === 0 && r.late[0] === 0 && r.still, j([r.walk, r.late, r.still])); check('lance', 'a parry throws him down from afar, a dash goes through', r.parry[0] && r.parry[1] === 0 && r.parry[2] && r.parry[3] === 'stun' && r.dash === 0, j([r.parry, r.dash]));
  check('lance', 'its light is gone in half a second, he stays in his lunge for more than one', r.light >= 12 && r.dark === 0 && j(r.open) === '["wind",false,true,1]' && r.done[0] === 'stalk' && !r.done[1], j([r.light, r.dark, r.open, r.done])); check('lance', 'and any blow staggers him there', r.punished === 'stun', r.punished);
  check('lance', 'only a spearman does it, in his turn or not, from three to seven metres', j(r.may) === '[true,false,false,true,false,false]', j(r.may)); check('lance', 'there are four seconds between two of them', r.together === 1 && near(r.gap, 4, 0.05), j([r.together, r.gap])); check('lance', 'the shaft, the loops and the ink are one draw', r.calls === 1, r.calls);
  await s.page.screenshot({ path: join(shots, 'lance-menu.jpg'), type: 'jpeg', quality: 88 }); clean('lance', s); await s.ctx.close();
}
