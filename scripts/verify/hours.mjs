// The meadow at another hour: which fight is held in which light, that everybody can still be told from the ground, and that it costs nothing.
import { open, ready } from './browser.mjs';

export async function hours({ browser, at, check, clean }) {
  const j = JSON.stringify, s = await open(browser, at('scene=stance&lang=en'), { width: 960, height: 540 }); await ready(s.page); await s.page.waitForFunction(() => window.__HT__.game.lands.open.has('dell'), null, { timeout: 60000 });
  const r = await s.page.evaluate(() => {
    const g = window.__HT__.game, p = g.player, D = g.director, out = { when: [] }; g.manual = true; p.god = true;
    const name = () => g.hour;
    for (const c of [1, 2, 3, 4]) { g.startRun(7); D.begin(c); for (const st of D.steps) if (st.mood) { st.enter(); out.when.push([c, window.__HT__.ui.get().wave, name(), g.stage]); g.clearRun(); } }
    // after a breakthrough the hero is set down in the light of the fight that comes next
    { g.startRun(7); D.begin(2); const i = D.steps.findIndex((q) => q.at === 'field'); D.i = i; D.settle('field', D.steps[i].mood); out.back = [name(), +g.mood.sunI.toFixed(2)]; }
    /** How far a figure stands out from the ground it covers: the same picture with and without him, compared where he is. */
    const gl = g.renderer.getContext(), W = g.renderer.domElement.width, H = g.renderer.domElement.height, grab = () => { g.render(); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
    const look = (mood) => { g.startRun(7); D.hold(); g.setStage('field'); g.setMood(mood, 0); p.place(0, 6); const L = [['spear', -2.4, 3.2], ['caster', 3.4, 3.8], ['captain', 0.6, 1.6]].map(([k, x, z]) => { const f = g.spawn(k, x, z, 1); return { f, x, z }; }); for (let i = 0; i < 90; i++) { for (const { f, x, z } of L) { f.pos.set(x, 0, z); f.vel.set(0, 0, 0); if (f.st !== 'enter') { f.st = 'stun'; f.stunT = 9; } } g.tick(1 / 60); } const seen = {}; let calls = 0; g.render(); calls = g.renderer.info.render.calls; const all = grab(); for (const q of [{ f: { h: p.h, kind: 'hero' } }, ...L]) { q.f.h.root.visible = false; const bare = grab(); q.f.h.root.visible = true; let n = 0, d = 0; for (let i = 0; i < all.length; i += 4) { const e = Math.abs(all[i] - bare[i]) + Math.abs(all[i + 1] - bare[i + 1]) + Math.abs(all[i + 2] - bare[i + 2]); if (e > 36) { n++; d += e / 3; } } seen[q.f.kind] = [n, +(d / Math.max(1, n)).toFixed(1)]; } let light = 0; for (let i = 0; i < all.length; i += 4) light += (all[i] + all[i + 1] + all[i + 2]) / 3; return { seen, calls, light: +(light / (all.length / 4)).toFixed(1) }; };
    out.looks = Object.fromEntries(['field', 'fieldDusk', 'fieldNight'].map((m) => [m, look(m)])); return out;
  });
  const w = r.when; check('hours', 'the banners come at dusk, and every second climb finds the meadow at night', w.length > 6 && w.every(([c, id, m, st]) => (st !== 'field' ? m === 'dell' : m === (c % 2 === 0 ? 'fieldNight' : id === 'banners' ? 'fieldDusk' : 'field'))), j(w)); check('hours', 'after a breakthrough he is set down in the light of what comes next', r.back[0] === 'fieldNight', j(r.back));
  const day = r.looks.field; for (const m of ['fieldDusk', 'fieldNight']) { const x = r.looks[m]; check('hours', `${m}: whoever stands there is as easy to make out as by day`, Object.entries(x.seen).every(([k, [n, d]]) => n > 150 && n * d >= day.seen[k][0] * day.seen[k][1] * 0.75), `${j(x.seen)} by day ${j(day.seen)}`); check('hours', `${m}: not a draw more than by day`, x.calls <= day.calls, `${x.calls} and ${day.calls}`); } check('hours', 'the three differ in brightness', day.light > r.looks.fieldNight.light && Math.abs(day.light - r.looks.fieldNight.light) > 4, j(Object.values(r.looks).map((x) => x.light)));
  clean('hours', s); await s.ctx.close();
}
