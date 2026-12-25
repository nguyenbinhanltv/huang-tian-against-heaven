import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, type Disposer, type Rng } from '../util';
import type { Quality } from '../device';
import { SOWN, Sown, type Lite } from './sown';
import { COMMON, type Shared } from './surface';

export interface Patch { count: number; radius: number; colliders: number[][]; density: (x: number, z: number) => number; height: (x: number, z: number, d: number) => number; rust: (x: number, z: number) => number; /** 0 lit meadow, 1 storm-dark scrub, 2 moss-gold tufts of the valley floor, -1 jade sedge of the marsh */ dusk: number }

/** Far off a tuft has `keep` of its nine blades left, one triangle each and `wide` times as wide. Between the two distances the others grow thin and these grow wide, so nobody sees the change. */
const FAR = { keep: 5, wide: 1.7 }, AWAY: Record<Quality, readonly [number, number]> = { high: [15, 21], medium: [13, 18], low: [11, 16] };

/** One tuft and one wind-blown material, sown in beds. Bends away from fighters and shock rings. */
export class Grass {
  private tuft: THREE.BufferGeometry; private far: Lite; private away = { value: new THREE.Vector2() }; private mat: THREE.MeshLambertMaterial;
  constructor(shared: Shared, private res: Disposer, rnd: Rng) {
    const blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const a = rnd.range(0, TAU), r = rnd.range(0.02, 0.2), ox = Math.cos(a) * r, oz = Math.sin(a) * r, h = rnd.range(0.55, 1), w = rnd.range(0.009, 0.016), l = rnd.range(0.05, 0.2), f = rnd.range(0, TAU), dx = Math.cos(f), dz = Math.sin(f);
      const p: number[] = [], lx = Math.cos(a) * l, lz = Math.sin(a) * l;
      for (const [t, k] of [[0, 1], [0.5, 0.8]] as const) p.push(ox + lx * t * t - dx * w * k, h * t, oz + lz * t * t - dz * w * k, ox + lx * t * t + dx * w * k, h * t, oz + lz * t * t + dz * w * k);
      p.push(ox + lx, h * 0.96, oz + lz); const mid = [0, 0, 0.5, 0.5, 1].flatMap((t) => [ox + lx * t * t, oz + lz * t * t, i < FAR.keep ? FAR.wide : 0]);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 15 }, (_, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setAttribute('aMid', new THREE.Float32BufferAttribute(mid, 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); blades.push(g);
    }
    this.tuft = res.add(mergeGeometries(blades)!); blades.forEach((b) => b.dispose()); const shape = res.add(new THREE.BufferGeometry()); for (const [k, a] of Object.entries(this.tuft.attributes)) shape.setAttribute(k, a); shape.setIndex(Array.from({ length: FAR.keep }, (_, i) => [i * 5, i * 5 + 1, i * 5 + 4]).flat()); this.far = { shape, from: { high: AWAY.high[1], medium: AWAY.medium[1], low: AWAY.low[1] } }; this.ease('high');
    const mat = (this.mat = res.add(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })));
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uAway: this.away });
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          ${SOWN}
          attribute vec3 aMid; uniform vec2 uAway; varying vec3 vHtW; varying vec4 vVar; varying float vK; uniform sampler2D tNoise; uniform float uTime,uWind; uniform vec4 uPush[8]; uniform vec4 uShock;`)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=sownN(objectNormal);').replace('#include <begin_vertex>', `vec3 transformed=position; transformed.xz=aMid.xy+(position.xz-aMid.xy)*mix(1.,aMid.z,smoothstep(uAway.x,uAway.y,distance(sown(vec3(0.)),cameraPosition)));`).replace('#include <project_vertex>', `
          vec4 aVar=sownBy, wp=vec4(sown(transformed),1.); vec3 root=sown(vec3(0.)); float k=clamp(position.y,0.,1.); float bend=k*k;
          vec2 fl=texture2D(tNoise,root.xz*.021+vec2(uTime*.045,uTime*.02)*uWind).rb-.45; wp.xz+=(fl*vec2(.75,.4)+vec2(sin(uTime*2.6+root.x*1.7+aVar.x*6.),cos(uTime*2.1+root.z*1.9))*.045)*uWind*bend*wp.y*1.5;
          for(int i=0;i<8;i++){ vec2 d=wp.xz-uPush[i].xz; float q=1.-smoothstep(0.,uPush[i].w+.001,length(d)); if(uPush[i].w>0.){ wp.xz+=normalize(d+.001)*q*.42*bend; wp.y*=1.-.55*q; } }
          { vec2 d=wp.xz-uShock.xy; float L=length(d), q=exp(-pow((L-uShock.z)*1.1,2.))*uShock.w; wp.xz+=normalize(d+.001)*q*.7*bend; wp.y*=1.-.4*q; }
          vHtW=wp.xyz; vVar=aVar; vK=k; vec4 mvPosition=modelViewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=modelMatrix*wp;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON.replace(/vec3 htBump[^\n]*\n/, '')}\nvarying vec4 vVar; varying float vK;`)
        .replace('#include <color_fragment>', `
          vec3 rootC=vec3(.034,.038,.085); vec3 tip=mix(vec3(.140,.190,.46),vec3(.34,.42,.74),vVar.x); tip=mix(tip,vec3(.095,.115,.33),step(.70,vVar.y)); tip=mix(tip,mix(vec3(.42,.15,.05),vec3(.60,.36,.17),vVar.x),vVar.z);
          float gold=step(1.5,vVar.w), jade=step(vVar.w,-.5), dusk=max(vVar.w,0.)*(1.-gold); tip=mix(tip,mix(vec3(dot(tip,vec3(.33))),tip,.45)*.40,dusk); rootC*=1.-.45*dusk; tip=mix(tip,mix(vec3(.150,.175,.020),vec3(.44,.42,.075),vVar.x*.7+.3*vVar.y),gold); rootC=mix(rootC,vec3(.030,.034,.007),gold); tip=mix(tip,mix(mix(vec3(.085,.185,.215),vec3(.230,.420,.420),vVar.x),vec3(.170,.180,.370),step(.80,vVar.y))+vVar.z*vec3(.10,.07,.04),jade); rootC=mix(rootC,vec3(.007,.016,.020),jade); diffuseColor.rgb=mix(rootC,tip,smoothstep(.02,.95,vK))*htGobo(vHtW.xz); diffuseColor.rgb+=tip*.16*pow(vK,3.);`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb=htWard(htHearth(gl_FragColor.rgb,vVar.x,vK));\n#ifdef USE_FOG\n float hf=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,hf);\n#endif');
    };
    mat.customProgramCacheKey = () => 'grass';
  }
  /** The weaker the machine, the sooner a tuft begins to thin out. */
  ease(q: Quality) { const [a, b] = AWAY[q]; this.away.value.set(a, b); }
  /** Work out where every tuft stands, then plant them. Stops for breath now and then. */
  *scattering(group: THREE.Group, rnd: Rng, o: Patch): Generator<void> { yield* this.planting(group, yield* tufts(rnd, o)); }
  *planting(group: THREE.Group, rows: readonly number[]): Generator<void> {
    const bed = yield* Sown.lay(this.tuft, this.mat, rows, 0.9, this.res, this.far); bed.mesh.name = 'grass'; bed.far!.name = 'grass_far'; group.add(bed);
  }
}

/** Where each tuft of a patch stands, how it is turned and tinted: the numbers `Sown` keeps. Needs nothing but numbers, so it can be done before there is anything to plant. */
export function* tufts(rnd: Rng, o: Patch): Generator<void, number[]> {
  const rows: number[] = [], stones = Float64Array.from(o.colliders.flatMap(([x, z, r]) => [x!, z!, (r! * 0.8) ** 2]));
  for (let i = 0; i < o.count; i++) {
    if (i % 500 === 499) yield;
    const a = rnd.range(0, TAU), R = o.radius * Math.sqrt(rnd.next()), x = Math.cos(a) * R, z = Math.sin(a) * R, d = o.density(x, z); if (rnd.next() > d) continue;
    let hit = false; for (let j = 0; j < stones.length && !hit; j += 3) { const dx = x - stones[j]!, dz = z - stones[j + 1]!; hit = dx * dx + dz * dz < stones[j + 2]!; } if (hit) continue;
    const h = o.height(x, z, d), w = rnd.range(0.9, 1.5);
    rows.push(x, -0.02, z, rnd.range(0, TAU), w, h, w, rnd.next(), rnd.next(), rnd.next() < o.rust(x, z) ? rnd.range(0.6, 1) : 0, o.dusk);
  }
  return rows;
}
