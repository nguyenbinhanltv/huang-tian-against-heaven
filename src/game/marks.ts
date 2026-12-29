import * as THREE from 'three';
import type { Game, Mob } from './Game';
import { DRILL, BLOOD, MARKS, PILLAR, TELL } from './tuning';
import { clamp, hyp, wrapAngle } from './util';

const V = new THREE.Vector3();
/** Metres a second a soldier's orb flies, and how close anything that flies has to come. The rules live in `enemies.ts` and `projectiles.ts`; `pnpm verify --only marks` sees that both still say the same. */
const ORB = 11.5, TOUCH = 0.62;
/** How far a mark may stand aside, in radians round the hero: the nearest place that is free. */
const LEANS = [0.2, -0.2, 0.3, -0.3, 0.4, -0.4, 0.5, -0.5, 0.65, -0.65, 0.8, -0.8];
type Shot = Game['shots']['list'][number];
/** A blow on its way: whose it is, what of it would be seen, where on the ground it comes from, and in how many seconds it lands. */
interface Coming { who: object | null; x: number; y: number; z: number; ax: number; az: number; left: number }
/** One mark: whose, where it is in pixels, which way it points (0 is right, a quarter turn is down), how far round the oval it has made room for a sooner one, and when it was last in use. */
interface Slot { who: object | null; x: number; y: number; way: number; lean: number; left: number; used: number }
const slots = (): Slot[] => Array.from({ length: MARKS.most }, () => ({ who: null, x: 0, y: 0, way: 0, lean: 0, left: 0, used: 0 }));
const holds = (list: readonly Slot[], n: number, who: object | null) => { for (let i = 0; i < n; i++) if (list[i]!.who === who) return list[i]!; return null; };

/** The oval round the hero that the marks run on: its middle and how far it reaches to either side, up and down, in pixels. Below it lie the bars; on glass the buttons come close to him from the right, so there it is narrow. */
export function oval(w: number, h: number, touch: boolean, to = { x: 0, y: 0, u: 0, side: 0, up: 0, down: 0 }) {
  to.u = Math.max(Math.min(w / 100, h * 0.017778), touch ? 7.2 : 0); to.x = w / 2; to.y = h * 0.6; to.side = touch ? 88 * (0.7 + Math.min(w, h) * 0.000775) : 30 * to.u; to.up = h * 0.33; to.down = h - 13.8 * to.u - to.y; return to;
}

/** [ours] Nobody is struck by what he had no way to see. Whoever begins a blow outside the picture or behind a touch button gets a mark: it points at him, fills until the blow lands, and turns white in the moment a blade in the picture would glint. What can be seen needs none.
 *  It reads the fight and writes to the HUD. Nothing in the fight knows of it, and the graphics card has nothing to draw. */
export class Marks {
  readonly slots = slots(); private next = slots(); private list: Coming[] = []; private n = 0; private clock = 0; private ease = 1; private o = oval(1, 1, false);
  constructor(private g: Game) {}

  update(live: boolean, rdt: number, w: number, h: number, touch: boolean) {
    const g = this.g, { slots, next } = this; let m = 0; this.n = 0; this.clock++; this.ease = 1 - Math.exp(-MARKS.turn * rdt);
    if (live && g.player.state !== 'dead') {
      for (const f of g.foes) if (f.alive) this.add(f, f.pos.x, f.pos.y + (f.kind === 'beast' ? f.height : f.top) * 0.55, f.pos.z, this.due(f));
      const b = g.boss; if (b.alive && b.st !== 'shade') this.add(b, b.pos.x, b.pos.y + b.height * 0.55, b.pos.z, b.nextStrike); // in the third act it is for the player to find out who comes, and when
      for (const s of g.shots.list) if (s.hostile && s.dmg > 0 && !s.gone) { const who = s.owner ?? s, o = s.kind === 'leaf' && s.owner ? s.owner.pos : s.p; this.add(who, s.p.x, s.p.y, s.p.z, this.flight(s, s.kind === 'orb' && holds(slots, slots.length, who) ? MARKS.wide : undefined), o.x, o.z); } // leaves hang in a fan round him and go one after the other: the mark points at him, not at each in turn
      if (this.n) m = this.place(oval(w, h, touch, this.o), w, h, touch);
    }
    for (let i = 0; i < slots.length; i++) { const s = slots[i]!; if (s.who && !holds(next, m, s.who)) { s.who = null; s.used = this.clock; g.hud.mark(i, false); } }
    for (let i = 0; i < m; i++) { const c = next[i]!; let s = holds(slots, slots.length, c.who); if (!s) for (const q of slots) if (!q.who && (!s || q.used < s.used)) s = q; /* the one that has been out for longest, so that none jumps while it fades */ if (s) { s.who = c.who; s.x = c.x; s.y = c.y; s.way = c.way; s.lean = c.lean; s.left = c.left; } }
    for (let i = 0; i < slots.length; i++) { const s = slots[i]!; if (s.who) g.hud.mark(i, true, s.x, s.y, s.way + Math.PI / 2, 1 - clamp(s.left / MARKS.full), s.left < TELL.lead); }
  }
  private add(who: object, x: number, y: number, z: number, left: number, ax = x, az = z) { if (left > 98) return; const c = (this.list[this.n++] ??= { who: null, x: 0, y: 0, z: 0, ax: 0, az: 0, left: 0 }); c.who = who; c.x = x; c.y = y; c.z = z; c.ax = ax; c.az = az; c.left = left; }

  /** Seconds until what he has begun finds the hero, or 99. */
  private due(f: Mob) {
    const p = this.g.player.pos; if (f.kind === 'beast') return f.threat(p) + (f.st === 'wind' && f.move === 'q_curl' ? 0.1 : 0); // rolled up, it takes a moment to get going
    if (f.st === 'gather' || f.st === 'flow') return (f.st === 'gather' ? BLOOD.gather + BLOOD.flow : BLOOD.flow) - f.t + f.h.hitTime('e_thrust', BLOOD.thrust); // the whole of a captain's blood art, from the first needle on
    if (f.kind !== 'caster' || !f.committed) return f.threat(p); if (f.calls) return 99; if (f.joins) return f.strikeAt - f.t + DRILL.salvo.fly;
    for (const c of this.g.pillars.list) if (c.by === f) return hyp(c.at.x - p.x, c.at.z - p.z) < PILLAR.r + 0.5 ? PILLAR.tell + (c.late ?? 0) - c.t : 99; return f.strikeAt - f.t + Math.max(0, hyp(p.x - f.pos.x, p.z - f.pos.z) - TOUCH) / ORB;
  }
  /** The same for something in the air, or about to go. What will pass him with more than `room` to spare is nobody's concern. */
  private flight(s: Shot, room = 0.4) { const p = this.g.player.pos, x = p.x - s.p.x, z = p.z - s.p.z, l = hyp(s.v.x, s.v.z) || 1, on = (x * s.v.x + z * s.v.z) / l; return on > 0 && Math.abs(x * s.v.z - z * s.v.x) / l < TOUCH + room ? Math.max(0, s.delay) + Math.max(0, on - TOUCH) / (s.speed * l) : 99; }

  private reach(x: number, y: number) { const o = this.o; return hyp((x - o.x) / o.side, (y - o.y) / (y < o.y ? o.up : o.down)); }
  /** Where a spot at the height of a chest falls in the picture, in pixels. */
  private look(x: number, z: number, w: number, h: number) { V.set(x, 1, z).project(this.g.rig.cam); V.x = (V.x * 0.5 + 0.5) * w; V.y = (0.5 - V.y * 0.5) * h; }
  /** Where the oval is met on the way from the hero (`hx`, `hy`) at the angle `way`: into V. */
  private rim(hx: number, hy: number, way: number, far: number) { const X = Math.cos(way), Y = Math.sin(way); let a = 0, b = far; for (let i = 0; i < 16; i++) { const t = (a + b) / 2; if (this.reach(hx + X * t, hy + Y * t) < 1) a = t; else b = t; } V.x = hx + X * a; V.y = hy + Y * a; }
  /** Is there room for one more at V? What stands there already keeps its place, so that no two ever change sides. */
  private free(m: number, who: object | null) { const r = MARKS.apart * this.o.u; for (let j = 0; j < m; j++) if (hyp(this.next[j]!.x - V.x, this.next[j]!.y - V.y) < r) return false; for (const s of this.slots) if (s.who && s.who !== who && hyp(s.x - V.x, s.y - V.y) < r) for (let i = 0; i < this.n; i++) if (this.list[i]!.who === s.who) return false; return true; }
  /** The soonest first, one for each who strikes. Two who strike from the same side stand next to each other, for the second is as much of a surprise as the first: whoever comes later gives way, and still points at his man. Returns how many there are. */
  private place(o: ReturnType<typeof oval>, w: number, h: number, touch: boolean) {
    const g = this.g, { list, next } = this, eye = g.sense.focus ?? g.player.pos, px = eye.x, pz = eye.z; let m = 0; this.look(px, pz, w, h); const sx = V.x, sy = V.y, far = Math.max(1, this.reach(sx, sy) / 0.8), hx = o.x + (sx - o.x) / far, hy = o.y + (sy - o.y) / far; // a dash carries him ahead of the camera, but not out of the oval
    while (m < next.length) {
      let c: Coming | null = null; for (let i = 0; i < this.n; i++) { const q = list[i]!; if (q.who && (!c || q.left < c.left)) c = q; } if (!c) break; const who = c.who; c.who = null; if (holds(next, m, who)) continue;
      const s = holds(this.slots, this.slots.length, who), room = s ? MARKS.back : 1; V.set(c.x, c.y, c.z).project(g.rig.cam);
      if (V.z < 1 && Math.abs(V.x) < room && V.y < room && V.y > -room * MARKS.low) {
        if (!touch || !g.hud.behindButton((1 + V.x) * w / 2, (1 - V.y) * h / 2, s ? 6 : 0)) continue;
      }
      // One step from the hero towards him tells the way across the picture as well as the place itself does, and that may lie behind the eye.
      const l = hyp(c.ax - px, c.az - pz) || 1; this.look(px + (c.ax - px) / l, pz + (c.az - pz) / l, w, h); let way = Math.atan2(V.y - sy, V.x - sx); if (s) way = s.way + wrapAngle(way - s.way) * this.ease; const was = s?.lean ?? 0;
      // Keep the pointer itself out from under a thumb. On a crowded screen a mark above a button is still better than none.
      let lean = 9;
      for (let i = -2; i < LEANS.length; i++) {
        const k = i === -2 ? 0 : i < 0 ? was : LEANS[i]!; this.rim(hx, hy, way + k, w + h);
        if (!this.free(m, who)) continue;
        if (!touch || !g.hud.behindButton(V.x, V.y, 6)) { lean = k; break; }
        if (lean > 8) lean = k;
      }
      if (lean > 8) { if (!s) continue; lean = was; }
      if (s && lean !== was) { const to = Math.abs(lean - was) < 0.01 ? lean : was + (lean - was) * this.ease; this.rim(hx, hy, way + to, w + h); lean = this.free(m, who) ? to : was; /* on its way it comes no closer to another than it may stand */ } this.rim(hx, hy, way + lean, w + h); const q = next[m++]!; q.who = who; q.x = V.x; q.y = V.y; q.way = way; q.lean = lean; q.left = c.left;
    }
    return m;
  }
}
