import * as THREE from 'three';
import type { Kit } from '../assets';
import { Rng, TAU, damp, smooth, type Disposer } from '../util';
import { Planter, trunkOf, type Kind, type Spot } from './flora';
import type { Grass } from './grass';
import { fbm } from './noise';
import { injectVaryings, patchDiorama, type Shared } from './surface';

export const SEAL_R = 3.5;
const PLANTS: Kind[] = ['bamboo_1', 'bamboo_2', 'rosette', 'weed', 'litter'];
/** Groves that frame the court. The near ones thin out by themselves when they stand between the lens and the hero. */
const GROVE: [Kind, number, number, number][] = [
  ['bamboo_1', 13.4, -10.6, 1], ['bamboo_1', 14.8, -8.8, 1.1], ['bamboo_2', 12.6, -11.8, 1.1], ['bamboo_1', -15.8, -10.2, 1.05], ['bamboo_2', -13.4, -11.4, 1], ['bamboo_1', -6.4, -15.4, 0.95], ['bamboo_1', -8.2, -16.2, 1.1], ['bamboo_2', -4.6, -15.6, 1.2],
  ['bamboo_1', 16.2, 0.8, 1], ['bamboo_2', 14.9, 2.6, 1.2], ['bamboo_1', -16.2, 1.4, 1], ['bamboo_2', -15, 2.9, 1.1], ['bamboo_1', 13.6, 7.6, 0.95], ['bamboo_2', 12.5, 8.3, 1], ['bamboo_1', -13.2, 9, 1], ['bamboo_2', -12.3, 8.1, 1.15],
  ['bamboo_2', 8.6, 12.4, 1.1], ['bamboo_2', -6.8, 13.6, 1], ['bamboo_2', 1.8, 15.2, 1.1], ['bamboo_1', 9.6, 15, 0.85], ['bamboo_1', -8.8, 15.6, 0.85],
];

/** [ref 176 to 184 s] The sealed valley: a carved court under old trees, with the travelling seal burning blue at its heart until somebody steps onto it. */
export class Dell {
  group = new THREE.Group(); /** Obstacles on the court, x z r. */ colliders: number[][];
  /** 0 to 1: how brightly the seal burns, and what it is moving toward. */
  private lit = { value: 0 }; private want = 0; private age = { value: 9 }; private light: THREE.Mesh; private crown: THREE.Mesh;
  private models = new THREE.Group();
  constructor(kit: Kit, private shared: Shared, private res: Disposer) {
    const root = kit.gltf.dell!.scene, models = this.models; for (const k of PLANTS) for (const o of [root.getObjectByName(k), root.getObjectByName(`${k}_far`)]) if (o) models.add(o); this.group.add(root); this.colliders = [...kit.dellColliders, ...GROVE.map(([k, x, z, s]) => [x, z, trunkOf(k) * s, 1 /* wood */])];
    root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.MeshStandardMaterial, n = mt.name; m.receiveShadow = true; m.castShadow = n === 'dale' || n === 'tile'; /* the trunks would rule straight bars across the court: their crowns are out of frame */
      if (n === 'court') this.carve(mt, shared, kit.relief.paving, false); else if (n === 'seal') this.carve(mt, shared, kit.relief.seal, true); else patchDiorama(mt, shared, n === 'bark' ? 'bark' : 'dale');
    });
    this.light = this.flame(shared, res); this.crown = this.splash(shared, res);
  }
  /** Carved stone. The relief gives colour, cavity and slope; the seal's own light rakes across all three. */
  private carve(mat: THREE.MeshStandardMaterial, shared: Shared, relief: THREE.Texture, seal: boolean) {
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { tRelief: { value: relief }, uLit: this.lit, uAge: this.age }); injectVaryings(s);
      const uv = seal ? `p/${(SEAL_R * 2).toFixed(2)}+.5` : 'p/6.', step = '.0016', k = seal ? '1.6' : '1.35';
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; uniform sampler2D tRelief; uniform float uLit,uAge; float htRel;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          vec3 htP; { vec2 p=vHtW.xz, q=${uv}; vec4 a=texture2D(tNoise,p*.043), b=texture2D(tNoise,p*.19), c=texture2D(tNoise,p*.77); float h=texture2D(tRelief,q).r;
          vec2 sl=2.*(vec2(texture2D(tRelief,q+vec2(${step},0.)).r,texture2D(tRelief,q+vec2(0.,${step})).r)-h); float r=length(p);
          ${seal ? `
          float ms=smoothstep(.46,.70,a.a*.3+b.a*.45+c.a*.25)*(1.-.6*h), ba=1.-smoothstep(1.86,1.96,r), pet=step(.9,diffuseColor.r); vec3 st=mix(vec3(.040,.045,.036),mix(vec3(.27,.30,.255),vec3(.37,.37,.31),b.r),h*h*.45+h*.55); st=mix(st,vec3(.10,.085,.055)*(.5+h),ba*.55); st=mix(st,mix(vec3(.050,.058,.014),vec3(.21,.22,.055),c.a),ms*.6); st=mix(st,vec3(.40,.39,.31)*diffuseColor.g,pet); h=mix(h,.85,pet); sl*=1.-pet; diffuseColor.g=mix(diffuseColor.g,.6,pet);` : `
          // Where the carving is worn through it shows gravel; further out the court gives way to leaf mould.
          float wild=smoothstep(.10,.9,vHtW.y+(b.r-.5)*.5)+smoothstep(14.5,18.5,r+(b.r-.5)*5.); wild=min(wild,1.); float gz=max(smoothstep(.53,.62,a.r*.6+b.r*.4),wild), peb=1.-smoothstep(.28,.72,texture2D(tNoise,p*1.55+(b.rg-.5)*.35+(c.rg-.5)*.16).b); peb*=.45+.75*texture2D(tNoise,p*2.6).a;
          h=mix(h,peb*.62+c.a*.24,gz); sl*=1.-gz; vec3 st=mix(vec3(.088,.094,.070),mix(vec3(.25,.275,.225),vec3(.36,.345,.275),b.r),h); st=mix(st,st*vec3(.74,.92,.88),gz);
          float ms=smoothstep(.41,.64,a.a*.35+b.a*.40+c.a*.25)*(1.-.5*h)*(1.-.45*gz); st=mix(st,mix(vec3(.074,.086,.024),vec3(.235,.27,.100),c.a)*(.66+.5*h),ms*.78);
          vec3 mould=mix(vec3(.032,.025,.012),vec3(.150,.120,.050),b.a*.55+c.a*.45); st=mix(st,mould,wild*.85); float leaf=smoothstep(.79,.86,texture2D(tNoise,p*1.7).a)*smoothstep(.45,.65,a.b); st=mix(st,vec3(.36,.25,.05),leaf*.5);
          st*=1.-.6*exp(-pow((r-3.60)/.15,2.)); // the seal's lip keeps the light off the paving beside it`}
          diffuseColor.rgb=st*(.5+.8*diffuseColor.g)*mix(.66,1.08,h)*htGobo(p); htRel=h; htP=-vec3(sl.x,0.,sl.y)*${k}; }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz);')
        .replace('#include <opaque_fragment>', `
          if(uLit>.002){ vec3 wn=inverseTransformDirection(normal,viewMatrix), L=vec3(0.,.75,0.)-vHtW; float d2=dot(L,L), lam=max(dot(wn,normalize(L)),0.), r=length(vHtW.xz), e=htRel*htRel;
            ${seal ? `float near=exp(-r*r*.17), rip=.75+.45*texture2D(tNoise,vec2(r*.35-uTime*.10,atan(vHtW.z,vHtW.x)*.16)).r; outgoingLight=mix(outgoingLight,outgoingLight*vec3(.55,.62,.95),uLit*.7);
            outgoingLight+=uLit*rip*smoothstep(3.60,3.42,r)*(vec3(.085,.145,.36)*(.26+1.1*e)*(.45+.55*smoothstep(3.8,1.2,r))+vec3(.22,.44,1.15)*(.12+.9*lam)*(.14+1.4*e)*near*1.5+vec3(.18,.28,.60)*lam*(.16+.9*e)/(1.+d2*.35));`
              : `outgoingLight+=uLit*vec3(.10,.14,.28)*(.2+htRel)*(.25+lam)*exp(-max(0.,r-3.5)*1.3);`} }
          if(uAge<1.2){ float r=length(vHtW.xz), k=1.-uAge/1.2; outgoingLight+=(vec3(.62,.58,.50)*exp(-r*r*.55)+vec3(.20,.21,.22)*exp(-r*r*.10))*(.35+.9*htRel)*k*k*k; }
          #include <opaque_fragment>`);
    };
    mat.customProgramCacheKey = () => 'dell-' + (seal ? 'seal' : 'court');
  }
  *sow(grass: Grass, quality: number): Generator<void> {
    const rnd = new Rng(37), spots: Spot[] = GROVE.map(([kind, x, z, s]) => ({ kind, x, z, s })), blocked = (x: number, z: number) => this.colliders.some((c) => Math.hypot(x - c[0]!, z - c[1]!) < c[2]! * 0.9), patch = (x: number, z: number, seed: number) => fbm(x * 0.24 + seed, z * 0.24 + 7, 4096, seed, 3);
    const sow = (kind: Kind, tries: number, lo: number, hi: number, R: number, chance: (x: number, z: number, r: number) => number) => { for (let i = 0; i < tries * quality; i++) { const a = rnd.range(0, TAU), r = R * Math.sqrt(rnd.next()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (rnd.next() < chance(x, z, r) && !blocked(x, z)) spots.push({ kind, x, z, s: rnd.range(lo, hi) }); } };
    sow('weed', 620, 0.55, 1.1, 17, (x, z, r) => smooth(0.52, 0.62, patch(x, z, 21)) * smooth(4, 6, r) * 0.7 + 0.25 * smooth(13, 15, r));
    sow('rosette', 170, 0.75, 1.2, 15.5, (x, z, r) => smooth(4, 5, r) * (0.12 + 0.4 * smooth(0.5, 0.6, patch(x, z, 21))));
    sow('litter', 420, 0.8, 1.2, 16, (x, z, r) => smooth(0.52, 0.62, patch(x, z, 58)) * (r < 1.4 ? 0 : 0.8) + 0.02);
    yield* new Planter(this.shared, this.res).planting(this.group, this.models, spots, rnd);
    // [ref] Short stiff grass in separate clumps, a few of them rooted in the cracks of the seal.
    const clumps: number[][] = []; for (let i = 0; i < 620; i++) { const a = rnd.range(0, TAU), r = 16.4 * Math.sqrt(rnd.next()), x = Math.cos(a) * r, z = Math.sin(a) * r; if (r > 1.6 && rnd.next() < (r < SEAL_R + 0.2 ? 0.42 : 0.16 + 0.84 * smooth(0.46, 0.58, patch(x, z, 21)) + 0.4 * smooth(13, 15, r)) && !blocked(x, z)) clumps.push([x, z, rnd.range(0.10, 0.24)]); }
    const near = new Map<string, number[][]>(); for (const c of clumps) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const k = `${Math.floor(c[0]!) + i},${Math.floor(c[1]!) + j}`; near.set(k, [...(near.get(k) ?? []), c]); }
    yield* grass.scattering(this.group, rnd, { count: Math.round(110000 * quality), radius: 16.6, colliders: this.colliders, dusk: 2, rust: () => 0, height: (_x, _z, d) => rnd.range(0.17, 0.30) * (0.55 + 0.6 * d),
      density: (x, z) => { let d = 0; for (const c of near.get(`${Math.floor(x)},${Math.floor(z)}`) ?? []) d = Math.max(d, 1 - Math.hypot(x - c[0]!, z - c[1]!) / c[2]!); return d > 0 ? 0.35 + 0.65 * d : 0; } });
  }
  /** One upright sheet at the heart: two white flames and their haze while the seal burns, then the torn column of light that carries it off. */
  private flame(shared: Shared, res: Disposer) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(5, 9)), res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tNoise: shared.tNoise, uTime: shared.uTime, uLit: this.lit, uAge: this.age }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy+vec2(0.,4.5); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uLit,uAge; varying vec2 vP;
      void main(){ float x=vP.x, y=vP.y; vec3 c=vec3(0.);
        if(uLit>.002){ float n=texture2D(tNoise,vec2(x*.30+.2,y*.22-uTime*.16)).r-.5, f=texture2D(tNoise,vec2(x*.9,y*.55-uTime*.42)).a-.5, a=0.;
          for(int i=0;i<2;i++){ float s=i==0?-1.:1., top=i==0?.62:.95, u=clamp(y/top,0.,1.), at=s*(.10+.16*sin(u*2.6+s*.6))+n*.34*u; float w=.105*sin(3.1416*pow(u*.94+.06,.62))*(1.+f*1.1); a+=smoothstep(w,w*.35,abs(x-at))*step(y,top)*step(.0,y); }
          a+=smoothstep(.075,.02,length(vec2(x+.02+n*.1,(y-1.22-.05*sin(uTime*2.))*2.1)));
          float haze=exp(-x*x*mix(2.2,1.0,clamp(y/4.,0.,1.)))*smoothstep(4.6,.2,y)*smoothstep(-.1,1.1,y)*(.55+.9*texture2D(tNoise,vec2(x*.12,y*.07-uTime*.05)).r); c+=uLit*(vec3(1.15,1.18,1.02)*a*1.5+vec3(.105,.125,.140)*haze+smoothstep(-.05,.5,y)*vec3(.26,.35,.48)*exp(-dot(vec2(x,(y-.45)*.9),vec2(x,(y-.45)*.9))*3.2)*.42); }
        if(uAge<1.){ float k=uAge, n=texture2D(tNoise,vec2(x*.10+.3,y*.075-uAge*.50)).r-.5, f=texture2D(tNoise,vec2(x*.55,y*.20-uAge*1.1)).a, t=texture2D(tNoise,vec2(x*.30+.6,y*.13-uAge*.7)).r, open=.04+.16*max(0.,y-.9)*(.6+.9*k), a=0.;
          for(int i=0;i<5;i++){ float s=float(i)-2., at=s*.5*open*(1.+.5*sin(y*1.1+s*2.3+uAge*4.))+n*(.35+1.6*open)*(1.+.3*s), w=(s==0.?.17:.085-.012*abs(s))*(1.15-.5*k)*(1.-.03*y)+.10*exp(-y*1.3)*float(s==0.); a+=smoothstep(w,w*.25,abs(x-at)+(f-.5)*.30)*(s==0.?1.:smoothstep(.5,1.4,y)); }
          a*=smoothstep(mix(.20,.92,k),mix(.34,1.02,k),t*.55+f*.45+.12); float top=10.*(1.-exp(-uAge*13.)), foot=max(0.,uAge-.30)*9.; a*=smoothstep(top,top-1.6,y)*smoothstep(foot-.7,foot+.9,y)*smoothstep(.62,.36,uAge); float root=exp(-dot(vec2(x*.9,y*.8),vec2(x*.9,y*.8)))*(1.-smoothstep(.1,.8,k));
          c+=vec3(1.05,1.07,1.16)*min(a,1.3)*1.35+smoothstep(-.1,.7,y)*vec3(1.0,.93,.80)*root*.95+vec3(.13,.13,.13)*exp(-x*x*.6)*smoothstep(5.,0.,y)*smoothstep(-.2,1.8,y)*(1.-k)*(1.-k); }
        c*=smoothstep(2.5,1.7,abs(x)); if(max(c.r,c.b)<.003) discard; gl_FragColor=vec4(c,1.); }` })));
    m.position.y = 4.5; m.renderOrder = 12; m.name = 'seal-light'; this.group.add(m); return m;
  }
  /** The ring of torn mist thrown out to the rim when the seal breaks. */
  private splash(shared: Shared, res: Disposer) {
    const g = res.add(new THREE.CylinderGeometry(1.3, 1, 1, 96, 1, true)); g.translate(0, 0.5, 0);
    const m = new THREE.Mesh(g, res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { tNoise: shared.tNoise, uAge: this.age }, vertexShader: 'uniform float uAge; varying vec2 vU; void main(){ vU=uv; float k=clamp(uAge/.95,0.,1.), r=mix(.9,3.35,1.-pow(1.-k,2.6)), h=.62*sin(3.1416*min(1.,k*1.05+.10)); vec3 p=vec3(position.x*r,position.y*h,position.z*r); gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }', fragmentShader: `uniform sampler2D tNoise; uniform float uAge; varying vec2 vU;
      void main(){ float k=clamp(uAge/.95,0.,1.), u=vU.x*6., v=vU.y, a=texture2D(tNoise,vec2(u*.55,v*.07+.2+k*.12)).a, b=texture2D(tNoise,vec2(u*.17,.6+k*.1)).r, top=.25+.95*a*b*1.7; float s=smoothstep(top,top-.75,v)*(.18+.75*smoothstep(.45,.80,a)); s*=smoothstep(0.,.12,v)*pow(1.-k,1.25)*smoothstep(.02,.12,uAge); if(s<.004) discard; gl_FragColor=vec4(vec3(.42,.49,.53)*s*.85,1.); }` })));
    m.renderOrder = 11; m.frustumCulled = false; m.name = 'seal-splash'; this.group.add(m); return m;
  }
  get burning() { return this.want > 0; }
  wake(now = false) { this.want = 1; if (now) this.lit.value = 1; }
  /** The light goes up and out of the stone. */
  release() { this.want = 0; this.age.value = 0; }
  still() { this.want = 0; this.lit.value = 0; this.age.value = 9; }
  update(dt: number) {
    if (!this.group.visible) return; this.age.value += dt; this.lit.value = damp(this.lit.value, this.want, this.want ? 2.4 : 5.5, dt); if (this.lit.value < 0.003 && !this.want) this.lit.value = 0;
    this.light.visible = this.lit.value > 0 || this.age.value < 1; this.crown.visible = this.age.value < 0.95;
  }
}
