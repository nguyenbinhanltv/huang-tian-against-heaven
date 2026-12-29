// The marks for blows from outside the picture. Every kind of blow is begun from sixteen sides in five shapes of window: whoever cannot be seen has to be marked from the first moment on, on the right side and with the right time left, and whoever can be seen must not be. Then the bot fights, and every blow that finds him is held against what the marks had said.
import { ready } from './browser.mjs';

const SHAPES = [['1280x720'], ['1024x768'], ['844x390', 1], ['667x375', 1], ['1180x820', 1]];

export async function marks({ browser, at, check, clean, share = [1, 1] }) {
  const visit = async ([size, touch], query, run, arg) => {
    const [width, height] = size.split('x').map(Number), ctx = await browser.newContext({ viewport: { width, height }, ...(touch ? { hasTouch: true, isMobile: true } : {}) }), page = await ctx.newPage(), problems = []; page.on('console', (m) => m.type() === 'error' && problems.push(m.text())); page.on('pageerror', (e) => problems.push(e.message));
    await page.goto(at(`${query}&lang=en&q=low${touch ? '&touch=1' : ''}`)); await ready(page, 120000); const r = await page.evaluate(run, arg); clean('marks', { problems }); await ctx.close(); return r;
  };
  const jobs = [
    ...[[SHAPES[0], [11, 14, 15]], [SHAPES[2], [12, 16, 13]]].map(([shape, seeds]) => async () => {
      const r = await visit(shape, `bot=1&seed=${seeds[0]}`, fight, seeds);
      check('marks', `${shape[0]}: in a real fight no blow begins outside the picture without a mark, and none is on its way without one at any moment after`, r.out >= 5 && !r.missed.length && !r.dark.length, `${r.blows} blows in ${r.secs.toFixed(0)} s, ${r.out} from outside: ${r.marked} marked, ${r.shared} behind four sooner ones${r.missed.length ? `, ${r.missed.length} missed, first ${r.missed.slice(0, 3).join(' | ')}` : ''}${r.dark.length ? `; ${r.dark.length} ticks in the dark, first ${r.dark.slice(0, 3).join(' | ')}` : ''}`);
      check('marks', `${shape[0]}: and none finds him that he had not seen or been told of for half a second`, r.hits >= 5 && !r.blind.length, `${r.hits} hits taken${r.blind.length ? `, ${r.blind.length} out of nowhere: ${r.blind.slice(0, 3).join(' | ')}` : ''}`);
    }),
    ...SHAPES.map((shape) => async () => {
      const r = await visit(shape, 'scene=stance', sides), n = shape[0] + (shape[1] ? ' touch' : ''), each = Object.entries(r.blows), bad = each.flatMap(([, b]) => b.bad), sum = (k) => each.reduce((a, [, b]) => a + b[k], 0);
      check('marks', `${n}: a blow from outside is marked as it begins, on the right side, with the right time`, sum('out') >= 30 && !bad.length, `${each.map(([k, b]) => `${k} ${b.out} of ${b.n}`).join(', ')} from outside; off by ${r.time.toFixed(2)} s and ${r.turn.toFixed(2)} rad at most${bad.length ? `; ${bad.length} wrong, first ${bad.slice(0, 3).join(' | ')}` : ''}`);
      check('marks', `${n}: two or three who strike from the same side one after the other are all marked from the start, next to each other`, r.pairs.n >= 9 && !r.pairs.bad.length, `${r.pairs.n} pairs and threes, told at least ${r.pairs.least.toFixed(2)} s ahead, ${r.pairs.near.toFixed(1)} of a mark's width between them at least${r.pairs.bad.length ? `; ${r.pairs.bad.length} wrong, first ${r.pairs.bad.slice(0, 3).join(' | ')}` : ''}`);
      check('marks', `${n}: nothing for what misses, for what is seen or for a paused game`, !r.quiet.length, r.quiet.join(', '));
      if (shape[1]) check('marks', `${n}: a shot behind each button is marked only while dangerous and covered`, r.pad.n >= 11 && !r.pad.bad.length, `${r.pad.n} buttons, ${r.pad.bad.join(', ') || 'clear on leaving the pad, switching input or pausing'}`);
      // On the smallest phones the buttons come right up to him. There a mark may lie over one for its second: it is drawn above, and a thumb goes through it.
      check('marks', `${n}: all round him the marks stay clear of the bars, and all but a few of the buttons`, !r.room.length && r.places >= 60 && r.over <= r.places * (shape[0] === '667x375' ? 0.35 : 0) && r.through === 'none' && r.above, r.room.length ? r.room.slice(0, 4).join(' | ') : `${r.places} places, ${r.wide.toFixed(0)} px wide${r.over ? `, ${r.over} of them over a button (${r.which.join(', ')})` : ''}`);
    }),
    async () => { const r = await visit(SHAPES[0], 'scene=stance', duel); check('marks', 'the duelist is marked when he comes from outside, but nobody gives his shadow away', r.charge && r.slam && r.shade === 0 && r.shades > 20, JSON.stringify(r)); },
  ];
  const mine = jobs.filter((_, i) => i % share[1] === share[0] - 1); await Promise.all([0, 1].map(async () => { for (let job; (job = mine.shift()); ) await job(); }));
}

/** Runs in the page. `out` counts the blows that began outside the picture; `bad` says what was wrong with a mark. */
async function sides() {
  const g = window.__HT__.game, p = g.player, cam = g.rig.cam, M = g.marks, V = p.pos.clone(), dt = 1 / 60, w = innerWidth, h = innerHeight, touch = window.__HT__.ui.get().touch, res = { blows: {}, time: 0, turn: 0, quiet: [], room: [], places: 0, over: 0, which: [] }; g.manual = true; g.input.clear(); g.director.hold(); let clock = 0, hit = 0; p.hurt = () => { hit ||= clock; return 'none'; };
  const hush = () => { for (const f of [...g.foes]) { f.park(); g.keep(f); } g.foes = []; g.shots.clear(); g.rifts.clear(); g.pillars.clear(); g.tribulation.active = false; g.tribulation.pending.length = 0; p.state = 'free'; p.vel.set(0, 0, 0); p.pos.set(0, 0, 0); g.syncHud(0, 'paused'); /* the next to come may be the same soldier out of the pool, and his mark would turn with him */ }, tick = () => { g.freeze = g.slowT = 0; p.pos.set(0, 0, 0); p.vel.set(0, 0, 0); g.tick(dt); clock += dt; };
  const look = (x, y, z) => { V.set(x, y, z).project(cam); return { x: V.x, y: V.y, front: V.z < 1 }; }, gone = (q, m = 1.005) => !q.front || Math.abs(q.x) > m || Math.abs(q.y) > m, there = (q) => q.front && Math.abs(q.x) < 0.93 && q.y < 0.93 && q.y > -0.86;
  hush(); for (let i = 0; i < 90; i++) tick();
  // The tests use the real rendered circles independently of the game's cache. A mark already shown may stay six pixels past a rim.
  const buttons = [...document.querySelectorAll('.pad button[data-act]:not(.act)')].map((e) => ({ key: e.dataset.act, box: e.getBoundingClientRect() }));
  const covered = (q, pad) => buttons.some(({ box: b }) => Math.hypot(((1 + q.x) * w - b.left - b.right) / 2, ((1 - q.y) * h - b.top - b.bottom) / 2) <= b.width / 2 + pad);
  /** The first place on that side where nobody sees him, or as far as the blow goes. */
  const spot = (a, far, y) => { for (let d = 2; d < far; d += 0.1) if (gone(look(Math.sin(a) * d, y, Math.cos(a) * d), 1.05)) return [d, true]; return [far, false]; };
  const put = (kind, a, far, exact) => { hush(); const f = g.spawn(kind, Math.sin(a) * far, Math.cos(a) * far, 1), [d, out] = exact ? [far, true] : spot(a, far, f.height * 0.55); f.pos.set(Math.sin(a) * d, 0, Math.cos(a) * d); f.vel.set(0, 0, 0); f.alive = true; f.st = 'stalk'; f.t = 0; f.stunT = 0; f.cd = f.lanceCd = f.skyCd = f.bloodCd = f.slipCd = 99; f.token = false; f.h.uniforms.uDissolve.value = 0; f.yaw = f.lockYaw = f.lock = Math.atan2(-f.pos.x, -f.pos.z); f.top = f.height; return { f, d, out }; };
  const mark = (f) => M.slots.findIndex((s) => s.who === f), node = (i) => document.querySelectorAll('.mk')[i];
  const BLOWS = { orb: ['caster', 12.4, (f) => f.begin('e_cast', 1)], light: ['caster', 11.4, (f) => f.pillar()], leaves: ['elder', 12, (f) => f.volley()], 'long thrust': ['spear', 6.9, (f) => f.lance()], thrust: ['spear', 4.2, (f) => f.begin('e_thrust', 1)], 'blood art': ['captain', 8.6, (f) => f.bloodArt()], roll: ['beast', 11.4, (f) => f.begin('q_curl')] };
  for (const [name, [kind, far, go]] of Object.entries(BLOWS)) {
    const r = (res.blows[name] = { n: 0, out: 0, bad: [] });
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2 + 0.05, { f, out } = put(kind, a, far), bad = (s) => r.bad.push(`${name} from ${((a * 180) / Math.PI).toFixed(0)}°: ${s}`), log = []; go(f); clock = hit = 0; let due = null, was = 0, hot = 0, full = 0; r.n++; if (out) r.out++;
      for (let i = 0; i < 260 && !hit; i++) {
        tick(); if (hit) break; const flying = g.shots.list.filter((s) => s.owner === f && s.hostile && !s.gone && M.flight(s) < 99).sort((x, y) => M.flight(x) - M.flight(y)), air = flying[0], at = air ? look(air.p.x, air.p.y, air.p.z) : look(f.pos.x, f.pos.y + (kind === 'beast' ? f.height : f.top) * 0.55, f.pos.z), s = mark(f);
        const inView = (q) => there(q) && !covered(q, log.at(-1)?.on ? 6 : 0);
        log.push({ t: clock, on: s >= 0, gone: gone(at) || covered(at, 0), there: inView(at) && flying.every((s) => inView(look(s.p.x, s.p.y, s.p.z))) }); if (s < 0) continue; const m = M.slots[s], el = node(s); if (due === null) due = m.left + clock; if (!el.classList.contains('on')) bad('its mark is not on the screen'); was = m.left; full = +el.style.getPropertyValue('--f'); if (el.classList.contains('hot') !== m.left < 0.3) bad(`${m.left.toFixed(2)} s left and ${m.left < 0.3 ? 'not ' : ''}white`); if (m.left < 0.3) hot++;
        if (!at.front) continue; const o = look(0, 1, 0), q = air && kind !== 'elder' ? look(air.p.x, 1, air.p.z) : look(f.pos.x, 1, f.pos.z); /* leaves go out from all round him */ if (!q.front) continue; const way = Math.atan2((o.y - q.y) * h, (q.x - o.x) * w), off = Math.abs(Math.atan2(Math.sin(way - m.way), Math.cos(way - m.way))); res.turn = Math.max(res.turn, off); if (off > 0.16) bad(`points ${off.toFixed(2)} rad past him`);
      }
      if (!hit) { bad('never landed'); continue; } const blind = log.filter((q) => q.gone && !q.on), noise = log.filter((q) => q.there && q.on); if (blind.length) bad(`${blind.length} of ${log.length} ticks without a mark, first at ${blind[0].t.toFixed(2)} s`); if (noise.length) bad(`marked for ${noise.length} ticks in full view`);
      if (due !== null && log[0].on && log[0].gone) { const off = Math.abs(due - hit); res.time = Math.max(res.time, off); if (off > 0.06) bad(`said ${due.toFixed(2)} s, came after ${hit.toFixed(2)}`); } const end = log[log.length - 1]; if (end.on && end.gone && (was > 0.13 || full < 0.85 || !hot)) bad(`landed with ${was.toFixed(2)} s to go, ${(full * 100).toFixed(0)}% full`); g.shots.clear(); for (let i = 0; i < 3; i++) tick(); if (mark(f) >= 0 && f.st !== 'roll') bad('still marked after it landed');
    }
  }
  // Two or three from the same side. The second blow used to be told of only once the first had landed.
  const T = (res.pairs = { n: 0, bad: [], least: 99, near: 99 }), wide = parseFloat(getComputedStyle(document.querySelector('.mk svg')).width);
  for (let k = 0; k < 6; k++) for (const [gap, wait, more] of [[0.02, 0.1], [0.12, 0.3], [0.02, 0.2, 1]]) {
    const a = (k / 6) * Math.PI * 2 + 0.05, { f, out } = put('caster', a, 11.5), all = [f]; if (!out || spot(a, 11.5, f.height * 0.55)[0] > 10.6) continue; for (let i = 0; i < (more ? 2 : 1); i++) { const q = g.spawn('caster', 0, 0, 1), b = a + gap * (i + 1); q.pos.set(Math.sin(b) * 11.5, 0, Math.cos(b) * 11.5); q.vel.set(0, 0, 0); q.st = 'stalk'; q.t = 0; q.cd = q.skyCd = 99; q.h.uniforms.uDissolve.value = 0; q.yaw = q.lockYaw = b + Math.PI; q.top = q.height; all.push(q); }
    const told = new Map(), begun = new Map(), landed = new Map(), bad = (s) => T.bad.push(`${all.length} at ${((a * 180) / Math.PI).toFixed(0)}°, ${wait} s apart: ${s}`), held = p.hurt; p.hurt = (d, from) => { const s = g.shots.list.find((s) => s.p === from); if (s) { if (!landed.has(s.owner)) landed.set(s.owner, clock); s.gone = true; } return 'none'; }; clock = 0; T.n++;
    for (let i = 0; i < 300 && landed.size < all.length; i++) { for (const [j, q] of all.entries()) { q.pos.set(q.pos.x, 0, q.pos.z); if (!begun.has(q) && clock >= wait * j - 1e-6) { q.begin('e_cast', 1); begun.set(q, clock); } } tick(); const on = all.map((q) => M.slots.find((s) => s.who === q)); for (const [j, q] of all.entries()) if (on[j] && !told.has(q)) told.set(q, clock); for (const [j, s] of on.entries()) for (const z of on.slice(j + 1)) if (s && z) T.near = Math.min(T.near, Math.hypot(s.x - z.x, s.y - z.y) / wide); }
    p.hurt = held; for (const q of all) { if (!landed.has(q)) bad('never landed'); else if (!told.has(q) || told.get(q) - begun.get(q) > 0.03) bad(`marked ${told.has(q) ? (told.get(q) - begun.get(q)).toFixed(2) + ' s after it began' : 'never'}`); else T.least = Math.min(T.least, landed.get(q) - told.get(q)); }
  }
  if (T.near < 0.45) T.bad.push(`two marks lie on each other, ${T.near.toFixed(2)} of their width apart`);
  // What needs none: a thrust that is far too short, an orb that flies past, a game that stands still. And an orb he only just steps aside from keeps the mark it has.
  const any = () => M.slots.some((s) => s.who) || !!document.querySelector('.mk.on'); { const { f } = put('spear', 0.05, 12, true); f.begin('e_thrust', 1); let on = false; for (let i = 0; i < 80; i++) { tick(); on ||= any(); } if (on) res.quiet.push('a thrust from twelve metres off is marked'); }
  { hush(); const from = V.clone().set(-14, 1.1, 3), dir = V.clone().set(1, 0, 0); g.shots.fire({ kind: 'orb', from, dir, speed: 11.5, dmg: 1, hostile: true, life: 2.6 }); let on = false; for (let i = 0; i < 60; i++) { tick(); on ||= any(); } if (on) res.quiet.push('an orb that flies past is marked'); }
  { const { f } = put('caster', 0.05, 12, true); f.begin('e_cast', 1); const orb = () => g.shots.list.find((s) => s.owner === f); for (let i = 0; i < 200 && !orb(); i++) tick(); const v = orb().v, l = Math.hypot(v.x, v.z), aside = (m) => { const on = []; for (let i = 0; i < 4; i++) { g.freeze = g.slowT = 0; p.pos.set((-v.z / l) * m, 0, (v.x / l) * m); p.vel.set(0, 0, 0); g.tick(dt); on.push(mark(f) >= 0); } return on; }, was = [aside(0), aside(1.3), aside(0), aside(2.2)].map((on) => on.every(Boolean) ? 'on' : on.some(Boolean) ? 'blinks' : 'out'); if (was.join() !== 'on,on,on,out') res.quiet.push(`an orb he steps aside from by 0, 1.3, 0 and 2.2 m: ${was.join(', ')}`); }
  { const { f } = put('caster', 0.05, 12); f.begin('e_cast', 1); tick(); if (!any()) res.quiet.push('there was no mark to begin with'); g.syncHud(0, 'paused'); if (any()) res.quiet.push('marked while the game is paused'); g.syncHud(0, 'run'); if (!any()) res.quiet.push('the mark does not come back after a pause');
    const ui = window.__HT__.ui, seen = () => Math.max(...[...document.querySelectorAll('.mk')].map((e) => +getComputedStyle(e).opacity)), until = async (yes) => { for (let i = 0; i < 240; i++) { if (yes()) return true; await new Promise(requestAnimationFrame); } return false; }; if (!(await until(() => seen() > 0.9))) res.quiet.push('the mark is never drawn');
    ui.set({ phase: 'paused' }); if (!(await until(() => document.querySelector('.veil')))) res.quiet.push('no panel for a paused game'); else if (seen() > 0) res.quiet.push('drawn on top of the panel of a paused game'); ui.set({ phase: 'run' }); if (!(await until(() => seen() > 0.9))) res.quiet.push('not drawn again after a pause'); }
  if (touch) {
    const result = (res.pad = { n: 0, bad: [] });
    hush(); cam.updateMatrixWorld();
    const at = (b) => {
      const ray = V.clone().set((b.left + b.right) / w - 1, 1 - (b.top + b.bottom) / h, 0.5).unproject(cam).sub(cam.position).normalize();
      return ray.multiplyScalar((1.1 - cam.position.y) / ray.y).add(cam.position);
    };
    const shot = (from) => {
      g.shots.clear(); M.update(false, 0, w, h, true);
      g.shots.fire({ kind: 'orb', from, dir: p.pos.clone().setY(1.1).sub(from), speed: 11.5, dmg: 1, hostile: true, life: 2.6 });
      M.update(true, dt, w, h, true); return g.shots.list[0];
    };
    for (const { key, box } of buttons) {
      const orb = shot(at(box)), i = mark(orb); result.n++;
      if (i < 0 || !node(i).classList.contains('on') || Math.abs(M.slots[i].left - M.flight(orb)) > 0.001) result.bad.push(key + ' missing or mistimed');
      else if (covered({ x: 2 * M.slots[i].x / w - 1, y: 1 - 2 * M.slots[i].y / h }, 0)) result.bad.push(key + ' pointer hidden');
      M.update(false, 0, w, h, true); if (any()) result.bad.push(key + ' on pause');
      M.update(true, dt, w, h, false); if (any()) result.bad.push(key + ' with a mouse');
      orb.v.negate(); M.update(true, dt, w, h, true); if (any()) result.bad.push(key + ' flying away');
      orb.v.negate(); M.update(true, dt, w, h, true);
      orb.p.copy(at({ left: w * 0.55, right: w * 0.55, top: h * 0.3, bottom: h * 0.3 })); orb.v.copy(p.pos).setY(1.1).sub(orb.p).normalize();
      M.update(true, dt, w, h, true); if (any()) result.bad.push(key + ' after coming out');
    }
    const use = document.querySelector('.pad .act').getBoundingClientRect();
    g.hud.act('collect'); shot(at(use)); if (!any()) result.bad.push('over an open ring');
    g.hud.act(''); M.update(true, dt, w, h, true); if (any()) result.bad.push('after the ring was taken');
    hush();
  }
  // All the way round: where every point of the drawn blade falls, and what else is there.
  const boxes = [...document.querySelectorAll('.vitals, .realm, .arms, .bossbar.on, .stick, .pad button, .pausebtn, [data-act="pause"]')].filter((e) => { const c = getComputedStyle(e), b = e.getBoundingClientRect(); return b.width && c.display !== 'none' && c.visibility !== 'hidden' && +c.opacity > 0.05; }).map((e) => ({ b: e.getBoundingClientRect(), name: e.className.split?.(' ')[0] || e.dataset.act || e.tagName, act: e.dataset.act, button: e.tagName === 'BUTTON', round: e.tagName === 'BUTTON' || e.classList.contains('stick') }));
  const path = document.querySelector('.mk path'), size = parseFloat(getComputedStyle(document.querySelector('.mk svg')).width) / 100, len = path.getTotalLength(), pts = Array.from({ length: 48 }, (_, i) => path.getPointAtLength((len * i) / 48)); res.wide = size * 100; { const c = getComputedStyle(document.querySelector('.mk')); res.through = c.pointerEvents; res.above = +c.zIndex > 0; } const hits = new Map();
  for (let k = 0; k < 72; k++) { const a = (k / 72) * Math.PI * 2, { f, out } = put('caster', a, 16); if (!out) continue; f.st = 'wind'; f.struck = false; f.move = 'e_cast'; f.strikeAt = 5; f.t = 4.6; cam.updateMatrixWorld(); g.syncHud(0, 'run'); const m = M.slots[mark(f)]; if (!m) { res.room.push(`nothing at ${k * 5}°`); continue; } res.places++; const t = m.way + Math.PI / 2, c = Math.cos(t), s = Math.sin(t);
    const at = pts.map((q) => [m.x + (q.x * c - q.y * s) * size, m.y + (q.x * s + q.y * c) * size]); if (at.some(([x, y]) => x < 0 || y < 0 || x > w || y > h)) res.room.push(`leaves the window at ${k * 5}°`); let over = false;
    for (const o of boxes) { const n = at.filter(([x, y]) => (o.round ? Math.hypot(x - (o.b.left + o.b.right) / 2, y - (o.b.top + o.b.bottom) / 2) < o.b.width / 2 : x > o.b.left && x < o.b.right && y > o.b.top && y < o.b.bottom)).length; if (n) { over ||= o.button; const key = o.act ?? o.name, was = hits.get(key) ?? { n: 0, most: 0, at: [], button: o.button }; was.n++; was.most = Math.max(was.most, n / at.length); was.at.push(k * 5); hits.set(key, was); } } if (over) res.over++; }
  for (const [k, v] of hits) if (v.button) res.which.push(k); else res.room.push(`${k}: ${(v.most * 100).toFixed(0)}% of a mark lies on it at ${v.at[0]}° to ${v.at[v.at.length - 1]}°`); return res;
}

/** Runs in the page: the duelist outside the picture, and his shadow, which is for the player to find. */
function duel() {
  const g = window.__HT__.game, M = g.marks, b = g.boss, p = g.player, out = {}; g.manual = true; g.scene_('boss'); p.hurt = () => 'none'; const on = () => M.slots.some((s) => s.who === b);
  const pose = (st, d) => { p.state = 'free'; b.st = st; b.t = 0; b.i = 0; b.struck = false; b.hitT = 0.8; b.pos.set(p.pos.x, 0, p.pos.z + d); b.from.copy(b.pos); b.to.copy(p.pos); b.dir.set(0, 0, -1); g.tick(1 / 60); return on(); };
  for (let i = 0; i < 60; i++) { p.vel.set(0, 0, 0); g.tick(1 / 60); } g.rig.setShot('still', 2, true); g.rig.snapTo(p.pos); out.charge = pose('charge', 13); out.slam = pose('slam', 13); g.scene_('shade'); out.shade = out.shades = 0; for (let i = 0; i < 400; i++) { g.tick(1 / 60); if (b.st !== 'shade') continue; out.shades++; if (on()) out.shade++; } return out;
}

/** Runs in the page: the bot plays run after run. `blind` are the blows that found him after less than half a second in which their striker, or what he had thrown, was in the picture or marked; those of somebody he had in view from the start are not among them, however quick. */
async function fight(seeds) {
  const { game: g, ui } = window.__HT__, p = g.player, cam = g.rig.cam, M = g.marks, V = p.pos.clone(), r = { blows: 0, out: 0, marked: 0, shared: 0, missed: [], dark: [], hits: 0, blind: [], secs: 0 }, recs = new Map(), was = Object.getPrototypeOf(p).hurt.bind(p); g.manual = true; let now = 0;
  const name = (o) => (o.kind ? `${o.kind} ${o.st ?? ''} ${o.move ?? ''}`.trim() : `duelist ${o.st}`), place = (x, y, z) => { V.set(x, y, z).project(cam); return V.z < 1 ? [V.x, V.y] : [9, 9]; }, out = ([x, y]) => Math.abs(x) > 1.002 || y > 1.002 || y < -1.002, seen = ([x, y]) => Math.abs(x) < 1 && Math.abs(y) < 1;
  p.hurt = (dmg, from, parry, src) => { const hp = p.hp, got = was(dmg, from, parry, src); if (got !== 'hit' && p.hp >= hp) return got; let who = src; if (!who) for (const s of g.shots.list) if (s.p === from) who = s.owner ?? s; const q = who && recs.get(who); if (!q) return got; /* thunder, a groove, a falling light: the ground shows those */ r.hits++; if (q.known > q.t0 + 0.05 && now - q.known < 0.5) r.blind.push(`${q.name}, begun ${(now - q.t0).toFixed(2)} s before, known for ${(now - q.known).toFixed(2)}`); return got; };
  for (const seed of seeds) {
    g.bot.skill = 0.5; g.startRun(seed); recs.clear(); const T = performance.now();
    while (performance.now() - T < 18000) {
      if (r.out >= 8 && r.hits >= 8) return r;
      const u = ui.get(); if (['draft', 'loot', 'talk'].includes(u.phase)) { await new Promise((ok) => setTimeout(ok, 60)); continue; } if (u.phase !== 'run') break; if (p.hp < p.maxHp * 0.35) p.hp = p.maxHp; /* he has to live to see it all */
      for (let i = 0; i < 60 && ui.get().phase === 'run'; i++) {
        g.tick(1 / 60); now += 1 / 60; r.secs += 1 / 60; const all = [...g.foes, ...(g.boss.alive && g.boss.st !== 'shade' ? [g.boss] : [])];
        for (const o of all) {
          const boss = o === g.boss, left = boss ? o.nextStrike : M.due(o), air = g.shots.list.filter((s) => s.owner === o && s.hostile && !s.gone && s.dmg > 0), busy = left < 99 || air.length; let q = recs.get(o); if (!o.alive || !busy) { if (q && now - q.last > 0.3) recs.delete(o); continue; }
          const at = place(o.pos.x, o.pos.y + (o.kind === 'beast' || boss ? o.height : o.top) * 0.55, o.pos.z), fresh = left < 99 && (!q || o.t < q.t || q.st !== o.st) && !(q && (o.st === 'flow' || o.st === 'roll' || (o.st === 'wind' && q.st === 'flow'))); if (!q || (fresh && !air.length)) recs.set(o, (q = { t0: now, known: 1e9, name: name(o) }));
          const m = M.slots.find((s) => s.who === o), sooner = (left) => M.slots.every((s) => s.who && s.left <= left + 0.02); /* all four are in use, by blows that land before his */ if (fresh) { r.blows++; if (out(at)) { r.out++; if (m) r.marked++; else if (sooner(left)) r.shared++; else r.missed.push(`${name(o)} at ${at.map((x) => x.toFixed(2))}, ${left.toFixed(2)} s`); } }
          q.t = o.t; q.st = o.st; q.last = now; const soon = Math.min(left, ...air.map((s) => M.flight(s))); if (m || seen(at) || air.some((s) => s.delay <= 0 && seen(place(s.p.x, s.p.y, s.p.z)))) q.known = Math.min(q.known, now); else if (soon < 99) { q.known = 1e9; if (!sooner(soon)) r.dark.push(`${name(o)}, ${soon.toFixed(2)} s to go`); } // what would pass him by at this moment is not on its way, and nothing to tell
        }
      }
      await new Promise((ok) => setTimeout(ok));
    }
  }
  return r;
}
