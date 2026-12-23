import * as THREE from 'three';
import { Rng, TAU, type Disposer } from '../util';

const BURSTS = 2, EACH = 230, SEG = 6, LIFE = 0.55;

/** [ref 136.3 to 136.5 s] A fan of burning thorns: white-hot when it opens, orange a tenth of a second later, then red slivers sliding outward from a dark heart. */
export class Thorns {
  mesh: THREE.Mesh; private at = Array.from({ length: BURSTS }, () => new THREE.Vector4(0, 0, 0, 1)); private how = Array.from({ length: BURSTS }, () => new THREE.Vector4(1, 9, 0, 0)); private i = 0;
  constructor(res: Disposer) {
    const g = res.add(new THREE.InstancedBufferGeometry()), pos: number[] = [], idx: number[] = [], D: number[] = [], S: number[] = [], rnd = new Rng(61);
    for (let i = 0; i <= SEG; i++) { pos.push(i / SEG, -1, 0, i / SEG, 1, 0); if (i < SEG) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
    for (let b = 0; b < BURSTS; b++) for (let i = 0; i < EACH; i++) { const a = (i / EACH) * TAU * 21 + rnd.range(-0.1, 0.1), y = Math.pow(rnd.next(), 1.7) * 0.95 - 0.02, k = Math.sqrt(1 - y * y); D.push(Math.cos(a) * k, y, Math.sin(a) * k, Math.pow(rnd.range(0.12, 1), 0.62) * (rnd.next() < 0.15 ? 1.2 : 1)); S.push(rnd.range(0.028, 0.066), rnd.range(-1, 1), rnd.next(), b); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.setAttribute('iD', new THREE.InstancedBufferAttribute(new Float32Array(D), 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(S), 4)); g.instanceCount = BURSTS * EACH;
    const m = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uAt: { value: this.at }, uHow: { value: this.how } },
      vertexShader: `attribute vec4 iD,iS; uniform vec4 uAt[${BURSTS}],uHow[${BURSTS}]; varying vec4 vT; // iD way, length; iS width curl seed burst; uAt centre; uHow radius age
        void main(){ int b=int(iS.w+.5); vec4 A=b==0?uAt[0]:uAt[1], H=b==0?uHow[0]:uHow[1]; float t=H.y/${LIFE.toFixed(2)}, s=position.x, grow=1.-exp(-H.y*(20.+14.*iS.z)), leave=smoothstep(.05,.42,t+.10*(iS.z-.5));
        float L=H.x*iD.w, r1=L*grow*(1.+.22*t), r0=mix(.05*L,r1-H.x*(.09+.13*iS.z)*(1.-.5*t),leave); r0=min(r0,r1); float r=mix(r0,r1,s); vec3 up=vec3(0.,1.,0.), side=normalize(cross(iD.xyz,up)+1e-4); vec3 p=A.xyz+iD.xyz*r+side*iS.y*r*r/L*.16-up*r*r/L*.10*(1.-iD.y);
        vec3 q=p+iD.xyz*.05; vec4 c=viewMatrix*vec4(p,1.), e=viewMatrix*vec4(q,1.); vec2 d=normalize(e.xy-c.xy+1e-5); float w=iS.x*mix(L,H.x*.55,leave)*.42*pow(max(1.-s,0.),.8)*smoothstep(-.02,.16,s)*(1.-.5*t); c.xy+=vec2(-d.y,d.x)*w*position.y; vT=vec4(s,position.y,t,iS.z); gl_Position=t<1.?projectionMatrix*c:vec4(2.,2.,2.,1.); }`,
      fragmentShader: `varying vec4 vT; void main(){ float s=vT.x, t=vT.z, x=abs(vT.y); float hot=exp(-t*t*70.)*(1.-.35*s); vec3 c=mix(vec3(1.55,.27,.045),vec3(1.1,.075,.025),smoothstep(.2,.9,t+s*.2)); c=mix(c,vec3(2.2,1.45,.8),clamp(hot*1.4,0.,1.)); float a=smoothstep(1.,.35,x)*(.55+.45*smoothstep(.0,.25,s)); a*=pow(max(1.-t,0.),.9)*(.7+.5*vT.w); if(a<.004) discard; gl_FragColor=vec4(c*a,1.); }`,
    }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 24; this.mesh.visible = false; this.mesh.name = 'thorns';
  }
  burst(p: THREE.Vector3, r: number) { this.at[this.i]!.set(p.x, p.y, p.z, 1); this.how[this.i]!.set(r, 0, 0, 0); this.i = (this.i + 1) % BURSTS; this.mesh.visible = true; }
  /** Seconds since the last burst opened. */
  get age() { return this.how[(this.i + BURSTS - 1) % BURSTS]!.y; }
  update(dt: number) { let on = false; for (const h of this.how) { h.y += dt; on ||= h.y < LIFE; } this.mesh.visible = on; }
  clear() { for (const h of this.how) h.y = 9; this.mesh.visible = false; }
}
