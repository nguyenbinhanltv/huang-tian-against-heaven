// The practice ground: every one of the nine forms done the way its card says, nobody hurt by it, the seals and the lanterns, the list, the end, and a climb afterwards that knows nothing of it.
import { join } from 'node:path';
import { open, ready } from './browser.mjs';

const FORMS = ['flow', 'slip', 'parry', 'clash', 'trade', 'finish', 'weave', 'light', 'spirit'];
/** A player who has read the card. It uses the same buttons and directions a player does. */
export const hands = () => {
  const { game: g } = window.__HT__, p = g.player, I = g.input, T = 1 / 60, near = () => g.foes.filter((f) => f.alive && f.st !== 'enter' && f.st !== 'leave').sort((a, b) => a.pos.distanceTo(p.pos) - b.pos.distanceTo(p.pos))[0], d = (f) => f.pos.distanceTo(p.pos), to = (f, k = 1) => { const x = f.pos.x - p.pos.x, z = f.pos.z - p.pos.z, l = Math.hypot(x, z) || 1; return { x: (x / l) * k, y: (-z / l) * k }; };
  const close = (f, r = 1.9) => { I.virtual = d(f) > r ? to(f) : { x: 0, y: 0 }; return d(f) <= r + 0.15; }, still = () => { I.virtual = { x: 0, y: 0 }; }, lead = () => { const a = p.w.attacks[0]; return p.h.hitTime(a.clip, a.speed * p.w.swing * g.mods.haste * (1 + ((1 - g.mods.load) * p.w.stat.weight) / 420)); }, winds = (f) => f.st === 'wind' && !f.struck; let at = 0, step = 0;
  const guard = () => { for (const f of g.foes) if (f.threat(p.pos) < 0.1 && p.parryT <= 0) I.press('parry'); };
  const how = {
    flow: (f) => { if (close(f)) I.press('attack'); },
    slip: (f) => { still(); if (d(f) > 5) I.virtual = to(f); if (winds(f) && f.strikeAt - f.t < 0.24 && p.state === 'free') { I.virtual = to(f); I.press('dash'); } },
    parry: (f) => { still(); if (d(f) > 5) I.virtual = to(f); guard(); },
    clash: (f) => { still(); if (d(f) > 5) I.virtual = to(f); if (winds(f) && f.strikeAt - f.t <= lead() + 0.02 && f.strikeAt - f.t > 0) I.press('attack'); },
    trade: (f) => { if (!close(f)) return; if (p.state === 'attack' && p.struck && step === 0) { I.press('swap'); step = 1; at = g.time; } else if (step === 0 || g.time - at > 0.12) { I.press('attack'); if (g.time - at > 0.6) step = 0; } },
    finish: (f) => { if (f.kind !== 'captain') return; if (close(f) && (f.down || f.threat(p.pos) > 0.45)) I.press('attack'); if (!f.down) guard(); },
    weave: (f) => { if (d(f) > 8) I.virtual = to(f); else still(); if (g.time - at < 0.3) return; at = g.time; if (p.woven.length < 4) { if (p.charge >= 1) I.press('n' + (p.woven.length + 1)); } else I.press('release'); },
    light: (f) => { still(); if (g.pillars.lent.left > 0) { if (g.time - at < 0.3) return; at = g.time; I.press(!p.woven.length ? 'n3' : p.woven.at(-1) === 'talisman' ? 'release' : 'n1'); } else { if (d(f) > 8) I.virtual = to(f); if (g.pillars.threat(p.pos).time < 0.1 && p.parryT <= 0) I.press('parry'); } },
    spirit: (f) => { const s = g.sense; still(); if (!s.on) { if (s.ready && g.time - at > 1) { at = g.time; I.press('sense'); } return; } if (s.near === f) { I.press('break'); return; } const x = f.pos.x - s.pos.x, z = f.pos.z - s.pos.z, l = Math.hypot(x, z) || 1; I.virtual = { x: x / l, y: -z / l }; },
  };
  /** Plays until the form is sealed. What it saw on the way comes back. */
  window.play = (secs, each) => { const l = g.lesson, id = l.id, n = l.sealed.size, had = l.sealed.has(id), from = g.time; let t = 0, low = 1, kinds = new Set(), beads = new Set(); at = step = 0; while (t < secs && !(l.won && l.id === id)) { const f = near(); if (f) { p.aim.copy(f.pos); I.aimWithMouse = false; if (p.state !== 'dead') how[id](f); } g.tick(T); t += T; low = Math.min(low, p.hp / p.maxHp); for (const m of g.foes) if (m.alive) kinds.add(m.kind + ':' + m.temper); beads.add(l.done); each?.(t); if (g.freeze > 0.5) g.freeze = 0; } I.clear(); I.virtual = null; return { id, won: l.won, secs: +t.toFixed(1), low: +low.toFixed(2), kinds: [...kinds].sort(), beads: [...beads], new: l.sealed.size - n, had, dead: p.state === 'dead' }; };
  window.run = (secs, each) => { for (let t = 0; t < secs - 1e-6; t += T) { g.tick(T); each?.(t); } }; window.lit = () => { const a = g.lesson.lamps.mesh.geometry.getAttribute('aGlow'); return Array.from(a.array, (v) => +v.toFixed(2)).slice(0, 9); /* the tenth is not one of them */ };
  window.hold = async () => { await g.late; g.manual = true; cancelAnimationFrame(g.raf); I.clear(); };
};
export async function lesson({ browser, at, check, clean, shots }) {
  const j = JSON.stringify, size = { width: 960, height: 540 }, page = async (query, run, arg, o = size) => { const s = await open(browser, at(`${query}&q=low`), o); await ready(s.page); const r = await run(s, arg); await clean('lesson', s); await s.ctx.close(); return r; };
  /** The world stands still between ticks, so what is seen has to be drawn first. */ const shoot = async (p, name) => { await p.evaluate(() => window.__HT__.game.render()); await p.screenshot({ path: join(shots, name + '.jpg'), type: 'jpeg', quality: 88 }); };
  const text = (p, q) => p.evaluate((s) => document.querySelector(s)?.textContent ?? '', q), shown = (p, q) => p.evaluate((s) => +getComputedStyle(document.querySelector(s)).opacity, q);

  const [desk, phone, words, cost] = await Promise.all([
    page('lang=en', async ({ page: p }) => {
      const out = {}; await p.evaluate(hands); await p.evaluate(() => window.hold()); out.dark = await p.evaluate(() => [window.__HT__.game.lesson.on, window.__HT__.game.lesson.lamps.mesh.visible]);
      await p.getByRole('button', { name: 'Practise' }).click(); out.start = await p.evaluate(() => { const { game: g, ui } = window.__HT__; window.run(0.5); return [ui.get().phase, g.lesson.on, g.lesson.id, g.stage, g.lesson.lamps.mesh.visible, window.lit().join(''), g.director.i]; });
      await p.waitForFunction(() => getComputedStyle(document.querySelector('.form')).opacity === '1'); out.card = [await text(p, '.form small'), await text(p, '.form p'), await text(p, '.form em'), await shown(p, '.form')]; out.said = await text(p, '.line');
      // Nobody touches him while he only cuts, and he cannot fall to those who do strike.
      out.idle = await p.evaluate(() => { const g = window.__HT__.game, q = g.player; let winds = 0; window.run(7, () => { for (const f of g.foes) if (f.st === 'wind') winds++; }); const f = g.foes[0]; f.takeHit({ dmg: 9999, dir: f.pos.clone().sub(q.pos).setY(0).normalize(), kind: 'melee', heavy: true }); return [winds, q.hp === q.maxHp, f.alive, f.hp >= 1]; });
      out.forms = []; for (let i = 0; i < 9; i++) { const r = await p.evaluate(() => { const g = window.__HT__.game, r = window.play(55); window.run(1.2); return { ...r, lit: window.lit().map((v) => (v > 0.5 ? 1 : 0)).join('') }; }); if (i === 2) { await p.waitForTimeout(400); r.stamp = await shown(p, '.form .stamp'); await shoot(p, 'lesson-sealed'); } out.forms.push(r); if (!r.won) break; if (i < 8) await p.evaluate(() => { const g = window.__HT__.game; for (let k = 0; k < 400 && g.lesson.won; k++) g.tick(1 / 60); }); }
      out.end = await p.evaluate(() => { const { game: g, ui } = window.__HT__, l = g.lesson, was = g.arts.shards, m = l.lamps.mesh, M = m.matrixWorld.clone(), high = () => { let y = 0; for (let i = 0; i < 9; i++) { m.getMatrixAt(i, M); y += M.elements[13] / 9; } return y; }, a = high(); for (let i = 0; i < 400 && !l.last; i++) g.tick(1 / 60); const all = [l.id, l.over, g.arts.shards - was]; /* the tenth has a test of its own */ l.gold = true; l.rise((W) => W.forms.all); window.run(3); const b = high(), shot = g.rig.shot, moon = g.sky.sky.uniforms.uMoon.value, foes = g.foes.filter((f) => f.alive).length; let t = 3; while (t < 20 && ui.get().phase === 'run') { g.tick(1 / 60); t += 1 / 60; } return { all, gained: g.arts.shards - was, up: [+a.toFixed(1), +b.toFixed(1)], shot, moon, foes, secs: +t.toFixed(1), phase: ui.get().phase, lamps: m.visible, held: g.fx.decals.list.filter((d) => d.hold && d !== g.fx.decals.pinned).length, kept: JSON.parse(localStorage.getItem('against-heaven.forms')) }; });
      await p.waitForTimeout(250); out.list = await p.evaluate(() => [document.querySelectorAll('.form1').length, document.querySelectorAll('.form1.sealed').length, document.activeElement?.textContent]); await shoot(p, 'lesson-list');
      // One picked from the list, the reward not given twice, then the climb.
      await p.locator('.form1').nth(5).click(); out.pick = await p.evaluate(() => { const { game: g, ui } = window.__HT__; const r = [ui.get().phase, g.lesson.id, g.lesson.sealed.size, g.rig.shot]; window.run(3); return [...r, g.foes.filter((f) => f.alive && f.st !== 'leave').map((f) => f.kind).join()]; });
      out.twice = await p.evaluate(() => { const g = window.__HT__.game, l = g.lesson, was = g.arts.shards; for (const f of ['flow', 'slip', 'parry', 'clash', 'trade', 'weave', 'light', 'spirit']) l.sealed.add(f); g.finish.cuts++; for (let i = 0; i < 600 && !l.last; i++) g.tick(1 / 60); return [l.last, g.arts.shards - was]; });
      await p.keyboard.press('KeyP'); await p.waitForTimeout(120); await p.getByRole('button', { name: 'Begin the climb' }).click(); out.climb = await p.evaluate(() => { const { game: g, ui } = window.__HT__, q = g.player; const r = [ui.get().phase, g.lesson.on, ui.get().lesson, g.lesson.lamps.mesh.visible, g.sky.sky.uniforms.uMoon.value, g.letterTo, g.rig.shot, q.realm, ui.get().wave === 'practice']; window.run(4); const f = g.foes.find((m) => m.alive); q.iframes = 0; q.state = 'free'; const hp = q.hp; q.hurt(40, q.pos.clone().setZ(9), true); return [...r, !!f && f.temper === '', +(hp - q.hp).toFixed(0)]; }); out.off = await p.evaluate(() => document.querySelector('.form').classList.contains('on'));
      return out;
    }),
    page('lang=vi&touch=1', async ({ page: p }) => {
      const out = {}; await p.evaluate(hands); await p.evaluate(() => { localStorage.setItem('against-heaven.forms', JSON.stringify({ sealed: ['flow', 'slip', 'nonsense', 'parry'], given: false })); }); await p.reload(); await ready(p); await p.evaluate(hands); await p.evaluate(() => window.hold());
      await p.getByRole('button', { name: 'Luyện chiêu' }).tap(); await p.evaluate(() => window.run(2.4)); await p.waitForTimeout(700); out.on = await p.evaluate(() => { const g = window.__HT__.game; return [g.lesson.id, g.lesson.sealed.size, window.lit().map((v) => (v > 0.5 ? 1 : 0)).join('')]; }); out.text = await text(p, '.form em');
      out.box = await p.evaluate(() => { const r = (q) => document.querySelector(q).getBoundingClientRect(), f = r('.form'), hit = (b) => !(b.right <= f.left || b.left >= f.right || b.bottom <= f.top || b.top >= f.bottom); const em = document.querySelector('.form em'), R = document.createRange(); R.selectNodeContents(em); const t = R.getBoundingClientRect(); return { over: [...document.querySelectorAll('.pad button, .realm, .vitals')].filter((e) => getComputedStyle(e).visibility !== 'hidden' && hit(e.getBoundingClientRect())).map((e) => e.className), size: parseFloat(getComputedStyle(em).fontSize), inside: t.right <= f.right && t.bottom <= f.bottom }; }); await shoot(p, 'lesson-phone');
      await p.locator('.pad .halt').tap(); await p.waitForTimeout(250); out.list = await p.evaluate(() => { const b = [...document.querySelectorAll('.form1, .forms .row button')].map((e) => e.getBoundingClientRect()), P = document.querySelector('.panel').getBoundingClientRect(); return { n: b.length, small: b.filter((r) => r.height < 44 || r.width < 44).length, fits: P.top >= 0 && P.bottom <= innerHeight && document.querySelector('.panel').scrollHeight <= document.querySelector('.panel').clientHeight + 1 }; });
      return out;
    }, null, { width: 844, height: 390, touch: true }),
    page('scene=stance&lang=en', async ({ page: p }) => p.evaluate(async () => { const { game: g, ui } = window.__HT__; await g.late; g.manual = true; cancelAnimationFrame(g.raf); const out = {}; for (const [l, touch] of [['en', false], ['en', true], ['vi', false], ['vi', true], ['zh', false], ['zh', true]]) { ui.set({ touch }); g.speak(l); g.practise(3); const c = []; for (let i = 0; i < 9; i++) { g.lesson.pick(i); g.tick(1 / 60); const e = document.querySelector('.form'); c.push([e.querySelector('small').textContent, e.querySelector('p').textContent, e.querySelector('em').textContent]); } out[l + (touch ? '-t' : '')] = c; } return out; })),
    page('scene=stance&lang=en', async ({ page: p }) => p.evaluate(async () => { const { game: g } = window.__HT__, I = g.renderer.info; await g.late; g.manual = true; cancelAnimationFrame(g.raf); const draws = () => { I.reset(); g.render(); return I.render.calls; }, mem = () => [I.memory.geometries, I.memory.textures, I.programs.length]; const before = mem(); g.practise(3); for (let i = 0; i < 90; i++) g.tick(1 / 60); const on = draws(), m = g.lesson.lamps.mesh; m.visible = false; const off = draws(); m.visible = true; const after = mem(); g.toMenu(); g.tick(1 / 60); return { lamps: on - off, before, after, gone: !m.visible, moon: g.sky.sky.uniforms.uMoon.value, held: g.fx.decals.list.filter((d) => d.hold && d !== g.fx.decals.pinned).length }; })),
  ]);

  // Exactly the same spear stroke. Only the frame in which the player presses Parry changes.
  const attempts = await page('scene=stance&lang=en&seed=5', async ({ page: p }) => p.evaluate(async () => {
    const g = window.__HT__.game, l = g.lesson, card = () => document.querySelector('.form em');
    await g.late;
    g.manual = true;
    cancelAnimationFrame(g.raf);
    return ['idle', 'early', 'late', 'parry'].map((how) => {
      g.input.clear();
      g.practise(5);
      l.pick(2);
      let pressed = -1, impact = -1;
      for (let i = 0; i < 600; i++) {
        const foe = g.foes.find((m) => m.alive && m.kind === 'spear');
        const left = foe?.threat(g.player.pos) ?? 99;
        if (pressed < 0 && ((how === 'early' && left < 0.377) || (how === 'parry' && left < 0.1) || (how === 'late' && impact >= 0 && i === impact + 6))) {
          g.input.press('parry');
          pressed = i;
        }
        g.tick(1 / 60);
        if (impact < 0 && (g.deeds.hits || g.stats.parries)) impact = i;
        if (impact >= 0 && i >= impact + 15) break;
      }
      const out = { how, pressed, impact, done: l.done, hits: g.deeds.hits, cue: l.cue, text: card().textContent, lit: card().classList.contains('cue') };
      if (how === 'early') {
        g.speak('vi');
        out.translated = card().textContent;
        g.speak('en');
        for (let i = 0; i < 110; i++) g.tick(1 / 60);
        out.restored = !l.cue && !card().classList.contains('cue') && card().textContent.startsWith('Right click');
      }
      if (how === 'late') {
        l.pick(3);
        g.tick(1 / 60);
        out.clean = !l.cue && !card().classList.contains('cue') && card().textContent !== out.text;
      }
      return out;
    });
  }));
  const [idle, early, late, parried] = attempts;
  check('lesson', 'a guard that expired before impact gives the early cue, then the instructions return', early.impact > early.pressed && early.pressed > 0 && early.hits === 1 && !early.done && early.cue === 'early' && early.lit && early.text.startsWith('Too early') && early.translated.includes('quá sớm') && early.restored, j(early));
  check('lesson', 'a press six frames after impact gives the late cue only in this form', late.impact === early.impact && late.pressed === late.impact + 6 && late.hits === 1 && !late.done && late.cue === 'late' && late.lit && late.text.startsWith('Too late') && late.clean, j(late));
  check('lesson', 'no hint for standing still or for a successful parry', idle.impact === late.impact && idle.hits === 1 && !idle.cue && !idle.lit && !idle.done && parried.impact === idle.impact && parried.done === 1 && !parried.hits && !parried.cue && !parried.lit, j([idle, parried]));

  check('lesson', 'a button in the menu leads out onto the platform, by moonlight, to the first form', !desk.dark[0] && !desk.dark[1] && j(desk.start) === j(['run', true, 'flow', 'field', true, '000000000', 0]) && desk.said.includes('Nobody here means you harm'), j([desk.dark, desk.start, desk.said]));
  check('lesson', 'a card says which it is and what to do', desk.card[0] === 'Form 1 of 9' && desk.card[1] === 'Flowing Water' && desk.card[2].startsWith('Left click') && desk.card[3] === 1, j(desk.card));
  check('lesson', 'who is only there to be cut strikes at nobody and does not die', desk.idle[0] === 0 && desk.idle[1] && desk.idle[2] && desk.idle[3], j(desk.idle));
  check('lesson', 'each of the nine comes off the way its card says', desk.forms.length === 9 && desk.forms.every((f, i) => f.won && f.id === FORMS[i] && f.new === 1), j(desk.forms.map((f) => [f.id, f.won, f.secs])));
  check('lesson', 'and with a will within half a minute', desk.forms.every((f) => f.secs < 30), j(desk.forms.map((f) => [f.id, f.secs])));
  check('lesson', 'nobody falls to practice', desk.forms.every((f) => !f.dead && f.low >= 0.249), j(desk.forms.map((f) => f.low)));
  check('lesson', 'the right people come for it', j(desk.forms.map((f) => f.kinds.at(-1))) === j(['spear:calm', 'spear:keen', 'spear:keen', 'spear:keen', 'spear:calm', 'spear:calm', 'spear:calm', 'spear:calm', 'spear:calm']) || desk.forms.every((f) => f.kinds.some((k) => k.startsWith({ finish: 'captain', light: 'caster' }[f.id] ?? 'spear'))), j(desk.forms.map((f) => f.kinds)));
  check('lesson', 'every one that comes off is a bead, then a seal, then a lantern', desk.forms.every((f, i) => f.lit === '1'.repeat(i + 1) + '0'.repeat(8 - i)) && j(desk.forms[2]?.beads) === '[0,1,2,3]' && desk.forms[2].stamp > 0.9, j(desk.forms.map((f) => [f.lit, f.beads])));
  const e = desk.end; check('lesson', 'when all nine burn he is given three shards, and the tenth is next', j(e.all) === j(['whole', false, 3]), j(e.all)); check('lesson', 'let go, they climb past the moon', e.gained === 3 && e.up[1] > e.up[0] + 1 && e.shot === 'lanterns' && e.moon === 1 && e.foes === 0, j(e)); check('lesson', 'then the list is laid out, all of them sealed, and the way up is next', e.phase === 'paused' && e.secs < 10 && !e.lamps && e.held === 0 && j(desk.list) === j([10, 10, 'Begin the climb']), j([e, desk.list])); check('lesson', 'the seals are kept', j(e.kept) === j({ sealed: FORMS, given: true, gold: false, along: false, up: 0 }), j(e.kept));
  check('lesson', 'any of them can be picked from the list', j(desk.pick) === j(['run', 'finish', 0, 'field', 'captain']), j(desk.pick)); check('lesson', 'the shards are given once', desk.twice[0] && desk.twice[1] === 0, j(desk.twice));
  check('lesson', 'the climb knows nothing of it', j(desk.climb) === j(['run', false, null, false, 0, 0, 'field', 0, false, true, 38 /* of 40, the sword's guard taken off; 13 while practising */]) && !desk.off, j([desk.climb, desk.off]));
  check('lesson', 'the seals outlast a reload, and he goes on with the next', j(phone.on) === j(['clash', 3, '111000000']), j(phone.on)); check('lesson', 'on a phone the card speaks of buttons and stands clear of them', phone.text.startsWith('Chạm') && !phone.box.over.length && phone.box.size >= 12 && phone.box.inside, j([phone.text, phone.box])); check('lesson', 'and the list fits, with room for fingers', phone.list.n === 12 && !phone.list.small && phone.list.fits, j(phone.list));
  const keys = { test: (t) => /\b(click|press|key|Space|chuột|phím|nhấn)\b|空格|鼠标|按/i.test(t) || /\b[QEVF]\b/.test(t) }, W = Object.entries(words); check('lesson', 'all nine have a name and a way to do them in each language', W.every(([, c]) => c.length === 9 && new Set(c.map((x) => x[0])).size === 9 && new Set(c.map((x) => x[1])).size === 9 && c.every((x) => x[2].length > 8)), j(W.map(([k, c]) => [k, c.length]))); check('lesson', 'by touch no key is named', W.filter(([k]) => k.endsWith('-t')).every(([, c]) => c.every((x) => !keys.test(x[2]))), j(W.filter(([k]) => k.endsWith('-t')).flatMap(([, c]) => c.map((x) => x[2]).filter((t) => keys.test(t)))));
  check('lesson', 'the lanterns are one draw, and none outside', cost.lamps === 1 && cost.gone && cost.moon === 0 && cost.held === 0, j(cost)); check('lesson', 'nothing is built for it while it runs', cost.after[0] <= cost.before[0] + 1 && cost.after[1] <= cost.before[1] && cost.after[2] === cost.before[2], j(cost));
}
