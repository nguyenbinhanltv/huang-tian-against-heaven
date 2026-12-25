// The images a chain of blows leaves behind: how many, of which weapon's colour, for how long, and what they cost.
import { open, ready } from './browser.mjs';

export async function echo({ browser, at, check, clean }) {
  const j = JSON.stringify, s = await open(browser, at('scene=stance&lang=en&q=low'), { width: 960, height: 540 }); await ready(s.page);
  const r = await s.page.evaluate(() => {
    const g = window.__HT__.game, p = g.player, G = p.ghosts, T = 1 / 120, out = { chain: {}, life: [], draws: 0, art: 0, riposte: 0 }; g.manual = true; const seen = () => G.group.children.filter((o) => o.visible).length; let n = 0; const spawn = G.spawn.bind(G); let hues = []; G.spawn = (...a) => { n++; hues.push(a[1].getHexString()); out.life.push(a[2]); spawn(...a); };
    const bare = () => { g.startRun(7); g.director.hold(); g.inFight = true; p.realm = 2; p.hp = p.maxHp; p.god = true; for (let i = 0; i < 20; i++) g.tick(T); g.input.clear(); p.place(0, 6, Math.PI); };
    for (const arm of ['jian', 'cleaver', 'thorn']) { bare(); if (p.arm !== arm) { p.swap(arm); for (let i = 0; i < 100; i++) g.tick(T); } const f = g.spawn('captain', 0, 3.6, 6); f.hp = f.max = 1e6; const per = []; hues = []; let last = null, most = 0; for (let i = 0; i < 700; i++) { f.stunT = 9; f.st = 'stun'; f.pos.set(0, 0, 3.8); g.freeze = g.slowT = 0; p.place(0, 6, Math.PI); if (p.state !== 'attack' || p.struck) g.input.press('attack'); const b = n; g.tick(T); if (p.state === 'attack' && !p.struck && p.t < T * 1.5) { per.push(0); last = p.atk; } if (n > b && per.length) per[per.length - 1] += n - b; most = Math.max(most, seen()); } g.input.clear(); out.chain[arm] = { per: per.slice(0, p.w.attacks.length), hue: [...new Set(hues)].length, most }; }
    { bare(); p.charge = 4; const b = n; g.input.press('art'); for (let i = 0; i < 200; i++) { g.freeze = g.slowT = 0; g.tick(T); } out.art = n - b; }
    { bare(); for (let i = 0; i < 100; i++) g.tick(T); const calls = () => { g.renderer.info.reset(); g.render(); return g.renderer.info.render.calls; }, off = calls(); for (let i = 0; i < 3; i++) spawn(p.h, p.hue, 5); G.update(0.001); out.draws = calls() - off; G.clear(); }
    out.life = [...new Set(out.life)]; return out;
  });
  clean('echo', s); await s.ctx.close();
  for (const [arm, c] of Object.entries(r.chain)) check('echo', `${arm}: none behind the first blow, one more behind each that follows, three at the most`, c.per.length > 1 && c.per.every((k, i) => k === Math.min(i, 3)) && c.hue === 1, j(c)); check('echo', 'never more than four in sight at once', Object.values(r.chain).every((c) => c.most <= 4), j(Object.values(r.chain).map((c) => c.most)));
  check('echo', 'three on the way into an art', r.art === 3, `${r.art}`); check('echo', 'they are gone in a quarter of a second', r.life.length === 1 && r.life[0] <= 0.26, j(r.life)); check('echo', 'one draw each', r.draws <= 3, `${r.draws}`);
}
