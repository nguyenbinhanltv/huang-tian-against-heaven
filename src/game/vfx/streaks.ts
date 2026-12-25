import * as THREE from 'three';
import type { Disposer } from '../util';

const MAX = 48;
/** Screen-facing light shapes: the trailer's white-violet lens cut, star flashes and light columns. */
export class Streaks {
  mesh: THREE.Mesh; private g: THREE.InstancedBufferGeometry; private a: THREE.InstancedBufferAttribute[] = [];
  private s = Array.from({ length: MAX }, () => ({ on: false, p: new THREE.Vector3(), ang: 0, len: 1, wid: 1, col: new THREE.Color(), t: 0, life: 1, kind: 0, up: 0 }));
  constructor(res: Disposer) {
    const g = (this.g = res.add(new THREE.InstancedBufferGeometry())); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (const [n, s] of [['iP', 4], ['iS', 4], ['iC', 3]] as const) { const b = new THREE.InstancedBufferAttribute(new Float32Array(MAX * s), s); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, b); this.a.push(b); }
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 iP,iS; attribute vec3 iC; varying vec2 vU; varying vec3 vC,vK; // iP pos, angle; iS len wid t kind
        void main(){ vU=position.xy; vC=iC; vK=vec3(iS.zw,iP.w); vec4 c;
        if((iS.w>1.5&&iS.w<2.5)||(iS.w>7.5&&iS.w<8.5)){ vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); vec3 w=iP.xyz+r*position.x*iS.y+vec3(0.,(position.y*.5+.5)*iS.x,0.); c=viewMatrix*vec4(w,1.); }
        else { c=viewMatrix*vec4(iP.xyz,1.); vec2 q=position.xy*iS.xy; float k=iS.w>5.5?1.:cos(iP.w), s=iS.w>5.5?0.:sin(iP.w); c.xy+=vec2(q.x*k-q.y*s,q.x*s+q.y*k); } gl_Position=projectionMatrix*c; }`,
      fragmentShader: `varying vec2 vU; varying vec3 vC,vK; void main(){ float t=vK.x; vec3 c;
        if(vK.y<.5){ float x=abs(vU.x), env=pow(max(1.-x,0.),1.35); float w=.17*env*(1.-t*.75); float y=abs(vU.y); float core=smoothstep(w,w*.15,y)*step(x,1.); float halo=exp(-y*y*26.)*pow(max(1.-x,0.),2.2)*.45; float g=pow(1.-t,1.4); c=(vec3(1.35)*core*1.7+vC*halo*1.8+vC*core*.6)*g; }
        else if(vK.y<1.5){ float r=length(vU); float s=pow(max(1.-abs(vU.x),0.),3.)*exp(-abs(vU.y)*34.)+pow(max(1.-abs(vU.y),0.),3.)*exp(-abs(vU.x)*34.); vec2 q=vec2(vU.x+vU.y,vU.x-vU.y)*.7071; s+=.5*(pow(max(1.-abs(q.x)*1.7,0.),3.)*exp(-abs(q.y)*40.)+pow(max(1.-abs(q.y)*1.7,0.),3.)*exp(-abs(q.x)*40.)); c=(vC*(s*2.2+pow(max(1.-r,0.),5.)*1.1)+vec3(1.)*pow(max(1.-r*2.4,0.),3.)*1.6)*pow(1.-t,1.3); }
        else if(vK.y<2.5){ float x=abs(vU.x), y=vU.y*.5+.5; c=vC*exp(-x*x*9.)*smoothstep(1.,.75,x)*pow(1.-y,.8)*pow(1.-t,1.5)*.8; }
        else if(vK.y<3.5){ float r=length(vU); c=vC*pow(max(1.-r,0.),2.6)*pow(1.-t,1.2); }
        else if(vK.y>8.5){ // [ref X-ExsgwHKQ8 190.6 s] where lightning meets the ground: a white heart in a dome of pale light, combed by rays as fine as hair, its rim broken
          float r=length(vU), a=atan(vU.y,vU.x), z=vK.z*4., R=.60+.32*(1.-pow(1.-t,3.)), ray=.5+.5*sin(a*61.+z*7.)*sin(a*37.-z*3.), lump=sin(a*3.+z)*.045+sin(a*7.-z*2.)*.03+sin(a*13.+z*5.)*.02, e=r/(R+lump);
          float body=smoothstep(1.,.66,e)*(.34+.30*exp(-e*e*3.4)), comb=mix(1.,.45+.95*ray,smoothstep(.12,.55,e)), rim=smoothstep(.70,.86,e)*smoothstep(1.02,.90,e)*(.35+.65*ray); c=vC*(body*comb+rim*.16+pow(max(1.-r,0.),3.)*.28)*pow(1.-t,1.15)*1.25+vec3(1.2,1.22,1.4)*pow(max(1.-r*(2.7+t*2.4),0.),1.8)*(.7+.5*ray)*pow(1.-t,1.5)*1.25; }
        else if(vK.y>7.5){ // [ref UeINBNgiOGY 4.6 to 5.1 s] two ribbons of flame wound about each other, broad where they face the lens, inside a shaft of light twice as tall that outlasts them
          float x=vU.x, Y=clamp(vU.y*.5+.5,0.,1.), y=Y*1.8, hi=1.-pow(1.-min(t*3.4,1.),2.), lo=clamp(t*2.7-.55,0.,1.), q=clamp((y-lo*hi)/max(hi*(1.-lo),.02),0.,1.); c=vec3(0.);
          for(int i=0;i<2;i++){ float f=float(i), k=clamp(q*(1.+.35*f)-.12*f,0.,1.), th=y*(5.2+f)+vK.z+t*4.2+f*2.7, A=(.50-.10*f)*(1.-.45*min(y,1.)), w=(.022+(.150-.045*f)*abs(sin(th)))*pow(max(sin(3.1416*k),0.),.75), d=x-A*cos(th); c+=vC*smoothstep(w,w*.40,abs(d))*step(.004,w)*(.66+.34*sin(d*85.+y*9.+f*2.))*(.66+.34*sin(th)); }
          c*=1.-lo*.6; float wd=mix(.23,.022,pow(Y,.5)), foot=smoothstep(0.,.075,Y+.022-x*x*.22), rays=.72+.28*sin(x*41.+vK.z*3.)*sin(x*23.-vK.z); c+=vec3(1.15,.62,.42)*exp(-1.5*x*x/(wd*wd))*rays*pow(1.-Y,1.5)*foot*smoothstep(.02,.24,t)*pow(max(1.-t,0.),1.3)*1.35; }
        else if(vK.y>6.5){ // [ref 115.1 s] a ring of torn orange petals, thrown outward and thinning to embers
          float r=length(vU), a=atan(vU.y,vU.x), R=.30+.55*(1.-pow(1.-t,2.2)), q=0.; for(int i=0;i<3;i++){ float f=float(i), n=13.+f*8., x=a*n/6.2832+vK.z+f*.37, id=floor(x), h=fract(sin(id*12.9898+f*37.7+vK.z*9.)*43758.5453); float u=abs(fract(x)-.5)*2., rr=R*(.80+.34*h), l=.05+.09*fract(h*31.7); float dr=(r-rr)/l; q+=smoothstep(1.,.2,abs(dr))*smoothstep(.75*(1.-abs(dr)*.5),.1,u)*step(.18,h)*(.5+.5*h); }
          c=(vC*q*.62+vec3(1.1,.8,.45)*q*q*.12)*pow(1.-t,1.1)+vC*exp(-pow((r-R)*5.,2.))*.06*(1.-t)+vC*pow(max(1.-r*1.5,0.),3.)*.35*(1.-t); }
        else if(vK.y>5.5){ // [ref 105.05 s] the boss's tell: a shuttlecock of white rays off the blade, thrown outward as it dies
          float r=length(vU); vec2 q=vU; c=vec3(0.); for(int i=0;i<9;i++){ float f=float(i), h=fract(sin(f*12.9898+vK.z*78.233)*43758.5453), k=fract(h*57.31); float b=mix(.42,2.72,(f+h)/9.)+(i==8?3.3:0.); float l=(i==8?.35:.46+.54*k*k), s=dot(q,vec2(cos(b),sin(b))), o=abs(q.x*sin(b)-q.y*cos(b)); float w=(.004+.030*k)*pow(clamp(s/l,0.,1.),.7)+.005; float fe=.55+.45*sin(o*420.+s*30.);
          c+=vec3(1.25,1.18,1.2)*smoothstep(w,w*.25,o)*mix(1.,fe,smoothstep(.3,.9,s/l))*smoothstep(l,l*.6,s)*smoothstep(t*l*1.15-.10,t*l*1.15+.04,s)*(.5+k); }
          c=c*pow(1.-t,.7)+vec3(1.5,1.35,1.35)*pow(max(1.-r*3.4,0.),2.)*pow(1.-t,2.)*1.5+vC*pow(max(1.-r,0.),3.)*(1.-t)*.35; }
        else if(vK.y>4.5){ // [ref] the counter: a dark blade of air between two bright edges
          float x=abs(vU.x), env=pow(max(1.-x,0.),.8), y=abs(vU.y); float w=.085*env*(1.-t*.7); float e=exp(-pow((y-w)*70.,2.)); c=(vec3(1.2,1.25,1.5)*e*1.5+vC*exp(-y*y*60.)*.22*env)*smoothstep(0.,.12,env)*pow(1.-t,1.2); }
        else { // [ref] the parry's lightning crescent: a jagged hot arc with a softer ghost trailing outside it
          float r=length(vU), a=atan(vU.y,vU.x), T=floor(t*9.); float jag=(sin(a*17.+T*2.1)+sin(a*31.-T*3.7)*.6+sin(a*53.+T)*.35)*.011; float span=smoothstep(-1.5,-1.1,a)*smoothstep(1.55,.7,a);
          float w=.026*span*(1.-t*.6), d=abs(r-.66-jag); float gl=smoothstep(.0,.10,r-.70)*smoothstep(.17,.13,r-.70)+.35*smoothstep(.0,.04,r-.70)*smoothstep(.16,.05,r-.70); c=(vec3(1.35,1.25,.85)*smoothstep(w,w*.25,d)*1.05+vC*exp(-d*d*2600.)*.26+vec3(.16,.15,.08)*gl*smoothstep(-1.2,.3,-abs(a+.1)+.9))*span*pow(1.-t,1.1)*step(.001,w); }
        gl_FragColor=vec4(c,1.); }`,
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.mesh.name = 'streaks';
  }
  private put(kind: number, p: THREE.Vector3, ang: number, len: number, wid: number, c: THREE.Color, life: number) { const s = this.s.find((q) => !q.on) ?? this.s.reduce((a, b) => (a.t / a.life > b.t / b.life ? a : b)); s.on = true; s.kind = kind; s.p.copy(p); s.ang = ang; s.len = len; s.wid = wid; s.col.copy(c); s.t = 0; s.life = life; }
  cut(p: THREE.Vector3, ang: number, len: number, c: THREE.Color, life = 0.2) { this.put(0, p, ang, len, len * 0.42, c, life); }
  rail(p: THREE.Vector3, ang: number, len: number, c: THREE.Color, life = 0.3) { this.put(5, p, ang, len, len * 0.42, c, life); }
  star(p: THREE.Vector3, size: number, c: THREE.Color, life = 0.35) { this.put(1, p, 0, size, size, c, life); }
  glint(p: THREE.Vector3, size: number, c: THREE.Color, life = 0.15) { this.put(1, p, 0, size * 0.42, size, c, life); }
  column(p: THREE.Vector3, h: number, w: number, c: THREE.Color, life = 0.6) { this.put(2, p, 0, h, w, c, life); }
  glow(p: THREE.Vector3, size: number, c: THREE.Color, life = 0.3) { this.put(3, p, 0, size, size, c, life); }
  fan(p: THREE.Vector3, size: number, c: THREE.Color, life = 0.2) { this.put(6, p, Math.random() * 6, size, size, c, life); }
  line(p: THREE.Vector3, len: number, wid: number, c: THREE.Color, life = 0.5, ang = 0) { this.put(0, p, ang, len, wid, c, life); }
  petals(p: THREE.Vector3, size: number, c: THREE.Color, life = 0.5) { this.put(7, p, Math.random() * 6, size, size, c, life); }
  twist(p: THREE.Vector3, h: number, w: number, c: THREE.Color, life = 0.5) { this.put(8, p, Math.random() * 6, h, w, c, life); }
  dome(p: THREE.Vector3, r: number, c: THREE.Color, life = 0.45) { this.put(9, p, Math.random() * 6, r, r, c, life); }
  arc(p: THREE.Vector3, ang: number, size: number, c: THREE.Color, life = 0.3) { this.put(4, p, ang, size, size, c, life); }
  update(dt: number) {
    let n = 0; const P = this.a[0]!.array as Float32Array, S = this.a[1]!.array as Float32Array, C = this.a[2]!.array as Float32Array;
    for (const s of this.s) { if (!s.on) continue; s.t += dt; if (s.t >= s.life) { s.on = false; continue; } const t = s.t / s.life, k = s.kind === 0 || s.kind === 5 ? 0.55 + 0.45 * Math.min(1, t * 5) : 1; const o = n * 4, c = n++ * 3; P[o] = s.p.x; P[o + 1] = s.p.y; P[o + 2] = s.p.z; P[o + 3] = s.ang; S[o] = s.len * k; S[o + 1] = s.wid; S[o + 2] = t; S[o + 3] = s.kind; C[c] = s.col.r; C[c + 1] = s.col.g; C[c + 2] = s.col.b; }
    this.g.instanceCount = n; this.mesh.visible = n > 0; if (n) for (const b of this.a) { b.clearUpdateRanges(); b.addUpdateRange(0, n * b.itemSize); b.needsUpdate = true; }
  }
  clear() { for (const s of this.s) s.on = false; }
}
