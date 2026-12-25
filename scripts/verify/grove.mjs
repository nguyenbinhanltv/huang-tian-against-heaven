// The way into the hidden valley: a hole in the air only the spirit can name, bamboo closing over the picture, and the valley behind it.
import { join } from 'node:path';
import { open, ready } from './browser.mjs';

/** A first climb, at the moment the first wave and its slips are behind the hero. */
const eve = () => {
  const { game: g, ui } = window.__HT__, d = g.director, T = (n) => { for (let i = 0; i < n; i++) g.tick(1 / 60); }; g.manual = true; cancelAnimationFrame(g.raf); g.input.clear();
  const go = (seed) => { g.startRun(seed); g.player.god = true; T(20); d.i = d.steps.findIndex((s) => s.at === 'dell'); d.t = 0; g.inFight = false; for (const f of g.foes) f.park(); g.foes.length = 0; g.hud.hush(); g.render(); const calls = g.renderer.info.render.calls; d.steps[d.i].enter(); return calls; };
  const mean = () => { g.render(); const gl = g.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4), m = [0, 0, 0], q = [0, 0, 0]; gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); const n = px.length / 4; for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) { m[c] += px[i + c] / n; q[c] += (px[i + c] * px[i + c]) / n; } return { m: m.map((x) => +x.toFixed(1)), dev: +Math.sqrt(Math.max(0, q[1] - m[1] * m[1])).toFixed(1) }; };
  /** Walk, or fly, straight at it. */
  const toward = (from) => { const q = g.grove.pos, x = q.x - from.x, z = q.z - from.z, l = Math.hypot(x, z) || 1; g.input.virtual = { x: x / l, y: -z / l }; };
  window.T = { g, ui, d, go, mean, toward, tick: T, until: (f, n) => { let i = 0; while (i < n && !f()) { T(1); i++; } return i; }, line: () => document.querySelector('.line.on')?.textContent ?? '', named: () => document.querySelector('.rift.on')?.textContent ?? '', far: () => +Math.hypot(g.grove.pos.x - g.player.pos.x, g.grove.pos.z - g.player.pos.z).toFixed(2) };
};
export async function grove({ browser, at, check, clean, shots }) {
  const j = JSON.stringify, page = async (query, run, o = {}) => { const s = await open(browser, at(`${query}&q=low`), { width: 960, height: 540, ...o }); await ready(s.page); await s.page.evaluate(() => window.__HT__.game.late); await s.page.evaluate(eve); const r = await run(s.page); await clean('grove', s); await s.ctx.close(); return r; };
  const [ghost, foot] = await Promise.all([
    page('seed=5&lang=en', async (p) => {
      const out = await p.evaluate(() => {
        const { g, go, tick, until, line, named, far, toward, mean } = window.T, out = {}, was = go(5), made = g.renderer.info.programs.length, edge = g.edge; tick(60); g.render(); out.lies = [g.grove.st, g.stage, far() > 2 && far() < 7, Math.hypot(g.grove.pos.x, g.grove.pos.z) < edge, +g.post.fade.toFixed(1)]; out.calls = [was, g.renderer.info.render.calls]; out.line = line(); out.body = [named(), g.post.rip.w > 0.5];
        g.input.virtual = { x: 0, y: 0 }; g.input.press('sense'); until(() => g.sense.st === 'out', 90); tick(20); out.spirit = named(); const box = document.querySelector('.rift p').getBoundingClientRect(); out.under = [Math.abs(box.left + box.width / 2 - g.post.rip.x * innerWidth) < 4, box.top > (1 - g.post.rip.y) * innerHeight + innerHeight * 0.06];
        out.flown = until(() => { toward(g.sense.pos); return g.grove.st === 'shut'; }, 300); g.input.virtual = { x: 0, y: 0 }; tick(30); g.render(); out.closing = [g.renderer.info.render.calls, named()]; out.made = 0; return out;
      });
      await p.screenshot({ path: join(shots, 'grove-closing.jpg'), type: 'jpeg', quality: 88 });
      return { ...out, ...(await p.evaluate(() => {
        const { g, tick, until, mean } = window.T, out = {}, made = g.renderer.info.programs.length; until(() => g.grove.closed, 90); out.full = mean(); out.there = until(() => g.stage === 'dell', 60); out.sense = g.sense.st; tick(3); const a = mean(); out.after = until(() => g.grove.st === 'off', 120); out.open = mean().dev > a.dev; g.render(); out.gone = [g.grove.mesh.visible, g.post.rip.w, +g.post.fade.toFixed(1), g.player.state]; out.late = g.renderer.info.programs.length - made; return out;
      })) };
    }),
    // On foot and by touch; somebody who stands still; a valley that has not come yet; and leaving in the middle of it.
    page('seed=5&lang=vi&touch=1', (p) => p.evaluate(() => {
      const { g, d, go, tick, until, line, toward, far } = window.T, out = {}; go(5); tick(60); out.line = line(); out.walked = until(() => { toward(g.player.pos); return g.grove.st === 'shut'; }, 400); g.input.virtual = { x: 0, y: 0 }; out.through = until(() => g.stage === 'dell', 120); out.stands = [+g.player.pos.x.toFixed(1), +g.player.pos.z.toFixed(1)];
      go(6); g.input.virtual = { x: 0, y: 0 }; const from = far(); out.waited = [from > 2, until(() => g.stage === 'dell', 1500)];
      go(7); g.lands.open.delete('dell'); g.grove.enter(); tick(240); out.held = [g.stage, g.grove.closed, line() !== '']; g.lands.open.add('dell'); out.then = until(() => g.stage === 'dell', 30);
      go(8); g.grove.enter(); tick(20); g.toMenu(); tick(5); out.left = [g.grove.st, g.grove.mesh.visible]; g.continueRun(); tick(30); out.second = [g.stage, g.grove.st]; return out;
    }), { width: 844, height: 390, touch: true }),
  ]);
  check('grove', 'after the first wave the air ripples a few steps away, with no black frame', j(ghost.lies) === '["wait","field",true,true,0]', j(ghost.lies)); check('grove', 'that costs not one draw', ghost.calls[1] <= ghost.calls[0] + 1 /* the leaves blown out of it */, j(ghost.calls)); check('grove', 'a line speaks of the leaves, in one language', /leaves/.test(ghost.line) && /Lá trúc/.test(foot.line), j([ghost.line, foot.line]));
  check('grove', 'the body sees the air swim but reads no name', ghost.body[0] === '' && ghost.body[1], j(ghost.body)); check('grove', 'the spirit reads it, right under the ring', ghost.spirit === 'Rippling Space' && ghost.under.every(Boolean), j([ghost.spirit, ghost.under]));
  check('grove', 'flown through, the leaves close, one draw for all of them', ghost.flown < 300 && ghost.closing[1] === '' && ghost.closing[0] <= ghost.calls[1] + 3, j([ghost.flown, ghost.closing]));
  const [r, g, b] = ghost.full.m; check('grove', 'until the whole picture is one leaf', Math.abs(r - 12) < 8 && Math.abs(g - 28) < 9 && Math.abs(b - 19) < 9 && ghost.full.dev < 8 /* [ref 177 s] 12, 28, 19 and as even */, j(ghost.full)); check('grove', 'and behind it lies the valley', ghost.there < 60 && ghost.sense === 'off' && ghost.after < 120 && ghost.open, j([ghost.there, ghost.sense, ghost.after, ghost.open]));
  check('grove', 'nothing of it is left, and nothing had to be built', j(ghost.gone) === '[false,0,0,"free"]' && ghost.late === 0, j([ghost.gone, ghost.late])); check('grove', 'the body can go that way too', foot.walked < 400 && foot.through < 120 && j(foot.stands) === '[1.1,5.4]', j([foot.walked, foot.through, foot.stands]));
  check('grove', 'whoever stands still is fetched', foot.waited[0] && foot.waited[1] < 1320, j(foot.waited)); check('grove', 'a valley that has not come yet is waited for behind the leaves', j(foot.held) === '["field",true,true]' && foot.then < 30, j([foot.held, foot.then])); check('grove', 'leaving in the middle takes the leaves away, and a second climb begins in the valley as before', j(foot.left) === '["off",false]' && j(foot.second) === '["dell","off"]', j([foot.left, foot.second]));
}
