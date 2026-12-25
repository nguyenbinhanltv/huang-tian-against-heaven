import * as THREE from 'three';
import type { Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import { BLOW, CHIP as C } from './tuning';
import { clamp, hyp, Rng, TAU, wrapAngle } from './util';

const A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), M = new THREE.Matrix4(), S = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
interface Chip { t: number; from: THREE.Vector3; at: THREE.Vector3; turn: number; lean: number; size: number; lit: number; gone: number }

/** [ours] Old stone holds light. A great blade or a blast that hits a pillar knocks a splinter out of it, which stays where it falls; the next flash beside it goes back out of the splinter as a ray, wherever the hero is aiming, and that is the end of it. One draw while any lies about. */
export class Chips {
  list: Chip[] = []; /** How many were knocked out, and how many have thrown light back, since the page was opened. */ made = 0; rays = 0; private mesh: THREE.InstancedMesh; private mat: THREE.MeshStandardMaterial; private dice = new Rng(29); private rested = new Map<readonly number[], number>(); private told = false; private glint = 0;
  constructor(private g: Game) {
    const geo = g.res.add(new THREE.SphereGeometry(0.17, 4, 2).toNonIndexed()), p = geo.attributes.position!; for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * (0.62 + 0.14 * Math.sin(p.getY(i) * 40)), p.getY(i) * 1.75, p.getZ(i) * 0.7); geo.computeVertexNormals();
    this.mat = g.res.add(new THREE.MeshStandardMaterial({ color: '#8f8da8', roughness: 0.28, metalness: 0.1, emissive: '#6f7dff', emissiveIntensity: 0.55, flatShading: true })); this.mesh = g.res.add(new THREE.InstancedMesh(geo, this.mat, C.most)); this.mesh.name = 'chips'; this.mesh.frustumCulled = false; this.mesh.count = 0; this.mesh.visible = false; g.scene.add(this.mesh);
  }
  seed(n: number) { this.dice.seed((n ^ 0x7c1b) >>> 0); }
  /** A blow has gone through everything within `r` of `at`; with `yaw`, only in front of whoever struck it, `arc` wide. */
  quarry(at: THREE.Vector3, r: number, yaw?: number, arc = TAU) {
    const g = this.g; if (g.stage === 'boss') return; for (const w of g.walls) { if (w[3]) continue; // wood holds no light
      const x = w[0]! - at.x, z = w[1]! - at.z, d = hyp(x, z) - w[2]!; if (d > r || (yaw !== undefined && Math.abs(wrapAngle(Math.atan2(x, z) - yaw)) > arc / 2 + 0.3) || g.time < (this.rested.get(w) ?? -1)) continue; this.rested.set(w, g.time + C.rest); this.knock(w, at); return; // one at a time
    }
  }
  private knock(w: readonly number[], by: THREE.Vector3) {
    const g = this.g, r = this.dice, a = Math.atan2(by.x - w[0]!, by.z - w[1]!) + r.range(-0.9, 0.9), far = w[2]! + r.range(C.thrown[0], C.thrown[1]), from = new THREE.Vector3(w[0]! + Math.sin(a) * w[2]!, 1.1, w[1]! + Math.cos(a) * w[2]!), at = new THREE.Vector3(w[0]! + Math.sin(a) * far, 0, w[1]! + Math.cos(a) * far); g.confine(at, 0.3); if (this.list.length >= C.most) this.list.shift();
    this.list.push({ t: 0, from, at, turn: r.range(0, TAU), lean: r.range(0.2, 0.5) * r.sign(), size: r.range(0.9, 1.25), lit: 1, gone: 0 }); this.made++; g.fx.parts.emit({ n: 16, at: from, dir: A.set(Math.sin(a), 0.5, Math.cos(a)), cone: 0.7, speed: [2, 7], size: [0.05, 0.13], life: [0.3, 0.8], color: PAL.dust, shape: 'shard', drag: 1, grav: 10 }); g.fx.streaks.star(from, 0.8, PAL.violetSoft, 0.16); g.sound.play('thud', 1, from);
    if (!this.told && g.inFight && !g.hud.saying) { this.told = true; g.hud.line((W) => W.lines.chip, 5); }
  }
  /** Something flashed at `p`, as strong as `k`. */
  flash(p: THREE.Vector3, k: number) { if (k < C.flash || !this.list.length) return; const g = this.g; for (const c of this.list) if (c.t > C.air && !c.gone && hyp(c.at.x - p.x, c.at.z - p.z) < C.hears) { c.gone = 1e-4; c.lit = 1; g.spells.after(C.wait, () => { if (this.list.includes(c)) this.ray(c); }); } }
  /** Out it goes: where he aims, or at whoever stands nearly there. */
  private ray(c: Chip) {
    const g = this.g, p = g.player, from = A.copy(c.at).setY(0.55).clone(); const at = g.input.aimWithMouse ? p.aim : p.soft()?.pos; /* a stick or a thumb means whoever he would strike */ let way = at && hyp(at.x - c.at.x, at.z - c.at.z) > 0.8 ? Math.atan2(at.x - c.at.x, at.z - c.at.z) : p.yaw, best: Target | null = null, off: number = C.leans; for (const t of g.targets()) { if (t.unseen) continue; const x = t.pos.x - c.at.x, z = t.pos.z - c.at.z, a = Math.abs(wrapAngle(Math.atan2(x, z) - way)); if (hyp(x, z) < C.reach && a < off) { off = a; best = t; } } if (best) way = Math.atan2(best.pos.x - c.at.x, best.pos.z - c.at.z);
    D.set(Math.sin(way), 0, Math.cos(way)); const dir = D.clone(), to = B.copy(from).addScaledVector(D, C.reach).setY(1.15).clone(); this.rays++; c.gone = Math.max(c.gone, 0.02);
    g.fx.bolts.strike(from, to, PAL.white, { width: 0.075, life: 0.24, amp: 0, branch: 0 }); g.fx.bolts.strike(from, to, PAL.violetSoft, { width: 0.2, life: 0.16, amp: 0, branch: 0 }); g.fx.streaks.star(from, 1.5, PAL.white, 0.2); g.fx.parts.emit({ n: 18, at: from, dir: UP, cone: 1.4, speed: [2, 8], size: [0.03, 0.09], life: [0.25, 0.7], color: PAL.white, color2: PAL.violetSoft, shape: 'shard', drag: 1.5, grav: 9 }); g.sound.play('lance', 1, from); g.rig.shake(0.12);
    for (const t of g.targets()) { const x = t.pos.x - c.at.x, z = t.pos.z - c.at.z, on = x * dir.x + z * dir.z; if (on < 0 || on > C.reach + t.radius || Math.abs(x * dir.z - z * dir.x) > C.wide + t.radius) continue; g.fx.streaks.star(A.copy(t.pos).setY(1.15), 0.9, PAL.white, 0.16); t.takeHit({ dmg: BLOW * C.dmg * g.mods.spell, dir: dir.clone(), kind: 'spell', el: 'thunder', heavy: true, knock: 2.5, posture: 0.12, ang: 0.1 }); }
  }
  update(dt: number) {
    if (dt <= 0) return; const g = this.g; if (!this.list.length) { this.mesh.visible = false; return; } this.glint -= dt; let n = 0;
    this.list = this.list.filter((c) => { c.t += dt; if (c.gone) c.gone += dt; return c.t < C.secs + C.fade && c.gone < C.wait + 0.12; });
    for (const c of this.list) { const was = c.t - dt, k = clamp(c.t / C.air), out = clamp((c.t - C.secs) / C.fade); if (was < C.air && c.t >= C.air) { g.fx.dust(c.at, 4, 0.8); g.sound.play('thud', 0, c.at); } c.lit = Math.max(c.gone ? 1 : 0, c.lit - dt * 0.8); A.lerpVectors(c.from, c.at, k).setY(k < 1 ? 1.1 + 1.9 * k - 2.75 * k * k + 0.03 : 0.24 * c.size - 0.6 * out); E.set(c.lean + (1 - k) * 9, c.turn + (1 - k) * 4, 0.12); M.compose(A, Q.setFromEuler(E), S.setScalar(c.size * (1 + 0.5 * (c.gone ? 1 : 0)))); this.mesh.setMatrixAt(n++, M); }
    if (this.glint <= 0) { this.glint = 1.3; const c = this.list[Math.floor(this.dice.next() * this.list.length)]; if (c && c.t > C.air) g.fx.streaks.star(A.copy(c.at).setY(0.5), 0.42, PAL.violetSoft, 0.22); }
    this.mesh.count = n; this.mesh.visible = n > 0; this.mesh.instanceMatrix.needsUpdate = true; this.mat.emissiveIntensity = 0.55 + 0.25 * Math.sin(g.time * 2.4) + (this.list.some((c) => c.gone) ? 3 : 0);
  }
  clear() { this.list = []; this.rested.clear(); this.mesh.count = 0; this.mesh.visible = false; }
}
