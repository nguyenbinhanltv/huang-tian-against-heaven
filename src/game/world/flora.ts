import * as THREE from 'three';
import { bakeGeometry, type Kit } from '../assets';
import type { Quality } from '../device';
import { TAU, type Disposer, Rng, smooth } from '../util';
import { PLATFORM_R, fbm, grassDensity, pathMask, rustMask } from './noise';
import { SOWN, Sown } from './sown';
import { COMMON, type Shared } from './surface';

export type Kind = 'bamboo_1' | 'bamboo_2' | 'rosette' | 'weed' | 'litter' | 'cypress_1' | 'cypress_2' | 'cypress_3' | 'cypress_4' | 'fern' | 'spike' | 'sprig' | 'ember' | 'coral';
/** sway: wind reach in metres at the tip, push: how far fighters shove it, glow: light held at the tips, cast: throws shadows */
const KIND: Record<Kind, { h: number; sway: number; push: number; glow: number; cast: boolean; trunk?: number }> = {
  cypress_1: { h: 4.6, sway: 0.16, push: 0, glow: 0.1, cast: true, trunk: 0.62 }, cypress_2: { h: 3.1, sway: 0.11, push: 0, glow: 0.12, cast: true, trunk: 0.55 }, cypress_3: { h: 1.4, sway: 0.06, push: 0.06, glow: 0.05, cast: true, trunk: 0.38 },
  cypress_4: { h: 5, sway: 0.16, push: 0, glow: 0.1, cast: true, trunk: 0.62 }, fern: { h: 0.6, sway: 0.07, push: 0.3, glow: 0.05, cast: false }, spike: { h: 0.6, sway: 0.09, push: 0.35, glow: 0.12, cast: false }, sprig: { h: 0.65, sway: 0.12, push: 0.4, glow: 0.22, cast: false }, ember: { h: 0.65, sway: 0.08, push: 0.3, glow: 0.55, cast: false }, coral: { h: 0.9, sway: 0.03, push: 0.12, glow: 0.12, cast: false },
  bamboo_1: { h: 7, sway: 0.34, push: 0, glow: 0.03, cast: true, trunk: 0.8 }, bamboo_2: { h: 2.8, sway: 0.2, push: 0.3, glow: 0.03, cast: true, trunk: 0.42 }, rosette: { h: 0.4, sway: 0.03, push: 0.12, glow: 0.05, cast: false }, weed: { h: 0.5, sway: 0.06, push: 0.3, glow: 0.04, cast: false }, litter: { h: 1, sway: 0, push: 0, glow: 0.03, cast: false },
};
/** Metres from which a small plant is drawn as its far self: a third of the triangles, fewer and larger leaves. On a picture with fewer points nobody sees the difference even from close by. */
const AFAR: Record<Quality, number> = { high: 13, medium: 0, low: 0 };
export const trunkOf = (k: Kind) => KIND[k].trunk ?? 0;
export interface Spot { kind: Kind; x: number; z: number; s: number }

/** [ref] Dark conifers crowd the frame edge. Hand-placed groves ring the fighting ground; a loose belt fills the rim. */
const GROVES: [Kind, number, number, number][] = [
  ['cypress_1', -10.9, 11.9, 1], ['cypress_2', -9.4, 12.9, 0.9], ['cypress_3', -10.2, 14, 1], ['cypress_2', -12.7, 10.6, 1.05],
  ['cypress_2', -0.9, 16.4, 0.82], ['cypress_3', -2, 16.9, 1], ['cypress_3', 4.9, 15.9, 1.1], ['cypress_1', 6.9, 18.6, 0.95], ['cypress_2', -8.2, 18.4, 0.95], ['cypress_3', -9.3, 17.3, 0.9],
  ['cypress_1', 13.2, 11, 1.05], ['cypress_2', 11.6, 12.2, 0.9], ['cypress_3', 14.2, 9.4, 1], ['cypress_2', 15.8, -1.4, 1.1], ['cypress_3', 14.7, -0.4, 1],
  ['cypress_1', 12.6, -13, 1.1], ['cypress_2', 10.4, -14.4, 1], ['cypress_3', 13.9, -11, 1.2], ['cypress_1', -11.4, -14.6, 1.15], ['cypress_2', -13.6, -13.2, 1],
  ['cypress_1', -14.6, -2.6, 1.05], ['cypress_2', -15.9, -0.6, 1], ['cypress_3', -13.9, -4.1, 1.1], ['cypress_2', -1.6, -17.4, 1.1], ['cypress_3', -3, -16.2, 1],
];
/** Every trunk, decided before the ground mask is baked so that grass, contact shade and movement all respect it. */
export function plantTrees(colliders: number[][]): Spot[] {
  const rnd = new Rng(29), out: Spot[] = GROVES.map(([kind, x, z, s]) => ({ kind, x, z, s })), clear = (x: number, z: number, r: number) => colliders.every((c) => Math.hypot(x - c[0]!, z - c[1]!) > c[2]! * 0.85 + r) && out.every((t) => Math.hypot(x - t.x, z - t.z) > 1.5);
  for (let i = 0; i < 260 && out.length < GROVES.length + 34; i++) { const a = rnd.range(0, TAU), r = rnd.range(Math.sin(a) > 0.3 ? 20.5 : 18.5, 26.5), x = Math.cos(a) * r, z = Math.sin(a) * r; if (pathMask(x, z) < 0.35 && clear(x, z, 0.5)) out.push({ kind: rnd.pick<Kind>(['cypress_4', 'cypress_4', 'cypress_4', 'cypress_3']), x, z, s: rnd.range(0.9, 1.25) }); }
  for (const t of out) colliders.push([t.x, t.z, KIND[t.kind].trunk! * t.s, 1]); // the 1 says: wood
  return out;
}

/** Instanced meadow plants. They sway, part around fighters and thin out to a haze when they stand between the camera and the hero. */
export class Flora {
  group = new THREE.Group();
  constructor(kit: Kit, shared: Shared, res: Disposer, trees: Spot[], colliders: number[][], quality: number) {
    const rnd = new Rng(83), spots: Spot[] = [...trees], blocked = (x: number, z: number) => colliders.some((c) => Math.hypot(x - c[0]!, z - c[1]!) < c[2]! * 0.8), nearTree = (x: number, z: number) => trees.reduce((d, t) => Math.min(d, Math.hypot(x - t.x, z - t.z)), 99);
    const sow = (kind: Kind, tries: number, lo: number, hi: number, chance: (x: number, z: number) => number) => { for (let i = 0; i < tries * quality; i++) { const a = rnd.range(0, TAU), r = 28 * Math.sqrt(rnd.next()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (r < PLATFORM_R + 0.5 || rnd.next() > chance(x, z) || blocked(x, z)) continue; spots.push({ kind, x, z, s: rnd.range(lo, hi) }); } };
    sow('fern', 2600, 0.55, 1.15, (x, z) => smooth(3.4, 0.6, nearTree(x, z)) * 0.8 + 0.02 * grassDensity(x, z));
    sow('ember', 6200, 0.5, 1.3, (x, z) => rustMask(x, z) * (0.4 + 0.6 * smooth(0.45, 0.6, fbm(x * 0.5, z * 0.5, 4096, 14, 2))) * (1 - 0.7 * pathMask(x, z)) * 0.7);
    sow('sprig', 5200, 0.8, 1.3, (x, z) => grassDensity(x, z) * (0.03 + 0.5 * smooth(0.56, 0.68, fbm(x * 0.3 + 5, z * 0.3, 4096, 91, 2))));
    sow('spike', 4200, 0.6, 1.25, (x, z) => { const p = pathMask(x, z); return 0.04 + 0.5 * smooth(0.25, 0.5, p) * smooth(0.98, 0.7, p); });
    sow('coral', 420, 0.8, 1.5, (x, z) => { const p = pathMask(x, z); return 0.3 * smooth(0.2, 0.5, p) * smooth(1, 0.75, p); });
    new Planter(shared, res).plant(this.group, kit.gltf.flora!.scene, spots, rnd);
  }
}

/** Turns a list of spots into plants: small ones into one bed for each kind, trees, which throw shadows, into cells. */
export class Planter {
  constructor(private shared: Shared, private res: Disposer) {}
  plant(group: THREE.Group, root: THREE.Object3D, spots: Spot[], rnd: Rng) { for (const _ of this.planting(group, root, spots, rnd)); }
  /** The same, stopping for breath now and then. */
  *planting(group: THREE.Group, root: THREE.Object3D, spots: Spot[], rnd: Rng): Generator<void> {
    const cell = 9, up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(), q = new THREE.Quaternion(), m = new THREE.Matrix4(), c = new THREE.Color();
    for (const kind of (Object.keys(KIND) as Kind[]).filter((k) => spots.some((s) => s.kind === k))) {
      const shape = (o: THREE.Object3D) => bakeGeometry(new THREE.Group().add(o.clone()), this.res) /* wrapped, because quantisation keeps the real size in the node's own transform */, geo = shape(root.getObjectByName(kind)!), plain = root.getObjectByName(`${kind}_far`), mat = this.material(kind), cells = new Map<string, Spot[]>();
      for (const s of spots) if (s.kind === kind) { const k = `${Math.floor(s.x / cell)},${Math.floor(s.z / cell)}`; let l = cells.get(k); if (!l) cells.set(k, (l = [])); l.push(s); }
      const tree = KIND[kind].cast, rows: number[] = [], one = (s: Spot) => { const turn = rnd.range(0, TAU), x = s.s * rnd.range(0.9, 1.15), y = s.s * rnd.range(0.88, 1.12), z = s.s * rnd.range(0.9, 1.15), k = rnd.range(0.78, 1.22); return [s.x, -0.03, s.z, turn, x, y, z, k * rnd.range(0.94, 1.06), k, k * rnd.range(0.94, 1.08), 0] as const; };
      if (!tree) { for (const l of cells.values()) for (const s of l) rows.push(...one(s)); yield; const bed = yield* Sown.lay(geo, mat, rows, 0.6, this.res, plain && { shape: shape(plain), from: AFAR }); bed.mesh.name = kind; if (bed.far) bed.far.name = `${kind}_far`; group.add(bed); continue; }
      for (const l of cells.values()) {
        yield; const im = this.res.add(new THREE.InstancedMesh(geo, mat, l.length));
        l.forEach((s, i) => { const [x, y, z, turn, a, b, d, r, e, f] = one(s); im.setMatrixAt(i, m.compose(P.set(x, y, z), q.setFromAxisAngle(up, turn), S.set(a, b, d))); im.setColorAt(i, c.setRGB(r, e, f)); });
        im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere!.radius += 0.6; im.name = kind; group.add(im);
      }
    }
  }
  private material(kind: Kind) {
    const k = KIND[kind], bed = !k.cast, own = { uSway: { value: new THREE.Vector4(k.h, k.sway, k.push, k.glow) } }, mat = this.res.add(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared, own);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + (bed ? SOWN : '') + '\nvarying vec3 vHtW; varying float vK; uniform sampler2D tNoise; uniform float uTime,uWind; uniform vec4 uPush[8],uShock,uSway;')
        .replace('#include <project_vertex>', `
          ${bed ? 'vec4 wp=vec4(sown(transformed),1.); vec3 root=sown(vec3(0.));' : 'vec4 wp=instanceMatrix*vec4(transformed,1.); vec3 root=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;'} float k=clamp(position.y/uSway.x,0.,1.), bend=k*k;
          vec2 gust=texture2D(tNoise,root.xz*.021+vec2(uTime*.045,uTime*.02)*uWind).rb-.45; wp.xz+=(gust*vec2(1.3,.7)+vec2(sin(uTime*1.9+wp.y*2.3+root.x),cos(uTime*1.6+wp.y*1.9+root.z))*.22)*uSway.y*uWind*bend;
          if(uSway.z>0.) for(int i=0;i<8;i++){ vec2 d=wp.xz-uPush[i].xz; float r=uPush[i].w; if(r>0.){ float p=1.-smoothstep(0.,r+.001,length(d)); wp.xz+=normalize(d+.001)*p*uSway.z*bend; wp.y*=1.-.45*p*k; } }
          { vec2 d=wp.xz-uShock.xy; float L=length(d), p=exp(-pow((L-uShock.z)*1.1,2.))*uShock.w; wp.xz+=normalize(d+.001)*p*uSway.y*3.*bend; }
          vHtW=wp.xyz; vK=k; vec4 mvPosition=modelViewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=modelMatrix*wp;');
      if (bed) s.vertexShader = s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal=sownN(objectNormal);').replace('#include <color_vertex>', '#include <color_vertex>\nvColor.rgb*=sownBy.rgb;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON.replace(/vec3 htBump[^\n]*\n/, '')}\nvarying float vK; uniform vec4 uSway; uniform vec3 uHero;`)
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          { vec3 eye=cameraPosition, ab=uHero-eye; float t=clamp(dot(vHtW-eye,ab)/dot(ab,ab),0.,1.), d=length(vHtW-eye-ab*t), keep=max(.14,smoothstep(.75,1.9,d/mix(.45,1.,t))); keep=max(keep,step(.93,t)); keep=min(keep,smoothstep(6.8,8.6,length(vHtW-eye))); // nothing looms right in front of the lens
            if(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>keep) discard; }`)
        .replace('#include <color_fragment>', '#include <color_fragment>\n vec3 tint=diffuseColor.rgb; diffuseColor.rgb*=mix(.42,1.,smoothstep(0.,.45,vK))*mix(1.,htGobo(vHtW.xz+vHtW.y*.4),.8);')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(mix(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz,.45));')
        .replace('#include <opaque_fragment>', 'outgoingLight+=tint*uSway.w*smoothstep(.25,1.,vK);\n#include <opaque_fragment>')
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb=htWard(gl_FragColor.rgb+tint*1.6*htHearth(vec3(0.),.5,vK));\n#ifdef USE_FOG\n float hf=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,hf);\n#endif');
    };
    mat.customProgramCacheKey = () => (bed ? 'flora' : 'tree'); return mat;
  }
}
