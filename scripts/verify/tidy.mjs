// What the script throws away in a frame the browser has to clear up, and everything stands still while it does. Counted and not timed, so a busy machine gives the same answer. Only Chromium tells.
import { open, ready } from './browser.mjs';

/** Kilobytes a frame may throw away in the thick of a fight, three.js included. Before they were counted it was 167, 125 and 124. */
const MOST = { drill: 85, tribulation: 85, boss: 85 }, FRAMES = 240;
export async function tidy({ browser, at, check, clean }) {
  if (browser.browserType().name() !== 'chromium') return check('tidy', 'only Chromium tells what is thrown away', true);
  const look = async (scene) => {
    const s = await open(browser, at(`scene=${scene}&lang=en&bot=1&q=high`), { width: 1280, height: 720 }); await ready(s.page); const c = await s.page.context().newCDPSession(s.page);
    await s.page.evaluate(async () => { const g = window.__HT__.game; await g.late; g.manual = true; cancelAnimationFrame(g.raf); for (let i = 0; i < 120; i++) { g.tick(1 / 60); if (i % 8 === 0) g.render(); } });
    await c.send('HeapProfiler.enable'); await c.send('HeapProfiler.startSampling', { samplingInterval: 2048, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true });
    await s.page.evaluate((n) => { const g = window.__HT__.game; for (let i = 0; i < n; i++) { g.tick(1 / 60); g.render(); } }, FRAMES); const { profile } = await c.send('HeapProfiler.stopSampling');
    const own = new Map(); let all = 0; const walk = (n) => { all += n.selfSize; const k = n.callFrame.functionName || '(anon)'; own.set(k, (own.get(k) ?? 0) + n.selfSize); n.children.forEach(walk); }; walk(profile.head); const kb = (n) => +(n / FRAMES / 1024).toFixed(1);
    // three.js looks up a material's program again whenever the last thing drawn with it was of another make: one man, then one stone.
    const anew = await s.page.evaluate(() => { const g = window.__HT__.game, n = new Map(); let M = null; g.scene.traverse((o) => { M ??= [o.material].flat()[0] ?? null; }); while (!Object.hasOwn(M, 'customProgramCacheKey') || !Object.hasOwn(M, 'onBeforeCompile')) M = Object.getPrototypeOf(M); const was = M.customProgramCacheKey; M.customProgramCacheKey = function () { n.set(this.type, (n.get(this.type) ?? 0) + 1); return was.call(this); }; for (let i = 0; i < 60; i++) { g.tick(1 / 60); g.render(); } M.customProgramCacheKey = was; return [...n].map(([k, v]) => [k, +(v / 60).toFixed(2)]); });
    await clean('tidy', s); await s.ctx.close(); return { all: kb(all), top: [...own].sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, n]) => `${k} ${kb(n)}`), anew };
  };
  for (const [n, r] of await Promise.all(Object.keys(MOST).map(async (n) => [n, await look(n)]))) {
    check('tidy', `${n}: a frame throws away ${MOST[n]} KB at most`, r.all > 5 && r.all <= MOST[n], `${r.all}: ${r.top.join(', ')}`);
    check('tidy', `${n}: no material is set up twice in a frame`, r.anew.reduce((a, [, k]) => a + k, 0) < 1, JSON.stringify(r.anew));
  }
}
