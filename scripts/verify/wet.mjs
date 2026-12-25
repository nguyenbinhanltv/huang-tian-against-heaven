// Rain on the ground: the storm of a tribulation wets the stone, it dries again in twenty seconds, and a dry place costs what it always did.
import { open, ready } from './browser.mjs';

export async function wet({ browser, at, check, clean }) {
  const j = JSON.stringify, s = await open(browser, at('scene=tribulation&lang=en&q=medium'), { width: 960, height: 540 }); await ready(s.page);
  const r = await s.page.evaluate(() => {
    const g = window.__HT__.game, p = g.player, T = g.tribulation, w = g.shared.uWet.value, out = {}, wait = (t) => { for (let i = 0; i < Math.round(t * 60); i++) { p.iframes = 1; g.tick(1 / 60); } }; g.manual = true; g.adapt = () => {};
    const gl = g.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4), shot = () => { g.render(); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px.slice(); };
    /** The lower half of the picture, where the ground is: how bright, how much of it shines, how many points differ from `a`. */
    const tell = (q, a) => { let sum = 0, n = 0, off = 0; for (let y = Math.round(H * 0.12); y < H * 0.5; y++) for (let x = Math.round(W * 0.05); x < W * 0.45; x++) { const i = (y * W + x) * 4, l = q[i] * 0.3 + q[i + 1] * 0.59 + q[i + 2] * 0.11; sum += l; n++; if (a && Math.abs(q[i] - a[i]) + Math.abs(q[i + 1] - a[i + 1]) + Math.abs(q[i + 2] - a[i + 2]) > 6) off++; } return [+(sum / n).toFixed(1), +(off / n).toFixed(3)]; };
    g.startRun(7); g.director.hold(); out.start = [w.x, w.y]; g.setStage('peak'); g.setMood('tribulation', 0); g.inFight = true; p.god = true; p.place(2, 4, Math.PI); g.rig.setShot('tribulation', 2, true); wait(1); out.calm = [w.x, w.y];
    T.start(30, () => {}); const L = []; let t = 0; while (T.active && t < 60) { wait(1); t++; L.push(+w.x.toFixed(2)); } out.rise = [t, L.filter((_, i) => i % 5 === 4)]; out.full = +w.x.toFixed(2); out.fall = +w.y.toFixed(2); out.grows = L.every((x, i) => !i || x >= L[i - 1] - 0.03);
    let d = 0; while (w.x > 0 && d < 40) { wait(0.5); d += 0.5; } out.dry = d; out.ends = [w.x, w.y];
    g.fx.clear(); g.post.kick?.(0, 0); g.manual = true; const time = (x, y) => { const L = []; for (let k = 0; k < 24; k++) { w.set(x, y); const a = performance.now(); g.render(); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); L.push(performance.now() - a); } L.sort((a, b) => a - b); return L[6]; }; time(1, 1);
    w.set(0, 0); const a = shot(), a2 = shot(); const draws = g.renderer.info.render.calls; w.set(1, 0); const b = shot(); w.set(1, 1); const c = shot(); out.draws = [draws, g.renderer.info.render.calls]; out.look = { again: tell(a2, a), dry: tell(a)[0], wet: tell(b, a), rings: tell(c, b) }; out.ms = [time(0, 0), time(1, 1), time(0, 0), time(1, 1)].map((x) => +x.toFixed(1));
    w.set(0.8, 0.5); g.startRun(9); out.anew = [w.x, w.y]; g.setStage('field'); out.programs = g.renderer.info.programs.length; return out;
  }); clean('wet', s); await s.ctx.close();
  check('wet', 'the ground is dry until a tribulation begins, and at the start of every climb', [...r.start, ...r.calm, ...r.anew].every((x) => x === 0), j([r.start, r.calm, r.anew]));
  check('wet', 'the storm wets it more and more', r.grows && r.full > 0.85, `after every five seconds ${j(r.rise[1])}, ${r.full} at the last strike`); check('wet', 'drops fall as thickly as the storm rains', r.fall > 0.5, `${r.fall}`); check('wet', 'it is dry again about twenty seconds after the storm', r.dry > 15 && r.dry < 26 && r.ends[0] === 0 && r.ends[1] === 0, `${r.dry} s`);
  const k = r.look; check('wet', 'wet stone is darker, but nothing that has to be read is lost', k.again[1] < 0.01 && k.wet[1] > 0.3 && k.wet[0] < k.dry * 0.97 && k.wet[0] > k.dry * 0.6, `brightness ${k.dry} dry, ${k.wet[0]} wet, ${Math.round(k.wet[1] * 100)}% of the ground changed`); check('wet', 'drops leave rings on it', k.rings[1] > 0.004, `${(k.rings[1] * 100).toFixed(1)}% of the ground moves`); check('wet', 'it costs no draw call', r.draws[0] === r.draws[1], j(r.draws));
  check('wet', 'and next to no time', Math.min(r.ms[1], r.ms[3]) - Math.min(r.ms[0], r.ms[2]) < 1.5, `a whole picture, dry and wet in turns: ${r.ms.join(', ')} ms`);
}
