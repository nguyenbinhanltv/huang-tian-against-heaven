import * as THREE from 'three';
import { bakeGeometry } from './assets';
import type { Target } from './combat';
import type { Game } from './Game';
import { PAL } from './fx';
import { hyp, rng } from './util';

type Kind = 'blade' | 'talisman' | 'orb' | 'leaf';
interface Shot { kind: Kind; p: THREE.Vector3; v: THREE.Vector3; q: THREE.Quaternion; t: number; delay: number; life: number; target: Target | null; speed: number; turn: number; dmg: number; hostile: boolean; fall: boolean; hit: (t: Target | null, s: Shot) => void; pierce: number; seen: Set<Target>; spin: number; owner: Target | null; gone: boolean; /** One of several that come together: turned aside, it takes the others with it. */ salvo: boolean }
const MAXN = { blade: 72, talisman: 28, orb: 20, leaf: 20 };
const M = new THREE.Matrix4(), S = new THREE.Vector3(1, 1, 1), Y = new THREE.Vector3(0, 1, 0), T = new THREE.Vector3(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);

/** Flying swords, talismans and hostile orbs, each kind in one instanced draw. */
export class Projectiles {
  group = new THREE.Group(); list: Shot[] = []; private im: Record<Kind, THREE.InstancedMesh>;
  constructor(private g: Game) {
    const w = g.kit.gltf.weapons!.scene, r = g.res; const blade = bakeGeometry(w.getObjectByName('spirit_blade')!, r), tal = bakeGeometry(w.getObjectByName('talisman')!, r), orb = r.add(new THREE.IcosahedronGeometry(0.13, 1));
    const glow = r.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uC: { value: new THREE.Color('#8b84ff') } }, vertexShader: 'varying vec3 vN,vV; void main(){ vec4 q=vec4(position,1.); vec3 n=normal;\n#ifdef USE_INSTANCING\nq=instanceMatrix*q; n=mat3(instanceMatrix)*n;\n#endif\nvec4 m=modelViewMatrix*q; vN=normalize(normalMatrix*n); vV=normalize(-m.xyz); gl_Position=projectionMatrix*m; }', fragmentShader: 'uniform vec3 uC; varying vec3 vN,vV; void main(){ float f=1.-abs(dot(vN,vV)); gl_FragColor=vec4(uC*(.55+f*1.9)+vec3(.5)*(1.-f),1.); }' }));
    const paper = r.add(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, emissive: '#ff9a3c', emissiveIntensity: 0.55 })), red = r.add(new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff3a2a').multiplyScalar(4) })), pale = r.add(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color('#d6e2ff').multiplyScalar(2.6) }));
    const mk = (geo: THREE.BufferGeometry, m: THREE.Material, n: number) => { const i = r.add(new THREE.InstancedMesh(geo, m, n)); i.count = 0; i.frustumCulled = false; i.renderOrder = 18; this.group.add(i); return i; }; this.im = { blade: mk(blade, glow, MAXN.blade), talisman: mk(tal, paper, MAXN.talisman), orb: mk(orb, red, MAXN.orb), leaf: mk(bakeGeometry(w.getObjectByName('dart')!, r), pale, MAXN.leaf) };
  }
  get bladeGeometry() { return this.im.blade.geometry; } get bladeMaterial() { return this.im.blade.material as THREE.ShaderMaterial; }
  fire(o: { kind: Kind; from: THREE.Vector3; dir: THREE.Vector3; target?: Target | null; speed: number; turn?: number; dmg: number; delay?: number; life?: number; hostile?: boolean; fall?: boolean; pierce?: number; hit?: Shot['hit']; owner?: Target; salvo?: boolean }) {
    if (this.list.filter((s) => s.kind === o.kind && !s.gone).length >= MAXN[o.kind]) return; const v = o.dir.clone().normalize();
    this.list.push({ kind: o.kind, p: o.from.clone(), v, q: new THREE.Quaternion().setFromUnitVectors(Y, v), t: 0, delay: o.delay ?? 0, life: o.life ?? 1.6, target: o.target ?? null, speed: o.speed, turn: o.turn ?? 0, dmg: o.dmg, hostile: o.hostile ?? false, fall: o.fall ?? false, hit: o.hit ?? (() => {}), pierce: o.pierce ?? 0, seen: new Set(), spin: rng.range(0, 6), owner: o.owner ?? null, gone: false, salvo: o.salvo ?? false });
  }
  update(dt: number) {
    const g = this.g, fx = g.fx;
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i]; if (!s) continue; /* a blow can end the run, and that empties the list */ if (s.gone) { this.list[i] = this.list[this.list.length - 1]!; this.list.pop(); continue; } if (s.delay > 0) { s.delay -= dt; if (s.kind === 'blade') { if (s.target?.alive && !s.fall) { T.copy(s.target.pos).setY(1.1).sub(s.p).normalize(); s.v.lerp(T, 1 - Math.exp(-10 * dt)).normalize(); s.q.setFromUnitVectors(Y, s.v); } s.p.y += Math.sin(g.time * 9 + s.spin) * dt * 0.3; } else if (s.kind === 'leaf') { if (s.delay > 0.09) { T.copy(g.player.pos).setY(1.1).sub(s.p).normalize(); s.v.lerp(T, 1 - Math.exp(-14 * dt)).normalize(); } s.q.setFromUnitVectors(Y, s.v); s.p.y += Math.sin(g.time * 8 + s.spin) * dt * 0.25; if (s.delay <= 0) { g.sound.play('blade', 1, s.p); fx.streaks.glow(s.p, 0.9, PAL.white, 0.12); } } if (s.delay <= 0 && s.kind === 'blade') g.sound.play('blade', 1, s.p); continue; }
      s.t += dt; let dead = s.t > s.life; if (s.target?.alive && s.turn > 0) { T.copy(s.target.pos).setY(1.1).sub(s.p).normalize(); s.v.lerp(T, 1 - Math.exp(-s.turn * dt)).normalize(); } const step = s.speed * dt; s.p.addScaledVector(s.v, step);
      if (s.kind === 'talisman') { s.q.setFromUnitVectors(Z, s.v); s.q.multiply(Q.setFromAxisAngle(Z, s.t * 9 + s.spin)); fx.parts.emit({ n: 1, at: s.p, speed: [0, 0.5], size: [0.07, 0.15], life: [0.15, 0.35], color: PAL.gold, shape: 'dot' }); }
      else if (s.kind === 'blade') { s.q.setFromUnitVectors(Y, s.v); fx.parts.emit({ n: 1, at: T.copy(s.p).addScaledVector(s.v, -0.4), dir: s.v, cone: 0, speed: [1, 2], size: [0.16, 0.24], life: [0.10, 0.18], color: PAL.violetSoft, shape: 'spark', stretch: 3 }); }
      else if (s.kind === 'leaf') { s.q.setFromUnitVectors(Y, s.v); fx.parts.emit({ n: 1, at: T.copy(s.p).addScaledVector(s.v, -0.3), dir: s.v, cone: 0, speed: [1, 2], size: [0.10, 0.18], life: [0.10, 0.2], color: PAL.white, shape: 'spark', stretch: 3 }); }
      else fx.parts.emit({ n: 2, at: s.p, spread: 0.06, speed: [0, 0.6], size: [0.18, 0.34], life: [0.15, 0.32], color: PAL.red, color2: PAL.redSoft, shape: 'dot' });
      if (s.hostile && s.dmg > 0 && g.crest.meets(s.p)) { dead = true; if (s.salvo) g.drill.met('parry'); }
      if (s.hostile) { const pl = g.player; if (!dead && s.dmg > 0 && hyp(s.p.x - pl.pos.x, s.p.z - pl.pos.z) < 0.62 && s.p.y < 2.1) { const out = pl.hurt(s.dmg, s.p, true); if (s.salvo && out !== 'none') g.drill.met(out); if (out === 'parry') { if (s.salvo) { for (const q of this.list) if (q.salvo && q.hostile && !q.gone) this.back(q, q.owner?.alive ? q.owner : null); } else this.back(s, null); continue; } if (out !== 'evade' && out !== 'none') dead = true; } }
      if (s.hostile) { const pl = g.player; if (!dead && s.dmg > 0 && hyp(s.p.x - pl.pos.x, s.p.z - pl.pos.z) < 0.62 && s.p.y < 2.1) { const out = pl.hurt(s.dmg, s.p, true); if (out === 'parry') { s.hostile = false; const tgt = g.nearest(pl.pos, 24); s.target = tgt; s.turn = 12; s.dmg *= 3; s.speed *= 1.7; s.t = 0; if (tgt) s.v.copy(tgt.pos).setY(1.1).sub(s.p).normalize(); else s.v.negate(); s.hit = () => {}; continue; } if (out !== 'evade' && out !== 'none') dead = true; } }
      else if (!dead) for (const t of g.targets()) { if (s.seen.has(t) || hyp(s.p.x - t.pos.x, s.p.z - t.pos.z) > t.radius + 0.3 || s.p.y > t.height + 0.3) continue; s.seen.add(t); t.takeHit({ dmg: s.dmg, dir: T.copy(s.v).setY(0).normalize().clone(), kind: 'spell', el: s.kind === 'talisman' ? 'talisman' : 'blade', knock: 1, ang: rng.range(-1.4, 1.4), quiet: s.kind === 'blade' }); s.hit(t, s); if (s.pierce-- <= 0) { dead = true; break; } }
      if (s.p.y < 0.1) { if (s.fall && !dead) s.hit(null, s); dead = true; if (s.kind === 'blade') { fx.streaks.glow(s.p, 0.8, PAL.violetSoft, 0.2); fx.dust(s.p, 2, 0.6); } } if (dead && this.list[i] === s) { this.list[i] = this.list[this.list.length - 1]!; this.list.pop(); }
    }
    const n: Record<Kind, number> = { blade: 0, talisman: 0, orb: 0, leaf: 0 }; for (const s of this.list) { if (s.gone) continue; const k = s.kind, im = this.im[k]; const sc = k === 'blade' ? Math.min(1, (s.t + (s.delay > 0 ? 0.3 : 0.2)) * 4) * 1.15 : k === 'talisman' ? 1.25 : k === 'leaf' ? Math.min(1, (s.t + (s.delay > 0 ? 0.6 : 1))) * 1.15 : 1; im.setMatrixAt(n[k]++, M.compose(s.p, s.q, S.setScalar(sc))); } for (const k of ['blade', 'talisman', 'orb', 'leaf'] as const) { this.im[k].count = n[k]; this.im[k].visible = n[k] > 0; this.im[k].instanceMatrix.needsUpdate = true; }
  }
  /** Turned aside, it flies at `to`, or at whoever is nearest. */
  private back(s: Shot, to: Target | null) { const g = this.g, p = g.player.pos, tgt = to ?? g.nearest(p, 24); s.hostile = false; s.target = tgt; s.turn = 12; s.dmg *= 3; s.speed *= 1.7; s.t = 0; if (tgt) s.v.copy(tgt.pos).setY(1.1).sub(s.p).normalize(); else s.v.negate(); s.hit = () => {}; }
  /** Whatever `owner` had ready but not yet let go falls away. */
  drop(owner: Target) { for (const s of this.list) if (s.owner === owner && s.delay > 0) { s.delay = 0; s.gone = true; } } // only marked: this is called by shots that hit, in the middle of update()
  clear() { this.list.length = 0; for (const k of ['blade', 'talisman', 'orb', 'leaf'] as const) this.im[k].count = 0; }
}
