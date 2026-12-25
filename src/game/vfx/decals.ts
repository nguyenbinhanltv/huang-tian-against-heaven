import * as THREE from 'three';
import { rng, type Disposer } from '../util';
import type { Shared } from '../world/surface';

export type DecalKind = 'ring' | 'shock' | 'warn' | 'scorch' | 'rune' | 'splat' | 'lane' | 'pool' | 'ward' | 'burst' | 'glare' | 'beam';
const KIND: Record<DecalKind, number> = { ring: 0, shock: 1, warn: 2, scorch: 3, rune: 4, splat: 5, lane: 6, pool: 7, ward: 8, burst: 9, glare: 10, beam: 11 };
export interface Decal { alive: boolean; x: number; y: number; z: number; sx: number; sz: number; rot: number; color: THREE.Color; kind: number; t: number; life: number; alpha: number; seed: number; spin: number; grow: number; hold: boolean }
const MAX = 110;

/** All ground marks (telegraphs, shock rings, runes, scorch, blood) in one instanced draw. */
export class Decals {
  mesh: THREE.Mesh; list: Decal[] = []; /** The one mark nothing sweeps away: the ring at the hero's feet. If its place were given up, the next mark would take it and be dragged along. */ pinned: Decal | null = null;
  private g: THREE.InstancedBufferGeometry; private a: THREE.InstancedBufferAttribute[] = [];
  constructor(res: Disposer, shared: Shared) {
    const g = (this.g = res.add(new THREE.InstancedBufferGeometry())); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]);
    for (const [n, s] of [['iP', 4], ['iS', 4], ['iC', 4]] as const) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.a.push(b); }
    for (let i = 0; i < MAX; i++) this.list.push({ alive: false, x: 0, y: 0, z: 0, sx: 1, sz: 1, rot: 0, color: new THREE.Color(), kind: 0, t: 0, life: 1, alpha: 1, seed: 0, spin: 0, grow: 0, hold: false });
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { ...shared },
      vertexShader: `attribute vec4 iP,iS,iC; varying vec2 vU; varying vec4 vC; varying vec4 vD; varying vec2 vS; // iP xyz rot; iS sx sz kind seed; iC rgb packed(alpha + progress)
        void main(){ vU=position.xz; vC=vec4(iC.rgb,fract(iC.a)*1.0001); vD=vec4(iS.z,iS.w,floor(iC.a)/255.,0.); vS=iS.xy; vec2 q=position.xz*iS.xy; float c=cos(iP.w), s=sin(iP.w); vec3 w=vec3(iP.x+q.x*c+q.y*s,iP.y,iP.z-q.x*s+q.y*c); if(iS.z>10.5){ vec3 q3=iP.xyz-normalize(vec3(viewMatrix[0][2],0.,viewMatrix[2][2]))*iS.x*(1.-smoothstep(.06,.15,vD.z*.6))+vec3(0.,(position.z*.5+.5)*iS.y,0.); w=q3+normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]))*position.x*iS.x*max((viewMatrix*vec4(q3,1.)).z/(viewMatrix*vec4(iP.xyz,1.)).z,.05); } /* the one that stands up: behind whoever is in it as long as it is wide, and as wide in the picture at the top as at its foot */ gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime; varying vec2 vU; varying vec4 vC; varying vec4 vD; varying vec2 vS;
        float ln(float d,float w){ return w/(abs(d)+w*.6); }
        void main(){ float r=length(vU), a=atan(vU.y,vU.x), p=vD.z, al=vC.a, sd=vD.y; vec3 c=vC.rgb; float k=vD.x, add=1.; vec3 col=vec3(0.); float o=0.; float edge=smoothstep(1.,.93,r);
        if(k<.5){ vec2 q=vec2(cos(a),sin(a)); float n=texture2D(tNoise,q*.33+uTime*.21).r-.5, n2=texture2D(tNoise,q*1.1-uTime*.4).a-.5; float d=r-.80-n*.10-n2*.045; col=c*(pow(ln(d,.012),1.5)*.75+pow(ln(d-.06*n2,.004),1.2)*.5)*edge*smoothstep(.25,.6,r); }
        else if(k<1.5){ float n=texture2D(tNoise,vec2(a*.6,sd)).r-.5; float R=.92*p, sp=texture2D(tNoise,vec2(a*5.1,sd+p*.35)).a-.5, d=r-R-n*.05-sp*.085*(1.-p*.5); /* [ref] a spiked rim */ float tail=smoothstep(.34,.0,R-r)*step(r,R+.03); col=c*(pow(ln(d,.02),1.4)+tail*.35*(.5+texture2D(tNoise,vU*.5+sd).r))*edge; }
        else if(k<2.5){ float d=r-.95; col=c*(pow(ln(d,.012),1.3)*.8+step(r,.95)*(.10+.42*smoothstep(p-.10,p,r)*step(r,p*.95)))*smoothstep(1.02,.97,r); o=step(r,.95)*.22; }
        else if(k<3.5){ float n=texture2D(tNoise,vU*.28+sd).r, cr=texture2D(tNoise,vU*.34+sd*2.).g; float m=smoothstep(1.,.25,r+(n-.5)*.9); o=m*.72; col=c*smoothstep(.80,.96,cr)*m*pow(max(1.-p,0.),2.)*3.; }
        else if(k<4.5){ float x=0.; x+=pow(ln(r-.93,.008),1.4)+pow(ln(r-.80,.005),1.3)+pow(ln(r-.46,.006),1.3); float t1=fract((a+uTime*.5)*24./6.2832), t2=fract((a-uTime*.8)*8./6.2832); x+=step(.80,r)*step(r,.93)*step(.62,t1)*step(texture2D(tNoise,vec2(floor((a+uTime*.5)*24./6.2832)*.137,sd)).r,.55)*.7; x+=step(.50,r)*step(r,.74)*smoothstep(.09,.05,abs(t2-.5))*.8; float sq=max(abs(vU.x*cos(uTime*.6)-vU.y*sin(uTime*.6)),abs(vU.x*sin(uTime*.6)+vU.y*cos(uTime*.6))); x+=pow(ln(sq-.52,.005),1.3)*.6; float rev=smoothstep(0.,.18,p*1.3-fract((a+3.1416)/6.2832)*.4); col=c*x*edge*rev*.55; o=smoothstep(1.,.5,r)*.20; }
        else if(k<5.5){ float n=texture2D(tNoise,vU*.30+sd).r, n2=texture2D(tNoise,vU*.9+sd).a; float m=smoothstep(.40,.33,r*.52+(n-.5)*1.15+(n2-.5)*.42)*smoothstep(1.,.8,r); o=m*(.55+.4*n2); col=c*o*(.6+.8*n2); add=0.; }
        else if(k<6.5){ float z=vU.y*.5+.5, n=texture2D(tNoise,vec2(vU.x*.16+sd,z*.55-uTime*.05)).r, h=texture2D(tNoise,vec2(vU.x*.62+sd*3.,z*.07)).a, x=abs(vU.x)+(n-.5)*.16; /* drawn with a dry brush */ float ends=smoothstep(0.,.05,z)*smoothstep(1.,.90,z); col=c*(smoothstep(.80,.93,x)*(.55+.7*h)+.07+(.18+.75*smoothstep(.30,.72,h))*step(z,p)*(.35+.65*smoothstep(p-.45,p,z)))*smoothstep(1.02,.95,x)*ends; o=.16*ends*smoothstep(1.02,.9,x); }
        else if(k<7.5){ float n=texture2D(tNoise,vU*.22+uTime*.05+sd).r; col=c*pow(max(1.-r,0.),1.6)*(.45+n); o=pow(max(1.-r,0.),1.4)*.25; }
        else if(k>10.5){ // [ref c3yhmKDMYcw 75.15 and 75.28 s] a column of light with a hard edge, widest as it lands; an eighth of a second later it is a hair, and that stands a while longer
          float T=p*.6, x=abs(vU.x), y=vU.y*.5+.5, w=.86*mix(.5,1.,smoothstep(0.,.025,T))*mix(1.,.006,smoothstep(.06,.15,T)), s=min(.012,w), g=(1.-smoothstep(.2,.6,T))*smoothstep(1.,.86,y)*smoothstep(0.,.035,y), b=smoothstep(w+s,w-s,x); col=(vec3(.98,.95,.88)*b*mix(.55,1.,smoothstep(0.,.08,w-x))+c*exp(-max(x-w,0.)*16.)*.26*w*(1.-b)*smoothstep(1.,.9,x))*g; o=b*g*.95; }
        else if(k>9.5){ // the same light lying on the ground, over the foot of the column: flat and pale, and browner toward its soft rim
          float T=p*.45, q=r/mix(.62,1.,1.-exp(-T*45.)), g=exp(-max(T-.07,0.)*26.), b=smoothstep(.97,.76,q); col=mix(vec3(.96,.93,.84),vec3(.48,.35,.20),smoothstep(.42,.86,q))*b*g; o=b*g; }
        else if(k>8.5){ // [ref 51.6 s] smoke and light lying on the ground in a fan of rays, longest toward the lens
          vec2 q=vU/max(r,1e-3); float n=texture2D(tNoise,q*.42+sd).r, m=texture2D(tNoise,q*1.15+sd*3.+uTime*.012).a, w=texture2D(tNoise,vU*.55-q*uTime*.05).r; float L=.30+.42*n+.62*pow(m,2.5)+.10*q.y; float x=smoothstep(L,L*.12,r)*(.30+1.5*pow(m,2.))*(.55+.8*w)+exp(-r*r*26.)*.9; col=c*x*edge; }
        else { float n=texture2D(tNoise,vec2(a*.8,r*.4-uTime*.3)+sd).r; col=c*(pow(ln(r-.9,.012),1.4)+smoothstep(.55,.9,r)*step(r,.9)*n*.5)*edge; }
        gl_FragColor=vec4(col*al,o*al); }`,
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'decals';
  }
  add(kind: DecalKind, x: number, z: number, size: number, color: THREE.Color, life: number, o: { alpha?: number; rot?: number; sz?: number; spin?: number; grow?: number; hold?: boolean; y?: number } = {}): Decal {
    let d = this.list.find((q) => !q.alive); if (!d) d = this.list.filter((q) => !q.hold).sort((a, b) => b.t / b.life - a.t / a.life)[0]!;
    d.alive = true; d.kind = KIND[kind]; d.x = x; d.z = z; d.y = o.y ?? 0.1 + rng.next() * 0.02; d.sx = size; d.sz = o.sz ?? size; d.color.copy(color); d.life = life; d.t = 0; d.alpha = o.alpha ?? 1; d.rot = o.rot ?? rng.range(0, 6.28); d.seed = rng.next(); d.spin = o.spin ?? 0; d.grow = o.grow ?? 0; d.hold = o.hold ?? false; return d;
  }
  update(dt: number) {
    let n = 0; const P = this.a[0]!.array as Float32Array, S = this.a[1]!.array as Float32Array, C = this.a[2]!.array as Float32Array;
    for (const d of this.list) {
      if (!d.alive) continue; if (!d.hold) { d.t += dt; if (d.t >= d.life) { d.alive = false; continue; } } d.rot += d.spin * dt;
      const p = Math.min(1, d.t / d.life), k = d.kind; let al = d.alpha;
      if (k === 1) al *= 1 - p; else if (k === 3 || k === 5) al *= 1 - Math.pow(p, 3); else if (k === 4 || k === 7 || k === 8) al *= Math.min(1, p * 8) * (1 - Math.pow(p, 4)); else if (k === 2 || k === 6) al *= Math.min(1, p * 10);
      const prog = k === 1 ? 1 - Math.pow(1 - p, 2.4) : p, g = 1 + d.grow * p, i = n * 4;
      P[i] = d.x; P[i + 1] = d.y; P[i + 2] = d.z; P[i + 3] = d.rot; S[i] = d.sx * g; S[i + 1] = d.sz * g; S[i + 2] = k; S[i + 3] = d.seed; C[i] = d.color.r; C[i + 1] = d.color.g; C[i + 2] = d.color.b; C[i + 3] = Math.floor(prog * 255) + Math.min(0.998, Math.max(0, al)); n++;
    }
    this.g.instanceCount = n; this.mesh.visible = n > 0; for (const b of this.a) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
  }
  clear(keepHeld = false) { for (const d of this.list) if (d !== this.pinned && !(keepHeld && d.hold)) { d.alive = false; d.hold = false; } }
}
