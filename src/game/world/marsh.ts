import * as THREE from 'three';
import type { Kit } from '../assets';
import { Rng, smooth, type Disposer } from '../util';
import type { Grass } from './grass';
import { fbm } from './noise';
import { injectVaryings, patchDiorama, type Shared } from './surface';

/** [ref 72.3 to 75.9 s] The jade marsh: at night, in mist, reeds up to the hip, still water between them, and the stumps of pillars that were once carved out of jade. */
export class Marsh {
  group = new THREE.Group(); /** Obstacles, x z r. */ colliders: number[][];
  constructor(kit: Kit, shared: Shared, res: Disposer) {
    const root = kit.gltf.marsh!.scene; this.colliders = kit.marsh.colliders ?? []; this.group.add(root);
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial, n = mt.name; m.receiveShadow = n !== 'mesa'; m.castShadow = n !== 'mesa' && n !== 'mire'; if (n === 'mire') this.mire(mt, shared); else if (n === 'mesa') { m.material = this.far(shared, res); mt.dispose(); } else patchDiorama(mt, shared, n === 'bark' ? 'bark' : 'stone'); if (n === 'celadon') this.jade(mt); });
    this.group.add(this.mist(shared, res));
  }
  /** Peat and moss, and wherever the ground lies low, water that stands so still that it carries the sky. */
  private mire(mat: THREE.MeshStandardMaterial, shared: Shared) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared); injectVaryings(s);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          float mPool=0.; vec3 htP=vec3(0.); { vec3 mk=diffuseColor.rgb; vec2 p=vHtW.xz; vec4 a=texture2D(tNoise,p*.053), b=texture2D(tNoise,p*.23), c=texture2D(tNoise,p*1.05); float lie=mk.r+(b.r-.5)*.30+(c.a-.5)*.07, shore=smoothstep(.40,.62,lie); mPool=smoothstep(.615,.650,lie);
          float peb=1.-smoothstep(.28,.72,texture2D(tNoise,p*1.4+(b.rg-.5)*.3).b), e=.04; vec2 sl=vec2(texture2D(tNoise,(p+vec2(e,0.))*.47+.2).a,texture2D(tNoise,(p+vec2(0.,e))*.47+.2).a)-texture2D(tNoise,p*.47+.2).a;
          vec3 st=mix(vec3(.030,.034,.036),vec3(.120,.128,.118),b.a*.5+c.r*.5); st=mix(st,mix(vec3(.020,.052,.046),vec3(.082,.150,.118),c.a),smoothstep(.42,.66,a.a*.5+b.g*.5)*.8); st=mix(st,vec3(.165,.170,.168)*(.4+.8*c.a),smoothstep(.62,.80,a.r)*peb*.6); st*=mix(1.,.42,shore); // wet peat is dark
          st=mix(st,vec3(.006,.012,.016)+vec3(.010,.026,.026)*(1.-smoothstep(.62,.85,lie)),mPool); diffuseColor.rgb=st*mk.g*mix(htGobo(p),1.,mPool*.8); htP=-vec3(sl.x,0.,sl.y)*2.6*(1.-mPool); }`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor=mix(roughnessFactor,.13,mPool);')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          if(mPool>.01){ vec2 w=(vec2(texture2D(tNoise,vHtW.xz*.11+uTime*.011).r,texture2D(tNoise,vHtW.zx*.13-uTime*.009).r)-.5)*.10+htRings(vHtW.xz)*.12; normal=normalize(mix(normal,(viewMatrix*vec4(w.x,1.,w.y,0.)).xyz,mPool)); vec3 V=normalize(vViewPosition), R=(vec4(reflect(-V,normal),0.)*viewMatrix).xyz; float fr=pow(clamp(1.-dot(normal,V),0.,1.),2.4), sky=smoothstep(.32,.70,texture2D(tNoise,vHtW.xz*.018+R.xz/max(R.y,.2)*.17+uTime*.0025).r); totalEmissiveRadiance+=mix(uMist,vec3(.10,.30,.30),.22)*(.10+1.5*fr)*(.25+1.45*sky)*mPool; }`);
    };
    mat.customProgramCacheKey = () => 'marsh-mire';
  }
  /** Jade lets a little light in: it shines faintly from within, most of all where it is thin. */
  private jade(mat: THREE.MeshStandardMaterial) { const was = mat.onBeforeCompile; mat.onBeforeCompile = (s, r) => { was.call(mat, s, r); s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '{ float q=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),1.6); outgoingLight+=diffuseColor.rgb*vec3(.22,.34,.34)+vec3(.020,.075,.072)*q; }\n#include <opaque_fragment>'); }; mat.customProgramCacheKey = () => 'marsh-jade'; mat.roughness = 0.38; }
  /** Table mountains with their feet in the mist. No fog of the scene's could leave anything of them. */
  private far(shared: Shared, res: Disposer) { return res.add(new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform sampler2D tNoise; uniform vec3 uMist; varying vec3 vW; void main(){ float n=texture2D(tNoise,vec2(vW.x*.013,vW.y*.02)).r; gl_FragColor=vec4(mix(uMist*1.15,uMist*vec3(.40,.44,.50),smoothstep(-2.,26.,vW.y+(n-.5)*16.)*.75),1.); }' })); }
  *sow(grass: Grass, quality: number): Generator<void> {
    const rnd = new Rng(97), patch = (x: number, z: number, s: number) => fbm(x * 0.17 + s, z * 0.17 + 5, 4096, s, 3), wet = (x: number, z: number) => smooth(0.5, 0.6, patch(x, z, 12));
    // Low sedge almost everywhere, and stands of reed that close in towards the rim and leave the middle open.
    yield* grass.scattering(this.group, rnd, { count: Math.round(88000 * quality), radius: 23, colliders: this.colliders, dusk: -1, rust: (x, z) => 0.05 * patch(x, z, 3), density: (x, z) => 0.34 + 0.62 * smooth(0.42, 0.58, patch(x, z, 31)) * (1 - 0.35 * wet(x, z)), height: (_x, _z, d) => rnd.range(0.30, 0.66) * (0.5 + 0.7 * d) });
    yield* grass.scattering(this.group, rnd, { count: Math.round(30000 * quality), radius: 24, colliders: this.colliders, dusk: -1, rust: () => 0.10, density: (x, z) => { const r = Math.hypot(x, z); return smooth(0.48, 0.58, patch(x, z, 58)) * (0.06 + 0.94 * smooth(4.5, 10, r)) * 0.9 + 0.35 * smooth(15, 18, r); }, height: (_x, _z, d) => rnd.range(0.95, 1.75) * (0.7 + 0.35 * d) });
  }
  /** One low sheet of mist that lies over the water and opens round the hero. */
  private mist(shared: Shared, res: Disposer) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(70, 66)), res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared }, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime; uniform vec3 uMist,uHero; varying vec3 vW; void main(){ vec2 p=vW.xz, w=texture2D(tNoise,p*.013+uTime*.003).rg-.5; float n=texture2D(tNoise,p*.022+w*.4+vec2(uTime*.008,uTime*.002)).r*.66+texture2D(tNoise,p*.07-w*.4+vec2(uTime*.014,0.)).r*.34, d=length(p-uHero.xz); float k=smoothstep(.36,.70,n)*(.20+.80*smoothstep(3.,15.,d))*.62; k*=smoothstep(33.,24.,length(p-vec2(0.,-4.))); gl_FragColor=vec4(uMist*(.95+.5*n),k); }` })));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.62, -4); m.renderOrder = 4; m.name = 'marsh-mist'; return m;
  }
}
