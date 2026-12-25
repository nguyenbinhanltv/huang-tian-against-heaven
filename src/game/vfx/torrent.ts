import * as THREE from 'three';
import type { Disposer } from '../util';

/** Metres of ground the stream runs over, how high it hangs where it leaves the sky, and steps along it and across. */
export const COURSE = { near: 0.9, run: 15, low: 0.62, high: 14.5, bend: 0.22, along: 56, across: 8 } as const;
/** How far off, over the ground, and how high the stream is at `s`: 0 at the blade that leads it, 1 in the sky. The shader below goes by the same. */
export const course = (s: number, out: THREE.Vector2) => { const k = Math.max(0, (s - COURSE.bend) / (1 - COURSE.bend)); return out.set(COURSE.near + COURSE.run * s, COURSE.low + COURSE.high * k * k); };

/** [ref X-ExsgwHKQ8 144 s] A river of blue light that comes down out of the sky, broad and torn above, narrow and full of white splinters below. One ribbon that always turns its face to the lens. */
export class Torrent {
  mesh: THREE.Mesh; private u = { uT: { value: 0 }, uFoot: { value: new THREE.Vector3() }, uYaw: { value: 0 }, uLag: { value: 0 }, uCome: { value: 1 }, uGone: { value: 0 }, tNoise: { value: null as THREE.Texture | null } };
  constructor(res: Disposer, noise: THREE.Texture) {
    this.u.tNoise.value = noise; const { along: N, across: M } = COURSE, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { pos.push(i / N, (j / M) * 2 - 1, 0); if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = res.add(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = res.add(new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // the water covers, its splinters and its haze only add light
      vertexShader: `uniform vec3 uFoot; uniform float uYaw,uLag,uT; uniform sampler2D tNoise; varying vec2 vU; varying float vW;
        vec3 way(float s){ float k=max(0.,(s-${COURSE.bend})/${(1 - COURSE.bend).toFixed(2)}), a=uYaw-uLag*s*(1.+s), r=${COURSE.near}+${COURSE.run}.*s; return uFoot+vec3(sin(a)*r,${COURSE.low}+${COURSE.high}*k*k,cos(a)*r); }
        void main(){ float s=position.x, w=mix(.78,5.,pow(s,.7))*smoothstep(-.05,.09,s); vec3 p=way(s), t=normalize(way(s+.02)-way(s-.02)), x=normalize(cross(t,cameraPosition-p)); float n=texture2D(tNoise,vec2(s*.9+uT*.55,position.y*.13)).r-.5; p+=x*(position.y*w+n*w*.35)+vec3(0.,n*.5*s,0.); p.y=max(p.y,.05); vU=vec2(s,position.y); vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uT,uCome,uGone; varying vec2 vU; varying float vW;
        void main(){ float s=vU.x, y=vU.y*vW, u=s*${COURSE.run + 3}.; // metres across and along
          float a=texture2D(tNoise,vec2(u*.030+uT*.62,y*.085+.31)).r, b=texture2D(tNoise,vec2(u*.060+uT*1.7,y*.62+.07)).g, c=texture2D(tNoise,vec2(u*.170+uT*3.3,y*1.45+.53)).b, h=texture2D(tNoise,vec2(u*.017+uT*.21,y*.05+.77)).b;
          float e=abs(vU.y)*1.62+(a-.5)*.95+(h-.5)*.5, body=smoothstep(1.02,.70,e), edge=smoothstep(.45,.95,e)*body, haze=exp(-vU.y*vU.y*2.1)*(1.-smoothstep(.5,1.,abs(vU.y)));
          float vein=smoothstep(.40,.70,b*.70+a*.34), split=smoothstep(.66,.78,c*.62+b*.44+.15*(1.-s)*(1.-s)-.20*smoothstep(.62,.38,texture2D(tNoise,vec2(u*.022+uT*.85,y*.16+.45)).g)); vec3 col=mix(vec3(.003,.005,.22),vec3(.010,.055,.80),vein); col+=vec3(.02,.03,.24)*edge; col=mix(col,vec3(.62,.80,1.5),split*(.22+.70*(1.-s))*(.4+.6*body));
          float come=smoothstep(uCome-.02,uCome+.16,s+(a-.5)*.12), left=1.-smoothstep(uGone*1.5-.45,uGone*1.5,b*.7+c*.3+.02), k=come*(uGone>0.?1.-left:1.), top=1.-smoothstep(.80,1.,s);
          float cover=body*(.90-.25*edge)*k*top; vec3 add=(vec3(.050,.040,.30)*haze*(1.-body*.85)+vec3(.55,.72,1.5)*split*smoothstep(1.6,.9,e)*(1.-body)*.7)*k*top; gl_FragColor=vec4(col*cover+add,cover); if(cover+add.b<.004) discard; }` }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 19; this.mesh.name = 'torrent'; this.mesh.visible = false;
  }
  /** `foot`: where it ends, before the hero; `yaw`: which way it comes from; `lag`: how far its upper end trails behind the lower; `come` 1 to 0: how far it has come down; `gone` 0 to 1: how much of it has fallen to splinters. */
  show(foot: THREE.Vector3, yaw: number, lag: number, come: number, gone: number, dt: number) { const u = this.u; u.uT.value += dt; u.uFoot.value.copy(foot).setY(0); u.uYaw.value = yaw; u.uLag.value = lag; u.uCome.value = come; u.uGone.value = gone; this.mesh.visible = true; }
  clear() { this.mesh.visible = false; this.u.uT.value = 0; }
}
