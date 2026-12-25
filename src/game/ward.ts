import * as THREE from 'three';
import type { Hit, Target } from './combat';
import type { Foe } from './enemies';
import type { Game, Mob } from './Game';
import { ui } from './store';
import { SNARE, WARD } from './tuning';
import { Rng, TAU, col, damp, hyp, lerp, rng, smooth } from './util';
import type { Decal } from './vfx/decals';
import { Eye } from './vfx/eye';
import { grassDensity } from './world/noise';

const A = new THREE.Vector3(), B = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), DUSK = col('#ff9a7c', 1.5), GLOW = col('#ff7a62', 0.8), PALE = col('#ffd9c4', 1.35), PETAL = col('#e08a72', 0.55), OURS = col('#5f9dff', 1.5), FROST = col('#b9d8ff', 1.2);

/** [ref X-ExsgwHKQ8 52.9 to 55.5 s] A formation of the host. Its diagram lies in the grass and shelters whoever fights for heaven inside it; its eye can be seen by the spirit alone, and once found it can be struck like anybody. It never has to be broken: when the host is gone, so is the formation. */
export class Ward implements Target {
  readonly thing = true; pos = new THREE.Vector3(); radius = WARD.size; height = 1.6; hp = 0; max = 0; readonly elite = false; markT = 0; burnT = 0; flareT = 0; stunT = 0; openT = 0;
  st: 'off' | 'up' | 'ours' | 'gone' = 'off'; /** It has been the hero's. */ private turned = false; /** How wide the one on the ground is, and how long it stays with him. */ r: number = WARD.radius; private secs: number = WARD.ours; /** The fight in which he last laid one of his own, and how many he has laid. */ private laidIn = -1; own = 0; grade = 1; at = new THREE.Vector3(); /** The eye has been seen. */ found = false; /** The spirit is close enough to read what hangs over the eye. */ near = false; /** Broken by blows, rather than left behind. */ broken = false; /** How many have been laid since the page was opened. */ laid = 0;
  private eye: Eye; private rnd = new Rng(3); private t = 0; private since = 9; private look = 0; private slip = -1; private from = new THREE.Vector3(); private next = new THREE.Vector3(); private seal: Decal | null = null; private told = false; private show = 0; private drift = 0;
  constructor(private g: Game) { this.eye = new Eye(g.res, g.shared.tNoise.value as THREE.Texture, WARD.size); g.scene.add(this.eye.mesh); }
  /** Whether it can be struck. */
  get alive() { return this.st === 'up' && this.found && this.slip < 0; }
  get standing() { return this.st === 'up'; }
  /** Where the eye floats, for whatever hangs over it. */
  get y() { return WARD.high; }
  seed(n: number) { this.rnd.seed((n ^ 0xface) >>> 0); this.laidIn = -1; }

  /** Lay one round the hero, a little to one side, so that the fight begins on its rim. False where there is no room for it. */
  lay(grade: number, where?: { x: number; z: number; eye: [number, number]; next: [number, number] }) {
    const g = this.g, p = g.player.pos, r = this.rnd, R = WARD.radius; this.clear(); g.deeds.watch('ward'); let best = -1;
    if (where) { this.at.set(where.x, 0, where.z); this.pos.set(where.eye[0], 0, where.eye[1]); this.next.set(where.next[0], 0, where.next[1]); best = 1; }
    else for (let i = 0; i < 70; i++) {
      const a = r.range(0, TAU), d = r.range(2.4, 5.2), x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d; if (hyp(x, z) > g.edge - R * 0.6 || (g.stage === 'wall' && g.wall.beyond(x, z, 0.8))) continue; const like = 0.3 + (g.stage === 'field' ? grassDensity(x, z) : 0.5) + r.next() * 0.2; if (like <= best) continue;
      const spot = (o: THREE.Vector3, off?: THREE.Vector3) => { for (let k = 0; k < 14; k++) { const b = r.range(0, TAU), q = R * r.range(0.25, 0.68), u = x + Math.cos(b) * q, v = z + Math.sin(b) * q; if (hyp(u, v) < g.edge - 1.6 && g.open(u, v) && hyp(u - p.x, v - p.z) > 2.6 && (!off || hyp(u - off.x, v - off.z) > WARD.apart)) { o.set(u, 0, v); return true; } } return false; };
      if (!spot(A) || !spot(B, A)) continue; best = like; this.at.set(x, 0, z); this.pos.copy(A); this.next.copy(B);
    }
    if (best < 0) return false; this.st = 'up'; this.r = WARD.radius; this.secs = WARD.ours; this.grade = Math.min(WARD.blows.length, Math.max(1, grade)); this.hp = this.max = WARD.blows[this.grade - 1]!; this.t = 0; this.laid++; g.shared.uWard.value.set(this.at.x, this.at.z, R, 0); return true;
  }
  /** [ours] His own, where a chain has landed: nothing to find and nothing to break, only the ground and the time. Once in every fight, and only where no other lies. */
  snare(p: THREE.Vector3) {
    const g = this.g, S = SNARE, u = g.shared, fight = g.director.fight; if (this.st !== 'off' || this.laidIn === fight || g.lesson.on || !g.inFight || g.stage === 'boss') return false; this.clear(); this.laidIn = fight; this.own++; this.at.copy(p).setY(0); g.confine(this.at, 0.6); this.pos.copy(this.at); this.st = 'ours'; this.turned = true; this.t = 0; this.r = S.r; this.secs = S.secs; u.uWard.value.set(this.at.x, this.at.z, S.r, 0); u.uTurn.value.set(0, 0, 0, 1);
    g.fx.decals.add('shock', this.at.x, this.at.z, S.r * 1.1, OURS, 0.6); g.fx.streaks.glow(A.copy(this.at).setY(0.6), 1.8, OURS, 0.4); g.sound.play('find'); g.hud.toast((L) => L.ward.own, '#a9ccff'); return true;
  }
  /** What reaches somebody of the host through it: all of a blow, or less where the light covers him. */
  cover(p: THREE.Vector3) {
    if (this.st !== 'up' || this.t < WARD.rise * 0.5 || hyp(p.x - this.at.x, p.z - this.at.z) > WARD.radius) return 1; const g = this.g; if (this.drift > 0.12) { this.drift = 0; A.set(p.x, 1.05, p.z); g.fx.streaks.petals(A, 1.15, GLOW, 0.34); }
    if (!this.told && !this.found && !g.sense.on) { this.told = true; g.hud.line((W) => (ui.get().touch ? W.lines.wardTouch : W.lines.ward), 5); } return 1 - WARD.shelter;
  }
  /** Whether this spot lies in a formation that has changed sides. */
  ours(p: THREE.Vector3) { return this.st === 'ours' && hyp(p.x - this.at.x, p.z - this.at.z) <= this.r; }
  /** How fast time runs for one of the host. Whoever reels or keeps the beat of a drill is left alone. */
  drag(f: Mob) { return this.st !== 'ours' || !f.alive || f.st === 'stun' || f.st === 'enter' || (f as Foe).st === 'rank' || !this.ours(f.pos) || (this.g.drill.on && this.g.drill.has(f as Foe)) ? 1 : f.elite ? WARD.heavy : WARD.slow; }
  /** The hero has let a chain go: his own ground gives some of it back. */
  repay() { const g = this.g, p = g.player; if (!this.ours(p.pos)) return; p.addCharge(WARD.back); A.copy(p.pos).setY(0.2); g.fx.parts.emit({ n: 14, at: A, spread: 0.5, dir: UP, cone: 0.25, speed: [2, 5], size: [0.04, 0.1], life: [0.35, 0.8], color: FROST, color2: OURS, shape: 'spark', stretch: 3, drag: 2 }); g.fx.streaks.glow(A.setY(1.1), 1.2, OURS, 0.4); g.sound.play('soul'); }
  inside(p: THREE.Vector3) { return this.st === 'up' && hyp(p.x - this.at.x, p.z - this.at.z) <= WARD.radius; }
  /** The spirit is at `p` and looks about, in real time. */
  seek(p: THREE.Vector3, dt: number) {
    if (this.st !== 'up') { this.near = false; return; } const g = this.g, d = hyp(p.x - this.pos.x, p.z - this.pos.z); this.near = d < WARD.find * (this.near ? 1.7 : 1.35); if (this.found) return;
    this.look = Math.max(0, this.look + (d < WARD.find ? dt : -dt)); if (this.look < WARD.stare) return; this.found = true; if (g.deeds.clean('ward')) g.deeds.did('eye'); A.copy(this.pos).setY(WARD.high); const s = g.sense.pace; /* the spirit is quicker than the lights of the world */ g.fx.streaks.star(A, 1.5, GLOW, 0.5 * s); g.fx.streaks.glow(A, 1.1, GLOW, 0.55 * s); g.fx.light(A, DUSK, 40, 0.7 * s); g.sound.play('find');
  }
  takeHit(h: Hit) {
    if (!this.alive || this.since < (h.kind === 'melee' || h.kind === 'counter' ? WARD.again : WARD.spell)) return; /* a fire that burns on is not a blow every tick */ const g = this.g, e = this.eye.u; this.since = 0; this.hp--; this.flareT = 0.3; e.uHurt.value = 1; A.copy(this.pos).setY(WARD.high); const ang = h.ang ?? 0.3;
    if (this.hp) { g.fx.streaks.cut(A, ang, h.heavy ? 2.6 : 1.9, GLOW, 0.18); g.fx.streaks.star(A, h.heavy ? 1.1 : 0.8, GLOW, 0.22); } g.fx.parts.emit({ n: h.heavy ? 22 : 13, at: A, dir: h.dir, cone: 0.9, speed: [2.5, 9], size: [0.03, 0.08], life: [0.2, 0.6], color: PALE, color2: DUSK, shape: 'spark', stretch: 3, drag: 3, grav: 4 }); g.fx.parts.emit({ n: 7, at: A, spread: 0.25, speed: [0.8, 3], up: 1.2, size: [0.07, 0.15], life: [0.6, 1.3], color: PETAL, color2: DUSK, shape: 'petal', drag: 2, grav: 1.2 }); g.sound.play('ward', 1, this.pos); g.shock(this.pos, 0.5);
    if (this.hp <= 0) this.shatter(); else if (this.hp === Math.ceil(this.max / 2)) { this.slip = 0; this.from.copy(this.pos); this.end(); g.sound.play('loose', 1, this.pos); }
  }
  /** The sixth blow. The light goes up all at once, and whoever stood under it is on his own. */
  private shatter() {
    const g = this.g, W = WARD, c = this.at; this.st = 'ours'; this.broken = this.turned = true; this.t = 0; this.near = false; this.end(); A.copy(this.pos).setY(W.high);
    g.fx.streaks.star(A, 2.1, GLOW, 0.42); g.fx.streaks.column(A, 5, 0.6, GLOW, 0.5); g.fx.light(A, DUSK, 110, 1); g.fx.decals.add('shock', c.x, c.z, W.radius * 1.15, DUSK, 0.9); g.fx.decals.add('burst', c.x, c.z, W.radius * 0.8, PETAL, 0.9); g.shock(this.pos, 1.6); for (let i = 0; i < 46; i++) { const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * W.radius; B.set(c.x + Math.cos(a) * d, 0.25, c.z + Math.sin(a) * d); g.fx.parts.emit({ n: 2, at: B, spread: 0.3, dir: UP, cone: 0.5, speed: [1.5, 5.5], size: [0.07, 0.17], life: [0.7, 1.7], color: DUSK, color2: PETAL, shape: i % 3 ? 'petal' : 'spark', stretch: i % 3 ? 0 : 2, drag: 1.8, grav: 0.6 }); }
    g.focusSmear(A); g.post.kick(0.45, 0.45); g.post.flash = 0.03; g.rig.shake(0.5); g.rig.kick(0.06); g.slow(0.35, 0.3); g.sound.play('unweave', 1, this.pos); g.hud.toast((L) => L.ward.broken, '#ffc3a6'); g.hud.line((L) => L.lines.wardOurs, 4.5); g.shared.uTurn.value.set((this.pos.x - c.x) / W.radius, (this.pos.z - c.z) / W.radius, 0, 1); g.player.addCharge(W.charge); g.fx.soulsFrom(this.pos, W.souls, W.qi);
    for (const f of g.foes) if (f.alive && f.st !== 'enter' && hyp(f.pos.x - c.x, f.pos.z - c.z) < W.radius + f.radius) { f.openT = Math.max(f.openT, W.open); f.takeHit({ dmg: W.dmg * g.mods.counter, dir: B.copy(f.pos).sub(this.pos).setY(0).normalize().clone(), kind: 'counter', heavy: true, fells: true, knock: 5, posture: 1, ang: rng.range(-0.8, 0.8), tint: DUSK, quiet: true }); if (f.alive) f.stunT = Math.max(f.stunT, f.elite ? W.stun * 0.7 : W.stun); }
  }
  /** Nobody is left to shelter: it thins out by itself. */
  fade() { if (this.st !== 'up') return; this.st = 'gone'; this.t = 0; this.near = false; this.end(); }
  clear() { this.st = 'off'; this.found = this.near = this.broken = this.told = this.turned = false; this.g.shared.uTurn.value.z = 0; this.slip = -1; this.look = this.show = this.markT = this.flareT = 0; this.since = this.drift = 9; this.hp = this.max = 0; this.end(); this.eye.mesh.visible = false; const u = this.eye.u; u.uA.value = u.uOpen.value = u.uHurt.value = 0; this.g.shared.uWard.value.w = 0; }
  private end() { if (this.seal) { this.seal.alive = this.seal.hold = false; this.seal = null; } }

  update(dt: number) {
    if (this.st === 'off' || dt <= 0) return; const g = this.g, W = WARD, e = this.eye.u, k = g.sense.k; this.t += dt; this.since += dt; this.drift += dt; this.markT -= dt; this.flareT -= dt; if (!g.sense.on) this.near = false;
    if (this.slip >= 0) { const was = this.slip; this.slip += dt / W.slip; const q = smooth(0, 1, this.slip); B.copy(this.pos); this.pos.lerpVectors(this.from, this.next, q); A.copy(this.pos).setY(W.high + Math.sin(q * Math.PI) * 0.9); g.fx.parts.emit({ n: 4, at: A, spread: 0.12, speed: [0.1, 0.9], size: [0.05, 0.13], life: [0.5, 1.2], color: DUSK, color2: PETAL, shape: 'dot' }); if (was < 1 && this.slip >= 1) { this.slip = -1; this.next.copy(this.from); g.fx.streaks.star(A.copy(this.pos).setY(W.high), 1.3, DUSK, 0.35); } }
    if (this.st === 'ours') this.hold(dt); const mine = this.turned, on = this.st === 'up' ? smooth(0, W.rise, this.t) : this.st === 'ours' ? 1 : 1 - smooth(0, W.fall, this.t), seen = this.found ? 1 : k; this.show = damp(this.show, seen, 9, dt); const u = g.shared.uWard.value; u.z = this.r * (this.st === 'up' ? 0.7 + 0.3 * on : 1); u.w = on * (mine ? (this.st === 'ours' ? lerp(1.3, 0.8, smooth(0, W.turn, this.t)) : 0.8) : lerp(W.hint, 1, k) + Math.max(0, this.flareT) * 1.4);
    e.uT.value = (e.uT.value + dt) % 100; e.uA.value = this.st === 'up' ? on * this.show : mine ? (this.st === 'ours' && this.broken ? Math.max(0, 1 - this.t * 6) : 0) : on * this.show; e.uHurt.value = damp(e.uHurt.value, 0, 9, dt); e.uOpen.value = damp(e.uOpen.value, this.slip >= 0 ? 0 : this.found ? 1 : this.near ? 0.45 : 0.06, 7, dt); e.uAt.value.copy(this.pos).setY(W.high + Math.sin(this.t * 1.6) * 0.05 + (this.slip >= 0 ? Math.sin(smooth(0, 1, this.slip) * Math.PI) * 0.9 : 0)); this.eye.mesh.visible = e.uA.value > 0.004;
    if (this.eye.mesh.visible) { const o = g.sense.focus ?? g.player.pos; A.set(o.x, 1, o.z).project(g.rig.cam); B.copy(e.uAt.value).project(g.rig.cam); const x = (A.x - B.x) * 3, y = (A.y - B.y) * 3, l = Math.max(1, hyp(x, y)); e.uLook.value.x = damp(e.uLook.value.x, x / l, 8, dt); e.uLook.value.y = damp(e.uLook.value.y, y / l, 8, dt); }
    if (this.alive && !this.seal) { this.seal = g.fx.decals.add('rune', this.pos.x, this.pos.z, 1.05, GLOW, 1, { hold: true, alpha: 0 }); this.seal.t = 0.5; } if (this.seal) this.seal.alpha = 0.75 * on * this.show;
    if (this.st === 'ours') return; if (this.st !== 'up') { if (this.t >= W.fall) { const b = this.broken; this.clear(); this.broken = b; } return; }
    // [ref 53.6 s] short pale strokes on the wind, seen by the spirit; the body sees a petal now and then
    const rate = (4 + 34 * k) * on / Math.max(0.35, g.sense.pace); this.wind += dt * rate; while (this.wind > 1) { this.wind--; const a = rng.range(0, TAU), d = Math.sqrt(rng.next()) * W.radius; A.set(this.at.x + Math.cos(a) * d, rng.range(0.25, 2.2), this.at.z + Math.sin(a) * d); B.set(1, 0.16, 0.42); if (rng.next() < k) g.fx.parts.emit({ n: 1, at: A, dir: B, cone: 0.12, speed: [1.1, 2.6], size: [0.035, 0.06], life: [0.8, 1.7], color: PALE, shape: 'spark', stretch: 6, drag: 0.2 }); else g.fx.parts.emit({ n: 1, at: A, dir: B, cone: 0.3, speed: [0.5, 1.3], size: [0.04, 0.08], life: [1, 2.2], color: PETAL, color2: DUSK, shape: 'petal', drag: 0.3, grav: 0.25 }); }
  } private wind = 0;
  /** It is the hero's: blue runs out from where the eye was, and the rim runs down like a clock. */
  private hold(dt: number) {
    const g = this.g, W = WARD, u = g.shared.uTurn.value, was = u.z; u.z = (this.t / W.turn) * 1.9; u.w = 1 - this.t / this.secs; if (was < 1.9 && u.z >= 1.9) { g.fx.decals.add('shock', this.at.x, this.at.z, this.r, OURS, 0.7); g.sound.play('find'); }
    this.wind += dt * 16 * (this.r / W.radius); while (this.wind > 1) { this.wind--; const a = this.rnd.range(0, TAU), d = Math.sqrt(this.rnd.next()) * this.r; A.set(this.at.x + Math.cos(a) * d, 0.15, this.at.z + Math.sin(a) * d); if (hyp(A.x - this.at.x - u.x * this.r, A.z - this.at.z - u.y * this.r) < u.z * this.r) g.fx.parts.emit({ n: 1, at: A, dir: UP, cone: 0.15, speed: [0.5, 1.6], size: [0.035, 0.08], life: [0.8, 1.8], color: FROST, color2: OURS, shape: 'dot', drag: 0.3 }); }
    this.cling += dt; if (this.cling > 0.11) { this.cling = 0; for (const f of g.foes) if (this.drag(f) < 1) { A.copy(f.pos).setY(0.25); g.fx.parts.emit({ n: 1, at: A, spread: 0.4 * f.radius + 0.2, speed: [0.1, 0.5], up: 0.35, size: [0.07, 0.15], life: [0.4, 0.8], color: OURS, color2: FROST, shape: 'dot', drag: 2 }); } }
    if (this.t >= this.secs) { this.st = 'gone'; this.t = 0; }
  } private cling = 0;
}
