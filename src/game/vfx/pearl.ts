import * as THREE from 'three';
import { WOUND } from '../tuning';
import type { Disposer } from '../util';

/** [ref UeINBNgiOGY 57.45 to 57.8 s, c3yhmKDMYcw 41.0 to 41.35 s] What a blow meets first. A pearl of hard qi closes round the body from its rim inward, stands milky for a quarter of a second, then flushes and wears through. */
export class Pearl {
  mesh: THREE.Mesh; private u = { uAt: { value: new THREE.Vector3() }, uT: { value: 9 }, uR: { value: WOUND.radius }, uSeed: { value: 0 }, tNoise: { value: null as THREE.Texture | null } }; private src: THREE.Vector3 | null = null;
  constructor(res: Disposer, noise: THREE.Texture) {
    this.u.tNoise.value = noise; const g = res.add(new THREE.PlaneGeometry(2, 2));
    const m = res.add(new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false,
      vertexShader: `uniform vec3 uAt; uniform float uR,uT; varying vec2 vU;
        void main(){ vU=position.xy*1.06; vec4 c=viewMatrix*vec4(uAt,1.); c.xy+=vU*uR*(.80+.20*smoothstep(0.,.07,uT)); gl_Position=projectionMatrix*c; vec4 n=projectionMatrix*vec4(c.xy,c.z+.95,1.); gl_Position.z=n.z/n.w*gl_Position.w; }`, // as if it stood in front of the body it covers
      fragmentShader: `uniform sampler2D tNoise; uniform float uT,uSeed; varying vec2 vU;
        void main(){ float r=length(vU); if(r>1.04) discard; vec2 q=vU-vec2(.04,.05); float a=atan(q.x,-q.y)-(uSeed-.5)*.7, n=texture2D(tNoise,vU*.33+uSeed).r, h=texture2D(tNoise,vec2(a*.42+uSeed*3.,r*.16)).r; // a: 0 straight down, up either side
        float up=smoothstep(.55,2.7,abs(a)), side=a<0. ? 1.-.42*smoothstep(0.,2.4,-a) : .42+.40*smoothstep(0.,1.3,a); // folded like a cone of paper: one side takes the light, the other lies in its own shade
        side=mix(.78,side,smoothstep(.0,.16,r)); vec3 c=mix(vec3(.13,.118,.09),vec3(.74,.66,.49),pow(clamp(side*(1.10-.55*up)+(h-.5)*.22,0.,1.),1.7)); c+=vec3(.16,.145,.11)*smoothstep(.86,.985,r)*(1.-.7*up);
        float flush=smoothstep(.13,.27,uT); c=mix(c,c*vec3(1.16,.66,.46)+vec3(.05,.004,0.),flush);
        float open=1.-smoothstep(0.,.075,uT), shut=smoothstep(open-.22,open+.10,r+(n-.5)*.3), wear=smoothstep(.17,${WOUND.pearl.toFixed(2)},uT);
        float al=shut*mix(.97,.42,up*smoothstep(-.1,.75,vU.y)); float late=.10+.42*r*r+.26*smoothstep(-.15,.25,-a)*(1.-up)+(n-.5)*.7; al*=smoothstep(wear*1.18-.24,wear*1.18,late+.02); al=max(al,.5*shut*smoothstep(.90,.975,r)*(1.-up)*(1.-smoothstep(.35,.95,wear))); al*=smoothstep(1.02,.965,r)*(1.-smoothstep(.75,1.,wear));
        gl_FragColor=vec4(c,al); }` }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 19; this.mesh.name = 'pearl';
  }
  /** Close round whoever stands at `p`, which is followed. */
  close(p: THREE.Vector3) { this.src = p; this.place(); this.u.uT.value = 0; this.u.uSeed.value = Math.random(); this.mesh.visible = true; }
  update(dt: number) { const t = (this.u.uT.value += dt); this.mesh.visible = !!this.src && t < WOUND.pearl; if (!this.mesh.visible) this.src = null; this.place(); }
  private place() { if (this.src) this.u.uAt.value.copy(this.src).setY(this.src.y + 0.8); }
  clear() { this.src = null; this.u.uT.value = 9; this.mesh.visible = false; }
}
