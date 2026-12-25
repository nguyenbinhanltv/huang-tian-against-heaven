import * as THREE from 'three';
import type { Disposer } from '../util';

/** Steps along the body and across it. */
const N = 60, M = 4;

/** [ref X-ExsgwHKQ8 147 s] Torn strands of pale smoke wound round each other, gold where they fray, red and dim where they end. One ribbon laid along wherever its head has been, always with its face to the lens. */
export class Blaze {
  mesh: THREE.Mesh; private at = new Float32Array((N + 1) * (M + 1) * 3); private way = new Float32Array((N + 1) * (M + 1) * 3); private lists: THREE.BufferAttribute[]; private P = new THREE.Vector3(); private T = new THREE.Vector3(); private Q = new THREE.Vector3();
  private u = { uT: { value: 0 }, uLong: { value: 1 }, uGone: { value: 0 }, tNoise: { value: null as THREE.Texture | null } };
  constructor(res: Disposer, noise: THREE.Texture) {
    this.u.tNoise.value = noise; const su: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { su.push(i / N, (j / M) * 2 - 1); if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = res.add(new THREE.BufferGeometry()); this.lists = [this.at, this.way].map((a) => new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('position', this.lists[0]!); g.setAttribute('aWay', this.lists[1]!); g.setAttribute('aU', new THREE.Float32BufferAttribute(su, 2)); g.setIndex(idx);
    const m = res.add(new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // the smoke covers, the gold only adds light
      vertexShader: `attribute vec3 aWay; attribute vec2 aU; uniform float uT,uLong; uniform sampler2D tNoise; varying vec3 vU;
        void main(){ float s=aU.x; vec3 p=position, x=normalize(cross(aWay,cameraPosition-p)+vec3(1e-4,0.,0.)); float n=texture2D(tNoise,vec2(s*uLong*.06-uT*.35,.37)).r-.5; float w=1.02*(.10+.90*smoothstep(0.,.26,s))*(1.-.35*s); p+=x*(aU.y*w+n*s*.55)+vec3(0.,s*s*.35,0.); vU=vec3(s*uLong,aU.y,s); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uT,uGone; varying vec3 vU;
        void main(){ float u=vU.x, y=vU.y, s=vU.z; // metres from the head, across, share of the length
          float a=texture2D(tNoise,vec2(u*.045-uT*.42,y*.52+.21)).r, b=texture2D(tNoise,vec2(u*.11-uT*.9,y*1.5+.63)).g, c=texture2D(tNoise,vec2(u*.30-uT*1.7,y*3.6+.17)).b, rag=(a-.5)*1.7+(b-.5)*1.5+(c-.5)*.7, open=smoothstep(.0,.40,s); // long fibres: slow along it, quick across
          float body=0., fray=0., pale=0.; for(int k=0;k<3;k++){ float f=float(k), mid=sin(u*.72+f*2.09-uT*4.6)*.64*open, d=abs(y-mid)/mix(.55,.12+.045*f,open)+rag*mix(.5,1.35,open), t=smoothstep(1.05,.55,d); body=max(body,t); fray=max(fray,smoothstep(.62,.98,d)*smoothstep(1.22,1.0,d)); pale=max(pale,t*(k==1?1.:.5)); }
          float end=smoothstep(.66,1.,s), side=1.-smoothstep(.82,1.,abs(y)), left=uGone>0.?smoothstep(uGone*1.5-.4,uGone*1.5,b*.6+c*.4+.02):1., k=left*side*(1.-smoothstep(.90,1.,s));
          float lit=pale*(.35+.65*smoothstep(.34,.58,b)); vec3 col=mix(vec3(.060,.048,.050),mix(vec3(.19,.170,.19),vec3(.54,.49,.51),smoothstep(.40,.62,c*.6+b*.4)),lit); col=mix(col,vec3(.16,.030,.018),end*.8);
          vec3 gold=mix(vec3(.95,.50,.17),vec3(.85,.13,.035),smoothstep(.45,.95,s)); vec3 add=gold*fray*(.14+1.35*smoothstep(.50,.72,c*.55+b*.5))*(1.-.4*end);
          float cover=body*(.50+.40*lit)*(1.-.45*end)*k; if(cover+add.r*k<.004) discard; gl_FragColor=vec4(col*cover+add*k,cover); }` }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 19; this.mesh.name = 'blaze'; this.mesh.visible = false;
  }
  /** `trail`: where its head has been, the newest first, `n` of them; `long`: how many metres of that it covers; `gone` 0 to 1: how much of it has burnt away. */
  show(trail: readonly THREE.Vector3[], n: number, long: number, gone: number, dt: number) {
    if (n < 2) return; const { P, T, Q, at, way } = this; let i = 0, had = 0, step = trail[0]!.distanceTo(trail[1]!); // walk back along it in equal steps
    for (let k = 0; k <= N; k++) {
      const want = (k / N) * long; while (had + step < want && i < n - 2) { had += step; i++; step = trail[i]!.distanceTo(trail[i + 1]!); } const a = trail[i]!, b = trail[i + 1]!; P.lerpVectors(a, b, step > 1e-5 ? Math.min(1, (want - had) / step) : 0); Q.copy(trail[Math.max(0, i - 1)]!); T.copy(trail[Math.min(n - 1, i + 2)]!).sub(Q); if (T.lengthSq() < 1e-8) T.set(0, 1, 0);
      for (let j = 0; j <= M; j++) { const o = (k * (M + 1) + j) * 3; at[o] = P.x; at[o + 1] = P.y; at[o + 2] = P.z; way[o] = T.x; way[o + 1] = T.y; way[o + 2] = T.z; }
    }
    for (const l of this.lists) l.needsUpdate = true; this.u.uT.value += dt; this.u.uLong.value = long; this.u.uGone.value = gone; this.mesh.visible = true;
  }
  clear() { this.mesh.visible = false; this.u.uT.value = 0; }
}
