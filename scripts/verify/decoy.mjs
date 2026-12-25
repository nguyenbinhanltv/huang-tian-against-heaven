// The false shadow of a dash: how it is won, who goes for it, what that costs him, and who is not taken in.
import { open, ready } from './browser.mjs';

export async function decoy({ browser, at, check, clean }) {
  const j = JSON.stringify, s = await open(browser, at('scene=stance&lang=en&q=low'), { width: 960, height: 540 }); await ready(s.page);
  const r = await s.page.evaluate(() => {
    const g = window.__HT__.game, p = g.player, K = g.decoy, T = 1 / 120, out = {}, tick = (n = 1) => { for (let i = 0; i < n; i++) g.tick(T); }, wait = (t) => tick(Math.round(t / T)); g.manual = true;
    const bare = (own = true) => { g.startRun(7); g.director.hold(); g.inFight = true; p.realm = 2; p.hp = p.maxHp; p.god = true; wait(0.1); g.input.clear(); g.input.virtual = { x: 0, y: 0 }; K.clear(); K.own = own; p.place(0, 6, Math.PI); p.iframes = 0; }, post = (k, x, z) => { const f = g.spawn(k, x, z, 6); wait(1); f.pos.set(x, 0, z); f.hp = f.max = 1e5; f.stunT = 0; f.st = 'stalk'; f.t = 0; f.cd = f.lanceCd = f.bloodCd = f.skyCd = 99; return f; };
    const dash = (x = 1, y = 0) => { g.input.virtual = { x, y }; g.input.press('dash'); tick(2); g.input.virtual = { x: 0, y: 0 }; const n = K.left; wait(0.4); return n; };
    // won, not given: a new climb has none, the climb after a duel has it
    bare(false); out.none = [dash(), K.alive]; g.continueRun(); out.won = K.own; out.told = [...document.querySelectorAll('body *')].some((e) => !e.children.length && e.textContent === 'The Parted Shadow'); g.startRun(9); out.fresh = K.own;
    // it stands where the dash began, for its time, and not again at once
    { bare(); const a = K.left; dash(); out.where = [+K.at.x.toFixed(1), +K.at.z.toFixed(1), K.left - a, K.ghosts.group.children.filter((o) => o.visible).length]; const n = K.left; dash(-1); out.again = K.left - n; let t = 0.8; while (K.alive && t < 6) { tick(); t += T; } out.secs = +t.toFixed(1); out.after = K.ghosts.group.children.filter((o) => o.visible).length; wait(6 - t); p.dashN = 2; const m = K.left; dash(); out.next = K.left - m; }
    // a spearman's thrust goes for it; the hero, off to the side, is left alone
    const blow = (kind, own, setup) => { bare(own); const f = post(kind, -0.3, 3.6); p.god = false; p.hp = p.maxHp; dash(1); f.pos.set(0, 0, 4); f.token = true; f.cd = 0; const c = p.charge = 0, h = p.hp, n = K.taken; setup?.(f); let t = 0; while (t < 4 && K.taken === n && p.hp === h && (t < 2.2 || own)) { p.place(5.2, 6, Math.PI); tick(); t += T; } const o = { taken: K.taken - n, hurt: p.hp < h, open: +f.openT.toFixed(1), stun: +f.stunT.toFixed(1), charge: +(p.charge - c).toFixed(2), alive: K.alive }; p.god = true; return o; };
    out.spear = blow('spear', true); out.captain = blow('captain', true); out.plain = blow('spear', false);
    { bare(); const f = post('caster', 0, 0), h = p.hp; dash(1); f.pos.set(0, 0, 0); f.cd = 0; const n = K.taken; let t = 0; p.god = false; while (t < 3 && K.taken === n) { p.place(5.2, 6, Math.PI); f.skyCd = 9; tick(); t += T; } out.bolt = [K.taken - n, p.hp === h, +f.openT.toFixed(1), g.shots.list.filter((q) => q.hostile && !q.gone).length]; p.god = true; }
    // beside his own shadow he is struck like ever
    { bare(); const f = post('spear', 0, 4); dash(1); f.pos.set(0, 0, 3.9); f.token = true; f.cd = 0; p.god = false; p.hp = p.maxHp; const h = p.hp; let t = 0; while (t < 3 && p.hp === h) { p.place(0.5, 6, Math.PI); p.iframes = 0; K.t = Math.min(K.t, 1); tick(); t += T; } out.beside = p.hp < h; p.god = true; }
    // who is not taken in
    { bare(); const f = post('spear', 0, 3); dash(1); const seen = () => K.seen(f) === K.at; out.who = { stalk: seen() }; f.st = 'rank'; out.who.rank = seen(); f.st = 'stalk'; f.temper = 'calm'; out.who.guest = seen(); f.temper = null; g.setStage('dell'); out.who.gone = K.alive; bare(); const n = K.left; g.inFight = false; dash(1); out.who.peace = K.left - n; g.inFight = true; g.setStage('boss'); K.rest = 0; dash(1); out.who.sea = K.left - n; g.setStage('field'); }
    // the mark over a foe who has turned to the shadow
    { bare(); const f = post('spear', 0, 3.6); dash(1); f.st = 'wind'; f.move = 'e_thrust'; f.t = 0; f.strikeAt = 0.5; f.struck = false; p.place(4.4, 5, 0); const a = f.threat(p.pos); K.clear(); const b = f.threat(p.pos); out.mark = [a, +b.toFixed(1)]; }
    { bare(); const calls = () => { g.renderer.info.reset(); g.render(); return g.renderer.info.render.calls; }; dash(1); const on = calls(); K.ghosts.group.visible = false; out.draws = on - calls(); K.ghosts.group.visible = true; }
    return out;
  });
  clean('decoy', s); await s.ctx.close();
  check('decoy', 'nobody has it on a first climb; the climb after a won duel does, and says so', r.none[0] === 0 && !r.none[1] && r.won && r.told && !r.fresh, j([r.none, r.won, r.told, r.fresh])); check('decoy', 'it stands where the dash began, for 2.2 seconds, and there is no other for six', r.where[0] === 0 && r.where[1] === 6 && r.where[2] === 1 && r.where[3] === 1 && r.again === 0 && Math.abs(r.secs - 2.2) < 0.5 && r.after === 0 && r.next === 1, j([r.where, r.again, r.secs, r.after, r.next]));
  for (const k of ['spear', 'captain']) check('decoy', `a ${k}'s blow goes for it, not for him, and leaves the ${k} open`, r[k].taken === 1 && !r[k].hurt && r[k].open > 2 && r[k].stun > 0.2 && r[k].charge === 0.5 && !r[k].alive, j(r[k])); check('decoy', 'without it the same spearman never strikes a shadow', r.plain.taken === 0 && r.plain.open <= 0, j(r.plain));
  check('decoy', 'an envoy\'s bolt goes for it too and ends there', r.bolt[0] === 1 && r.bolt[1] && r.bolt[2] > 2 && r.bolt[3] === 0, j(r.bolt)); check('decoy', 'whoever stays beside his shadow is struck all the same', r.beside, j(r.beside)); check('decoy', 'who keeps his place in a drill, and who came to talk, are not taken in', r.who.stalk && !r.who.rank && !r.who.guest, j(r.who)); check('decoy', 'none outside a fight, none on the still sea, and none left behind in another place', !r.who.gone && r.who.peace === 0 && r.who.sea === 0, j(r.who));
  check('decoy', 'no threat mark for a blow that is meant for the shadow', r.mark[0] === 99 && r.mark[1] === 0.5, j(r.mark)); check('decoy', 'it costs at most two draws', r.draws > 0 && r.draws <= 2, `${r.draws}`);
}
