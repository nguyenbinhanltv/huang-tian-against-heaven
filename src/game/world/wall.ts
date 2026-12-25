import * as THREE from 'three';
import type { Kit } from '../assets';
import { clamp, damp, type Disposer } from '../util';
import { injectVaryings, type Shared } from './surface';

/** [PV 14 and 32 s] The wall leans across the picture, from the lower left to the upper right. Radians it is turned by. */
export const LEAN = 0.29;
const C = Math.cos(LEAN), S = Math.sin(LEAN);
/** Metres from the middle to where the merlons stand, and how much of the broken side is rubble nobody walks on. */
const HALF = 4.9, FRAY = 0.75;

/** [PV 5 to 49 s] The top of a ruined city wall. Gold sand drives over it and hides the drop on the left, where the wall has fallen in; on the right, over a dark gulf, hangs a root of jade light. When the storm breaks the same stone lies in low clear sun. Across is `u`, to the right; along is `v`, away from us. */
export class Wall {
  group = new THREE.Group(); /** Obstacles, x z r. */ colliders: number[][];
  /** 1 while the sand flies, 0 under a clear sky, and where that is going. */
  private storm = { value: 1 }; private want = 1; private brink: number[]; private sand: THREE.Mesh;
  constructor(kit: Kit, shared: Shared, res: Disposer) {
    const root = kit.gltf.wall!.scene, a = kit.wall; this.brink = a.brink ?? []; this.colliders = (a.colliders ?? []).map(([u, z, r]) => [u! * C - z! * S, u! * S + z! * C, r!]); this.group.add(root); this.group.rotation.y = -LEAN;
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial, n = mt.name; m.receiveShadow = true; m.castShadow = n === 'merlon' || n === 'jade'; if (n === 'masonry') this.bricks(mt, shared); else if (n === 'jade' || n === 'bolt') { m.receiveShadow = m.castShadow = false; m.material = this.glow(shared, res, n === 'bolt'); mt.dispose(); } else this.blocks(mt, shared); });
    this.group.add(this.gulf(shared, res), this.stream(shared, res), (this.sand = this.sheet(shared, res)));
  }
  /** Metres to the broken side, `v` metres along. */
  private left(v: number) { const q = clamp((20 - v) * 2, 0, this.brink.length - 1.001), i = Math.floor(q); return (this.brink[i] ?? 5) + ((this.brink[i + 1] ?? 5) - (this.brink[i] ?? 5)) * (q - i); }
  /** Nothing underfoot any more. */
  over(x: number, z: number) { const u = x * C + z * S; return u > HALF + 1.4 || u < -this.left(x * S - z * C) - 0.35; }
  /** How far somebody `r` metres wide stands beyond where feet may go; and that place brought back to within `loose` of it. */
  beyond(x: number, z: number, r: number) { const u = x * C + z * S; return Math.max(0, u + r - HALF, FRAY + r - this.left(x * S - z * C) - u); }
  keep(p: THREE.Vector3, r: number, loose: number) { const u = p.x * C + p.z * S, v = p.x * S - p.z * C, q = Math.max(Math.min(u, HALF - r + loose), FRAY + r - loose - this.left(v)); if (q !== u) { p.x = q * C + v * S; p.z = q * S - v * C; } }
  /** Broad courses across the walk, the joints worn deep and drifted up with sand. */
  private bricks(mat: THREE.MeshStandardMaterial, shared: Shared) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uStorm: this.storm }); injectVaryings(s);
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', `varying vec3 vHtN; uniform float uStorm;
        // x: how high the brick stands here, y: how it differs from the others.
        vec2 wBrick(vec2 p){ vec4 n=texture2D(tNoise,p*.19), k=texture2D(tNoise,p*.93); p+=(n.rg-.5)*vec2(.10,.13)+(k.rb-.5)*vec2(.035,.045); float r=p.y/.37, id=floor(r), o=fract(sin(id*127.1)*43758.5), len=.46+.50*fract(o*7.31), c=p.x/len+o*9., j=floor(c); float own=fract(sin(j*269.5+id*183.3)*43758.5); vec2 f=vec2(fract(c),fract(r)); vec2 d=min(f,1.-f)*vec2(len,.37);
          float worn=smoothstep(.42,.66,texture2D(tNoise,p*.061+.3).a), split=1.-smoothstep(.0,.05+.05*k.a,abs(texture2D(tNoise,p*vec2(.16,.52)+own*.13).g-.5)); vec4 g=texture2D(tNoise,p*2.6);
          float e=min(d.x*1.8,d.y-.010*k.r), wide=mix(-.006,.040,worn)*(.5+k.b), joint=1.-smoothstep(0.,.030,e-wide); return vec2((1.-joint*mix(.55,1.,worn))*(.58+.42*own)*(.80+.40*g.a)-.55*split*worn-.22*smoothstep(.62,.84,k.a)*(1.-smoothstep(.02,.15,e)),own); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 htP=vec3(0.); { vec3 mk=diffuseColor.rgb, N=normalize(vHtN); float up=smoothstep(.35,.7,N.y); vec2 uv=vec2(dot(vHtW.xz,vec2(${C.toFixed(5)},${S.toFixed(5)})),dot(vHtW.xz,vec2(${S.toFixed(5)},${(-C).toFixed(5)}))), p=mix(vec2(uv.y,vHtW.y*1.0),uv,step(.5,up)); vec4 a=texture2D(tNoise,p*.057), b=texture2D(tNoise,p*.27), c=texture2D(tNoise,p*1.3);
          vec2 k=wBrick(p); const float e=.016; vec2 sl=vec2(wBrick(p+vec2(e,0.)).x,wBrick(p+vec2(0.,e)).x)-k.x; float gone=smoothstep(.42,.75,mk.b+(b.r-.5)*.7+(k.y-.5)*.5), drift=smoothstep(.46,.86,mk.r*.75+(a.r-.5)*.9+(b.a-.5)*.35-k.x*.34); float h=mix(k.x,b.a*.5+c.a*.3,gone);
          vec3 st=mix(vec3(.020,.014,.012),mix(vec3(.120,.086,.064),vec3(.310,.226,.166),k.y*.45+b.r*.55),smoothstep(-.02,.66,h)); st*=mix(vec3(1.),vec3(1.07,.96,.90),smoothstep(.4,.6,fract(k.y*7.7))); st*=.72+.42*c.a+.20*(b.a-.5); st=mix(st,mix(vec3(.052,.034,.024),vec3(.165,.108,.070),c.r*.6+b.a*.4),gone*.85); st=mix(st,st*vec3(.60,.62,.72),smoothstep(.56,.74,a.a)*.6);
          st=mix(st,mix(vec3(.180,.128,.088),vec3(.330,.245,.178),b.r*.5+c.a*.5),drift*up*.82); float cr=smoothstep(.80,.93,texture2D(tNoise,p*.11+.4).g*.7+b.g*.3); st*=1.-.6*cr;
          diffuseColor.rgb=st*(.30+.85*mk.g)*mix(1.,htGobo(vHtW.xz),.35); sl*=(1.-gone*.8)*(1.-drift*.7); htP=mix(vec3(-(sl.x*${C.toFixed(4)}+sl.y*${S.toFixed(4)}),0.,-(sl.x*${S.toFixed(4)}-sl.y*${C.toFixed(4)})),vec3(-sl.x*${S.toFixed(4)},-sl.y,sl.x*${C.toFixed(4)}),1.-step(.5,up))*1.9+vec3(c.r-.5,0.,c.g-.5)*.55; }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz);')
        .replace('#include <opaque_fragment>', `{ float deep=smoothstep(-.6,-9.,vHtW.y), side=step(0.,dot(vHtW.xz,vec2(${C.toFixed(5)},${S.toFixed(5)}))); outgoingLight=mix(outgoingLight,mix(mix(vec3(.50,.40,.32),vec3(.36,.18,.020),uStorm),mix(vec3(.080,.069,.090),vec3(.055,.030,.004),uStorm),side),deep*.96); }\n#include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'wall-bricks';
  }
  /** Merlons and rubble: the same clay in thick beds, chipped along them, sand on whatever lies flat. */
  private blocks(mat: THREE.MeshStandardMaterial, shared: Shared) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared); injectVaryings(s);
      s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
          vec3 htP=vec3(0.); { vec3 N=normalize(vHtN); vec4 a=htTri(vHtW,N,.31), b=htTri(vHtW*vec3(1.,2.4,1.),N,.85), c=htTri(vHtW,N,2.3); float up=smoothstep(.45,.85,N.y), y=vHtW.y*4.2+(a.r-.5)*2.2+(b.r-.5)*.7, seam=(1.-up)*(1.-smoothstep(.03,.16,abs(fract(y)-.5)))*smoothstep(.40,.62,b.a+a.b*.3-.1), cr=smoothstep(.70,.88,a.g*.6+b.g*.4), pit=smoothstep(.60,.80,c.a);
          diffuseColor.rgb*=mix(.62,1.38,a.a*.45+b.r*.55)*(.82+.36*c.r)*(1.-.62*seam)*(1.-.60*cr)*(1.-.30*pit); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.330,.222,.140)*(.6+.6*b.a),up*smoothstep(.44,.66,a.r*.6+c.r*.4)*.6); htP=(b.gra-.5)*vec3(.9,.7,.9)+(c.rga-.5)*.55; }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz);');
    };
    mat.customProgramCacheKey = () => 'wall-blocks';
  }
  /** What shines by itself: the jade root, netted with veins, and the white-gold branches in the storm. */
  private glow(shared: Shared, res: Disposer, bolt: boolean) {
    return res.add(new THREE.ShaderMaterial({ transparent: bolt, depthWrite: !bolt, blending: bolt ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { ...shared, uStorm: this.storm }, vertexShader: 'varying vec3 vP; varying float vF; void main(){ vP=position; vec4 q=modelViewMatrix*vec4(position,1.); vec3 n=normalize(normalMatrix*normal); vF=abs(dot(n,normalize(q.xyz))); gl_Position=projectionMatrix*q; }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uStorm; varying vec3 vP; varying float vF; void main(){
      ${bolt ? `float n=texture2D(tNoise,vP.xz*.05+vec2(uTime*.11,0.)).r, f=texture2D(tNoise,vec2(uTime*.23,floor(vP.z*.12)*.37)).a, l=smoothstep(.36,.62,n)*(.45+1.5*smoothstep(.45,.75,f)); gl_FragColor=vec4(mix(vec3(.34,.27,.20),vec3(2.1,1.45,.42),uStorm)*l*(.25+.75*vF),1.);`
        : `vec4 a=texture2D(tNoise,vec2(vP.z*.42,(vP.x+vP.y)*1.1)), b=texture2D(tNoise,vec2(vP.z*1.25+.3,(vP.x-vP.y)*2.6)); float net=(1.-smoothstep(.0,.045,abs(a.r-.5)))+.8*(1.-smoothstep(.0,.055,abs(b.g-.5)))+.35*(1.-smoothstep(.0,.05,abs(b.a-.46))), run=.65+.5*texture2D(tNoise,vec2(vP.z*.035-uTime*.07,.3)).r; vec3 c=mix(vec3(.004,.022,.026),vec3(.022,.100,.096),a.a)*(.35+.65*vF)+vec3(.17,.62,.54)*net*run*.80+vec3(.07,.22,.30)*pow(1.-vF,2.)*.6; gl_FragColor=vec4(c*mix(1.,.72,uStorm),1.);`} }` }));
  }
  /** What lies under the wall on either side, one sheet for both: sand lit from within, and the gulf. */
  private gulf(shared: Shared, res: Disposer) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(120, 150)), res.add(new THREE.ShaderMaterial({ uniforms: { ...shared, uStorm: this.storm }, vertexShader: 'varying vec2 vP; void main(){ vP=vec2(position.x,position.y); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uStorm; varying vec2 vP; void main(){ float t=uTime*(.35+.65*uStorm); vec2 w=texture2D(tNoise,vP*.011+t*.004).rg-.5; float a=texture2D(tNoise,vP*.014+w*.4+vec2(t*.010,-t*.004)).r, b=texture2D(tNoise,vP*.043-w*.5+vec2(t*.022,0.)).r, n=a*.68+b*.32;
      float near=smoothstep(-26.,-7.,vP.x), line=texture2D(tNoise,vec2(vP.x*.34+vP.y*.05,vP.y*.021)).a, vein=smoothstep(.56,.86,line)*near*.6; // drifts of sand run down along the foot of the wall
      vec3 L=mix(mix(vec3(.47,.39,.32),vec3(.70,.61,.52),smoothstep(.30,.68,n)),mix(vec3(.150,.062,.004),vec3(.60,.32,.030),smoothstep(.28,.70,n)),uStorm)*mix(1.,.62,near*near)*(1.-.45*vein); vec3 R=mix(mix(vec3(.066,.057,.074),vec3(.150,.130,.172),smoothstep(.34,.72,n)),mix(vec3(.034,.019,.002),vec3(.115,.068,.008),smoothstep(.32,.72,n)),uStorm)*(1.+.9*smoothstep(9.,34.,vP.x));
      gl_FragColor=vec4(mix(L,R,smoothstep(-1.,1.,vP.x)),1.); }` })));
    m.rotation.x = -Math.PI / 2; m.position.set(0, -11, -6); m.name = 'gulf'; return m;
  }
  /** [PV 32 s] A violet stream runs beside the root, strand by strand. */
  private stream(shared: Shared, res: Disposer) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(5.5, 66, 1, 1)), res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...shared, uStorm: this.storm }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uStorm; varying vec2 vP; void main(){ float y=vP.y, a=0.; for(int i=0;i<6;i++){ float k=float(i), at=(texture2D(tNoise,vec2(y*.013+k*.17,k*.31+uTime*.006)).r-.5)*6.2+(texture2D(tNoise,vec2(y*.05-uTime*.03,k*.23)).g-.5)*1.1, w=.035+.10*texture2D(tNoise,vec2(y*.031+k*.4,.7)).a, d=abs(vP.x-at); a+=smoothstep(w,0.,d)*.34+exp(-d*d*9.)*.055; }
      a*=.55+.9*smoothstep(.35,.7,texture2D(tNoise,vec2(vP.x*.05,y*.045+uTime*.10)).r); a*=smoothstep(2.75,1.9,abs(vP.x)); gl_FragColor=vec4(vec3(.34,.32,.92)*a*mix(1.,.62,uStorm),1.); }` })));
    m.rotation.x = -Math.PI / 2; m.position.set(8.9, -1.5, -8); m.renderOrder = 3; m.name = 'gulf-stream'; return m;
  }
  /** The sand that drives over the walk, one sheet a little above everybody's head. It thins out round the hero. */
  private sheet(shared: Shared, res: Disposer) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(64, 60)), res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, uStorm: this.storm }, vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uStorm; uniform vec3 uHero; varying vec3 vW; void main(){ vec2 p=mat2(.94,.34,-.34,.94)*vW.xz; float a=texture2D(tNoise,p*vec2(.012,.040)-vec2(uTime*.105,0.)).r, b=texture2D(tNoise,p*vec2(.030,.105)-vec2(uTime*.36,uTime*.01)).r, c=texture2D(tNoise,p*.016-vec2(uTime*.05,.4)).r;
      float k=smoothstep(.36,.72,a*.55+c*.45)*.50+smoothstep(.36,.78,b)*.20, near=1.-.62*exp(-dot(vW.xz-uHero.xz,vW.xz-uHero.xz)*.030), u=dot(vW.xz,vec2(${C.toFixed(4)},${S.toFixed(4)})); k*=near*mix(1.,.58,smoothstep(-6.,-4.,u)); gl_FragColor=vec4(mix(vec3(.62,.34,.045),vec3(.24,.115,.010),smoothstep(-9.,8.,u)),k*uStorm); }` })));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 2.5, -5); m.renderOrder = 14; m.name = 'sandstorm'; return m;
  }
  /** Whether the storm is over, or on its way out. */ get calm() { return this.want === 0; }
  /** Let it blow, or break. */
  blow(on: boolean, now = false) { this.want = on ? 1 : 0; if (now) this.storm.value = this.want; this.sand.visible = this.storm.value > 0.01; }
  update(dt: number) { if (!this.group.visible) return; const s = this.storm; s.value = damp(s.value, this.want, 0.75, dt); if (Math.abs(s.value - this.want) < 0.004) s.value = this.want; this.sand.visible = s.value > 0.01; }
}
