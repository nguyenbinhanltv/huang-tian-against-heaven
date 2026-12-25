import type { Target } from './combat';
import type { Foe } from './enemies';
import type { Game } from './Game';
import { SENSE, stageRadius, type Element, type WeaponId } from './tuning';
import { LINES } from './parley';
import { ui } from './store';
import { hyp } from './util';

const PLANS: Element[][] = [['talisman', 'thunder', 'flame', 'blade'], ['blade', 'flame', 'thunder', 'blade'], ['thunder', 'blade', 'flame', 'thunder']]; const KEY = { talisman: 'n1', blade: 'n2', thunder: 'n3', flame: 'n4' } as const;
/** Self-play driver (?bot=1). It uses the same input buffer a player does, so the whole loop can be verified unattended. */
export class Bot {
  private t = 0; private plan = 0; private think = 0; private side = 1; private dodge = 0; private want: WeaponId = 'jian'; private pick = 0;
  /** 1 reacts to everything; lower values miss that share of threats, which is how difficulty is checked. */
  skill = 1; private judged = 0; private alert = true; /** The light on its way down, and whether it stands under it to turn it back. */ private light: unknown = null; private stand = false;
  constructor(private g: Game) {}
  update(dt: number) {
    const g = this.g, p = g.player, i = g.input; this.t += dt; this.think -= dt; this.dodge -= dt; if (p.state === 'dead' || p.state === 'rite' || dt <= 0) { i.virtual = { x: 0, y: 0 }; return; } if (this.roam(dt)) return;
    let soon = 99; for (const f of g.foes) soon = Math.min(soon, f.threat(p.pos)); for (const s of g.shots.list) if (s.hostile && s.dmg > 0) { const d = hyp(s.p.x - p.pos.x, s.p.z - p.pos.z); if (d < 5) soon = Math.min(soon, (d - 0.6) / s.speed); } if (g.boss.alive && g.boss.st !== 'gone' && (g.boss.pos.distanceTo(p.pos) < 6 || g.boss.st === 'charge' || g.boss.st === 'sever' || g.boss.st === 'spires' || g.boss.st === 'shade')) soon = Math.min(soon, g.boss.nextStrike);
    this.judged -= dt; if (this.judged <= 0) { this.judged = 0.6; this.alert = Math.random() < this.skill; }
    const tide = this.alert && g.boss.tideOn && g.boss.nextStrike < 0.12, bolt = g.tribulation.threat(p.pos), sky = g.pillars.threat(p.pos), th = sky.time < bolt.time ? sky : bolt, rift = g.rifts.threat(p.pos), by = rift.time < th.time ? rift : th; const mv = { x: 0, y: 0 }; if (tide) { mv.y = 1; i.virtual = mv; i.press('dash'); return; } if (this.alert && Math.min(soon, th.time) < 0.13 && p.parryT <= 0) i.press('parry');
    if (sky.bolt !== this.light) { this.light = sky.bolt; this.stand = this.skill >= 0.6 && Math.random() < 0.6; }
    if (this.alert && by.bolt && by.time > (by === rift ? 0 : 0.16) && !(by === sky && this.stand)) { const dx = p.pos.x - by.bolt.x, dz = p.pos.z - by.bolt.z, l = hyp(dx, dz) || 1; mv.x = dx / l; mv.y = -dz / l; if (hyp(p.pos.x, p.pos.z) > stageRadius(g.stage) - 4.5) { mv.x = -p.pos.x / 20; mv.y = p.pos.z / 20; } i.virtual = mv; if (by.time < (by === rift ? 0.18 : 0.5) && this.dodge < 0) { i.press('dash'); this.dodge = 0.5; } return; }
    if (g.boss.st === 'shade') { i.virtual = mv; return; } // nothing to strike at: it waits for the glint
    if (g.tribulation.rod.ready && this.skill >= 0.6 && !p.woven.length) i.press('release');
    if (g.drill.on && this.skill >= 1) { i.virtual = mv; return; } // it stands and waits for the beat
    const w = g.ward, foe = g.nearest(p.pos, 60), t: Target | null = g.rally.alive && this.skill >= 0.6 && g.rally.pos.distanceTo(p.pos) < Math.max(3, foe ? foe.pos.distanceTo(p.pos) + 1 : 99) ? g.rally : w.alive && this.skill >= 1 && w.pos.distanceTo(p.pos) < Math.max(2, foe ? foe.pos.distanceTo(p.pos) : 99) ? w : foe; if (this.think <= 0) { this.think = 0.25; const pl = PLANS[this.plan % PLANS.length]!; const lent = g.pillars.lent.left > 0 && this.skill >= 0.6 /* light to call down: a talisman, and go */, full = lent ? p.woven[p.woven.length - 1] === 'talisman' : p.woven.length >= p.slots; if (!full && p.charge >= 1 && p.woven.length < p.slots) i.press(KEY[lent ? 'talisman' : pl[p.woven.length % 4]!]); if ((full || p.woven.length >= p.slots) && t && t.pos.distanceTo(p.pos) < 11) { i.press('release'); if (!lent) this.plan++; } if (Math.random() < 0.1) this.side *= -1; }
    if ((this.pick -= dt) <= 0) { this.pick = 2.6; const near = g.foes.filter((f) => f.alive && f.pos.distanceTo(p.pos) < 5.5).length; this.want = near >= 3 || (t && (t as Partial<Foe>).shut) ? 'cleaver' : g.boss.alive && g.boss.st === 'stagger' ? 'cleaver' : p.charge < 1 ? 'jian' : 'thorn'; } if (p.arm !== this.want) i.press('swap');
    if (t) { const dx = t.pos.x - p.pos.x, dz = t.pos.z - p.pos.z, d = hyp(dx, dz) || 1; if (d > p.w.attacks[0]!.reach - 0.1) { mv.x = dx / d; mv.y = -dz / d; if (d > 9 && this.dodge < 0 && !g.boss.tideOn) { i.press('dash'); this.dodge = 1.2; } } else { mv.x = (dz / d) * 0.2 * this.side; mv.y = (dx / d) * 0.2 * this.side; if (soon > 0.3) i.press('attack'); } p.aim.copy(t.pos); } else if (g.grove.waiting) { const dx = g.grove.pos.x - p.pos.x, dz = g.grove.pos.z - p.pos.z, d = hyp(dx, dz) || 1; mv.x = dx / d; mv.y = -dz / d; } else if (g.cache.here) { const dx = g.cache.pos.x - p.pos.x, dz = g.cache.pos.z - p.pos.z, d = hyp(dx, dz) || 1; if (g.cache.near) i.press('break'); else if (p.state === 'free') { mv.x = dx / d; mv.y = -dz / d; } } else if (g.parley.host?.st === 'guest' && !g.parley.verdict) { const h = g.parley.host, dx = h.pos.x - p.pos.x, dz = h.pos.z - p.pos.z, d = hyp(dx, dz) || 1; if (g.parley.near) i.press('break'); else if (p.state === 'free') { mv.x = dx / d; mv.y = -dz / d; } } else { const l = hyp(p.pos.x, p.pos.z); if (l > (g.dell?.burning ? 0.3 : 5)) { mv.x = -p.pos.x / l; mv.y = p.pos.z / l; } } i.virtual = mv;
  }
  private garden: unknown = null; private out = 0; private sought = 0; private hunt = false;
  /** Once in every garden, while nobody is about, it lets its spirit out to gather what grows there, as a curious player would; and once for every formation, while nobody is close, to find its eye. */
  private roam(dt: number) {
    const g = this.g, s = g.sense, i = g.input, all = g.herbs.list, p = g.player.pos, w = g.ward; if (!s.on) { if (this.skill >= 1 && w.standing && !w.found && this.sought !== w.laid && s.ready && g.foes.some((f) => f.alive) && !g.foes.some((f) => f.alive && f.pos.distanceTo(p) < 4.5)) { this.sought = w.laid; this.hunt = true; this.out = 0; i.press('sense'); return true; } this.hunt = false; if (this.skill < 1 || this.garden === all || !all.length || !s.ready || !(g.cache.here || g.stage === 'dell') || g.foes.some((f) => f.alive)) return false; this.garden = all; this.out = 0; i.press('sense'); return true; }
    this.out += dt; let x = 0, z = 0, d = 99; if (this.hunt) { x = w.pos.x - s.pos.x; z = w.pos.z - s.pos.z; d = w.standing && !w.found ? Math.max(0.5, hyp(x, z)) : 99; } else for (const h of all) { if (h.got || hyp(h.x - p.x, h.z - p.z) > SENSE.tether - 1) continue; const a = h.x - s.pos.x, b = h.z - s.pos.z, q = hyp(a, b); if (q < d) { d = q; x = a; z = b; } }
    if (s.st !== 'out') i.virtual = { x: 0, y: 0 }; else if (d > 98 || this.out > 6) i.press('sense'); else i.virtual = { x: x / d, y: -z / d }; return true;
  }
  /** Drafts, storage rings and talks are React overlays, so the bot answers them from outside the frame loop. It likes a fight. */
  private static busy = false;
  static autopick(g: Game) { return ui.subscribe(() => { const s = ui.get(); const at = s.talk; if (s.phase === 'talk' && at) setTimeout(() => { if (ui.get().phase === 'talk' && ui.get().talk === at) g.parley.answer(LINES[at].replies ? 0 : -1); }, 60); if (s.phase === 'loot' && !Bot.busy) { Bot.busy = true; setTimeout(() => { Bot.busy = false; g.takeAll(); g.closeLoot(); }, 60); } if (s.phase === 'draft' && s.roads.length) setTimeout(() => { const r = ui.get().roads; if (ui.get().phase === 'draft' && r.length) g.takeRoad(g.player.hp < g.player.maxHp * 0.55 ? r[1]! : r[0]!); }, 60); else if (s.phase === 'draft' && s.cards.length) setTimeout(() => { if (ui.get().phase === 'draft') g.pickCard(ui.get().cards[0]!); }, 60); }); }
}
