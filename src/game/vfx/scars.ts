import * as THREE from 'three';
import { GOUGE, GROOVE, STROKE, TORN, WEB } from '../tuning';
import { Rng, TAU, type Disposer } from '../util';
import type { Shared } from '../world/surface';

const MAX = 32, SEG = 60;
/** Seconds a blade takes to pass over the ground, during which its mark goes along with whoever swings it. */
export const PASS = 0.1;
/** What a blow writes into the ground. `gouge`: a foe's wide cut, red hot, then ink under ash. `stroke`: the hero's own, ink from the start. `torn`: the great blade's. `groove`: a molten line that will erupt. `web`: the cracks round a slam. `chain`: the ring of links a burst throws down. */
export type ScarKind = 'gouge' | 'stroke' | 'groove' | 'web' | 'chain' | 'torn';
const KIND: Record<ScarKind, number> = { gouge: 0, stroke: 1, groove: 2, web: 3, chain: 4, torn: 5 };
const LIFE: Record<ScarKind, number> = { gouge: GOUGE.gone, stroke: STROKE.gone, groove: GROOVE.glow, web: WEB.gone, chain: GROOVE.ring, torn: TORN.gone };
/** Half the width of the strip a line is drawn on, in metres. */
const HALF = { gouge: 0.46, stroke: 0.44, groove: 0.26, torn: 0.5 };
export interface Scar { /** Changes with every use, so that a holder can tell whether the scar is still its own. */ id: number; on: boolean; kind: number; src: THREE.Vector3 | null; x: number; z: number; yaw: number; r: number; half: number; span: number; seed: number; force: number; t: number; life: number }
const f = (x: number) => x.toFixed(3);

/** Marks cut into the ground, all in one instanced draw: arcs lying flat, and discs, which are arcs that go all the way round and reach the middle. */
export class Scars {
  mesh: THREE.Mesh; count = 0; private g: THREE.InstancedBufferGeometry; private a: THREE.InstancedBufferAttribute[] = []; private P = new Float32Array(MAX * 4); private S = new Float32Array(MAX * 4); private T = new Float32Array(MAX * 4); private dice = new Rng(71); private uses = 0;
  private s: Scar[] = Array.from({ length: MAX }, () => ({ id: 0, on: false, kind: 0, src: null, x: 0, z: 0, yaw: 0, r: 1, half: 1, span: 1, seed: 0, force: 1, t: 0, life: 1 }));
  constructor(res: Disposer, shared: Shared) {
    const g = (this.g = res.add(new THREE.InstancedBufferGeometry())), pos: number[] = [], idx: number[] = [];
    for (let i = 0; i <= SEG; i++) { pos.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.instanceCount = 0;
    for (const [n, v] of [['iP', this.P], ['iS', this.S], ['iT', this.T]] as const) { const b = new THREE.InstancedBufferAttribute(v, 4); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.a.push(b); }
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, uniforms: { tNoise: shared.tNoise!, uTime: shared.uTime! },
      vertexShader: `attribute vec4 iP,iS,iT; varying vec2 vU,vQ; varying vec4 vK; varying float vF; // iP x z yaw kind; iS radius half span force; iT age seed
        void main(){ float a=(position.x-.5)*iS.z, r=iS.x+position.y*iS.y; vU=vec2(position.x,position.y*iS.y); vK=vec4(iP.w,iT.xy,abs(iS.z)*iS.x); vF=iS.w; vec2 q=vec2(sin(a),cos(a))*r; vQ=q/(iS.x+iS.y); float c=cos(iP.z), s=sin(iP.z);
        gl_Position=projectionMatrix*viewMatrix*vec4(iP.x+q.x*c+q.y*s,.1,iP.y-q.x*s+q.y*c,1.); }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime; varying vec2 vU,vQ; varying vec4 vK; varying float vF;
        // Black, ember red, orange, gold, pale gold; worked back through the grade from the colours in the videos.
        vec3 heat(float h){ vec3 a=vec3(.75,.035,.008), b=vec3(1.9,.17,.025), c=vec3(2.3,.46,.075), d=vec3(2.6,1.15,.28); return h<.30?a*max(h,0.)/.30:h<.58?mix(a,b,(h-.30)/.28):h<.82?mix(b,c,(h-.58)/.24):mix(c,d,min((h-.82)/.18,1.)); }
        // One torn line. q runs from its thin end to where the blade jumped out, h is half its width there. Gives the line, and how much it lights the ground about it.
        vec2 tear(float s,float y,float q,float h,float z){ float tp=pow(clamp(q,0.,1.),.7)*smoothstep(1.,.95,q)*step(0.,q), n=texture2D(tNoise,vec2(s*.11+z,z*3.1)).r-.5, e=texture2D(tNoise,vec2(s*.55+z*5.,y*.8+z)).a-.5, v=texture2D(tNoise,vec2(s*.21+z*9.,.37)).g;
          float w=h*tp*(1.+1.1*e+.9*smoothstep(.72,.95,v)), d=abs(y-n*.16); return vec2(smoothstep(w+.012,w-.012,d)*step(.004,w),tp*exp(-max(d-w,0.)*11.)); }
        float rnd(float a,float b){ return fract(sin(a*127.1+b*311.7+vK.z*43.)*43758.5453); }
        // Cracked ground: how far p is from the nearest edge between two plates, which are nine to a round and crowd toward the middle. In radii.
        vec2 plate(vec2 c){ float a=mod(c.x,9.); return fract(sin(vec2(a*127.1+c.y*311.7,a*269.5+c.y*183.3)+vK.z*43.)*43758.5453)*.80+.10; }
        float crack(vec2 p){ float r=max(length(p),.03), d=9.; vec2 q=vec2((atan(p.y,p.x)/6.2832+.5)*9.,3.1*pow(r,.85)), m=vec2(r*.698,.38*pow(r,.15)), g=floor(q), f=q-g, o, v, b=vec2(0.), c=vec2(0.);
          for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ o=vec2(float(i),float(j)); v=(o+plate(g+o)-f)*m; if(dot(v,v)<d){ d=dot(v,v); b=v; c=o; } }
          d=9.; for(int j=-1;j<2;j++) for(int i=-1;i<2;i++){ o=c+vec2(float(i),float(j)); v=(o+plate(g+o)-f)*m; if(dot(v-b,v-b)>1e-5) d=min(d,dot(.5*(b+v),normalize(v-b))); } return d; }
        void main(){ float k=vK.x, t=vK.y, sd=vK.z, u=vU.x, y=vU.y, s=u*vK.w, o=0.; vec3 col=vec3(0.);
        if(k<.5){ // [ref c3yhmKDMYcw 25.3 to 28.2 s] two arcs where the blade bit, thickest where it jumped, each of them two or three grooves side by side
          float T=t-u*${f(PASS)}; if(T<0.) discard; float side=step(.5,u), z=sd+side*.37, gap=.20+.16*fract(z*7.31), q=(1.-abs(u-.5)*2.)/(1.-gap);
          vec2 a=tear(s,y,q,.062,z), b=tear(s,y+.19,(q-.34)/.64,.046,z+.21), c=tear(s,y-.15,(q-.55)/.27,.020,z+.43); float core=max(a.x,max(b.x,c.x)), lit=min(a.y+b.y*.8+c.y*.4,1.3), n=texture2D(tNoise,vec2(s*.26+sd*2.,y*.5+sd)).r-.5;
          float hot=1.-smoothstep(${f(GOUGE.hot - 0.14)},${f(GOUGE.cold + 0.16)},T+n*.34-core*.06), cold=(1.-hot)*(1.-smoothstep(${f(GOUGE.fade)},${f(GOUGE.gone)},T+n*.2)), ash=smoothstep(.10,.80,lit)*cold*(.42+.7*n);
          o=max(core*.90*cold,ash); col=heat(hot*(.70+.30*core))*core*(.35+.65*hot)*hot+vec3(.62,.040,.010)*lit*hot*hot*.42+vec3(.30,.010,.012)*exp(-y*y*26.)*smoothstep(1.,.55,abs(u-.5)*2.)*(.7+.9*n)*hot*hot+vec3(.070,.064,.066)*ash*(1.-core); }
        else if(k<1.5){ // [ref UeINBNgiOGY 25 s] the hero writes with a brush: three nested strokes, the middle one thickest, with two hot lines in them that cool from the tail
          float T=t-u*${f(PASS)}; if(T<0.) discard; float big=smoothstep(.4,.9,vF), br=pow(max(sin(3.1416*pow(max(u,0.),.72)),0.),.8), n=texture2D(tNoise,vec2(s*.11+sd,sd*3.1)).r-.5, e=texture2D(tNoise,vec2(s*.55+sd*5.,y*.8)).a-.5, dry=texture2D(tNoise,vec2(s*.05+sd,y*2.2+sd*3.)).a, yy=y-n*.12;
          vec3 w=vec3(.030+.050*big,.036*big,.042*big)*br*(1.+.9*e), d=abs(vec3(yy,yy+.19,yy-.16)), l=smoothstep(w+.014,w-.014,d)*step(.004,w); float ink=max(l.x,max(l.y,l.z))*mix(1.,smoothstep(.22,.50,dry),.6*smoothstep(.45,1.,u)), left=(1.-smoothstep(${f(STROKE.fade)},${f(STROKE.gone)},T+n*.1))*smoothstep(0.,.06,T);
          o=max(ink*.90,exp(-y*y*14.)*br*.46*big)*left; float q=(u-.26)/.38, live=step(0.,q)*step(q,1.)*smoothstep(0.,.10,q*.16+${f(STROKE.hot)}+n*.25-T)*big, line=max(smoothstep(.030,.006,abs(yy-.055+e*.03)),smoothstep(.026,.006,abs(yy+.075+e*.03))*.9)*smoothstep(0.,.2,q)*smoothstep(1.,.7,q);
          col=(heat(.40+.34*line)*line+vec3(.70,.045,.012)*exp(-yy*yy*90.)*.34*smoothstep(0.,.2,q)*smoothstep(1.,.7,q))*live; o=max(o,line*live*.5); }
        else if(k<2.5){ // [ref UeINBNgiOGY 2.9 to 5.9 s] a thin molten line with bright knots, even all along, until the tail goes out first
          float T=t-u*${f(GROOVE.cut)}; if(T<0.) discard; float n=texture2D(tNoise,vec2(s*.13+sd,sd*3.1)).r-.5, e=texture2D(tNoise,vec2(s*.62+sd*5.,y*.8+sd)).a-.5, v=texture2D(tNoise,vec2(s*.24+sd*9.,.37)).g, ends=smoothstep(0.,.06,u)*smoothstep(1.,.92,u), w=.036*ends*(1.+1.*e+1.5*smoothstep(.70,.93,v)), d=abs(y-n*.13);
          float die=smoothstep(u*${f(GROOVE.die * 0.7)},u*${f(GROOVE.die * 0.7)}+${f(GROOVE.die * 0.3)},t-${f(GROOVE.glow - GROOVE.die)}), dim=smoothstep(${f(GROOVE.glow - 0.36)},${f(GROOVE.glow - 0.10)},t), on=(1.-die)*(1.-.45*dim)*(.92+.08*sin(uTime*11.+s*2.7)), core=smoothstep(w+.012,w-.010,d)*step(.004,w), deep=smoothstep(w,w*.15,d);
          col=(mix(vec3(1.9,.10,.012),mix(vec3(2.5,.62,.15),vec3(1.5,.10,.02),dim),deep)*core+vec3(.75,.035,.008)*(exp(-max(d-w,0.)*15.)*.42+exp(-max(d-w,0.)*55.)*.7)*ends)*on+vec3(2.4,1.2,.4)*exp(-T*T*700.)*exp(-d*d*260.); o=max(core*.85,exp(-d*d*90.)*.40*ends)*(1.-die); }
        else if(k<3.5){ // [ref c3yhmKDMYcw 28.1 to 29.6 s] the ground broken into plates inside a double rim, crowded in the middle
          float w1=texture2D(tNoise,vQ*.42+sd).r-.5, w2=texture2D(tNoise,vQ*.42+sd+.37).r-.5; vec2 e=texture2D(tNoise,vQ*1.3+sd).ra-.5; float rr=length(vQ+vec2(w1,w2)*.15+e*.012), r=length(vQ); if(rr>min(t*17.,1.)) discard;
          float g=texture2D(tNoise,vQ*.7+sd+.6).r, lw=${f(0.023)}/vF*1.45*(.55+1.1*g), in1=step(rr,.95), L=smoothstep(lw*1.25,lw*.35,crack(vQ*.96+vec2(w1,w2)*.20+e*.05))*in1*mix(1.,smoothstep(.30,.42,g),smoothstep(.45,.75,r));
          L=max(L,smoothstep(lw*1.2,lw*.35,abs(rr-.955))*smoothstep(.24,.36,g)); L=max(L,smoothstep(lw*.9,lw*.25,abs(rr-.868-e.y*.04))*smoothstep(.28,.40,texture2D(tNoise,vQ*.5+sd+.15).r)); L=max(L,smoothstep(.78,.92,texture2D(tNoise,vQ*.8+sd).g)*smoothstep(.55,.15,r)*.85);
          float hot=1.-smoothstep(${f(WEB.hot - 0.05)},${f(WEB.cold + 0.03)},t+w1*.12), left=1.-smoothstep(${f(WEB.gone - 0.4)},${f(WEB.gone)},t+w2*.25), flake=smoothstep(.53,.64,texture2D(tNoise,vQ*.85+sd+.2).r)*in1*hot*hot;
          col=mix(vec3(1.3,.06,.03),vec3(2.2,.75,.38),L*L*(.35+.65*smoothstep(.35,.60,texture2D(tNoise,vQ*1.1+sd+.8).r)))*L*hot+vec3(.62,.030,.020)*flake*(.35+.9*(e.y+.5)); o=max(L*.88*(1.-hot),max(flake*.55,.34*exp(-r*r*4.)*in1))*left; }
        else if(k>4.5){ // [ref 129.0 to 130.0 s] scorched fibres wound like a rope, dust drifting off outside, and a few red splinters that stay
          float T=t-u*${f(PASS)}; if(T<0.) discard; float n=texture2D(tNoise,vec2(s*.09+sd,sd*3.1)).r-.5, ends=smoothstep(0.,.10,u)*smoothstep(1.,.88,u);
          float puff=smoothstep(-.1,.8,sin(u*9.4+sd*6.283))*exp(-pow(abs(y-.10-T*.14)*4.2,2.))*(.35+1.2*texture2D(tNoise,vec2(s*.28+sd,y*.8-T*.2)).r)*ends*smoothstep(0.,.10,T)*(1.-smoothstep(${f(TORN.dust * 0.35)},${f(TORN.dust)},T))*.46; col=vec3(.40,.37,.34)*puff; o=puff;
          for(int i=0;i<8;i++){ float j=float(i), r0=rnd(j,1.), q=s/(.38+.46*r0)+r0*7., id=floor(q), h=rnd(id,j), h2=rnd(id,j+20.), fr=fract(q), m=fr-.5, w=.0125*(.45+.9*h2)*sin(3.1416*fr)*ends*step(.26,h), d=abs(y+.17-j*.045-n*.26-m*((mod(j,2.)-.5)*.24+(h-.6)*.16)-m*m*(h2-.5)*.22), l=smoothstep(w+.008,w-.004,d)*step(.002,w)*(1.-smoothstep(${f(TORN.rope * 0.45)}+.14*h,${f(TORN.rope * 0.65)}+.14*h,T));
            vec3 c=mix(vec3(.050,.022,.013),mix(vec3(.30,.095,.040),vec3(1.0,.62,.36),step(.84,h2)),step(.50,h2)); col=mix(col,mix(c,vec3(1.35,.62,.24)*(.15+.85*h2),1.-smoothstep(.0,.13,T)),l); o=max(o,l*.92); }
          float q=s/1.25+sd*5., id=floor(q), h=rnd(id,41.), h2=rnd(id,43.), x=(fract(q)-.5-(h-.5)*.4)*1.25/(.15+.17*h2), w=.021*sqrt(max(1.-x*x,0.)), d=abs(y-(h2-.5)*.56-x*(h-.5)*.09), l=smoothstep(w+.010,w-.008,d)*step(.004,w), live=ends*(1.-smoothstep(${f(TORN.gone * 0.72)}+.10*h,${f(TORN.gone * 0.9)}+.10*h,T))*step(.22,h);
          col=mix(col,mix(vec3(1.5,.10,.03),vec3(2.1,.52,.20),smoothstep(w,0.,d)),l*live)+vec3(.62,.035,.012)*exp(-d*d*150.)*smoothstep(1.25,.4,abs(x))*live*.30; o=max(o,l*live*.8); }
        else { // [ref UeINBNgiOGY 4.6 s] fourteen pale links laid round in a ring
          float p=t/${f(GROOVE.ring)}, r=length(vQ), a=u*6.2832, e=texture2D(tNoise,vQ*1.4+sd).a-.5, n=texture2D(tNoise,vQ*.5+sd).r-.5, R=(.74+.12*(1.-pow(1.-min(p*4.,1.),2.)))*(1.+n*.10), j=texture2D(tNoise,vQ*.9+sd+.31).r-.5, A=.058*(1.+1.9*j), z=a*7.+sd*6.+j*2.6, w=.0085*(1.+2.8*e+1.5*pow(abs(cos(z)),3.));
          float l=max(smoothstep(w+.010,w-.006,abs(r-R-A*sin(z))),smoothstep(w+.010,w-.006,abs(r-R+A*sin(z)))*.8); col=(vec3(1.10,.46,.30)*l*(.40+1.1*(e+.5))*(.75+.6*pow(abs(cos(z)),3.))+vec3(.30,.10,.05)*exp(-(r-R)*(r-R)*80.)*.16)*pow(max(1.-p,0.),1.1); o=l*.35*(1.-p); }
        if(o+col.r<.004) discard; gl_FragColor=vec4(col,clamp(o,0.,1.)); }`,
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; this.mesh.name = 'scars';
  }
  private put(kind: ScarKind, at: THREE.Vector3, yaw: number, r: number, half: number, span: number, force: number) {
    const s = this.s.find((q) => !q.on) ?? this.s.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); s.id = ++this.uses; s.on = true; s.kind = KIND[kind]; s.src = null; s.x = at.x; s.z = at.z; s.yaw = yaw; s.r = r; s.half = half; s.span = span; s.seed = this.dice.next(); s.force = force; s.t = 0; s.life = LIFE[kind]; return s;
  }
  /** An arc round `at`, which is followed while the blade passes. A negative span runs from right to left. */
  arc(kind: keyof typeof HALF, at: THREE.Vector3, yaw: number, r: number, span: number, force = 1) { const s = this.put(kind, at, yaw, r, HALF[kind], span, force); s.src = at; return s; }
  disc(kind: 'web' | 'chain', at: THREE.Vector3, r: number) { return this.put(kind, at, this.dice.next() * TAU, r / 2, r / 2, TAU, r); }
  /** Let a molten groove die now. */
  quench(s: Scar, id: number) { if (s.on && s.id === id) s.t = Math.max(s.t, GROOVE.glow - GROOVE.die); }
  update(dt: number) {
    let n = 0; const { P, S, T } = this;
    for (const s of this.s) {
      if (!s.on) continue; if (s.src && s.t > PASS) s.src = null; if (s.src) { s.x = s.src.x; s.z = s.src.z; } s.t += dt; if (s.t >= s.life) { s.on = false; s.src = null; continue; }
      const i = n * 4; P[i] = s.x; P[i + 1] = s.z; P[i + 2] = s.yaw; P[i + 3] = s.kind; S[i] = s.r; S[i + 1] = s.half; S[i + 2] = s.span; S[i + 3] = s.force; T[i] = s.t; T[i + 1] = s.seed; n++;
    }
    this.count = n; this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of this.a) { b.clearUpdateRanges(); b.addUpdateRange(0, n * 4); b.needsUpdate = true; }
  }
  clear() { for (const s of this.s) { s.on = false; s.src = null; } this.count = 0; this.dice.seed(71); this.g.instanceCount = 0; }
}
