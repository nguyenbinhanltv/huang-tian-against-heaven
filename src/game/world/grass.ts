import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { TAU, type Disposer, type Rng } from '../util';
import { COMMON, type Shared } from './surface';

export interface Patch { count: number; radius: number; colliders: number[][]; density: (x: number, z: number) => number; height: (x: number, z: number, d: number) => number; rust: (x: number, z: number) => number; /** 0 lit meadow, 1 storm-dark scrub, 2 moss-gold tufts of the valley floor */ dusk: number }

/** One tuft and one wind-blown material, scattered as culled instanced cells. Bends away from fighters and shock rings. */
export class Grass {
  private tuft: THREE.BufferGeometry; private mat: THREE.MeshLambertMaterial;
  constructor(shared: Shared, private res: Disposer, rnd: Rng) {
    const blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const a = rnd.range(0, TAU), r = rnd.range(0.02, 0.2), ox = Math.cos(a) * r, oz = Math.sin(a) * r, h = rnd.range(0.55, 1), w = rnd.range(0.009, 0.016), l = rnd.range(0.05, 0.2), f = rnd.range(0, TAU), dx = Math.cos(f), dz = Math.sin(f);
      const p: number[] = [], lx = Math.cos(a) * l, lz = Math.sin(a) * l;
      for (const [t, k] of [[0, 1], [0.5, 0.8]] as const) p.push(ox + lx * t * t - dx * w * k, h * t, oz + lz * t * t - dz * w * k, ox + lx * t * t + dx * w * k, h * t, oz + lz * t * t + dz * w * k);
      p.push(ox + lx, h * 0.96, oz + lz);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 15 }, (_, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); blades.push(g);
    }
    this.tuft = res.add(mergeGeometries(blades)!); blades.forEach((b) => b.dispose());
    const mat = (this.mat = res.add(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide })));
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 aVar; varying vec3 vHtW; varying vec4 vVar; varying float vK; uniform sampler2D tNoise; uniform float uTime,uWind; uniform vec4 uPush[8]; uniform vec4 uShock;`)
        .replace('#include <project_vertex>', `
          vec4 wp=instanceMatrix*vec4(transformed,1.); vec3 root=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float k=clamp(position.y,0.,1.); float bend=k*k;
          vec2 fl=texture2D(tNoise,root.xz*.021+vec2(uTime*.045,uTime*.02)*uWind).rb-.45; wp.xz+=(fl*vec2(.75,.4)+vec2(sin(uTime*2.6+root.x*1.7+aVar.x*6.),cos(uTime*2.1+root.z*1.9))*.045)*uWind*bend*wp.y*1.5;
          for(int i=0;i<8;i++){ vec2 d=wp.xz-uPush[i].xz; float q=1.-smoothstep(0.,uPush[i].w+.001,length(d)); if(uPush[i].w>0.){ wp.xz+=normalize(d+.001)*q*.42*bend; wp.y*=1.-.55*q; } }
          { vec2 d=wp.xz-uShock.xy; float L=length(d), q=exp(-pow((L-uShock.z)*1.1,2.))*uShock.w; wp.xz+=normalize(d+.001)*q*.7*bend; wp.y*=1.-.4*q; }
          vHtW=wp.xyz; vVar=aVar; vK=k; vec4 mvPosition=modelViewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=modelMatrix*wp;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON.replace(/vec3 htBump[^\n]*\n/, '')}\nvarying vec4 vVar; varying float vK;`)
        .replace('#include <color_fragment>', `
          vec3 rootC=vec3(.034,.038,.085); vec3 tip=mix(vec3(.140,.190,.46),vec3(.34,.42,.74),vVar.x); tip=mix(tip,vec3(.095,.115,.33),step(.70,vVar.y)); tip=mix(tip,mix(vec3(.42,.15,.05),vec3(.60,.36,.17),vVar.x),vVar.z);
          float gold=step(1.5,vVar.w), dusk=vVar.w*(1.-gold); tip=mix(tip,mix(vec3(dot(tip,vec3(.33))),tip,.45)*.40,dusk); rootC*=1.-.45*dusk; tip=mix(tip,mix(vec3(.150,.175,.020),vec3(.44,.42,.075),vVar.x*.7+.3*vVar.y),gold); rootC=mix(rootC,vec3(.030,.034,.007),gold); diffuseColor.rgb=mix(rootC,tip,smoothstep(.02,.95,vK))*htGobo(vHtW.xz); diffuseColor.rgb+=tip*.16*pow(vK,3.);`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb=htWard(htHearth(gl_FragColor.rgb,vVar.x,vK));\n#ifdef USE_FOG\n float hf=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,hf);\n#endif');
    };
    mat.customProgramCacheKey = () => 'grass';
  }
  scatter(group: THREE.Group, rnd: Rng, o: Patch) { for (const _ of this.scattering(group, rnd, o)); }
  /** The same, stopping for breath now and then. */
  *scattering(group: THREE.Group, rnd: Rng, o: Patch): Generator<void> {
    // Bucket tufts into cells so off-screen grass is culled.
    const cell = 6.5, cells = new Map<string, { m: THREE.Matrix4; v: number[] }[]>(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
    for (let i = 0; i < o.count; i++) {
      if (i % 500 === 499) yield;
      const a = rnd.range(0, TAU), R = o.radius * Math.sqrt(rnd.next()), x = Math.cos(a) * R, z = Math.sin(a) * R, d = o.density(x, z); if (rnd.next() > d) continue;
      let hit = false; for (const c of o.colliders) if (Math.hypot(x - c[0]!, z - c[1]!) < c[2]! * 0.8) { hit = true; break; } if (hit) continue;
      const h = o.height(x, z, d), w = rnd.range(0.9, 1.5), m = new THREE.Matrix4().compose(P.set(x, -0.02, z), q.setFromAxisAngle(up, rnd.range(0, TAU)), S.set(w, h, w)), key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
      let list = cells.get(key); if (!list) cells.set(key, (list = [])); list.push({ m, v: [rnd.next(), rnd.next(), rnd.next() < o.rust(x, z) ? rnd.range(0.6, 1) : 0, o.dusk] });
    }
    for (const list of cells.values()) {
      yield;
      const g = this.res.add(new THREE.BufferGeometry()); g.index = this.tuft.index; g.setAttribute('position', this.tuft.getAttribute('position')); g.setAttribute('normal', this.tuft.getAttribute('normal')); g.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.v)), 4));
      const im = this.res.add(new THREE.InstancedMesh(g, this.mat, list.length)); list.forEach((l, i) => im.setMatrixAt(i, l.m)); im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere!.radius += 1; im.name = 'grass'; group.add(im);
    }
  }
}
