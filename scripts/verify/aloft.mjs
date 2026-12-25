// What comes after the last blow: the pavilion, the planet over its railing, one line, and the last screen on top of a sky that goes on.
import { join } from 'node:path';
import { open, ready } from './browser.mjs';

/** Straight into the duel, and the lord of it gone. */
const win = () => {
  const { game: g, ui } = window.__HT__, d = g.director, T = (n) => { for (let i = 0; i < n; i++) g.tick(1 / 60); }; g.manual = true; cancelAnimationFrame(g.raf); g.input.clear();
  const go = (seed) => { g.startRun(seed); g.player.god = true; T(10); d.i = d.steps.length - 1; d.t = 0; d.steps[d.i].enter(); for (let i = 0; i < 900 && !g.inFight; i++) T(1); T(30); g.boss.park(); };
  window.T = { g, ui, tick: T, go, until: (f, n) => { let i = 0; while (i < n && !f()) { T(1); i++; } return i; }, line: () => document.querySelector('.line.on')?.textContent ?? '', eye: () => g.rig.cam.position.toArray().map((x) => +x.toFixed(2)) };
};
export async function aloft({ browser, at, check, clean, shots }) {
  const j = JSON.stringify, page = async (query, run, o = {}) => { const s = await open(browser, at(`${query}&q=low`), { width: 960, height: 540, ...o }); await ready(s.page); await s.page.evaluate(() => window.__HT__.game.late); await s.page.evaluate(win); const r = await run(s.page); await clean('aloft', s); await s.ctx.close(); return r; };
  const [whole, tap] = await Promise.all([
    page('seed=7&lang=en', async (p) => {
      const out = await p.evaluate(async () => {
        const { g, ui, tick, go, until, line, eye } = window.T, P = g.player, out = {}, had = g.arts.shards; go(7); const made = () => g.renderer.info.programs.length; g.render(); const before = made();
        out.dark = until(() => g.stage === 'pavilion', 300); out.fade = +g.post.fade.toFixed(2); const at0 = eye(); out.fov = +g.rig.cam.fov.toFixed(1); out.arm = P.h.weapon.visible; out.said = until(() => line() !== '', 200); out.line = line(); g.input.held.add('KeyW'); for (const a of ['attack', 'dash', 'parry', 'sense', 'swap', 'n1']) { g.input.press(a); tick(4); } window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyT' })); tick(6); g.input.held.clear(); out.clip = [P.state, P.h.clip, ui.get().phase, g.sense.st]; out.moved = +P.pos.length().toFixed(2); g.render(); out.calls = g.renderer.info.render.calls; out.tris = g.renderer.info.render.triangles; out.made = made() - before;
        const V = P.pos.clone(), at = (y) => { V.set(P.pos.x, y, P.pos.z).project(g.rig.cam); return [+(V.x * 0.5 + 0.5).toFixed(3), +(0.5 - V.y * 0.5).toFixed(3)]; }; P.h.bones.get('head').getWorldPosition(V); out.head = at(V.y + 0.2); out.end = until(() => ui.get().phase === 'victory', 900); out.still = eye().join() === at0.join(); out.earned = g.arts.shards - had; await new Promise((ok) => setTimeout(ok, 60)); out.hush = line(); return out;
      });
      out.live = await p.evaluate(() => { const { g, tick } = window.T, t = g.time; tick(30); return +(g.time - t).toFixed(2); }); await p.waitForTimeout(500); await p.evaluate(() => window.T.g.render()); await p.screenshot({ path: join(shots, 'aloft-won.jpg'), type: 'jpeg', quality: 88 });
      out.next = await p.evaluate(() => { const { g, ui, tick } = window.T; g.continueRun(); tick(20); return [ui.get().phase, g.stage, g.player.state, g.player.h.weapon.visible, +g.rig.cam.fov.toFixed(0), g.pavilion.group.visible]; }); return out;
    }),
    // A finger on bare glass, first too early and then in time; and a run whose pavilion never came.
    page('seed=7&lang=vi&touch=1', async (p) => {
      await p.evaluate(() => { const { g, tick, go, until } = window.T; go(7); until(() => g.stage === 'pavilion', 300); tick(60); }); const phase = () => p.evaluate(() => { window.T.tick(2); return window.T.ui.get().phase; }); await p.touchscreen.tap(700, 120); const early = await phase(); await p.evaluate(() => window.T.tick(100)); const waits = await phase(); await p.touchscreen.tap(700, 120); const then = await phase();
      const without = await p.evaluate(() => { const { g, ui, go, until } = window.T; g.toMenu(); g.lands.open.delete('pavilion'); go(9); const n = until(() => ui.get().phase === 'victory', 300); g.lands.open.add('pavilion'); return [n < 120, g.stage]; }); return { early, waits, then, without };
    }, { width: 844, height: 390, touch: true }),
  ]);
  const w = whole; check('aloft', 'after the last blow the frame goes dark, and opens on the pavilion', w.dark > 60 && w.dark < 190 && w.fade > 0.8 /* it is clearing again already */, j([w.dark, w.fade])); check('aloft', 'he sits, empty-handed, and no key moves him', j(w.clip) === '["rest","rest","run","off"]' && !w.arm && w.moved < 0.05, j([w.clip, w.arm, w.moved]));
  check('aloft', 'he sits where the trailer has him', Math.abs(w.head[0] - 0.70) < 0.03 && Math.abs(w.head[1] - 0.70) < 0.04, j(w.head)); check('aloft', 'the camera keeps still, with its own wide eye', w.still && w.fov === 44, j([w.still, w.fov])); check('aloft', 'he has one thing to say', w.said > 0 && /Heaven/.test(w.line), j([w.said, w.line]));
  check('aloft', 'nothing is built for it on the way', w.made === 0, w.made); check('aloft', 'it costs less than a fight', w.calls < 60 && w.tris < 330000, j([w.calls, w.tris])); check('aloft', 'then the last screen comes by itself, the line gone', w.end > 200 && w.end < 500 && w.hush === '', j([w.end, w.hush])); check('aloft', 'the shards are paid once', w.earned === 4, w.earned);
  check('aloft', 'the sky goes on behind the last screen', w.live > 0.4, w.live); check('aloft', 'and the next climb begins in the valley, on his feet, sword in hand', j(w.next) === '["run","dell","free",true,32,false]', j(w.next));
  check('aloft', 'a finger anywhere ends it, but not in the first moments', tap.early === 'run' && tap.waits === 'run' && tap.then === 'victory', j(tap)); check('aloft', 'without the pavilion the last screen comes at once', tap.without[0] && tap.without[1] === 'boss', j(tap.without));
}
