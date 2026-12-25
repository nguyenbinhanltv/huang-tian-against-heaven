import * as THREE from 'three';
import { CLASH, GROOVE, HEARTH, HIT, STORM, TELL, WEB } from './tuning';
import { clamp, col, lerp, rng, smooth, type Disposer } from './util';
import { Particles } from './vfx/particles';
import { Blood } from './vfx/blood';
import { Decals } from './vfx/decals';
import { Ink } from './vfx/ink';
import { Scars } from './vfx/scars';
import { Slashes } from './vfx/slashes';
import { Thorns } from './vfx/thorns';
import { Streaks } from './vfx/streaks';
import { Lightning } from './vfx/lightning';
import { Pearl } from './vfx/pearl';
import { Swords } from './vfx/swords';
import { Torrent } from './vfx/torrent';
import { Whirl } from './vfx/whirl';
import { Blaze } from './vfx/blaze';
import { Threads } from './vfx/threads';
import type { Shared } from './world/surface';

export const PAL = {
  violet: col('#7f6bff', 1.9), violetSoft: col('#8d86ff', 0.9), white: col('#e8e6ff', 1.8), blood: col('#6a0a0e', 0.55), bloodHot: col('#d3121c', 1.5), red: col('#ff1f1a', 2.2), redSoft: col('#c4141a', 0.9), gold: col('#ffc45c', 1.7), goldSoft: col('#e8a648', 0.8),
  ember: col('#ff6a1e', 2.4), emberDeep: col('#d92f08', 1.6), blue: col('#5f8bff', 1.9), smoke: col('#57535f', 0.35), dust: col('#8d7f70', 0.3), grit: col('#cfc8bd', 0.62), spray: col('#c9c6c1', 0.55), jade: col('#7ef0c6', 1.4), blueSoft: col('#6f8cff', 0.8), river: col('#4a62ff', 2.1), riverDeep: col('#1d2bd8', 1.3), bolt: col('#7d97ff', 1.7), crimson: col('#c4232c', 1.05), paleGold: col('#efc67a', 1.15), glint: col('#ffdca0', 1.15), ice: col('#8fd8ff', 1.15), wisp: col('#b9b2ff', 0.8), glass: col('#cfcbe4', 0.95), mote: col('#ff5a58', 1.7), sear: col('#ff3a1c', 2.6), flare: new THREE.Color(1.35, 0.9, 0.4), dome: col('#3f5cff', 1.5), domeRed: col('#e0444c', 1.1), shaft: col('#d8d3b4', 0.95), crest: col('#a4dbea', 1.35),
};
const U = new THREE.Vector3(0, 1, 0), A = new THREE.Vector3(), B = new THREE.Vector3();
interface Soul { p: THREE.Vector3; v: THREE.Vector3; t: number; val: number }

/** Composite effects built from the pooled primitives. */
export class Fx {
  group = new THREE.Group(); parts: Particles; decals: Decals; scars: Scars; streaks: Streaks; slashes: Slashes; blood: Blood; ink: Ink; bolts: Lightning; thorns: Thorns; pearl: Pearl; threads: Threads; swords: Swords; torrent: Torrent; whirl: Whirl; blaze: Blaze; souls: Soul[] = []; wet = false; onRipple: (x: number, z: number, k: number) => void = () => {}; onLight: (k: number) => void = () => {}; /** Every flash, where and how strong. */ onFlash: (p: THREE.Vector3, k: number) => void = () => {};
  private lights: { l: THREE.PointLight; k: number; t: number; life: number; /** What the grass round it sees. */ hearth: THREE.Vector4; tone: THREE.Color; c: THREE.Color; heat: number; warm: boolean }[] = []; private hot: { value: number };
  constructor(res: Disposer, shared: Shared) {
    this.parts = new Particles(res, shared.tNoise.value); this.decals = new Decals(res, shared); this.scars = new Scars(res, shared); this.streaks = new Streaks(res); this.bolts = new Lightning(res); this.slashes = new Slashes(res, shared.tNoise.value); this.blood = new Blood(res, shared.tNoise.value); this.ink = new Ink(res, shared); this.thorns = new Thorns(res); this.pearl = new Pearl(res, shared.tNoise.value); this.threads = new Threads(res, shared.tNoise.value); this.torrent = new Torrent(res, shared.tNoise.value); this.whirl = new Whirl(res, shared.tNoise.value); this.blaze = new Blaze(res, shared.tNoise.value); this.group.add(this.torrent.mesh, this.whirl.mesh, this.blaze.mesh); this.swords = new Swords(res, shared.tNoise.value); this.group.add(this.swords.mesh, this.pearl.mesh, this.threads.mesh, this.thorns.mesh, this.ink.mesh, this.slashes.mesh, this.blood.group, this.parts.mesh, this.scars.mesh, this.decals.mesh, this.streaks.mesh, this.bolts.mesh);
    this.hot = shared.uHot; for (let i = 0; i < HEARTH.count; i++) { const l = new THREE.PointLight('#fff', 0, 16, 1.7); this.group.add(l); this.lights.push({ l, k: 0, t: 1, life: 1, hearth: shared.uHearth.value[i]!, tone: shared.uHearthC.value[i]!, c: new THREE.Color(), heat: 0, warm: false }); }
  }
  light(p: THREE.Vector3, c: THREE.Color, k: number, life: number) { const q = this.lights.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); q.l.position.copy(p); q.l.position.y += 1.3; q.l.color.copy(c); q.k = k * 0.2; q.t = 0; q.life = life; const H = HEARTH, s = clamp(k / H.full); q.heat = Math.min(H.most, Math.pow(k / H.full, 0.7)) * clamp(1 - p.y / H.high) * H.gain; q.hearth.set(p.x, p.z, H.near + (H.far - H.near) * s, 0); q.c.copy(c); q.tone.copy(c); q.warm = c.g > c.r * 0.1 && c.r > c.b * 1.6; this.onFlash(p, k); }
  dust(p: THREE.Vector3, n = 6, k = 1) { if (this.wet) { this.onRipple(p.x, p.z, 0.7 * k); this.parts.emit({ n: n * 2, at: A.copy(p).setY(0.1), spread: 0.25, dir: U, cone: 0.7, speed: [1.5, 4 * k], size: [0.05, 0.12], life: [0.25, 0.6], color: PAL.spray, shape: 'spark', stretch: 1.2, grav: 9 }); } else this.parts.emit({ n, at: A.copy(p).setY(0.15), spread: 0.25, speed: [0.4, 1.6 * k], up: 0.4, size: [0.3, 0.7], life: [0.4, 0.9], color: PAL.dust, shape: 'smoke', add: 0.1, grow: 1.4, drag: 3 }); }

  /** [ref UeINBNgiOGY] The tall gold star on a blade that says: parry now. */
  tell(tip: THREE.Vector3, size = 1) { this.streaks.glint(tip, 1.9 * size, PAL.glint, TELL.glint); }
  /** [ours] A blow held back: `k` of the way from the guard to the tip a cold light runs up the blade, and frost falls off it. */
  hang(base: THREE.Vector3, tip: THREE.Vector3, k: number) { A.lerpVectors(base, tip, k); this.streaks.glow(A, 0.4, PAL.ice, 0.2); this.streaks.star(A, 0.55, PAL.ice, 0.12); this.parts.emit({ n: 2, at: A, spread: 0.06, speed: [0.1, 0.7], up: -0.6, size: [0.025, 0.06], life: [0.3, 0.6], color: PAL.ice, color2: PAL.blueSoft, shape: 'spark', drag: 3 }); }
  /** [ref c3yhmKDMYcw 36.9 to 37.2 s] A star stands on whoever is about to thrust from afar. */
  gleam(p: THREE.Vector3) { A.copy(p).setY(1.75); this.streaks.star(A, 0.8, PAL.white, 0.36); this.streaks.cut(A, Math.PI / 2, 0.85, PAL.white, 0.3); }
  /** [ref c3yhmKDMYcw 37.47 s] The long thrust itself, with a star where its point ends and splinters thrown along it. */
  lance(p: THREE.Vector3, f: THREE.Vector3, len: number, eye: THREE.Vector3) {
    this.threads.lance(p, f, len, eye); A.copy(p).addScaledVector(f, len).setY(1.15); this.streaks.star(A, 1.3, PAL.white, 0.14); A.copy(p).addScaledVector(f, 2.5); this.light(A, PAL.paleGold, 34, 0.22);
    for (const k of [0.15, 0.45, 0.75]) this.parts.emit({ n: 9, at: A.copy(p).addScaledVector(f, len * k).setY(1.1), spread: 0.55, dir: f, cone: 0.35, speed: [2, 13], size: [0.02, 0.05], life: [0.15, 0.5], color: PAL.white, color2: PAL.paleGold, shape: 'spark', stretch: 3.4, drag: 4 }); this.dust(A.copy(p).addScaledVector(f, -0.5), 6, 1.5);
  }
  /** [ref 105.05 s] The boss's own tell: white rays burst off the blade and break into splinters. */
  fan(at: THREE.Vector3) {
    this.streaks.fan(at, 3.7, PAL.redSoft, 0.2); this.streaks.star(at, 1.1, PAL.white, 0.12); this.parts.emit({ n: 34, at, spread: 0.3, dir: A.set(0, 0.45, 0), cone: 1, speed: [7, 17], size: [0.03, 0.07], life: [0.12, 0.34], color: PAL.white, color2: PAL.spray, shape: 'spark', stretch: 4.5, drag: 5 }); this.light(at, PAL.white, 60, 0.2);
  }
  /** [ref 115.05 s] The charge goes off at the blade: a wide ring of torn orange petals and one flat line of light. */
  ring(p: THREE.Vector3, r: number) {
    this.streaks.petals(p, r, PAL.ember, 0.5); this.streaks.star(p, r * 0.8, PAL.ember, 0.6); this.streaks.line(p, r * 2.8, 1.5, PAL.goldSoft, 0.6); this.light(p, PAL.ember, 200, 0.5);
    this.parts.emit({ n: 60, at: p, spread: 1, speed: [10, 26], size: [0.12, 0.3], life: [0.3, 0.7], color: PAL.ember, color2: PAL.emberDeep, shape: 'spark', stretch: 2.4, drag: 2.5 });
  }
  /** [ref 116.1 s] The sea opened from `a` to `b`: rows of torn spray leaning along the cut, then a bank of mist behind them. Hot sparks fly where the hero stands. */
  sunder(a: THREE.Vector3, b: THREE.Vector3, at: THREE.Vector3) {
    this.ink.sunder(a, b); this.foam(a, b, 22); A.copy(at).setY(1.2); this.parts.emit({ n: 46, at: A, spread: 3.2, speed: [8, 24], size: [0.16, 0.42], life: [0.15, 0.4], color: PAL.sear, color2: PAL.ember, shape: 'spark', stretch: 3.2, drag: 3 });
  }
  /** [ref 107.1 s] A pink spark that jumps about near `p`. */
  mote(p: THREE.Vector3, r: number) {
    const a = new THREE.Vector3(p.x + rng.range(-r, r), p.y + rng.range(0.4, 2.6), p.z + rng.range(-r, r) * 0.6), b = a.clone().add(B.set(rng.range(-0.7, 0.7), rng.range(-0.4, 0.4), rng.range(-0.4, 0.4))); const k = rng.range(0.12, 0.26); this.streaks.glow(a, rng.range(0.35, 0.95), PAL.mote, k); this.streaks.star(a, rng.range(0.35, 0.8), PAL.mote, k); this.bolts.strike(a, b, PAL.mote, { width: 0.05, life: rng.range(0.1, 0.22), amp: 0.35, branch: 0 });
  }
  /** Foam torn off the water along a line. */
  foam(a: THREE.Vector3, b: THREE.Vector3, n: number) { for (let i = 0; i < n; i++) { A.lerpVectors(a, b, (i + rng.next()) / n).setY(0.15); this.parts.emit({ n: 5, at: A, spread: 0.35, dir: U, cone: 0.55, speed: [3, 9.5], size: [0.05, 0.15], life: [0.3, 0.8], color: PAL.spray, shape: 'spark', add: 0.35, stretch: 1.6, grav: 13, drag: 1.2 }); this.onRipple(A.x, A.z, 0.8); } }
  /** [ref 107.25 s] Slivers of glass fly in on `p` from all sides. */
  shards(p: THREE.Vector3, r: number, n: number) { for (let i = 0; i < n; i++) { const a = rng.range(0, 6.283), y = rng.range(-0.05, 0.45); B.set(-Math.cos(a), -y, -Math.sin(a)); this.parts.emit({ n: 1, at: A.set(p.x + Math.cos(a) * r, 1 + y * r, p.z + Math.sin(a) * r), spread: 0.4, dir: B, cone: 0.04, speed: [r * 3.4, r * 4.6], size: [0.10, 0.22], life: [0.22, 0.3], color: PAL.glass, color2: rng.next() < 0.3 ? PAL.blueSoft : PAL.spray, shape: 'spark', add: 0.55, stretch: 3.2, drag: 0.4 }); } }
  /** [ref 122 s] A weapon drawn out of the air: motes gather along the blade and its point glints. */
  draw(base: THREE.Vector3, tip: THREE.Vector3, c: THREE.Color) {
    for (let i = 0; i < 9; i++) this.parts.emit({ n: 3, at: A.lerpVectors(base, tip, i / 8), spread: 0.1, speed: [0.4, 2.6], size: [0.03, 0.075], life: [0.18, 0.5], color: PAL.white, color2: c, shape: 'spark', stretch: 2, drag: 4 }); this.streaks.glint(tip, 1.3, c, 0.2); this.light(tip, c, 34, 0.25);
  }
  /** [ref 126.0 s] The point of a dragged great blade throws sparks off the stone. */
  scrape(p: THREE.Vector3, back: THREE.Vector3) { this.parts.emit({ n: 2, at: p, spread: 0.06, dir: B.copy(back).setY(0.7), cone: 0.4, speed: [2, 7], size: [0.025, 0.055], life: [0.12, 0.4], color: PAL.gold, color2: PAL.ember, shape: 'spark', stretch: 3, drag: 2, grav: 11 }); }
  /** [ref 124.7 and 126.0 s] The slam: a gold line of light along the cut, a tall bank of grit torn out behind it, and embers that light the grass orange. */
  slam(from: THREE.Vector3, at: THREE.Vector3, ang: number) {
    const d = B.copy(at).sub(from).setY(0).normalize().clone(), p = at.clone().setY(0.25); this.streaks.line(p.clone().setY(0.5), 6.4, 0.5, PAL.goldSoft, 0.42, ang); this.streaks.star(p, 0.8, PAL.goldSoft, 0.2);
    const lean = new THREE.Vector3(-d.x * 0.42, 1, -d.z * 0.42).normalize(), grit = this.wet ? PAL.spray : PAL.grit;
    this.parts.emit({ n: 8, at: p, spread: 0.7, speed: [0.6, 2.4], size: [0.6, 1.3], life: [0.4, 0.9], color: grit, shape: 'smoke', add: 0.2, grow: 1.5, drag: 3 }); // first, so the bright grit draws over it
    for (let i = 0; i < 10; i++) { const k = i / 9; A.copy(at).addScaledVector(d, -0.9 + k * 1.5).setY(0.15); if (this.wet) this.onRipple(A.x, A.z, 1.6); this.parts.emit({ n: 20, at: A, spread: 0.12, dir: lean, cone: 0.06, speed: [3, 28], size: [0.035, 0.085], life: [0.5, 1.2], color: grit, shape: 'spark', add: 0.3, stretch: 1.6, drag: 2.2, grav: 5 }); this.parts.emit({ n: 2, at: A, spread: 0.08, dir: lean, cone: 0.03, speed: [2, 20], size: [0.26, 0.55], life: [0.45, 1.1], color: grit, shape: 'smoke', add: 0.15, grow: 0.8, drag: 1.9 }); }
    this.parts.emit({ n: 34, at: p, spread: 0.2, dir: A.copy(d).add(U), cone: 0.9, speed: [5, 17], size: [0.035, 0.09], life: [0.25, 0.8], color: PAL.gold, color2: PAL.ember, shape: 'spark', stretch: 3.2, drag: 2, grav: 12 }); this.decals.add('shock', at.x, at.z, 3.6, PAL.goldSoft, 0.45); if (this.wet) this.onRipple(at.x, at.z, 3); else this.crack(at); this.light(p, PAL.ember, 90, 0.36);
  }
  /** [ours] A body thrown along `w` is stopped at `p`: by stone, which breaks, or by another body. */
  thud(p: THREE.Vector3, w: THREE.Vector3, stone: boolean) {
    const at = p.clone().setY(1.05), out = B.copy(w).negate().setY(0.35).normalize().clone(); const side = new THREE.Vector3(-w.z, 0, w.x); for (const s of [-1, 1]) this.parts.emit({ n: stone ? 5 : 3, at: A.copy(p).addScaledVector(side, s * 0.35).setY(stone ? 0.9 : 0.35), spread: 0.25, dir: B.copy(side).multiplyScalar(s).addScaledVector(U, 0.25), cone: 0.5, speed: [1.6, 5], size: [0.22, 0.5], life: [0.35, 0.75], color: PAL.dust, shape: 'smoke', add: 0.1, grow: 1.3, drag: 3.4 }); // out to both sides, so that the body stays in sight
    this.streaks.star(at, stone ? 1.15 : 0.8, PAL.goldSoft, 0.18); if (!stone) { this.parts.emit({ n: 12, at, spread: 0.15, dir: w, cone: 1, speed: [2, 8], size: [0.03, 0.07], life: [0.2, 0.5], color: PAL.goldSoft, color2: PAL.ember, shape: 'spark', stretch: 2.6, drag: 3, grav: 8 }); return; }
    this.parts.emit({ n: 26, at, spread: 0.4, dir: out, cone: 0.95, speed: [2.5, 9.5], size: [0.035, 0.1], life: [0.45, 1.1], color: PAL.grit, color2: PAL.smoke, shape: 'dot', add: 0, stretch: 1.3, drag: 1.2, grav: 13 }); this.parts.emit({ n: 10, at: A.copy(p).setY(2.4), spread: 0.8, speed: [0.2, 1.2], size: [0.05, 0.1], life: [0.8, 1.6], color: PAL.dust, shape: 'petal', drag: 1.5, grav: 3 }); this.decals.add('shock', p.x, p.z, 1.9, PAL.dust, 0.4); this.light(at, PAL.ember, 36, 0.24);
  }
  /** [ours] Somebody goes over the edge along `w`: grit and pebbles break off and go with him. */
  verge(p: THREE.Vector3, w: THREE.Vector3) {
    this.parts.emit({ n: 22, at: A.copy(p).setY(0.05), spread: 0.45, dir: B.copy(w).addScaledVector(U, 0.7).normalize(), cone: 0.7, speed: [1.2, 5.5], size: [0.04, 0.12], life: [0.7, 1.5], color: PAL.grit, color2: PAL.smoke, shape: 'dot', add: 0, stretch: 1.2, drag: 0.6, grav: 13 });
    this.parts.emit({ n: 9, at: A.copy(p).setY(0.12), spread: 0.5, dir: w, cone: 1, speed: [0.5, 2.2], size: [0.4, 0.9], life: [0.6, 1.2], color: PAL.dust, shape: 'smoke', add: 0.1, grow: 1.5, drag: 2.4 });
  }
  /** The mist at height `y` closes over him: it is pushed out in a ring and rises a little in the middle. */
  swallow(p: THREE.Vector3, y: number) { for (const [n, up, v] of [[16, 0.12, 3.2], [8, 1.4, 1.6]] as const) this.parts.emit({ n, at: A.copy(p).setY(y + 0.1), spread: 0.5, speed: [0.5, v], up, size: [0.7, 1.5], life: [0.9, 1.7], color: PAL.spray, shape: 'smoke', add: 0.1, grow: 1.7, drag: 2 }); }
  /** A wide cut close to the ground. Water keeps no mark of it. */
  gouge(at: THREE.Vector3, yaw: number, r: number, span: number) { if (!this.wet) this.scars.arc('gouge', at, yaw, r, span); }
  stroke(at: THREE.Vector3, yaw: number, r: number, span: number, force: number) { if (!this.wet) this.scars.arc(force > 1.5 ? 'torn' : 'stroke', at, yaw, r, span, force); }
  /** [ref c3yhmKDMYcw 28.1 to 28.5 s] The ground cracks like a web round the blow, red hot, under flakes of red. */
  crack(at: THREE.Vector3, r = WEB.radius) {
    this.scars.disc('web', at, r); this.parts.emit({ n: 15, at: A.copy(at).setY(0.25), spread: r * 0.6, speed: [0.8, 4.2], up: 1.3, size: [0.13, 0.34], life: [0.2, 0.5], color: PAL.redSoft, color2: PAL.crimson, shape: 'petal', stretch: 1.2, drag: 4 });
  }
  /** An ember that drifts up off a molten groove, so that the line can be read through tall grass. */
  cinder(p: THREE.Vector3) { this.parts.emit({ n: 1, at: A.copy(p).setY(0.12), spread: 0.08, dir: U, cone: 0.35, speed: [0.5, 1.7], size: [0.035, 0.08], life: [0.35, 0.8], color: PAL.ember, color2: PAL.gold, shape: 'dot', drag: 0.8 }); }
  /** [ref UeINBNgiOGY 4.6 to 5.4 s] One burst out of a molten groove: pale links laid round on the ground, two ribbons of flame wound about each other, and a shaft of light that outlasts them. */
  erupt(p: THREE.Vector3, lit: boolean) {
    this.scars.disc('chain', p, GROOVE.radius / 0.86); this.streaks.twist(A.copy(p).setY(0.05), GROOVE.high * 1.8, GROOVE.radius * 1.4, PAL.flare, 0.5); if (lit) this.light(p, PAL.paleGold, 56, 0.42);
    this.parts.emit({ n: 10, at: A.copy(p).setY(0.5), spread: 0.95, dir: U, cone: 0.1, speed: [2.2, 7], size: [0.024, 0.045], life: [0.35, 0.8], color: PAL.white, color2: PAL.flare, shape: 'spark', stretch: 1.4, drag: 1.4 });
  }
  /** [ref] A single thin lens streak through the target, crimson spray, red flare. ang is in screen space. */
  hit(at: THREE.Vector3, dir: THREE.Vector3, ang: number, heavy: boolean, tint = PAL.violet, counter = false) {
    if (counter) this.streaks.rail(at, ang + 1.9, 3.3, tint, 0.3); else this.streaks.cut(at, ang, heavy ? 3.9 : 2.7, tint, HIT.streak * (heavy ? 1.35 : 1)); if (heavy && !counter) this.streaks.cut(A.copy(at).setY(at.y + 1.25), -0.62, 1.5, PAL.red, 0.24); if (!counter) this.streaks.glow(at, heavy ? 2.4 : 1.4, tint, 0.16);
    this.parts.emit({ n: heavy ? 26 : 13, at, spread: 0.12, dir, cone: 0.55, speed: [5, heavy ? 19 : 13], size: [0.10, 0.24], life: [0.16, 0.42], color: PAL.blood, color2: PAL.bloodHot, shape: 'spark', add: 0.25, stretch: 3.6, drag: 5, grav: 5 });
    this.parts.emit({ n: counter ? 5 : heavy ? 14 : 7, at, dir: A.copy(dir).add(U), cone: 0.9, speed: [4, 12], size: [0.035, 0.07], life: [0.15, 0.4], color: PAL.white, color2: tint, shape: 'spark', stretch: 4, drag: 3, grav: 8 });
    if (!this.wet && rng.next() < (heavy ? 1 : 0.4)) this.decals.add('splat', at.x + dir.x * 1.1, at.z + dir.z * 1.1, rng.range(0.7, heavy ? 1.6 : 1.1), PAL.blood, 9, { alpha: 0.85 }); this.light(at, tint, counter ? 14 : heavy ? 60 : 26, 0.16);
  }
  /** [ref] A hot lightning crescent with a glassy ghost outside it, slivers of light, a small core. The smear itself is a post effect. */
  /** A blade on a shield: sparks back at whoever struck, and for a heavy one a flat ring. */
  shield(at: THREE.Vector3, dir: THREE.Vector3, hard: boolean) { this.streaks.glow(at, hard ? 1.5 : 0.9, PAL.goldSoft, 0.14); if (hard) this.streaks.star(at, 1.3, PAL.glint, 0.16); this.parts.emit({ n: hard ? 16 : 8, at, spread: 0.12, dir: B.copy(dir).negate().setY(0.35), cone: 1, speed: [3, hard ? 11 : 7], size: [0.025, 0.06], life: [0.12, 0.34], color: PAL.goldSoft, color2: PAL.ember, shape: 'spark', stretch: 3.5, drag: 4, grav: 10 }); }
  /** The shield is out of the way. */
  unshield(at: THREE.Vector3) { this.streaks.star(at, 1.9, PAL.white, 0.24); this.parts.emit({ n: 14, at, spread: 0.3, speed: [2, 8], size: [0.03, 0.07], life: [0.2, 0.5], color: PAL.goldSoft, color2: PAL.emberDeep, shape: 'spark', stretch: 3, drag: 3, grav: 9 }); }
  parry(at: THREE.Vector3, ground: THREE.Vector3) {
    this.streaks.star(at, 0.7, PAL.goldSoft, 0.2); this.streaks.cut(at, 0.06, 1.1, PAL.goldSoft, 0.18); this.streaks.arc(at, rng.range(-0.5, 0.3), 3.3, PAL.gold, 0.46);
    this.parts.emit({ n: 40, at, spread: 0.55, speed: [5, 20], size: [0.035, 0.085], life: [0.2, 0.55], color: PAL.wisp, color2: PAL.violet, shape: 'spark', stretch: 3.4, drag: 5, grav: 6 }); this.parts.emit({ n: 10, at, speed: [1, 3], size: [0.5, 1], life: [0.3, 0.6], color: PAL.smoke, shape: 'smoke', add: 0.3, grow: 1.6, drag: 3 });
    this.decals.add('shock', ground.x, ground.z, 5, PAL.violet, 0.55); this.parts.emit({ n: 12, at, spread: 0.2, speed: [2, 6], up: 0.6, size: [0.2, 0.5], life: [0.2, 0.42], color: PAL.ember, color2: PAL.emberDeep, shape: 'petal', stretch: 1.4, drag: 5 }); this.light(at, PAL.goldSoft, 26, 0.3); this.onRipple(ground.x, ground.z, 2.2);
  }
  /** Seconds as the player lives them: a blow that stops time does not stop these. */ wall = 0;
  /** [ref UeINBNgiOGY 32.07 to 32.7 s] Two blades meet at `at`; `cam` is where the camera stands and how it is turned. */
  clash(at: THREE.Vector3, cam: THREE.Matrix4) { this.threads.clash(at, new THREE.Vector3().setFromMatrixColumn(cam, 0), new THREE.Vector3().setFromMatrixColumn(cam, 1), CLASH.hold, () => this.wall); this.light(at, PAL.paleGold, 34, 0.3); }
  /** [ref] Tribulation strike: violet-white bolt, soft column, ground burst with shards of light. `sky`: 0 when the hero called it, 1 when heaven did, 2 when it comes down in a shaft of pale gold. */
  strike(p: THREE.Vector3, r: number, heavy: boolean, sky: 0 | 1 | 2 = 0) {
    const c = heavy ? PAL.red : PAL.bolt; B.set(p.x + rng.range(-1.3, 1.3), 24, p.z - rng.range(0, 3)); A.set(p.x, 0.05, p.z);
    this.bolts.strike(B, A, PAL.bolt, { width: heavy ? 0.26 : sky ? 0.15 : 0.18, life: heavy ? 0.55 : 0.42, amp: sky ? 0.17 : 0.26, branch: sky ? 2 : 4, bead: sky ? 1 : 0 }); if (heavy) this.bolts.strike(B.clone().add(U), A, PAL.red, { width: 0.12, life: 0.4, amp: sky ? 0.32 : 0.5, branch: sky ? 1 : 4 });
    if (sky) this.streaks.dome(A.clone().setY(0.25), STORM.dome * (heavy ? 1.25 : 1), heavy ? PAL.domeRed : PAL.dome, 0.46);
    this.streaks.column(A, 15, heavy ? 1.5 : sky === 2 ? 1.25 : 0.95, heavy ? PAL.redSoft : sky === 2 ? PAL.shaft : PAL.violetSoft, 0.5); if (!sky || heavy) this.streaks.star(A.clone().setY(0.35), heavy ? 3.4 : 2.3, heavy ? PAL.red : PAL.white, 0.32); this.decals.add('shock', p.x, p.z, r * 1.5, c, 0.45);
    if (this.wet) this.onRipple(p.x, p.z, 2.4); else this.decals.add('scorch', p.x, p.z, r * 0.95, c, 5); if (heavy) this.decals.add('pool', p.x, p.z, r * 1.7, PAL.redSoft, 1.6, { alpha: 0.8 });
    const at = A.clone().setY(0.2); this.parts.emit({ n: heavy ? 34 : 20, at, spread: 0.2, dir: U, cone: 1.1, speed: [4, 15], size: [0.05, 0.12], life: [0.2, 0.65], color: PAL.white, color2: c, shape: 'spark', stretch: 3.5, drag: 2.5, grav: 14 }); this.parts.emit({ n: 7, at, spread: 0.4, speed: [0.6, 2.2], up: 1, size: [0.6, 1.3], life: [0.5, 1.1], color: PAL.smoke, shape: 'smoke', add: 0.15, grow: 1.4, drag: 2 }); this.streaks.glow(A.clone().setY(0.5), heavy ? 3.4 : sky ? 2.2 : 2.7, sky && !heavy ? PAL.dome : PAL.blueSoft, 0.4); this.streaks.glow(A.clone().setY(0.4), sky ? 0.6 : 1.2, PAL.white, 0.3); this.light(at, c, heavy ? 190 : 120, 0.28); this.onLight(heavy ? 0.9 : 0.55);
  }
  /** [ref c3yhmKDMYcw 75.1 to 75.4 s] A column of light lands at `p` and spreads into a disc `r` metres wide; when it is gone, small upright flames of gold still hang in the air. */
  pillar(p: THREE.Vector3, r: number, wide: number, high: number) { const D = this.decals;
    if (this.wet) this.onRipple(p.x, p.z, 3); else D.add('scorch', p.x, p.z, r * 0.8, PAL.gold, 4.5); const light = [D.add('beam', p.x, p.z, r * wide, PAL.gold, 0.6, { sz: high, rot: 0, y: 0 }), D.add('glare', p.x, p.z, r, PAL.gold, 0.45)]; // in this order: the disc lies over the foot of the column
    this.parts.emit({ n: 24, at: A.copy(p).setY(1.3), spread: r * 1.05, dir: B.set(0, -1, 0), cone: 0.02, speed: [0.1, 0.3], size: [0.08, 0.17], life: [0.5, 1.3], color: PAL.flare, color2: PAL.glint, shape: 'flame', stretch: 26, drag: 0.3 }); this.parts.emit({ n: 26, at: A.copy(p).setY(0.2), spread: r * 0.65, speed: [0.8, 4.2], up: 0.6, size: [0.08, 0.19], life: [0.35, 0.9], color: PAL.gold, color2: PAL.goldSoft, shape: 'curl', stretch: 1.2, drag: 3.4 });
    this.light(A.copy(p).setY(0.3), PAL.paleGold, 90, 0.34); return light;
  }
  /** [ours] The current jumps from one body to the next. */
  leap(a: THREE.Vector3, b: THREE.Vector3, red = false) {
    const c = red ? PAL.red : PAL.bolt; this.bolts.strike(a, b, c, { width: 0.12, life: 0.34, amp: 0.62, branch: 2, bead: 1 }); this.streaks.glow(b, 1.15, red ? PAL.redSoft : PAL.blueSoft, 0.3); this.streaks.star(b, 0.9, red ? PAL.red : PAL.white, 0.16); this.light(b, c, 30, 0.2);
    this.parts.emit({ n: 10, at: b, spread: 0.25, speed: [2, 8], size: [0.03, 0.07], life: [0.15, 0.4], color: PAL.white, color2: c, shape: 'spark', stretch: 3, drag: 3, grav: 9 });
  }
  /** [ours] Lightning held in a weapon runs about on it, from hilt to point. */
  crackle(a: THREE.Vector3, b: THREE.Vector3) {
    const u = rng.range(0, 0.6), v = u + rng.range(0.25, 0.4), j = () => rng.range(-0.09, 0.09), p = a.clone().lerp(b, u).add(A.set(j(), j(), j())), q = a.clone().lerp(b, v).add(A.set(j(), j(), j())); this.bolts.strike(p, q, PAL.bolt, { width: 0.045, life: 0.11, amp: 1.1, branch: 1 }); this.streaks.glow(q, 0.42, PAL.blueSoft, 0.14);
  }
  /** [ref] Flame petals thrown outward from a blue-white core. */
  burst(p: THREE.Vector3, r: number) {
    const at = A.copy(p).setY(0.9).clone(); this.streaks.star(at, r * 0.95, PAL.white, 0.4); this.streaks.glow(at, r * 1.15, PAL.blue, 0.42); this.parts.emit({ n: 58, at, spread: 0.15, speed: [r * 2.2, r * 5.6], size: [0.34, 0.85], life: [0.26, 0.6], color: PAL.ember, color2: PAL.emberDeep, shape: 'petal', stretch: 1.5, drag: 5.4, up: 0.6 });
    this.parts.emit({ n: 34, at, speed: [6, 17], size: [0.04, 0.1], life: [0.35, 0.9], color: PAL.ember, color2: PAL.gold, shape: 'spark', stretch: 2.6, drag: 2.4, grav: 5 }); this.parts.emit({ n: 12, at, spread: 0.5, speed: [1, 3], up: 1.4, size: [0.9, 1.7], life: [0.6, 1.2], color: PAL.smoke, shape: 'smoke', add: 0.1, grow: 1.3, drag: 2 });
    this.decals.add('shock', p.x, p.z, r * 1.25, PAL.ember, 0.5); if (!this.wet) this.decals.add('scorch', p.x, p.z, r * 0.8, PAL.ember, 6); this.light(at, PAL.ember, 170, 0.5); this.onRipple(p.x, p.z, 2);
  }
  /** [ref 136.1 to 136.5 s] Red lightning falls on one spot, throws thin arcs outward, and a fan of burning thorns opens round it. */
  doom(p: THREE.Vector3, r: number) {
    const at = A.copy(p).setY(0.6).clone(); this.thorns.burst(at, r); for (const [x, z, w] of [[1.7, -5, 0.30], [-0.6, -4, 0.22], [0.5, -6, 0.13]] as const) this.bolts.strike(new THREE.Vector3(p.x + x, 13, p.z + z), at, PAL.sear, { width: w, life: 0.5, amp: 0.34 });
    for (let i = 0; i < 7; i++) { const a = Math.PI * (1.02 + 0.16 * i) + rng.range(-0.12, 0.12), l = r * rng.range(0.9, 1.4); this.bolts.strike(at, new THREE.Vector3(p.x + Math.cos(a) * l, rng.range(2, 6.5), p.z + Math.sin(a) * l), PAL.sear, { width: rng.range(0.06, 0.11), life: rng.range(0.3, 0.45), amp: 0.5, branch: 1 }); }
    this.streaks.glow(at, r * 0.75, PAL.sear, 0.4); this.streaks.star(at, r * 0.36, PAL.gold, 0.09); this.light(at, PAL.sear, 150, 0.7); this.onLight(0.5); if (!this.wet) this.decals.add('scorch', p.x, p.z, r * 0.6, PAL.ember, 6); this.onRipple(p.x, p.z, 2.6);
    this.parts.emit({ n: 44, at, spread: 0.3, dir: U, cone: 1.4, speed: [6, 20], size: [0.05, 0.12], life: [0.4, 1.1], color: PAL.ember, color2: PAL.gold, shape: 'spark', stretch: 2.6, drag: 2.2, grav: 6 }); this.parts.emit({ n: 12, at, spread: 0.6, speed: [1, 3], up: 1.4, size: [0.9, 1.8], life: [0.6, 1.3], color: PAL.smoke, shape: 'smoke', add: 0.1, grow: 1.3, drag: 2 });
  }
  /** [ref 181.1 to 182 s] The seal breaks: a white ball ringed with torn petals, pale spirits flung to the rim and a skirt of dust. The column itself belongs to the seal. */
  release(p: THREE.Vector3) {
    const at = p.clone().setY(0.8); this.streaks.glow(at, 1.9, PAL.paleGold, 0.4); this.streaks.star(at, 1.5, PAL.goldSoft, 0.3); this.streaks.petals(at, 1.75, PAL.paleGold, 0.5); this.light(at, PAL.white, 210, 0.6);
    this.parts.emit({ n: 26, at: A.copy(p).setY(0.2), spread: 0.9, speed: [1.5, 5], up: 0.3, size: [0.6, 1.3], life: [0.5, 1.2], color: PAL.grit, shape: 'smoke', add: 0.12, grow: 1.6, drag: 2.6 });
    this.parts.emit({ n: 46, at, spread: 0.2, speed: [5, 17], size: [0.04, 0.10], life: [0.25, 0.7], color: PAL.white, color2: PAL.gold, shape: 'spark', stretch: 3, drag: 3, grav: 5 });
    for (let i = 0; i < 22; i++) { const a = (i / 22) * 6.283 + rng.range(-0.12, 0.12), r = rng.range(1.5, 2.2); B.set(Math.cos(a), rng.range(0.10, 0.45), Math.sin(a)); this.parts.emit({ n: 1, at: A.set(p.x + Math.cos(a) * r, rng.range(0.2, 0.6), p.z + Math.sin(a) * r), dir: B, cone: 0.1, speed: [3, 6.5], size: [0.08, 0.17], life: [0.8, 1.7], color: PAL.glass, color2: PAL.spray, shape: 'petal', add: 0.55, stretch: 1.3, drag: 2.4, up: 0.2 }); }
    this.decals.add('shock', p.x, p.z, 4.4, PAL.spray, 0.5);
  }
  /** [ref c3yhmKDMYcw 75.2 to 76.3 s] The blow that should have killed: red threads snap tight between the body and the sky, among sparks and torn orange petals. One of them stays. */
  brink(p: THREE.Vector3, yaw: number) {
    const at = p.clone().setY(1); this.threads.snare(p, yaw); this.threads.tie(p, yaw); this.streaks.star(at, 0.62, PAL.white, 0.11); this.streaks.glow(at, 0.95, PAL.crimson, 0.5); this.light(at, PAL.crimson, 95, 0.9);
    this.parts.emit({ n: 40, at, spread: 0.3, speed: [3, 15], size: [0.03, 0.075], life: [0.18, 0.5], color: PAL.white, color2: PAL.gold, shape: 'spark', stretch: 3, drag: 3.4, grav: 5 }); this.parts.emit({ n: 26, at, spread: 0.9, speed: [2.5, 10], up: 0.8, size: [0.05, 0.13], life: [0.25, 0.7], color: PAL.emberDeep, color2: PAL.ember, shape: 'petal', stretch: 1.4, drag: 3.2 });
  }
  /** The last thread breaks over his head. */
  snap(p: THREE.Vector3) { const at = p.clone(); at.y += 2.15; this.threads.part('snap', p); this.streaks.star(at, 0.7, PAL.red, 0.22); this.parts.emit({ n: 18, at, spread: 0.06, speed: [1.5, 7], size: [0.025, 0.06], life: [0.2, 0.6], color: PAL.red, color2: PAL.crimson, shape: 'spark', stretch: 2.6, drag: 3, grav: 7 }); }
  /** [ref c3yhmKDMYcw 41.05 to 41.35 s] An ordinary blow: the pearl closes round him, and as it wears away white veins of light crawl over his side. */
  struck(p: THREE.Vector3, yaw: number) {
    this.pearl.close(p); const cx = Math.cos(yaw), cz = -Math.sin(yaw); for (let i = 0; i < 3; i++) { const x = rng.range(-0.12, 0.12) - 0.1, y = rng.range(1.35, 1.6), dx = rng.range(0.25, 0.5), l = rng.range(0.75, 1.05); this.threads.add(0.62, (r, t) => { r.a.set(p.x + x * cx, p.y + y, p.z + x * cz + 0.45); r.b.set(p.x + (x + dx) * cx, p.y + y - l, p.z + (x + dx) * cz + 0.45); r.w = 0.012; r.c.setRGB(1.5, 0.66, 0.76); r.solid = 0.25; r.stray = 0.24; r.shiver = 2; r.soft = 0.1; r.near = 0.4; r.k = smooth(0.2, 0.28, t) * (1 - smooth(0.42, 0.62, t)); }); }
  }
  soulsFrom(p: THREE.Vector3, n: number, val: number) { for (let i = 0; i < n; i++) this.souls.push({ p: p.clone().setY(1.1), v: new THREE.Vector3(rng.range(-1, 1), rng.range(0.5, 1.4), rng.range(-1, 1)).multiplyScalar(4), t: -rng.range(0.1, 0.45), val: val / n }); }
  updateSouls(target: THREE.Vector3, dt: number, gain: (v: number) => void) {
    for (let i = this.souls.length - 1; i >= 0; i--) {
      const s = this.souls[i]!; s.t += dt; if (s.t < 0) { s.v.multiplyScalar(Math.exp(-3 * dt)); } else { A.copy(target).setY(1.15).sub(s.p); const d = A.length(); if (d < 0.6 || s.t > 3) { gain(s.val); this.streaks.glow(target.clone().setY(1.2), 0.9, PAL.violetSoft, 0.2); this.souls.splice(i, 1); continue; } s.v.lerp(A.multiplyScalar((8 + s.t * 16) / d), 1 - Math.exp(-7 * dt)); }
      s.p.addScaledVector(s.v, dt); this.parts.emit({ n: 1, at: s.p, speed: [0, 0.2], size: [0.09, 0.15], life: [0.18, 0.34], color: PAL.wisp, color2: PAL.violet, shape: 'dot' });
    }
  }
  update(dt: number) { this.parts.update(dt); this.scars.update(dt); this.decals.update(dt); this.streaks.update(dt); this.slashes.update(dt); this.blood.update(dt); this.ink.update(dt); this.bolts.update(dt); this.thorns.update(dt); this.pearl.update(dt); this.threads.update(dt); this.swords.update(dt); let hot = 0; for (const q of this.lights) { q.t += dt; const f = q.t < q.life ? Math.pow(1 - q.t / q.life, 1.6) : 0; q.l.intensity = q.k * f; const H = HEARTH, die = Math.min(q.life, H.die), x = 1 - q.t / die, w = x > 0 ? 1 - Math.pow(1 - x, 1.7) : 0; q.hearth.w = q.heat * w; hot = Math.max(hot, q.hearth.w); if (q.warm && x > 0) { q.tone.g = q.c.r * lerp(H.spent[0], H.fresh[0], x); q.tone.b = q.c.r * lerp(H.spent[1], H.fresh[1], x); q.l.color.copy(q.tone); } } this.hot.value = hot; }
  clear() { this.parts.clear(); this.scars.clear(); this.decals.clear(); this.streaks.clear(); this.slashes.clear(); this.blood.clear(); this.ink.clear(); this.bolts.clear(); this.thorns.clear(); this.pearl.clear(); this.threads.clear(); this.swords.clear(); this.torrent.clear(); this.whirl.clear(); this.blaze.clear(); this.souls = []; for (const l of this.lights) { l.t = l.life; l.hearth.w = 0; } this.hot.value = 0; }
}
