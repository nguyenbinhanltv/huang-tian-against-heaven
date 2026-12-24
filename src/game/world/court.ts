import * as THREE from 'three';
import type { Kit } from '../assets';
import { clamp, type Disposer } from '../util';
import { injectVaryings, patchDiorama, type Shared } from './surface';

/** Where the hero stands while they talk, and where the old man waits, x z. */
export const PARLEY_AT = { hero: [3, -5], host: [3.62, -6.3] } as const;
const LAMP = [-2.2, 1.42, -15] as const;

/** [ref 205 to 208.6 s] The cloud court: worn stone run through with ink, carved plates reaching out over a pool of mist, a white bank beyond it. */
export class Court {
  group = new THREE.Group(); /** Obstacles, x z r. */ colliders: number[][]; private brink: number[];
  constructor(kit: Kit, shared: Shared, res: Disposer) {
    const root = kit.gltf.court!.scene, a = kit.court; this.colliders = a.colliders ?? []; this.brink = a.brink ?? []; this.group.add(root);
    root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial, n = mt.name; m.receiveShadow = true; m.castShadow = n !== 'flag' && n !== 'lamp' && n !== 'frost';
      if (n === 'flag') this.flag(mt, shared, kit.relief.cloud, a.span ?? 36); else if (n === 'frost') this.frost(mt, shared); else { if (n === 'carved') mt.color.setScalar(1.6); patchDiorama(mt, shared, n === 'root' ? 'bark' : n === 'lamp' ? 'glow' : 'stone'); }
    });
    this.group.add(this.pool(shared, res), this.lamp(shared, res));
  }
  /** How far back (toward -z) the stone goes at `x`. */
  rim(x: number) { const q = clamp((x + 20) * 2, 0, this.brink.length - 1), i = Math.floor(q), a = this.brink[i] ?? 9; return a + ((this.brink[i + 1] ?? a) - a) * (q - i); }
  /** Red in the vertex colour marks a cloud plate, green its shade. The height map carries the carving, and the ink where it falls below a fifth. */
  private flag(mat: THREE.MeshStandardMaterial, shared: Shared, relief: THREE.Texture, span: number) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { tRelief: { value: relief } }); injectVaryings(s);
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; uniform sampler2D tRelief; float htInk=0.;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 htP=vec3(0.); { vec3 mk=diffuseColor.rgb, N=normalize(vHtN); vec2 p=vHtW.xz, m2=mod(p/${span.toFixed(1)}+.5,2.), q=1.-abs(1.-m2); /* beyond the carved map the stone goes on as its mirror image */ vec4 a=texture2D(tNoise,p*.037), b=texture2D(tNoise,p*.16), c=texture2D(tNoise,p*.74); float e=.00065, h=texture2D(tRelief,q).r;
          vec2 sl=vec2(texture2D(tRelief,q+vec2(e,0.)).r-texture2D(tRelief,q-vec2(e,0.)).r,texture2D(tRelief,q+vec2(0.,e)).r-texture2D(tRelief,q-vec2(0.,e)).r)*(1.-2.*step(1.,m2)); float pl=step(.5,mk.r), flt=smoothstep(.45,.8,N.y);
          htInk=smoothstep(.30,.17,h)*(1.-pl);
          // Salt has dried on the open stone in blooms; the plates stay darker, worn bright only on the ridges.
          float bloom=smoothstep(.40,.66,b.r*.55+c.a*.30+a.r*.25), wear=smoothstep(.40,.86,h); vec3 st=mix(vec3(.066,.066,.078),vec3(.205,.203,.222),clamp(wear*.75+c.a*.3,0.,1.)); st=mix(st,vec3(.350,.348,.378),bloom*.66*(.45+.55*wear)); vec3 pt=mix(vec3(.028,.028,.036),vec3(.225,.224,.246),smoothstep(.42,.90,h))*mix(.75,1.15,b.a); st=mix(st,pt,pl*.85);
          st*=mix(.80,1.14,a.a)*mix(.72,1.30,texture2D(tNoise,p*3.1).b);
          // The near side of the court sinks into shadow, the more the further right.
          float dusk=smoothstep(-6.2,-.8,p.y-p.x*.10+(a.r-.5)*3.6); st*=mix(1.,.33,dusk); st=mix(st,st*vec3(.84,.94,1.16),dusk); st=mix(st,mix(vec3(.0275,.0265,.0300),vec3(.0400,.0390,.0440),c.r*.6),htInk*.97);
          vec4 t=htTri(vHtW,N,.6); st=mix(vec3(.040,.041,.054)*(.6+.9*t.r),st,flt); diffuseColor.rgb=st*mix(1.,mk.g,flt)*mix(1.,.35+.65*mk.g,1.-flt); htP=-vec3(sl.x,0.,sl.y)*mix(3.1,.7,htInk)*flt+vec3(c.g-.5,0.,c.b-.5)*.22*(1.-htInk)*flt; }`)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular*=1.-.92*htInk; reflectedLight.indirectSpecular*=1.-.92*htInk;')
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz);');
    };
    mat.customProgramCacheKey = () => 'court-flag';
  }
  /** Rime: white, lit through, feathered at every scale. */
  private frost(mat: THREE.MeshStandardMaterial, shared: Shared) {
    mat.side = THREE.DoubleSide;
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared); injectVaryings(s);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          vec3 htP=vec3(0.); float htG=0.; { vec3 N=normalize(vHtN); vec4 a=htTri(vHtW,N,.13), b=htTri(vHtW,N,.34), c=htTri(vHtW,N,1.3); float f=smoothstep(.34,.66,a.r*.45+b.r*.35+c.a*.2), cr=smoothstep(.60,.84,b.g*.6+c.g*.4), k=diffuseColor.g; htG=(.12+1.1*f)*(1.-.7*cr)*k*k; diffuseColor.rgb=mix(vec3(.26,.27,.34),vec3(.90,.90,.96),f)*(1.-.6*cr)*k; htP=(b.rga-.5)*1.5+(c.gra-.5)*1.1; }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance+=vec3(.40,.41,.48)*htG;');
    };
    mat.customProgramCacheKey = () => 'court-frost';
  }
  /** The pool is mist more than water: flat, pale, with threads of rime drawn out from the far bank. */
  private pool(shared: Shared, res: Disposer) {
    const m = res.add(new THREE.ShaderMaterial({ uniforms: { ...shared }, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime; uniform vec3 uMist; varying vec3 vW; void main(){ vec2 p=vW.xz; vec2 w=texture2D(tNoise,p*.017+uTime*.0022).rg-.5; float n=texture2D(tNoise,p*.028+w*.4+vec2(uTime*.003,0.)).r, f=texture2D(tNoise,p*.11-w*.7).r;
        float far=smoothstep(-6.,-15.,p.y+p.x*.55), th=texture2D(tNoise,p*vec2(.30,.22)+w*1.8).g, rime=smoothstep(.70,.93,th)*(.12+.75*far); vec3 c=uMist*(.86+.22*n+.10*f); c=mix(c,vec3(.62,.63,.74),rime*.55); gl_FragColor=vec4(c,1.); }` }));
    const q = new THREE.Mesh(res.add(new THREE.PlaneGeometry(90, 60)), m); q.rotation.x = -Math.PI / 2; q.position.set(4, -0.46, -22); q.name = 'court-pool'; return q;
  }
  /** One lantern alight in the haze. */
  private lamp(shared: Shared, res: Disposer) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(1, 1)), res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared },
      vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xy; vec4 c=viewMatrix*modelMatrix*vec4(0.,0.,0.,1.); c.xy+=position.xy*7.; gl_Position=projectionMatrix*c; }',
      fragmentShader: 'uniform float uTime; varying vec2 vQ; void main(){ float d=length(vQ), g=exp(-d*d*42.)*1.1+exp(-d*7.)*.34; g*=smoothstep(.5,.3,d)*(.94+.06*sin(uTime*2.7)); gl_FragColor=vec4(vec3(.74,.80,1.)*g,1.); }' })));
    m.position.set(...LAMP); m.renderOrder = 6; m.name = 'court-lamp-glow'; return m;
  }
}
