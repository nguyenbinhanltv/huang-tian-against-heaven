import * as THREE from 'three';
import type { Kit } from '../assets';
import { Rng, TAU, smooth, type Disposer } from '../util';
import { Planter, type Kind, type Spot } from './flora';
import type { Grass } from './grass';
import { fbm } from './noise';
import { injectVaryings, patchDiorama, type Shared } from './surface';

/** Spirit fires, x z size: two of them show in the trailer, low on the left. */
const FIRES: [number, number, number][] = [[-8.4, 6.6, 1], [-7.3, 7.8, 0.7], [-13.6, -1.8, 1.15], [-3.4, -13.8, 1.1], [9.6, 9.4, 0.8], [12.2, -7.2, 0.9]];

/** [ref 130.5 to 136.5 s] The broken ledge: sandstone in thin worn beds, dark scrub, dead roots, and on the right nothing but fog. */
export class Ledge {
  group = new THREE.Group(); /** Obstacles, x z r. */ colliders: number[][]; /** Where the ground ends, by z. */ edge: (z: number) => number;
  constructor(kit: Kit, shared: Shared, grass: Grass, res: Disposer, quality: number) {
    const root = kit.gltf.ledge!.scene, a = kit.ledge; this.colliders = a.colliders ?? []; this.group.add(root);
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial, n = mt.name; m.receiveShadow = true; m.castShadow = n !== 'rockbed'; if (n === 'rockbed') this.bed(mt, shared, kit.relief.strata, a.span ?? 40); else patchDiorama(mt, shared, n === 'root' ? 'bark' : 'stone'); });
    const brink = a.brink ?? []; this.edge = (z) => brink[Math.max(0, Math.min(brink.length - 1, Math.round(z + 20)))] ?? 14; this.sow(kit, shared, grass, res, quality); this.group.add(this.mist(shared, res), this.fires(shared, res));
  }
  /** Red in the vertex colour is sand, green is shade, blue is where the beds show. The relief map carries the beds themselves. */
  private bed(mat: THREE.MeshStandardMaterial, shared: Shared, relief: THREE.Texture, span: number) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { tRelief: { value: relief } }); injectVaryings(s);
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; uniform sampler2D tRelief;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 htP=vec3(0.); { vec3 mk=diffuseColor.rgb, N=normalize(vHtN); vec2 p=vHtW.xz, q=p/${span.toFixed(1)}+.5; vec4 a=texture2D(tNoise,p*.041), b=texture2D(tNoise,p*.17), c=texture2D(tNoise,p*.71); float in_=step(max(abs(q.x-.5),abs(q.y-.5)),.497), h=mix(.5,texture2D(tRelief,q).r,in_), e=.0011;
          vec2 sl=vec2(texture2D(tRelief,q+vec2(e,0.)).r-texture2D(tRelief,q-vec2(e,0.)).r,texture2D(tRelief,q+vec2(0.,e)).r-texture2D(tRelief,q-vec2(0.,e)).r)*in_; float bd=clamp(mk.b,0.,1.);
          // Sand lies in blots with a soft but definite shore; under it is dark, damp grit that scrub holds together.
          float sd=smoothstep(.27,.51,mk.r+(b.r-.5)*.55+(c.a-.5)*.22+smoothstep(.42,.62,texture2D(tNoise,p*.021+.37).r)*.34); vec3 sand=mix(vec3(.118,.095,.090),vec3(.225,.180,.168),b.a*.45+c.a*.25+a.r*.35), dirt=mix(vec3(.066,.062,.064),vec3(.140,.128,.126),b.r*.5+c.a*.5); dirt=mix(dirt,vec3(.072,.084,.090),smoothstep(.5,.72,a.a)*.55);
          vec3 st=mix(dirt,sand,sd); vec3 bed=mix(vec3(.070,.064,.064),vec3(.190,.166,.158),smoothstep(.05,.95,h)); bed=mix(bed,bed*vec3(.72,.82,.90),smoothstep(.4,.7,b.r)); float show=smoothstep(.12,.55,bd+(b.a-.5)*.3); st=mix(st*mix(.72,1.18,h),bed,show);
          float moss=smoothstep(.55,.75,a.b*.4+b.g*.6)*(1.-sd*.7); st=mix(st,vec3(.050,.060,.048)*(.6+c.a),moss*.45);
          float cliff=1.-smoothstep(.35,.75,N.y); vec4 t=htTri(vHtW*vec3(1.,2.6,1.),N,.23); st=mix(st,mix(vec3(.040,.040,.044),vec3(.20,.165,.145),t.r*.6+t.a*.5),cliff);
          diffuseColor.rgb=st*(.35+.72*mk.g)*htGobo(p); htP=-vec3(sl.x,0.,sl.y)*mix(1.2,2.7,show)*(1.-cliff)+(t.gra-.5)*cliff*vec3(1.1,.7,1.1); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz);');
    };
    mat.customProgramCacheKey = () => 'ledge-bed';
  }
  private sow(kit: Kit, shared: Shared, grass: Grass, res: Disposer, quality: number) {
    const rnd = new Rng(71), spots: Spot[] = [], blocked = (x: number, z: number) => this.colliders.some((c) => Math.hypot(x - c[0]!, z - c[1]!) < c[2]! * 1.05), patch = (x: number, z: number, s: number) => fbm(x * 0.2 + s, z * 0.2 + 3, 4096, s, 3), edge = this.edge, on = (x: number, z: number) => x < edge(z) - 0.7 && !blocked(x, z);
    // The near left corner is a thicket; elsewhere the scrub keeps to its patches, thickest along the brink.
    const thick = (x: number, z: number) => smooth(0.50, 0.60, patch(x, z, 44)) * 0.9 + smooth(-3, -9, x - z * 0.55) * 0.55 * smooth(0.42, 0.55, patch(x, z, 19)) + smooth(2.6, 0.9, edge(z) - x) * 0.4 * smooth(0.45, 0.58, patch(x, z, 9));
    const sow = (kind: Kind, tries: number, lo: number, hi: number, k: number) => { for (let i = 0; i < tries * quality; i++) { const a = rnd.range(0, TAU), r = 20 * Math.sqrt(rnd.next()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.hypot(x - 0.6, z - 0.5) > 3.4 && rnd.next() < thick(x, z) * k && on(x, z)) spots.push({ kind, x, z, s: rnd.range(lo, hi) }); } };
    sow('spike', 520, 0.55, 1.2, 0.5); sow('fern', 480, 0.6, 1.25, 0.5); sow('coral', 90, 0.5, 0.95, 0.4); sow('sprig', 130, 0.5, 0.9, 0.35);
    new Planter(shared, res).plant(this.group, kit.gltf.flora!.scene, spots, rnd);
    grass.scatter(this.group, rnd, { count: Math.round(22000 * quality), radius: 20, colliders: this.colliders, dusk: 1, rust: () => 0.06, density: (x, z) => (x < edge(z) - 0.4 ? Math.min(1, thick(x, z)) * 0.6 : 0), height: (_x, _z, d) => rnd.range(0.16, 0.42) * (0.5 + 0.6 * d) });
  }
  /** Two sheets of fog under the brink, so the drop has some depth to it. */
  private mist(shared: Shared, res: Disposer) {
    const g = new THREE.Group(), m = res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared }, vertexShader: 'varying vec2 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xz+w.y*3.; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: 'uniform sampler2D tNoise; uniform float uTime; uniform vec3 uMist; varying vec2 vP; void main(){ vec2 w=texture2D(tNoise,vP*.012+uTime*.004).rg-.5; float n=texture2D(tNoise,vP*.021+w*.35+vec2(uTime*.006,0.)).r*.65+texture2D(tNoise,vP*.06-w*.3).r*.35; gl_FragColor=vec4(uMist*(.82+.45*n),smoothstep(.18,.62,n)*.8); }' }));
    for (const [y, r] of [[-7, 0], [-3.2, 1]] as const) { const q = new THREE.Mesh(res.add(new THREE.PlaneGeometry(46, 60)), m); q.rotation.x = -Math.PI / 2; q.position.set(34 - r, y, -4); q.renderOrder = 2 + r; q.name = 'ledge-mist'; g.add(q); } return g;
  }
  /** [ref 130.9 s] Spirit fire: a few licks of flat blue, like ink let go in water. */
  private fires(shared: Shared, res: Disposer) {
    const g = res.add(new THREE.InstancedBufferGeometry()), q = res.add(new THREE.PlaneGeometry(1.7, 1.5)); q.translate(0, 0.62, 0); g.index = q.index; g.setAttribute('position', q.getAttribute('position')); g.setAttribute('iF', new THREE.InstancedBufferAttribute(new Float32Array(FIRES.flatMap(([x, z, s], i) => [x, z, s, i * 0.37])), 4)); g.instanceCount = FIRES.length;
    const m = new THREE.Mesh(g, res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...shared },
      vertexShader: 'attribute vec4 iF; varying vec3 vF; void main(){ vF=vec3(position.xy,iF.w); vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 w=vec3(iF.x,0.,iF.y)+(r*position.x+vec3(0.,position.y,0.))*iF.z; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime; varying vec3 vF; void main(){ float y=(vF.y+.13)/1.3; vec2 p=vec2(vF.x,y); float sd=vF.z, n=texture2D(tNoise,vec2(p.x*.42+sd,p.y*.30-uTime*.22+sd*3.)).r-.5, f=texture2D(tNoise,vec2(p.x*1.1+sd*5.,p.y*.6-uTime*.5)).a-.5, a=0.;
        for(int i=0;i<4;i++){ float k=float(i), s=(k-1.5)*.24, top=.42+.42*fract(sin(k*7.7+sd*31.)*91.7)+.10*sin(uTime*(2.1+k*.4)+k*2.); float u=clamp(p.y/top,0.,1.), at=s*(1.-.35*u)+n*.62*u+.10*sin(u*4.+uTime*1.8+k*1.7)*u, w=.105*sin(3.1416*pow(u*.95+.05,.55))*(1.+f*.9); a=max(a,smoothstep(w,w*.55,abs(p.x-at))*step(p.y,top)*step(.0,p.y)*(.75+.5*u)); }
        float halo=exp(-dot(vec2(p.x*1.5,(p.y-.28)*1.7),vec2(p.x*1.5,(p.y-.28)*1.7))*3.); vec3 c=vec3(.065,.095,.42)*a*(.7+.6*y)+vec3(.03,.04,.17)*halo*.6; if(c.b<.004) discard; gl_FragColor=vec4(c,1.); }` })));
    m.frustumCulled = false; m.renderOrder = 12; m.name = 'spirit-fire'; return m;
  }
}
