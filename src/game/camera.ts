import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { share } from './comfort';
import { CAMERA, FOV, type Shot } from './tuning';
import { damp, lerp } from './util';

const D2R = Math.PI / 180;
/** Lagging three-quarter follow camera with per-stage shots, trauma shake, punch-in and a freelook toggle. */
export class CameraRig {
  /** The trailer is framed for 16:9. Wider screens simply see more to the sides; a squarer one opens its angle part of the way, so the fight does not run out of the frame. */
  private wide = 1;
  fit(aspect: number) { this.cam.aspect = aspect; this.wide = aspect < 16 / 9 ? Math.min(1.3, Math.sqrt(16 / 9 / aspect)) : 1; this.cam.fov = this.angle(); this.cam.updateProjectionMatrix(); }
  private angle() { const s = CAMERA[this.shot], w = 'fov' in s ? s.fov : FOV, f = lerp(w, w * 0.94, this.punch); return this.wide === 1 ? f : (Math.atan(Math.tan((f * D2R) / 2) * this.wide) * 2) / D2R; }
  cam: THREE.PerspectiveCamera; shot: Shot = 'menu'; private p = { ...CAMERA.menu } as { dist: number; pitch: number; lift: number; lead: number }; focus = new THREE.Vector3(); yaw = 0; targetYaw = 0; private trauma = 0; private punch = 0; private t = 0; orbit: OrbitControls | null = null; rate = 2.2;
  constructor(aspect: number, private dom: HTMLElement) { this.cam = new THREE.PerspectiveCamera(FOV, aspect, 0.3, 900); this.fit(aspect); }
  setShot(s: Shot, rate = 2.2, snap = false) { this.shot = s; this.rate = rate; if (snap) Object.assign(this.p, CAMERA[s]); }
  shake(k: number) { this.trauma = Math.min(1, this.trauma + k); }
  kick(k: number) { this.punch = Math.max(this.punch, k * share('shake')); }
  snapTo(p: THREE.Vector3) { this.focus.copy(p); }
  /** Draws back by a share `k` of the distance, or closer if it is negative, for `secs`. */
  pull(k: number, secs: number) { this.wantOff = k; this.offT = secs; } private off = 0; private wantOff = 0; private offT = 0;
  /** How far back it stands now, as a share of its distance. */
  get back() { return Math.max(0, this.off); }
  freelook(on: boolean) {
    if (on && !this.orbit) { this.orbit = new OrbitControls(this.cam, this.dom); this.orbit.target.copy(this.focus).setY(1); this.orbit.enableDamping = true; this.orbit.maxDistance = 160; }
    else if (!on && this.orbit) { this.orbit.dispose(); this.orbit = null; }
  }
  update(player: THREE.Vector3, enemies: THREE.Vector3 | null, weight: number, vel: THREE.Vector3, rdt: number, /** How tightly it follows. */ hold = 4.6) {
    if (this.orbit) { this.orbit.update(rdt); return; } this.t += rdt; const s = CAMERA[this.shot], p = this.p; for (const k of ['dist', 'pitch', 'lift', 'lead'] as const) p[k] = damp(p[k], s[k], this.rate, rdt); this.yaw = damp(this.yaw, this.targetYaw, 2, rdt);
    let x = player.x + vel.x * 0.12, z = player.z + vel.z * 0.12; if (enemies) { x += (enemies.x - player.x) * weight; z += (enemies.z - player.z) * weight; } this.focus.x = damp(this.focus.x, x, hold, rdt); this.focus.z = damp(this.focus.z, z, hold, rdt); this.focus.y = damp(this.focus.y, this.shot === 'rite' || this.shot === 'riteWide' ? 0 : player.y, 6, rdt);
    this.trauma = Math.max(0, this.trauma - rdt * 1.9); this.punch = damp(this.punch, 0, 7, rdt); if ((this.offT -= rdt) <= 0) this.wantOff = 0; this.off = damp(this.off, this.wantOff, this.wantOff > this.off + 0.01 && this.offT > 0 ? 9 : 3, rdt); const q = this.trauma * this.trauma * share('shake'), sh = (a: number) => (Math.sin(this.t * 61 + a * 7.1) + Math.sin(this.t * 87.3 + a * 3.7)) * 0.5 * q, d = p.dist * (1 - this.punch) * (1 + this.off), a = (p.pitch - 24 * Math.max(0, this.off)) * D2R, c = Math.cos(a);
    this.cam.position.set(this.focus.x + Math.sin(this.yaw) * c * d + sh(1) * 0.34, this.focus.y + p.lift + Math.sin(a) * d + sh(2) * 0.34, this.focus.z + Math.cos(this.yaw) * c * d + sh(3) * 0.2);
    this.cam.lookAt(this.focus.x - Math.sin(this.yaw) * p.lead + sh(4) * 0.2, this.focus.y + p.lift, this.focus.z - Math.cos(this.yaw) * p.lead); this.cam.rotateZ(sh(5) * 0.02); const f = this.angle(); if (Math.abs(this.cam.fov - f) > 0.01) { this.cam.fov = f; this.cam.updateProjectionMatrix(); }
  }
  dispose() { this.orbit?.dispose(); this.orbit = null; }
}
