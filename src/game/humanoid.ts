import * as THREE from 'three';
import type { Casts } from './plain';
import { material, type Welds } from './whole';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import type { Kit, Moves } from './assets';
import { clamp, damp, hyp, wrapAngle, type Disposer } from './util';
import { ashen, makeCharUniforms, patchCharacter, type CharUniforms, type Shared } from './world/surface';
import { Trail } from './vfx/trail';

interface Seg { /** The way to its end in the rest pose, seen from the side: up, then forward; and how far behind the skirt that end lies. */ y: number; z: number; gap: number; bone: THREE.Bone; rest: THREE.Quaternion; w: THREE.Quaternion; wi: THREE.Quaternion; p: number; vp: number; r: number; vr: number }
type Chain = { id: string; segs: Seg[]; lean: 'chest' | 'hips' | 'head' };
/** How a hem that a knee lifts hangs again below it. */
const DRAPE = [0.95, -0.42, -0.28];
const SHARE = [0.36, 0.28, 0.21, 0.15], SHORT = [0.52, 0.28, 0.2], STIFF = [95, 62, 42, 30];
/** Written over by each figure in each frame: both legs (forward and out, left first), and the back of the skirt from the side (up and forward, joint by joint). */
const LEG = new Float64Array(4), LINE = new Float64Array(16);
/** How far forward the back of the skirt is at height `h`; `n` numbers of it are written. */
const behind = (h: number, n: number) => { for (let i = 2; i < n; i += 2) { const y0 = LINE[i - 2]!, z0 = LINE[i - 1]!, y1 = LINE[i]!, z1 = LINE[i + 1]!; if (h <= y0 && h > y1) return z0 + ((z1 - z0) * (h - y0)) / (y1 - y0); } return h > LINE[0]! ? 9 : LINE[n - 1]!; };
const UP = new THREE.Vector3(0, 1, 0), q2 = new THREE.Quaternion(), q1 = new THREE.Quaternion(), e1 = new THREE.Euler(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), qi = new THREE.Quaternion(), M1 = new THREE.Matrix4();
/** How a blow runs through a body: what share of it each joint takes, and how much the head stays behind while the chest is thrown. It is furthest after 0.12 s, when the white of the blow has gone and there is something to see. */
const JOLT = { stiff: 100, damp: 9, push: 6.4, most: 0.62, joints: [['spine', 0.34], ['chest', 0.5], ['head', 0.3]] as const, lag: 0.05 };
interface Joint { bone: THREE.Object3D; k: number; p: THREE.Quaternion; pi: THREE.Quaternion; was: THREE.Quaternion; head: boolean }
export interface PlayOpts { speed?: number; fade?: number; loop?: boolean; at?: number }

/** One rigged character: clip playback, weapon sockets, spring-driven cloth and hit/dissolve uniforms. */
export class Humanoid {
  root = new THREE.Group(); model: THREE.Object3D; mixer: THREE.AnimationMixer; bones = new Map<string, THREE.Object3D>(); uniforms: CharUniforms; /** The same for what he holds, but for its own flash. */ private steel: CharUniforms; meshes: THREE.SkinnedMesh[] = [];
  weapon: THREE.Object3D | null = null; trail: Trail; tip = new THREE.Vector3(); base = new THREE.Vector3(); clip = ''; vel = new THREE.Vector3(); wind = 1;
  private actions = new Map<string, THREE.AnimationAction>(); private cur: THREE.AnimationAction | null = null; private chains: Chain[] = []; private lastYaw = 0; private yawRate = 0; private flashDecay = 9; private own: { dispose(): void }[] = []; private t = Math.random() * 9;
  private tipN: THREE.Object3D | null = null; private baseN: THREE.Object3D | null = null;

  private joints: Joint[] = []; private bend = new THREE.Vector3(); private bendV = new THREE.Vector3(); private bent = false; private turn = 1;
  private moves: Moves; private lead = false; private hipsRest = new THREE.Quaternion(); private still = { chest: 0, hips: 0 };
  constructor(kit: Kit, model: string, weapon: string | null, private shared: Shared, res: Disposer, o: { scale: number; rim: string; rimK: number; trail: string; trailK?: number; tint?: string; /** Blows light it up from inside, brightest at its outline, instead of whitening it. */ outline?: boolean }) {
    this.lead = model === 'hero'; this.moves = this.lead ? kit.moves.hero : kit.moves.foes; this.model = cloneSkinned(kit.gltf[model]!.scene); this.model.scale.setScalar(o.scale); this.root.add(this.model); this.welds = kit.welds; this.uniforms = makeCharUniforms(o.rim, o.rimK, o.tint); this.steel = { ...this.uniforms, uFlash: { value: new THREE.Vector4(1, 1, 1, 0) } };
    let skel: THREE.Skeleton | null = null;
    this.model.traverse((n) => {
      this.bones.set(n.name, n); const m = n as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return;
      if (!skel) skel = m.skeleton; else if (m.skeleton !== skel) { const s = m.skeleton; m.bind(skel, m.bindMatrix); if (s !== skel) s.dispose(); }
      const mt = (m.material as THREE.MeshStandardMaterial).clone(); patchCharacter(mt, shared, this.uniforms, o.outline); this.own.push(mt); m.material = mt; m.castShadow = true; m.receiveShadow = true; m.frustumCulled = false; this.meshes.push(m);
    });
    if (skel) this.own.push(skel); this.mixer = new THREE.AnimationMixer(this.model); this.root.updateMatrixWorld(true);
    for (const [n, k] of JOLT.joints) { const b = this.bones.get(n); if (b) { const p = b.parent!.getWorldQuaternion(new THREE.Quaternion()); this.joints.push({ bone: b, k, p, pi: p.clone().invert(), was: b.quaternion.clone(), head: n === 'head' }); } }
    if (weapon) { this.equip(kit.arm(weapon)!, weapon, shared); this.wield(weapon); }
    this.bones.get('hips')?.getWorldQuaternion(this.hipsRest).invert(); this.trail = new Trail(res, shared.tNoise.value, new THREE.Color(o.trail).multiplyScalar(o.trailK ?? 1.6));
    for (const [id, n, lean] of [['cape_a', 4, 'chest'], ['cape_b', 4, 'chest'], ['cape_c', 4, 'chest'], ['skirt_f', 3, 'hips'], ['skirt_k', 3, 'hips'], ['skirt_l', 3, 'hips'], ['skirt_r', 3, 'hips'], ['hair', 3, 'head']] as const) {
      const segs: Seg[] = []; for (let i = 1; i <= n; i++) { const b = this.bones.get(`${id}_${i}`) as THREE.Bone | undefined; if (!b) break; const w = b.getWorldQuaternion(new THREE.Quaternion()); segs.push({ y: 0, z: 0, gap: NaN, bone: b, rest: b.quaternion.clone(), w, wi: w.clone().invert(), p: 0, vp: 0, r: 0, vr: 0 }); }
      segs.forEach((g, i) => { const a = segs[Math.min(i, n - 2)]!, b = segs[Math.min(i, n - 2) + 1]; if (!b) return; b.bone.getWorldPosition(v1).sub(a.bone.getWorldPosition(v2)); g.y = v1.y; g.z = v1.z; });
      if (segs.length) this.chains.push({ id, segs, lean });
    }
    this.casts = kit.casts; this.casts.now(this.root, true); /* the first of a kind waits until there is time to work its shape out */
    if (this.lead) { qi.identity(); this.still = { chest: this.leanOf('chest'), hips: this.leanOf('hips') }; this.cover(this.still.chest, this.still.hips); }
  }
  private casts: Casts; private welds: Welds;
  private equip(src: THREE.Object3D, name: string, shared: Shared) {
    const w = src.clone(true); w.position.set(0, 0, 0); w.visible = false; this.held.set(name, w); this.weld(name, w, shared);
    this.bones.get('socket_weapon_R')!.add(w);
  }
  private held = new Map<string, THREE.Object3D>();
  /** Put one of the carried weapons in the hand. The ribbon of the old one would streak across, so it goes. */
  wield(name: string) {
    const w = this.held.get(name); if (!w) return; for (const o of this.held.values()) o.visible = o === w; w.scale.setScalar(1); this.weapon = w; this.tipN = this.baseN = null; w.traverse((n) => { if (n.name.endsWith('_socket_tip')) this.tipN = n; else if (n.name.endsWith('_socket_base')) this.baseN = n; }); this.trail?.clear();
  }
  /** The weapon leaves the hand for `world`, just as it is. */
  let(world: THREE.Object3D) { const w = this.weapon; if (w) world.attach(w); return w; }
  /** And is back in it. */
  catch() { const w = this.weapon; if (!w) return; this.bones.get('socket_weapon_R')!.add(w); w.position.set(0, 0, 0); w.rotation.set(0, -Math.PI / 2, 0); w.scale.setScalar(1); this.trail.clear(); }
  /** Put a weapon together from its parts, each hung at its height along the shaft. Called again whenever one is traded at the forge: the shapes are shared, and the kit keeps count of them. */
  assemble(name: string, parts: readonly { src: THREE.Object3D; y: number; k: number }[], shared: Shared) {
    let w = this.held.get(name); if (!w) { w = new THREE.Group(); w.visible = false; w.rotation.y = -Math.PI / 2; /* the edge on the side of the knuckles */ this.held.set(name, w); this.bones.get('socket_weapon_R')!.add(w); } w.clear();
    for (const { src, y, k } of parts) { const at = new THREE.Group(), p = src.clone(true); at.position.y = y; at.scale.setScalar(k); at.add(p); w.add(at); } this.weld(name, w, shared); this.casts.now(w);
    if (this.weapon === w) this.wield(name);
  }
  /** What he carries on the other arm. How that arm holds it is taken from the start of `clip`, where it stands upright `at` metres from his feet; `guard` says how much of that the arm does, whatever the rest of him is playing. */
  shield: THREE.Object3D | null = null; guard = 0; private arm: { bone: THREE.Object3D; to: THREE.Quaternion; was: THREE.Quaternion }[] = []; private propped = false;
  brace(name: string, src: THREE.Object3D, clip: string, at: THREE.Vector3) {
    const w = new THREE.Group(), s = this.bones.get('socket_weapon_L')!; w.add(src.clone(true)).children[0]!.position.set(0, 0, 0); this.weld(name, w, this.shared); this.play(clip, { fade: 0 }); this.mixer.update(0); this.root.updateMatrixWorld(true);
    for (const n of ['shoulder_L', 'upperarm_L', 'forearm_L', 'hand_L']) { const bone = this.bones.get(n)!; this.arm.push({ bone, to: bone.quaternion.clone(), was: bone.quaternion.clone() }); }
    M1.copy(s.matrixWorld).invert().multiply(new THREE.Matrix4().makeTranslation(at).premultiply(this.model.matrixWorld)).decompose(w.position, w.quaternion, w.scale); s.add(w); this.shield = w; this.mixer.stopAllAction(); this.cur = null; this.clip = ''; this.casts.now(w);
  }
  /** However the body turns under it, the arm keeps the shield between him and whoever he looks at. */
  private front(k: number) { const s = this.shield, a = this.arm[1]; if (!s || !a) return; s.updateWorldMatrix(true, false); const e = s.matrixWorld.elements, off = wrapAngle(Math.atan2(e[8]!, e[10]!) - this.root.rotation.y); if (Math.abs(off) < 0.02) return; a.bone.parent!.getWorldQuaternion(q1); a.bone.quaternion.premultiply(qi.copy(q1).invert().multiply(q2.setFromAxisAngle(UP, -clamp(off, -1.4, 1.4) * k)).multiply(q1)); }
  /** Whether he throws a shadow. */
  shaded(on: boolean) { if (this.dark === !on) return; this.dark = !on; this.root.traverse((o) => { if (o.name === 'shade') o.visible = on; }); } private dark = false;
  private ash: THREE.Material | null = null;
  /** He falls to ash, and his shadow with him; or he is whole again. */
  crumble(on: boolean) { if (!on && !this.ash) return; this.root.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh || m.name !== 'shade') return; if (!this.ash) this.own.push((this.ash = ashen(this.shared, this.uniforms))); if (on) { m.userData.men ??= m.customDepthMaterial; m.customDepthMaterial = this.ash; } else if (m.userData.men) m.customDepthMaterial = m.userData.men; }); }
  private steels = new Map<string, { mat: THREE.MeshStandardMaterial; key?: string }>(); private hot = new THREE.Vector4(0, 0, 0, 0);
  /** Make one piece of all that `w` is put together from. */
  private weld(name: string, w: THREE.Object3D, shared: Shared) { let s = this.steels.get(name); if (!s) { const mat = material(); patchCharacter(mat, shared, this.steel); this.own.push(mat); this.steels.set(name, (s = { mat })); } s.key = this.welds.join(w, s.mat, s.key); }
  play(name: string, o: PlayOpts = {}) {
    const clip = this.moves.clips.get(name); if (!clip) return; const loop = o.loop ?? false; if (loop && this.clip === name && this.cur) { this.cur.timeScale = o.speed ?? 1; return; }
    let a = this.actions.get(name); if (!a) { a = this.mixer.clipAction(clip); this.actions.set(name, a); }
    const prev = this.cur; a.reset(); a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity); a.clampWhenFinished = true; a.timeScale = o.speed ?? 1; a.time = o.at ?? 0; a.setEffectiveWeight(1); a.play();
    if (prev && prev !== a) { const f = o.fade ?? 0.08; if (f > 0) prev.crossFadeTo(a, f, false); else prev.stop(); } this.cur = a; this.clip = name;
  }
  /** Which way a cut is about to travel: 1 when the blade waits on the left of `yaw`, -1 on the right. */
  swing(at: THREE.Vector3, yaw: number) { return wrapAngle(Math.atan2(this.tip.x - at.x, this.tip.z - at.z) - yaw) > 0 ? -1 : 1; }
  /** The clip in hand has run to its end. */
  get done() { return !this.cur || (this.cur.loop === THREE.LoopOnce && this.cur.time >= this.cur.getClip().duration - 1e-3); }
  /** Change the speed of the clip that is playing, to hold a wind-up and then let it go. */
  pace(speed: number) { if (this.cur) this.cur.timeScale = speed; }
  /** Seconds from the start of a clip to its strike frame at the given playback speed. */
  hitTime(name: string, speed = 1) { const c = this.moves.info[name]; return c ? (c.hit ?? c.duration * 0.5) / speed : 0.2; }
  duration(name: string, speed = 1) { return (this.moves.info[name]?.duration ?? 0.5) / speed; }
  /** The weapon alone glows `c` for `secs`, whatever the body does. */
  heat(c: THREE.Color, secs: number) { this.hot.set(c.r, c.g, c.b, secs); }
  flash(c: THREE.Color, k = 1, decay = 9) { this.uniforms.uFlash.value.set(c.r, c.g, c.b, k); this.flashDecay = decay; }
  /** A blow along `dir` (in the world) runs through chest and head, on top of whatever move he is in and without touching it. `k` 1 is a heavy one. */
  jolt(dir: THREE.Vector3, k: number) {
    const c = Math.cos(this.root.rotation.y), s = Math.sin(this.root.rotation.y), l = hyp(dir.x, dir.z) || 1, x = (dir.x * c - dir.z * s) / l, z = (dir.x * s + dir.z * c) / l; this.turn = -this.turn;
    v1.set(z, this.turn * 0.55, -x).multiplyScalar(k); this.bendV.addScaledVector(v1, JOLT.push); this.bend.addScaledVector(v1, 0.1); /* some of it at once, for time often stops on the very frame */
  }
  /** Give the joints back to the clip: the mixer writes only what has changed since it last wrote. */
  private unbend() { if (this.propped) { this.propped = false; for (const a of this.arm) a.bone.quaternion.copy(a.was); } if (!this.bent) return; this.bent = false; for (const j of this.joints) j.bone.quaternion.copy(j.was); }
  private flex(dt: number) {
    const b = this.bend, v = this.bendV; if (b.lengthSq() + v.lengthSq() < 1e-6) return; for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) { const h = Math.min(left, 1 / 120); v.addScaledVector(b, -JOLT.stiff * h).multiplyScalar(Math.exp(-JOLT.damp * h)); b.addScaledVector(v, h); } b.clampLength(0, JOLT.most); if (b.lengthSq() + v.lengthSq() < 1e-5) { b.set(0, 0, 0); v.set(0, 0, 0); return; }
    this.bent = true; for (const j of this.joints) { j.was.copy(j.bone.quaternion); v1.copy(b).multiplyScalar(j.k); if (j.head) v1.addScaledVector(v, -JOLT.lag * 0.5); const a = v1.length(); if (a > 1e-5) j.bone.quaternion.premultiply(j.p).premultiply(q1.setFromAxisAngle(v1.divideScalar(a), a)).premultiply(j.pi); }
  }
  socket(name: string, out: THREE.Vector3) { return this.bones.get('socket_' + name)!.getWorldPosition(out); }

  update(dt: number) {
    this.t += dt; this.unbend(); this.mixer.update(dt); if (this.guard > 0.001) { this.propped = true; for (const a of this.arm) { a.was.copy(a.bone.quaternion); a.bone.quaternion.slerp(a.to, this.guard); } this.front(this.guard); } this.flex(dt); const f = this.uniforms.uFlash.value, e = this.steel.uFlash.value; f.w = Math.max(0, f.w - dt * this.flashDecay); if (this.hot.w > 0) { this.hot.w -= dt; e.set(this.hot.x, this.hot.y, this.hot.z, 0.94 * clamp(this.hot.w / 0.18)); } else e.copy(f);
    const yaw = this.root.rotation.y; if (dt > 0) this.yawRate = damp(this.yawRate, clamp(wrapAngle(yaw - this.lastYaw) / dt, -9, 9), 14, dt); this.lastYaw = yaw;
    this.root.updateMatrixWorld(true); this.cloth(Math.min(dt, 0.034));
    if (this.tipN && this.baseN) { this.tipN.getWorldPosition(this.tip); this.baseN.getWorldPosition(this.base); this.trail.push(this.base, this.tip, dt); }
  }
  private leanOf(n: string) { const b = this.bones.get(n)!; v1.set(0, 1, 0).applyQuaternion(b.getWorldQuaternion(q1)).applyQuaternion(qi); return Math.atan2(v1.z, v1.y); }
  private thigh(up: string, low: string) { this.bones.get(up)!.getWorldPosition(v1); this.bones.get(low)!.getWorldPosition(v2); v2.sub(v1).applyQuaternion(qi); return Math.atan2(-v2.z, -v2.y); }
  /** Both thighs as the skirt feels them, seen from the hips: how far forward (negative) and how far out to his left, left leg first. */
  private legs() {
    this.bones.get('hips')!.getWorldQuaternion(q1).multiply(this.hipsRest).invert();
    for (let i = 0; i < 2; i++) { this.bones.get(i ? 'thigh_R' : 'thigh_L')!.getWorldPosition(v1); this.bones.get(i ? 'shin_R' : 'shin_L')!.getWorldPosition(v2); v2.sub(v1).normalize().applyQuaternion(q1); LEG[i * 2] = Math.atan2(-v2.z, Math.max(0.05, -v2.y)); LEG[i * 2 + 1] = Math.asin(clamp(v2.x, -1, 1)); }
  }
  private cloth(dt: number) {
    if (dt <= 0 || !this.chains.length) return; this.root.getWorldQuaternion(qi).invert(); const c = Math.cos(-this.root.rotation.y), s = Math.sin(-this.root.rotation.y), vf = this.vel.z * c - this.vel.x * s, vs = this.vel.x * c + this.vel.z * s;
    const chest = this.leanOf('chest'), hips = this.leanOf('hips'), head = this.leanOf('head'), tl = this.thigh('thigh_L', 'shin_L'), tr = this.thigh('thigh_R', 'shin_R'); if (this.lead) this.legs(); const gust = Math.sin(this.t * 2.1) * 0.5 + Math.sin(this.t * 3.7 + 1) * 0.3;
    for (const ch of this.chains) {
      let p = clamp(vf * 0.085, -0.35, 1.35) + (0.05 + 0.04 * gust) * this.wind, r = clamp(-vs * 0.06 - this.yawRate * 0.05, -0.7, 0.7) + 0.025 * gust * this.wind, lo = -9, hi = 9, knee = 9; const L = ch.lean === 'chest' ? chest : ch.lean === 'hips' ? hips : head;
      switch (ch.id) {
        case 'cape_a': r += 0.05; lo = L - 0.02; break; case 'cape_b': lo = L - 0.02; break; case 'cape_c': r -= 0.05; lo = L - 0.02; break;
        case 'skirt_f': p = Math.min(p * 0.3, Math.min(tl, tr) * 0.95 - 0.04); break; case 'skirt_k': p = Math.max(p * 0.8, Math.max(tl, tr) * 0.9); break;
        case 'skirt_l': p = p * 0.5 + tl * 0.45; r = Math.max(r, 0) + 0.04; break; case 'skirt_r': p = p * 0.5 + tr * 0.45; r = Math.min(r, 0) - 0.04; break; case 'hair': p = p * 0.9; lo = L - 0.05; break;
      }
      let side = 0; if (this.lead) { const l = LEG[0]!, outL = LEG[1]!, rr = LEG[2]!, outR = LEG[3]!; if (ch.id === 'skirt_f') { knee = Math.min(l, rr); side = (l < rr ? outL : outR) * 0.5; } else if (ch.id === 'skirt_l') { knee = l * 0.9; side = Math.max(0, outL - 0.08); r = Math.max(r, side); } else if (ch.id === 'skirt_r') { knee = rr * 0.9; side = Math.min(0, outR + 0.08); r = Math.min(r, side); } }
      const drape = knee < -0.1; if (drape) { p = Math.min(p, knee + L); if (ch.id === 'skirt_f') r = r * 0.4 + side; }
      const tp = clamp(clamp(p, lo, hi) - L, -1.7, 1.5), stop = drape ? Math.max(knee, -1.5) * DRAPE[0]! : 9;
      for (let i = 0; i < ch.segs.length; i++) {
        const g = ch.segs[i]!, sh = ch.segs.length === 4 ? SHARE[i]! : drape ? DRAPE[i]! : SHORT[i]!, k = STIFF[i]!, d = Math.sqrt(k) * 1.15, w = Math.sin(this.t * 4.2 - i * 1.1 + (ch.id.charCodeAt(ch.id.length - 1) % 7)) * 0.045 * this.wind * (i + 1) * (0.4 + Math.min(1.4, Math.abs(vf) * 0.15));
        g.vp += ((tp * sh + w - g.p) * k - g.vp * d) * dt; g.p += g.vp * dt; if (i === 0 && g.p > stop) { g.p = stop; g.vp = Math.min(0, g.vp); } g.vr += ((r * sh - g.r) * k - g.vr * d) * dt; g.r += g.vr * dt; if (i === 0 && drape && side && g.r * Math.sign(side) < Math.abs(side) * DRAPE[0]!) { g.r = side * DRAPE[0]!; g.vr = 0; }
        q1.setFromEuler(e1.set(g.p, 0, g.r)); g.bone.quaternion.copy(g.rest).multiply(g.wi).multiply(q1).multiply(g.w);
      }
    }
    if (this.lead) this.cover(chest, hips);
    this.root.updateMatrixWorld(true);
  }
  /** Where a joint is, in v1, with the figure standing at the middle and looking ahead. */
  private seen(b: THREE.Bone) { return v1.copy(b.position).applyMatrix4(b.parent!.matrixWorld).sub(this.root.position).applyQuaternion(qi); }
  /** The back of the skirt. */ private under: Seg[] | null = null;
  /** The coat always hangs outside the back of the skirt: seen from the side, no joint of it may come nearer to the skirt than in the rest pose, which is where the first call measures. */
  private cover(chest: number, hips: number) {
    const under = (this.under ??= this.chains.find((c) => c.id === 'skirt_k')!.segs), first = Number.isNaN(this.chains[0]!.segs[0]!.gap); this.seen(under[0]!.bone); let y = v1.y, z = v1.z, a = hips - this.still.hips, n = 0; LINE[n++] = y; LINE[n++] = z; for (const g of under) { a += g.p; y += g.y * Math.cos(a) - g.z * Math.sin(a); z += g.y * Math.sin(a) + g.z * Math.cos(a); LINE[n++] = y; LINE[n++] = z; }
    for (const ch of this.chains) if (ch.lean === 'chest') {
      this.seen(ch.segs[0]!.bone); y = v1.y; z = v1.z; a = chest - this.still.chest;
      for (const g of ch.segs) {
        const len = hyp(g.y, g.z); a += g.p;
        for (let k = 0; k < 2; k++) { const e = y + g.y * Math.cos(a) - g.z * Math.sin(a), s = behind(e, n), over = z + g.y * Math.sin(a) + g.z * Math.cos(a) - s; if (first) { g.gap = s === 9 ? 0 : over; break; } if (s !== 9 && over > g.gap) { const d = Math.min(0.6, (over - g.gap) / len); a += d; g.p += d; g.vp = Math.max(0, g.vp); } }
        y += g.y * Math.cos(a) - g.z * Math.sin(a); z += g.y * Math.sin(a) + g.z * Math.cos(a); q1.setFromEuler(e1.set(g.p, 0, g.r)); g.bone.quaternion.copy(g.rest).multiply(g.wi).multiply(q1).multiply(g.w);
      }
    }
  }
  reset() { this.unbend(); this.bend.set(0, 0, 0); this.bendV.set(0, 0, 0); this.uniforms.uDissolve.value = this.uniforms.uForm.value = 0; this.uniforms.uFlash.value.w = this.hot.w = 0; this.trail.clear(); this.mixer.stopAllAction(); this.cur = null; this.clip = ''; this.vel.set(0, 0, 0); this.lastYaw = this.root.rotation.y; for (const c of this.chains) for (const s of c.segs) { s.p = s.r = s.vp = s.vr = 0; } }
  dispose() { this.mixer.stopAllAction(); this.mixer.uncacheRoot(this.model); for (const o of this.own) o.dispose(); for (const s of this.steels.values()) if (s.key) this.welds.leave(s.key); this.root.removeFromParent(); this.trail.mesh.removeFromParent(); }
}

/** Afterimages: a fixed pool of posed copies that share the hero's geometry. */
export class Ghosts {
  group = new THREE.Group(); private pool: { root: THREE.Object3D; nodes: THREE.Object3D[]; mat: THREE.ShaderMaterial; t: number; life: number; fade: number }[] = []; private src: THREE.Object3D[] = []; private i = 0;
  constructor(hero: Humanoid, kit: Kit, res: Disposer, n = 8) {
    const robe = res.add(new THREE.BufferGeometry()), all = hero.meshes[0]!.geometry; robe.setIndex(all.index); for (const k of ['position', 'normal', 'skinIndex', 'skinWeight']) robe.setAttribute(k, all.getAttribute(k)); robe.setDrawRange(0, all.userData.cloth as number); // the same numbers, but only his clothes: they come first
    const names: string[] = []; hero.model.traverse((o) => { if ((o as THREE.Bone).isBone && !o.name.startsWith('socket')) { names.push(o.name); this.src.push(o); } });
    for (let k = 0; k < n; k++) {
      const root = cloneSkinned(kit.gltf.hero!.scene); root.matrixAutoUpdate = false; const by = new Map<string, THREE.Object3D>();
      const mat = res.add(new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color() } },
        vertexShader: '#include <common>\n#include <skinning_pars_vertex>\nvarying vec3 vN; varying vec3 vV; void main(){\n#include <beginnormal_vertex>\n#include <skinbase_vertex>\n#include <skinnormal_vertex>\n#include <begin_vertex>\n#include <skinning_vertex>\nvec4 m=modelViewMatrix*vec4(transformed,1.); vN=normalize(normalMatrix*objectNormal); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }',
        fragmentShader: 'uniform float uA; uniform vec3 uC; varying vec3 vN; varying vec3 vV; void main(){ float f=1.-abs(dot(normalize(vN),normalize(vV))); gl_FragColor=vec4(uC*(.10+pow(f,1.8)*1.1)*uA,1.); }',
      }));
      root.traverse((o) => { by.set(o.name, o); const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; res.add(m.skeleton); m.geometry = robe; m.material = mat; m.frustumCulled = false; m.renderOrder = 15; });
      root.visible = false; this.group.add(root); this.pool.push({ root, nodes: names.map((x) => by.get(x)!), mat, t: 1, life: 1, fade: 1 });
    }
  }
  /** `at` sets the image down somewhere else than on the hero. With `fade` it stays as it is until that many seconds before its end. No more than `most` are in sight: the one that has nearly gone makes room. */
  spawn(hero: Humanoid, c: THREE.Color, life = 0.34, at?: { x: number; z: number; yaw: number }, fade = life, most = 99) {
    let n = 0, old: (typeof this.pool)[number] | undefined; for (const q of this.pool) if (q.root.visible) { n++; if (!old || q.life - q.t < old.life - old.t) old = q; } if (old && n >= most) old.root.visible = false;
    const g = this.pool[this.i]!; this.i = (this.i + 1) % this.pool.length; hero.model.updateWorldMatrix(true, false); g.root.matrix.copy(hero.model.matrixWorld); if (at) g.root.matrix.premultiply(M1.copy(hero.root.matrixWorld).invert()).premultiply(M1.makeRotationY(at.yaw).setPosition(at.x, 0, at.z)); g.root.matrixWorldNeedsUpdate = true;
    this.src.forEach((s, k) => { const n = g.nodes[k]!; n.position.copy(s.position); n.quaternion.copy(s.quaternion); }); g.mat.uniforms.uC!.value.copy(c); g.t = 0; g.life = life; g.fade = fade; g.root.visible = true; g.root.updateMatrixWorld(true);
  }
  update(dt: number) { for (const g of this.pool) if (g.root.visible) { g.t += dt; const k = Math.min(1, (g.life - g.t) / g.fade); g.mat.uniforms.uA!.value = Math.max(0, k) * 0.8; if (k <= 0) g.root.visible = false; } }
  clear() { for (const g of this.pool) g.root.visible = false; }
}
