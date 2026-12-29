// Three languages, and never two at once: the dictionaries themselves, what every screen says, and how a language is chosen.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ready } from './browser.mjs';
import { LANGS, layouts } from './touch.mjs';

const HAN = /[\u2e80-\u303f\u31c0-\u9fff\uf900-\ufaff\ufe30-\ufe4f\uff00-\uffef]/u, MARKS = /[\u00c0-\u00d6\u00d8-\u00f6\u00f8-\u024f\u1e00-\u1eff]/u, CODE = { en: 'en', vi: 'vi', zh: 'zh-Hans' };
const load = async (root) => Object.fromEntries(await Promise.all(LANGS.map(async (l) => [l, (await import(pathToFileURL(join(root, 'src/i18n', l + '.ts')).href))[l]])));
/** What a sentence with holes in it says when they are filled with figures, so that only its own words are left. */
const filled = (f) => [['7', 1], ['7', 2], [1, 2], ['', 0], [true], [false]].flatMap((a) => { try { return [f(...a)]; } catch { return []; } }).flat().filter((s) => typeof s === 'string' && !/undefined|NaN|true|false/.test(s));
/** Every path in a dictionary with everything that can be read there. */
const leaves = (o, at = '', out = new Map()) => { for (const [k, v] of Object.entries(o)) { if (k === 'code') continue; const p = at ? `${at}.${k}` : k; if (typeof v === 'function') out.set(p, filled(v)); else if (v && typeof v === 'object') leaves(v, p, out); else out.set(p, typeof v === 'string' ? [v] : []); } return out; };
/** A key is named by a hole in the sentence, `{sense}`. On screen something from `bind` stands there, so here it is a figure. */
const KEYHOLE = /\{!?(\w+)\}/g, plug = (m) => new Map([...m].map(([k, v]) => [k, v.map((s) => s.replace(KEYHOLE, '7'))]));
const tokens = (s) => s.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
/** What is wrong with a line that ought to be in one language: letters of another, or a word its dictionary does not have. */
const judge = (dict) => {
  const own = Object.fromEntries(LANGS.map((l) => [l, new Set([...plug(leaves(dict[l])).values()].flat().flatMap(tokens))]));
  return (l, s) => {
    if (s.normalize('NFC') !== s) return 'letters taken apart'; if (l !== 'zh' && HAN.test(s)) return 'Chinese'; if (l === 'en' && MARKS.test(s)) return 'accents';
    if (l === 'zh') { const odd = s.replace(/WebGL/g, '').match(/[\p{Script=Latin}]{2,}/u); return odd ? `“${odd[0]}”` : /[\u4e00-\u9fff][,.?!:;()]|[,?!:;()][\u4e00-\u9fff]/u.test(s) ? 'Western punctuation' : ''; }
    const odd = tokens(s).find((t) => t.length > 1 && !own[l].has(t)); return odd ? `“${odd}”` : '';
  };
};

/** Without a browser, so CI runs it too. */
export async function words({ check, root }) {
  const dict = await load(root), raw = Object.fromEntries(LANGS.map((l) => [l, leaves(dict[l])])), all = Object.fromEntries(LANGS.map((l) => [l, plug(raw[l])])), say = judge(dict), { en, vi, zh } = all;
  const named = (l, k) => [...new Set((raw[l].get(k) ?? []).flatMap((s) => [...s.matchAll(KEYHOLE)].map((m) => m[1])))].sort().join(), known = new Set([...Object.keys(dict.en.bind.names), 'pause', 'arms']), lost = [...raw.en.keys()].flatMap((k) => LANGS.filter((l) => named(l, k) !== named('en', k) || named(l, k).split(',').some((b) => b && !known.has(b))).map((l) => `${l} ${k}: ${named(l, k)}`)); check('words', 'the same keys are named in all three, and every one of them exists', !lost.length && [...raw.en.keys()].some((k) => named('en', k)), lost.slice(0, 6).join(' | '));
  const holes = LANGS.flatMap((l) => LANGS.flatMap((m) => [...all[m].keys()].filter((k) => !all[l].has(k) && !k.startsWith('glyph.')).map((k) => `${l} lacks ${k}`))); check('words', 'all three say everything the others say', !holes.length, holes.slice(0, 6).join(', ') || `${en.size} entries each`);
  const mixed = LANGS.flatMap((l) => [...all[l]].flatMap(([k, v]) => v.map((s) => [s, say(l, s)]).filter(([, w]) => w).map(([s, w]) => `${l} ${k}: ${w} in “${s}”`))); check('words', 'no dictionary borrows from another', !mixed.length, mixed.slice(0, 6).join(' | '));
  const left = [...vi].filter(([k, v]) => k !== 'ms' && v.some((s, i) => /\p{L}{2}/u.test(s) && en.get(k)?.[i] === s)).map(([k, v]) => `${k} “${v[0]}”`); check('words', 'nothing was left in English in the Vietnamese one', !left.length, left.slice(0, 8).join(', '));
  const long = ['vi', 'en'].flatMap((l) => Object.entries(dict[l].cards).flatMap(([id, c]) => c.verse.filter((s) => [...s].length > 28).map((s) => `${l} ${id} ${[...s].length}`))); check('words', 'every verse fits its slip', !long.length, long.join(', ')); check('words', 'every sign has a character in Chinese, and is drawn in the others', Object.keys(dict.zh.glyph).length > 12 && !Object.keys(dict.en.glyph).length && !Object.keys(dict.vi.glyph).length && Object.keys(dict.zh.glyph).every((g) => readFileSync(join(root, 'src/styles.css'), 'utf8').includes(`[data-g="${g}"]`)));
  const files = []; const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); if (statSync(p).isDirectory()) walk(p); else if (/\.(tsx?|css)$/.test(f)) files.push(p); } }; walk(join(root, 'src')); files.push(join(root, 'index.html'), join(root, 'public/manifest.webmanifest'));
  const stray = files.filter((f) => !f.includes(sep + 'i18n' + sep)).filter((f) => { const s = readFileSync(f, 'utf8'); return HAN.test(s) || MARKS.test(s); }).map((f) => relative(root, f)); check('words', 'words are kept in the dictionaries and nowhere else', !stray.length, stray.join(', '));
  const man = LANGS.map((l) => { const m = JSON.parse(readFileSync(join(root, 'public', l === 'en' ? 'manifest.webmanifest' : `manifest.${l}.webmanifest`), 'utf8')); return m.name === dict[l].title && m.lang === CODE[l] && m.id === './' ? '' : l; }).filter(Boolean); check('words', 'the home screen gets the name in the same language', !man.length, man.join(', ')); void zh;
}

/** Everything the page says at this moment, aloud or in writing. Key caps, the buttons that name the languages, and a line still being written (it stands whole beside it, for screen readers) are left out. */
const heard = () => {
  const own = document.documentElement.lang, out = [document.title, document.querySelector('meta[name=description]').content, document.querySelector('meta[name=apple-mobile-web-app-title]').content], ours = (e) => !e.closest('script, style, kbd, .dbg, .ref, .langs button[lang], .speech [aria-hidden]') && e.closest('[lang]').lang === own;
  const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT); for (let t; (t = walk.nextNode()); ) if (t.textContent.trim() && ours(t.parentElement)) out.push(t.textContent.trim());
  for (const k of ['aria-label', 'title', 'placeholder', 'alt', 'aria-description']) for (const e of document.querySelectorAll(`body [${k}]`)) if (e.getAttribute(k) && ours(e)) out.push(e.getAttribute(k)); return [...new Set(out)];
};

export async function tongues({ browser, at, check, shots, root }) {
  const dict = await load(root), wrong = judge(dict), listen = async (page, l) => (await page.evaluate(heard)).map((s) => [s, wrong(l, s)]).filter(([, w]) => w).map(([s, w]) => `${l}: ${w} in “${s.slice(0, 40)}”`);
  const visit = async (o, q, until = true) => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...o }), page = await ctx.newPage(), problems = []; page.on('console', (m) => m.type() === 'error' && problems.push(m.text())); page.on('pageerror', (e) => problems.push(e.message)); await page.goto(at(q), { waitUntil: 'domcontentloaded' }); await page.waitForFunction(() => window.__HT__ || document.querySelector('.loading')); if (until) await ready(page); return { ctx, page, problems }; };
  const dressed = (page) => page.evaluate(() => [document.documentElement.lang, document.title, document.querySelector('link[rel=manifest]').getAttribute('href')]);

  /** Who sees what on a first visit. */
  const greet = async () => {
    const want = { 'vi-VN': 'vi', 'zh-CN': 'zh', 'zh-Hant-TW': 'zh', 'en-GB': 'en', 'fr-FR': 'en' }, got = await Promise.all(Object.entries(want).map(async ([locale, l]) => { const { ctx, page } = await visit({ locale }, '', false), [code, title] = await dressed(page), first = await listen(page, l); await ctx.close(); return code === CODE[l] && title === dict[l].title && !first.length ? '' : `${locale} got ${code} ${first[0] ?? ''}`; }));
    check('tongues', 'a newcomer is met in the language of the browser, or in English', !got.some(Boolean), got.filter(Boolean).join(', ')); const { ctx, page } = await visit({ locale: 'vi-VN' }, 'lang=zh', false); check('tongues', 'a link can choose', (await dressed(page))[0] === 'zh-Hans'); await ctx.close();
  };
  /** Picking one in the menu, then again in the middle of a fight. */
  const change = async () => {
    const { ctx, page, problems } = await visit({ locale: 'en-US' }, 'seed=5'), until = (f, a) => page.waitForFunction(f, a, { timeout: 6000 }).then(() => true, () => false), get = (f, a) => page.evaluate(f, a), pick = (name) => page.getByRole('button', { name, exact: true }).click();
    await pick('Tiếng Việt'); const [code, title, man] = await dressed(page); check('tongues', 'the menu changes language at once, page title and home screen name with it', code === 'vi' && title === 'Nghịch Thiên' && man.endsWith('manifest.vi.webmanifest') && (await get(async (u) => (await (await fetch(u)).json()).name, man)) === title && !(await listen(page, 'vi')).length); await page.reload(); await ready(page); check('tongues', 'and keeps it for the next visit', (await dressed(page))[0] === 'vi');
    await page.getByRole('button', { name: dict.vi.menu.begin }).click(); await until(() => window.__HT__.ui.get().phase === 'run'); await get(() => { const g = window.__HT__.game; g.player.god = true; g.player.charge = 2; g.input.press('n1'); }); await until(() => window.__HT__.game.player.woven.length === 1);
    await get(() => { const { game: g, ui } = window.__HT__; g.hud.toast((W) => W.fusions.thunderfire ?? Object.values(W.fusions)[0]); g.hud.line((W) => W.lines.part, 9); g.hud.place('grotto', 9); ui.note((W) => W.notes.shards(2), '#fff'); }); await page.keyboard.press('Escape'); await until(() => window.__HT__.ui.get().phase === 'paused');
    const shown = () => get(() => ({ line: document.querySelector('.line').classList.contains('on') && document.querySelector('.line p').textContent, place: document.querySelector('.place').classList.contains('on') && document.querySelector('.place p').textContent, pip: document.querySelector('.pip em').textContent, sign: document.querySelector('.pip em').dataset.g, note: document.querySelector('.notes li')?.textContent, realm: document.querySelector('.realm p').textContent }));
    const bad = [], seen = []; for (const [name, l] of [['中文', 'zh'], ['English', 'en'], ['Tiếng Việt', 'vi'], ['中文', 'zh']]) { await pick(name); await page.waitForTimeout(120); bad.push(...(await listen(page, l))); const s = await shown(), W = dict[l]; seen.push(s); if (s.line !== [W.lines.part].flat()[0] || s.place !== W.places.grotto[0] || s.pip !== (W.glyph.talisman ?? '') || s.sign !== 'talisman' || !s.note?.includes(W.notes.shards(2)) || s.realm !== W.realms.foundation) bad.push(`${l}: ${JSON.stringify(s)}`); }
    check('tongues', 'changing it while paused says again whatever is on the screen', !bad.length, bad.slice(0, 3).join(' | ')); await page.screenshot({ path: join(shots, 'tongues-paused.jpg'), type: 'jpeg', quality: 88 }); await page.getByRole('button', { name: dict.zh.pause.resume }).click(); check('tongues', 'and the fight goes on', await until(() => window.__HT__.ui.get().phase === 'run')); check('tongues', 'no errors on the way', !problems.length, problems.slice(0, 2).join(' | ')); await ctx.close();
  };
  /** The names are painted on the slips in the well, and every knot has a card to read. */
  const well = async () => {
    const { ctx, page, problems } = await visit({}, 'scene=meridians&lang=en'), far = await page.evaluate(() => {
      const g = window.__HT__.game;
      // Repeated reads of the live texture can switch Chromium from GPU to CPU
      // rasterization mid-test. Read 1:1 copies so all four draws use the same path.
      const copy = document.createElement('canvas');
      const { width, height } = g.well.tSlip.value.image;
      copy.width = width; copy.height = height;
      const scan = copy.getContext('2d', { willReadFrequently: true });
      const ink = (l) => {
        g.speak(l); g.step(0);
        const c = g.well.tSlip.value.image;
        if (c.width !== width || c.height !== height) throw Error('Slip sheet resized while switching languages');
        scan.clearRect(0, 0, width, height);
        scan.drawImage(c, 0, 0);
        return scan.getImageData(0, 0, width, height).data;
      };
      const off = (a, b) => { let d = 0; for (let i = 0; i < a.length; i += 4) d += Math.abs(a[i] - b[i]); return +(d / (a.length / 4)).toFixed(3); };
      const vi = ink('vi'), zh = ink('zh'), en = ink('en'), back = ink('vi');
      return { vi_zh: off(vi, zh), vi_en: off(vi, en), zh_en: off(zh, en), back: off(vi, back) };
    });
    check('tongues', 'the slips in the well are painted again, with nothing of the old names left', Math.min(far.vi_zh, far.vi_en, far.zh_en) > 0.5 && far.back < 0.05, JSON.stringify(far));
    const bad = []; for (const l of LANGS) { const cards = await page.evaluate(async (l) => { const { game: g, ui } = window.__HT__, out = []; g.speak(l); for (const k of g.arts.tree.knots) { ui.set({ mark: k.id }); await new Promise((r) => queueMicrotask(() => queueMicrotask(r))); out.push([k.id, document.querySelector('.told h3').textContent, document.querySelector('.told p').textContent]); } return out; }, l); const names = new Map(); for (const [id, n, t] of cards) { if (names.has(n)) bad.push(`${l}: ${id} and ${names.get(n)} are both ${n}`); names.set(n, id); if (!n || !t) bad.push(`${l}: ${id} is blank`); for (const s of [n, t]) { const w = wrong(l, s); if (w || /undefined|NaN/.test(s)) bad.push(`${l} ${id}: ${w} in “${s}”`); } } if (cards.length < 100) bad.push(`${l}: ${cards.length} cards`); }
    check('tongues', 'every knot has its own name and says what it does', !bad.length, bad.slice(0, 4).join(' | ')); check('tongues', 'no errors in the well', !problems.length, problems.slice(0, 2).join(' | ')); await ctx.close();
  };
  await Promise.all([greet(), change(), well()]);
}
/** Every screen on a desk, in every language: nothing cut off, nothing over anything else, nothing said in another tongue. */
export async function desk(o) {
  const wrong = judge(await load(o.root)); const [share, of] = o.share; await layouts({ ...o, part: 'desk', touch: false, sizes: [[1280, 720], [1366, 625], [960, 600], [1920, 1080]], hear: async (page, l) => (await page.evaluate(heard)).map((s) => [s, wrong(l, s)]).filter(([, w]) => w).map(([s, w]) => `${w} in “${s.slice(0, 40)}”`), screens: ['', 'stance', 'tribulation', 'boss', 'chain', 'ring', 'dell', 'court', 'inheritance', 'loot', 'armoury', 'forging', 'armoury:r', 'forging:wf', 'parley', 'dare', 'herbs', 'steal', 'knot', 'knot:q', 'knot:e', 'lesson', 'lesson+paused', 'tenth', 'tenth+paused', '+paused', '+dead', '+victory', '!', '+victory!'].filter((_, i) => i % of === share - 1) });
}
