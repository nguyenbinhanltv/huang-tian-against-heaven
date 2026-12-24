import * as THREE from 'three';
import type { Disposer } from '../util';

/** The eye of a formation: a lidded slit of red light that opens for whoever has found it, winces when it is struck, and looks at the hero. One draw, and none while no formation stands. */
export class Eye {
  mesh: THREE.Mesh; u: { tNoise: THREE.IUniform; uAt: THREE.IUniform<THREE.Vector3>; uT: THREE.IUniform<number>; uA: THREE.IUniform<number>; /** 0 shut, 1 wide open. */ uOpen: THREE.IUniform<number>; /** 1 at the moment of a blow. */ uHurt: THREE.IUniform<number>; /** Where it looks, -1 to 1 across and up. */ uLook: THREE.IUniform<THREE.Vector2> };
  constructor(res: Disposer, noise: THREE.Texture, half: number) {
    this.u = { tNoise: { value: noise }, uAt: { value: new THREE.Vector3() }, uT: { value: 0 }, uA: { value: 0 }, uOpen: { value: 0 }, uHurt: { value: 0 }, uLook: { value: new THREE.Vector2() } };
    const m = res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      vertexShader: `uniform vec3 uAt; varying vec2 vU; void main(){ vU=position.xy*2.4; vec4 c=viewMatrix*vec4(uAt,1.); c.xy+=vU*${half.toFixed(3)}; gl_Position=projectionMatrix*c; }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uT,uA,uOpen,uHurt; uniform vec2 uLook; varying vec2 vU;
        void main(){ vec2 p=vU; float r=length(p); if(r>2.4) discard; vec4 n=texture2D(tNoise,p*.13+vec2(uT*.05,-uT*.03)), f=texture2D(tNoise,p*.31-vec2(uT*.11,uT*.02)); p.y+=(n.r-.5)*.10; float x=clamp(abs(p.x),0.,1.), lid=(1.-x*x)*(.035+.50*uOpen)*(1.-.75*uHurt), d=abs(p.y)-lid, in_=smoothstep(.02,-.03,d)*step(abs(p.x),1.);
        vec2 q=(p-uLook*vec2(.34,.12)*uOpen)*vec2(1.,1.); float R=length(q), a=atan(q.y,q.x), ray=texture2D(tNoise,vec2(a*.55,R*.22-uT*.06)).r, iris=smoothstep(.43,.36,R), pup=smoothstep(.055,.02,abs(q.x)*(1.+R*1.4))*smoothstep(.34,.22,abs(q.y));
        vec3 c=vec3(.050,.004,.006)*(.4+f.r)+vec3(.20,.012,.012)*smoothstep(.16,0.,abs(d)); c=mix(c,mix(vec3(.40,.030,.014),vec3(.86,.17,.06),smoothstep(.22,.86,ray+.25*smoothstep(.38,.10,R)))*(.55+.9*smoothstep(.10,.34,R)),iris); c=mix(c,vec3(.012,.002,.004),pup); c+=vec3(.85,.30,.17)*uHurt; c*=in_;
        // the lids are drawn in light, and drawn out into a point on either side
        float edge=.020/(abs(d)+.020)*smoothstep(1.42,.72,abs(p.x)), tail=.010/(abs(p.y+(f.g-.5)*.10)+.010)*smoothstep(2.1,1.,abs(p.x))*smoothstep(.80,1.05,abs(p.x)), halo=exp(-r*r*1.4)*(.10+.24*n.r)*(.4+.6*uOpen);
        float lash=pow(max(0.,texture2D(tNoise,vec2(atan(p.y,p.x)*.9+.3,uT*.07)).a-.42)*2.1,2.)*smoothstep(1.9,.5,r)*smoothstep(-.02,.22,d)*(.25+.75*uOpen);
        c+=vec3(1.45,.44,.28)*(edge*.62+tail*.5)+vec3(.90,.17,.12)*halo+vec3(1.15,.32,.20)*lash*.55+vec3(1.4,.9,.8)*uHurt*exp(-r*r*3.); float s=smoothstep(2.4,1.7,r); gl_FragColor=vec4(c*uA*s,min(1.,in_*.92+halo*.25)*uA*s); }` }));
    this.mesh = new THREE.Mesh(res.add(new THREE.PlaneGeometry(2, 2)), m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 17; this.mesh.visible = false; this.mesh.name = 'ward-eye';
  }
}
