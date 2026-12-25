// How much of a blow the picture passes on: where the three levels start, how they are changed and kept, and what they do to the camera, the light and the clock.
import { ready } from './browser.mjs';

export async function comfort({ browser, at, check, clean }) {
  const j = JSON.stringify, KEY = 'against-heaven.comfort', visit = async (o = {}, kept, query = 'seed=5&lang=en&q=low') => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...o }), page = await ctx.newPage(), problems = []; if (kept !== undefined) await page.addInitScript(([k, v]) => { if (!sessionStorage.getItem('put')) { localStorage.setItem(k, v); sessionStorage.setItem('put', '1'); } }, [KEY, kept]); page.on('console', (m) => m.type() === 'error' && problems.push(m.text())); page.on('pageerror', (e) => problems.push(e.message)); await page.goto(at(query)); await ready(page); return { ctx, page, problems }; };
  const says = (p) => p.evaluate(() => [...document.querySelectorAll('.settings .feel')].map((e) => e.textContent).join(', ')), pause = (p) => p.evaluate(() => { const { game: g, ui } = window.__HT__; if (ui.get().phase === 'menu') g.startRun(5); ui.set({ phase: 'paused' }); }), full = 'Shake full, Flashes full, Slow motion full';
  await Promise.all([
    (async () => {
      const s = await visit(), p = s.page, one = p.locator('.settings .feel'), seen = [await says(p)]; for (let i = 0; i < 3; i++) { await one.click(); seen.push(await says(p)); } check('comfort', 'one button in the menu for all three, from full to low to off and back', seen.join() === 'Effects full,Effects low,Effects off,Effects full', seen.join(' > '));
      await pause(p); await p.waitForSelector('.panel .feel'); const start = await says(p); await p.getByRole('button', { name: 'Shake' }).click(); await p.getByRole('button', { name: 'Slow motion' }).click(); await p.getByRole('button', { name: 'Slow motion' }).click(); const after = await says(p); check('comfort', 'each by itself in the pause panel', start === full && after === 'Shake low, Flashes full, Slow motion off', `${start} > ${after}`);
      await p.reload(); await ready(p); const menu = await says(p); await pause(p); await p.waitForSelector('.panel .feel'); const again = await says(p); check('comfort', 'the browser keeps them, and the menu names the stronger of shake and flashes', again === after && menu === 'Effects full', `${menu}; ${again}`); clean('comfort', s); await s.ctx.close();
    })(),
    (async () => {
      const s = await visit({ reducedMotion: 'reduce' }), menu = await says(s.page); await pause(s.page); await s.page.waitForSelector('.panel .feel'); const low = await says(s.page); await s.ctx.close(); const own = await visit({ reducedMotion: 'reduce' }, j({ shake: 'full', flash: 'off' })); await pause(own.page); await own.page.waitForSelector('.panel .feel'); const mine = await says(own.page); await own.ctx.close();
      check('comfort', 'whoever asks his machine for less motion starts with little shake and flashing, unless he has said otherwise here', menu === 'Effects low' && low === 'Shake low, Flashes low, Slow motion full' && mine === 'Shake full, Flashes off, Slow motion full', `${menu}; ${low}; ${mine}`);
      const odd = []; for (const kept of ['{', 'null', '7', j({ shake: 'toString', flash: 3, slow: ['off'] })]) { const q = await visit({}, kept); await pause(q.page); await q.page.waitForSelector('.panel .feel'); const t = await says(q.page); if (t !== full || q.problems.length) odd.push(`${kept}: ${t} ${q.problems[0] ?? ''}`); await q.ctx.close(); } check('comfort', 'a page that finds nonsense in the browser starts as if there were nothing', !odd.length, odd.join(' | ')); clean('comfort', s);
    })(),
    (async () => {
      const s = await visit({}, undefined, 'seed=5&lang=en'), bad = []; for (const [width, height] of [[1280, 720], [960, 600]]) { await s.page.setViewportSize({ width, height }); bad.push(...(await s.page.evaluate(jumps)).map((t) => `${width}x${height} ${t}`)); } check('comfort', 'a press moves neither the button in the menu nor what is under it, in any language, whatever the graphics are at', !bad.length, bad.length ? `${bad.length} of 18, first ${bad.slice(0, 3).join(' | ')}` : ''); clean('comfort', s); await s.ctx.close();
    })(),
  ]);
  const does = {}; for (const [n, v] of [['full', undefined], ['low', 'low'], ['off', 'off']]) { const s = await visit({}, v && j({ shake: v, flash: v, slow: v }), 'scene=stance&lang=en&q=low'); does[n] = await s.page.evaluate(measure); clean('comfort', s); await s.ctx.close(); }
  const share = (k) => ['low', 'off'].map((n) => does[n][k] / does.full[k]), like = (k, tol) => does.full[k] > 0 && Math.abs(share(k)[0] - 0.35) < tol && share(k)[1] < 0.02, show = (k) => `${k} ${does.full[k].toFixed(3)}, ${share(k).map((x) => (x * 100).toFixed(0) + '%').join(' and ')} of it`;
  check('comfort', 'shake: the shudder, the punch-in and the smear', ['shudder', 'punch', 'smear'].every((k) => like(k, 0.06)), ['shudder', 'punch', 'smear'].map(show).join('; ')); check('comfort', 'flash: the white over the picture and the lightning in the light', ['flash', 'bolt'].every((k) => like(k, 0.06)), ['flash', 'bolt'].map(show).join('; ')); check('comfort', 'slow: how long time drags and stands', ['drag', 'stop'].every((k) => like(k, 0.12)), ['drag', 'stop'].map(show).join('; '));
  check('comfort', 'the soldiers in line wait for as long as time would have stood still, so the drum is right at every level', [['full', 0.62], ['low', 0.737], ['off', 0.8]].every(([k, t]) => Math.abs(does[k].beat - t) < 0.002), Object.entries(does).map(([k, d]) => `${k} ${d.beat.toFixed(3)} s`).join(', ')); check('comfort', 'and none of it changes how a parry ends', new Set(Object.values(does).map((d) => d.parry)).size === 1 && /^parry/.test(does.full.parry), Object.entries(does).map(([k, d]) => `${k}: ${d.parry}`).join('; '));
}

/** Runs in the page: where the button in the menu is after every press, and what is wrong with that. */
async function jumps() {
  const { game: g, ui } = window.__HT__, bad = [], still = async () => { await document.fonts.ready; for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame); }; g.manual = true; // nobody else changes the level meanwhile
  for (const lang of ['en', 'vi', 'zh']) for (const level of ['high', 'medium', 'low']) {
    g.speak(lang); ui.set({ level }); await still(); const seen = []; for (let i = 0; i < 3; i++) { const b = document.querySelector('.menu .feel'), q = b.getBoundingClientRect(), row = b.parentElement.querySelector('button').getBoundingClientRect(); seen.push([Math.round(q.left), Math.round(q.top - row.top), Math.round(document.querySelector('.menu dl').getBoundingClientRect().top)].join()); b.click(); await still(); }
    if (new Set(seen).size > 1 || seen[0].split(',')[1] !== '0') bad.push(`${lang}, ${level}: ${seen.join(' > ')}`);
  }
  return bad;
}

/** Runs in the page: each thing at its strongest, and one parry. */
function measure() {
  const g = window.__HT__.game, rig = g.rig, post = g.post, p = g.player, u = post.grade?.uniforms ?? post.composer.passes.at(-1).uniforms, out = {}; g.manual = true; g.input.clear(); g.director.hold(); for (const f of [...g.foes]) { f.park(); g.keep(f); } g.foes = []; g.shots.clear(); for (let i = 0; i < 120; i++) { p.vel.set(0, 0, 0); g.freeze = g.slowT = 0; g.tick(1 / 60); }
  const rest = rig.cam.position.clone(), far = rest.distanceTo(rig.focus); let most = 0; for (let i = 0; i < 40; i++) { rig.trauma = 1; g.tick(1 / 60); most = Math.max(most, rig.cam.position.distanceTo(rest)); } out.shudder = most; rig.trauma = 0; for (let i = 0; i < 60; i++) g.tick(1 / 60); rig.kick(0.2); g.tick(0.001); out.punch = 1 - rig.cam.position.distanceTo(rig.focus) / far; for (let i = 0; i < 120; i++) g.tick(1 / 60);
  post.smear = 1; post.flash = 1; g.tick(0.0001); out.smear = u.uSmear.value; out.flash = u.uFlash.value.w; post.smear = post.flash = 0; const dark = g.sun.intensity; g.lightning = 1; g.tick(0.0001); out.bolt = g.sun.intensity - dark; g.lightning = 0; for (let i = 0; i < 60; i++) g.tick(1 / 60);
  const late = (go) => { go(); const was = g.time; for (let i = 0; i < 120; i++) g.tick(1 / 60); return 2 - (g.time - was); }; out.drag = late(() => g.slow(0.25, 1)); out.stop = late(() => g.stopTime(0.4));
  const f = g.spawn('spear', p.pos.x, p.pos.z - 2.4, 1); f.alive = true; f.h.uniforms.uDissolve.value = 0; f.st = 'stalk'; f.cd = f.lanceCd = 99; f.yaw = f.lockYaw = 0; p.yaw = Math.PI; p.state = 'free'; const hp = p.hp, n = g.stats.parries; f.begin('e_thrust', 1); let told = 0; for (let i = 0; i < 400 && f.st === 'wind'; i++) { if (!told && f.strikeAt - f.t < 0.09) { told = 1; g.input.press('parry'); } g.tick(1 / 120); } out.parry = `${g.stats.parries > n ? 'parry' : 'no parry'}, ${p.hp === hp ? 'unhurt' : 'hurt'}, he is ${f.st} for ${f.stunT.toFixed(1)} s`;
  const men = [-2, 0, 2].map((x) => { const q = g.spawn('spear', p.pos.x + x, p.pos.z - 5, 1); q.alive = true; q.st = 'stalk'; return q; }); g.drill.call(men); out.beat = g.drill.men[1].at - g.drill.men[0].at; g.drill.clear(); return out;
}
