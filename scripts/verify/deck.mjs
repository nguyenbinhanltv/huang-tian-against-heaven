// What the host sends: always the same on the first climb, dealt anew on every later one, and never more than the land can hold.
import { open, ready } from './browser.mjs';

export async function deck({ browser, at, check, clean, share = [1, 1] }) {
  const j = JSON.stringify, mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
  const jobs = [
    async () => {
      const s = await open(browser, at('scene=stance&lang=en&q=low'), { width: 640, height: 360 }); await ready(s.page);
      const r = await s.page.evaluate(() => {
        const D = window.__HT__.game.director.deck, S = 'spear', C = 'caster', K = 'captain', base = [[[[S, S, S], [S, S, C]], 1], [[[S, S, C], [S, S, S, C, C]], 1], [[[K, S, S], [S, S, C, C]], 0], [[[K, C, C], [K, S, S, C]], 1]], out = {};
        for (let cycle = 1; cycle <= 6; cycle++) { const L = []; for (let seed = 1; seed <= 300; seed++) { D.seed(seed * 7919); L.push(base.map(([g, line]) => D.deal(g, line, cycle))); } out[cycle] = L; }
        D.seed(5); const a = JSON.stringify(base.map(([g, l]) => D.deal(g, l, 3))); D.seed(5); const b = JSON.stringify(base.map(([g, l]) => D.deal(g, l, 3))); return { base, out, same: a === b };
      }); clean('deck', s); await s.ctx.close();
      const W = { spear: 1, caster: 1.5, bearer: 2, captain: 3.5 }, worth = (h) => h.reduce((a, k) => a + W[k], 0), n = (h, k) => h.filter((x) => x === k).length, want = r.base.map((x) => x[0]);
      check('deck', 'the first climb sends what it always sent', r.out[1].every((L) => j(L) === j(want)));
      const later = [2, 3, 4, 5, 6].flatMap((c) => r.out[c]);
      check('deck', 'one seed always deals the same climb', r.same); check('deck', 'another seed deals another one', new Set(r.out[2].map(j)).size > 200, `${new Set(r.out[2].map(j)).size} different of 300`);
      check('deck', 'never more than six in a group, and never none', later.flat(2).every((h) => h.length >= 2 && h.length <= 6), `${Math.max(...later.flat(2).map((h) => h.length))} at most`);
      check('deck', 'a group that a captain led is still led by one, and no other is', later.every((L) => L.every((w, i) => w.every((h, k) => (n(h, 'captain') > 0) === want[i][k].includes('captain')))));
      check('deck', 'the group that falls in has spears enough for a line', later.every((L) => L.every((w, i) => n(w[r.base[i][1]], 'spear') >= 2)));
      check('deck', 'no company comes again within the next four', later.every((L) => { const f = L.flat().map((h) => h.join()); return f.every((h, i) => !f.slice(Math.max(0, i - 4), i).includes(h)); }));
      check('deck', 'nine later climbs of ten bring a shieldbearer, and never more than two together', later.filter((L) => L.flat(2).includes('bearer')).length > later.length * 0.9 && later.flat(2).every((h) => n(h, 'bearer') <= 2), `${((100 * later.filter((L) => L.flat(2).includes('bearer')).length) / later.length).toFixed(0)}%`);
      { const L = later.filter((c) => c.slice(1).flat().some((h) => n(h, 'caster') >= 3)); check('deck', 'every later climb sends three envoys together at least once, after the first wave', L.length === later.length, `${L.length} of ${later.length}`); }
      check('deck', 'two captains at once only from the third climb on', r.out[2].flat(2).every((h) => n(h, 'captain') < 2) && r.out[3].flat(2).some((h) => n(h, 'captain') === 2));
      const by = [1, 2, 3, 4, 5, 6].map((c) => +mean(r.out[c].flat(2).map(worth)).toFixed(2)); check('deck', 'every climb is a little stronger than the last, up to a limit', by.every((x, i) => !i || x >= by[i - 1] - 0.05) && by[1] > by[0] && by[5] - by[0] < 3.4, by.join(', '));
      const off = [2, 3, 4].flatMap((c) => r.out[c].flatMap((L) => L.flatMap((w, i) => w.map((h, k) => worth(h) - worth(want[i][k]) - Math.min(3.2, (c - 1) * 0.8))))); check('deck', 'and every group is about as strong as its place asks for', Math.max(...off.map(Math.abs)) <= 1.6, `${Math.min(...off).toFixed(1)} to ${Math.max(...off).toFixed(1)}`);
    },
    // Two second climbs, fought by the bot with what a first climb leaves in its hands.
    async () => Promise.all([7, 99].map(async (seed) => {
      const s = await open(browser, at(`bot=1&q=low&lang=en&seed=${seed}`), { width: 640, height: 360 }); await ready(s.page);
      const r = await s.page.evaluate(async (seed) => {
        const g = window.__HT__.game, ui = window.__HT__.ui, met = {}, roads = [], T = performance.now(); g.manual = true; const take = g.director.take.bind(g.director); g.director.take = (r) => { roads.push(r); take(r); }; g.startRun(seed); let most = 0, line = 0, end = 'time'; const D = g.director, dealt = []; const deal = D.deck.deal.bind(D.deck); D.deck.deal = (...a) => { const got = deal(...a); dealt.push(got.map((h) => h.length)); return got; };
        g.player.realm = 2; for (let i = 0; i < 6; i++) { let done = false; D.offer(() => { done = true; }); while (!done) await new Promise((r) => setTimeout(r, 20)); } g.continueRun(); const spawn = g.spawn.bind(g); g.spawn = (k, ...a) => { const w = ui.get().wave; (met[w] ??= []).push(k); return spawn(k, ...a); };
        while (performance.now() - T < 45000) { const u = ui.get(); if (u.phase === 'draft' || u.phase === 'loot' || u.phase === 'talk') { await new Promise((r) => setTimeout(r, 70)); continue; } if (u.phase !== 'run') { end = u.phase; break; } if (g.stage === 'ledge') { end = 'ledge'; break; } for (let i = 0; i < 20; i++) g.tick(1 / 60); most = Math.max(most, g.foes.filter((f) => f.alive).length); if (g.drill.held > line) line = g.drill.held; } return { met, roads, most, line, end, dealt, time: g.stats.time };
      }, seed); clean('deck', s); await s.ctx.close();
      check('deck', `seed ${seed}: the bot fights its way through every wave of a second climb`, r.end === 'ledge', `${r.end} after ${r.time.toFixed(0)} s`); check('deck', `seed ${seed}: they come as they were dealt`, ['skirmish', 'captain'].every((w, i) => (r.met[w] ?? []).length === r.dealt[i + 1].reduce((a, b) => a + b, 0)) && (r.met.banners ?? []).length > 3, j([r.dealt, r.met.banners])); check('deck', `seed ${seed}: whoever takes the hard roads meets whoever waits there`, !r.roads.includes('bones') || r.met.ambush?.includes('captain'), j(r.roads)); check('deck', `seed ${seed}: seven at a time at most, and a line is drawn up`, r.most <= 7 && r.line >= 1, `${r.most} at once, ${r.line} lines`);
    })),
  ];
  await Promise.all(jobs.filter((_, i) => i % share[1] === share[0] - 1).map((f) => f()));
}
