import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Kit } from '../assets';
import { Rng, damp, type Disposer } from '../util';
import { patchDiorama, type Shared } from './surface';

const RIBBON = /* glsl */ `attribute vec3 color; uniform float uTime; varying vec3 vD;
  void main(){ vD=color; vec3 p=position; p.x+=sin(uTime*1.1+color.b*40.+p.y)*.035*color.r*color.r*uSway; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`;
/** Fine contour lines along a ribbon, even width on screen; they melt into a flat tone where they would be too dense to draw. */
const LINES = /* glsl */ `uniform sampler2D tNoise; uniform float uTime,uGrow; varying vec3 vD;
  float hatch(float n){ float q=vD.g*n+.5*sin(vD.r*11.+vD.b*30.)*vD.r, w=fwidth(q); float l=1.-smoothstep(w*.5,w*1.5,abs(fract(q)-.5)); return mix(l,.34,smoothstep(.4,.8,w)); }
  float rim(){ float e=min(vD.g,1.-vD.g), w=fwidth(vD.g); return 1.-smoothstep(w*.8,w*2.2,e); }`;

/** [ref] meditation, 185.5 to 190.5 s: the mound of strata where a breakthrough happens, with ink-line cloud plants, blades trailing light and a valley lost in violet haze. */
export class Altar {
  group = new THREE.Group(); private crest: THREE.Object3D; private grow = { value: 0 }; private bloom = { value: 0 }; private on = false; private flare = { value: 0 }; private age = { value: 9 }; private star: THREE.Mesh;
  constructor(kit: Kit, shared: Shared, res: Disposer) {
    const root = kit.gltf.altar!.scene; this.group.add(root); const base = { uTime: shared.uTime, tNoise: shared.tNoise };
    const plant = res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...base, uGrow: this.grow }, vertexShader: RIBBON.replace('uSway', '1.'), fragmentShader: `${LINES}
      void main(){ float u=vD.r; if(u>uGrow) discard; float n=texture2D(tNoise,vec2(u*.7+vD.b,vD.g*.3+uTime*.02)).r, q=vD.g*10.+(n-.5)*5.*u+sin(u*9.+vD.b*40.)*.35, w=fwidth(q), ln=mix(1.-smoothstep(w*.35,w*1.25,abs(fract(q)-.5)),.34,smoothstep(.45,.9,w)), k=max(ln*mix(.45,1.,smoothstep(.3,.6,u))*smoothstep(.30,.66,texture2D(tNoise,vec2(u*2.1+vD.b*3.,vD.g*1.3)).a+.10),rim()*.8), tip=smoothstep(.10,.0,uGrow-u)*step(uGrow,.995);
        vec3 c=mix(vec3(.014,.016,.058),vec3(.17,.215,.47),k)*(.5+.9*n)+vec3(.4,.45,1.2)*tip; gl_FragColor=vec4(c,mix(.80,.96,k)*smoothstep(.0,.07,u)); }` }));
    const crest = res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { ...base, uGrow: this.bloom }, vertexShader: RIBBON.replace('uSway', '.25'), fragmentShader: `${LINES}
      void main(){ float u=vD.r, n=texture2D(tNoise,vec2(u*1.3+vD.b,vD.g*.4-uTime*.05)).r; float show=smoothstep(u-.02,u+.05,uGrow*1.08-(n-.5)*.10); if(show<.01) discard;
        float k=max(hatch(3.),rim()); vec3 c=mix(vec3(.10,.17,.75),vec3(.55,.74,1.45),k)*(.35+1.3*n); c+=vec3(1.2,1.4,2.2)*smoothstep(.12,.0,uGrow*1.08-u)*step(uGrow,.98); float a=show*(.72+.28*k); gl_FragColor=vec4(c*a,a*.85); }` }));
    root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const old = m.material as THREE.MeshStandardMaterial;
      if (old.name === 'ribbon') { m.material = plant; m.renderOrder = 2; m.frustumCulled = false; } else if (old.name === 'crest') { m.material = crest; m.renderOrder = 3; m.frustumCulled = false; }
      else { patchDiorama(old, shared, ({ iron: 'metal', wood: 'bark', crag: 'vale', altar: 'altar' } as const)[old.name as 'iron' | 'wood' | 'crag' | 'altar']); m.castShadow = old.name === 'wood' || old.name === 'iron'; m.receiveShadow = old.name !== 'crag'; }
    });
    this.crest = root.getObjectByName('altar_crest')!; this.scratch(res, base, kit.altar.tufts ?? [], kit.altar.scars ?? []); this.wisps(res, base, kit.altar.posts ?? []); this.falls(res, base); this.haze(res, base); this.star = this.spikes(res);
  }
  /** White scribbles: thorny tangles on the soil, long scores across it, and ghost trees standing out in the valley. One draw. */
  private scratch(res: Disposer, base: { uTime: THREE.IUniform }, tufts: number[][], scars: number[][]) {
    const r = new Rng(77), P: number[] = [], A: number[] = [], seg = (a: THREE.Vector3, b: THREE.Vector3, k: number, q = k) => { P.push(a.x, a.y, a.z, b.x, b.y, b.z); A.push(k, q); };
    const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
    for (const [x, z, s, n] of [[-2.55, -1, 0.75, 95], [2.5, -1.7, 0.7, 85], [-1.4, -3.1, 0.6, 55], [1.3, -3.4, 0.6, 55], [0.2, -2.9, 0.5, 30], [2.7, -0.3, 0.45, 40], [-2.7, 0.3, 0.45, 40], [-1.2, -0.2, 0.35, 26], [3.1, -3, 0.5, 40], [-3.2, -2.6, 0.5, 40], [1.9, 0.5, 0.3, 18]] as const)
      for (let i = 0; i < n * 2.4; i++) { a.set(x + r.range(-1, 1) * s, -0.1, z + r.range(-1, 1) * s); d.set(r.range(-1, 1), r.range(0.4, 1.4), r.range(-1, 1)).normalize(); const k = r.range(0.25, 1); for (let j = 0; j < 6; j++) { d.x += r.range(-1.2, 1.2); d.z += r.range(-1.2, 1.2); d.y += r.range(-0.95, 0.8); d.normalize(); b.copy(a).addScaledVector(d, r.range(0.025, 0.065) * (0.6 + s)); b.y = Math.max(-0.1, b.y); seg(a, b, k * (1 - j / 7), k * (1 - (j + 1) / 7)); a.copy(b); } }
    for (let i = 0; i < 24; i++) { const t = r.range(0, 6.28), q = Math.sqrt(r.range(0.05, 1)), h = r.range(-0.4, 0.4) + (r.next() < 0.5 ? 0.35 : 2.7), l = r.range(0.4, 1.7); a.set(Math.cos(t) * 3.1 * q, r.range(-0.08, 0.02), -1.3 + Math.sin(t) * 2.4 * q); b.set(a.x + Math.cos(h) * l, a.y + r.range(0, 0.12), a.z - Math.sin(h) * l * 0.6); d.copy(a).lerp(b, r.range(0.3, 0.7)); seg(a, d, 0, 0.8); seg(d, b, 0.8, 0); }
    // Out in the valley: thorny lichen on the crests, scars over the slopes, and a ghost willow hanging into the frame from the left.
    for (const [x, y, z, k] of tufts as [number, number, number, number][]) for (let i = 0; i < 9; i++) { a.set(x + r.range(-0.8, 0.8) * k, y - 0.1, z + r.range(-0.4, 0.4) * k); d.set(r.range(-0.9, 0.9), r.range(0.3, 1.2), 0).normalize(); const v = r.range(0.2, 0.62); for (let j = 0; j < 7; j++) { d.x += r.range(-0.9, 0.9); d.y += r.range(-0.7, 0.6); d.normalize(); b.copy(a).addScaledVector(d, k * r.range(0.10, 0.24)); seg(a, b, v * (1 - j / 8), v * (1 - (j + 1) / 8)); a.copy(b); } }
    for (const q of scars) for (let i = 0; i + 5 < q.length; i += 3) { a.fromArray(q, i); b.fromArray(q, i + 3); const n = q.length / 3 - 1, t = i / 3; seg(a, b, 0.95 * (1 - t / n), 0.95 * (1 - (t + 1) / n)); }
    for (const [x, y, z, w, n, h, v] of [[-26, -0.5, -23, 9, 30, 7, 0.42], [-24.5, -3.4, -22, 6.5, 22, 6, 0.5], [-21, 0.4, -26, 8.5, 20, 8, 0.32], [-18.4, -4.2, -25, 3.4, 9, 5, 0.42]] as const) {
      const up = (t: number) => y + Math.sin(t * 2.6) * 1.1 - t * t * 1.9; for (let i = 0; i < 16; i++) { a.set(x + (w * i) / 16, up(i / 16) + Math.sin(i * 2.1) * 0.12, z); b.set(x + (w * (i + 1)) / 16, up((i + 1) / 16) + Math.sin((i + 1) * 2.1) * 0.12, z); seg(a, b, v * 1.3); }
      for (let i = 0; i < n; i++) { const t = r.next(); a.set(x + w * t, up(t), z + r.range(-0.6, 0.6)); let dx = r.range(-0.5, 0.5); const L = h * r.range(0.35, 1), k = v * r.range(0.4, 1.25), N = 15; for (let j = 0; j < N; j++) { dx = dx * 0.8 + r.range(-0.22, 0.22); b.set(a.x + (dx * L) / N, a.y - L / N, a.z); seg(a, b, k * (1 - (j / N) * 0.8), k * (1 - ((j + 1) / N) * 0.8)); if (r.next() < 0.3) { d.set(a.x + r.range(-0.5, 0.5), a.y - r.range(0.2, 0.7), a.z); seg(a, d, k * 0.6, 0); } a.copy(b); } }
    }
    const g = res.add(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(A, 1));
    const m = new THREE.LineSegments(g, res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...base, uGrow: this.grow }, vertexShader: 'attribute float aK; uniform float uTime,uGrow; varying float vK; void main(){ vK=aK*(.7+.3*sin(uTime*1.7+position.x*3.+position.z*2.))*(.35+.65*uGrow); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying float vK; void main(){ gl_FragColor=vec4(vec3(.50,.47,.68)*vK,1.); }' }))); m.renderOrder = 1; m.frustumCulled = false; this.group.add(m);
  }
  /** Strands of light climbing from each planted blade. */
  private wisps(res: Disposer, base: { uTime: THREE.IUniform; tNoise: THREE.IUniform }, posts: number[][]) {
    const parts = posts.map(([x, y, z, h], i) => { const g = new THREE.PlaneGeometry(0.55, 4.4); g.translate(x!, y! + 2.2, z! + 0.02); g.setAttribute('aS', new THREE.Float32BufferAttribute(new Array(4).fill(0).flatMap(() => [i * 0.37 + 0.1, h! / 4.4]), 2)); return g; }), g = res.add(mergeGeometries(parts)!); parts.forEach((p) => p.dispose());
    const m = new THREE.Mesh(g, res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { ...base, uGrow: this.grow }, vertexShader: 'attribute vec2 aS; varying vec2 vUv,vS; void main(){ vUv=uv; vS=aS; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uGrow; varying vec2 vUv,vS;
      void main(){ float y=vUv.y, x=(vUv.x-.5)+.05*sin(y*7.+vS.x*20.+uTime*.8)*y; float a=texture2D(tNoise,vec2(x*.55+vS.x,y*.05-uTime*.03)).a, b=texture2D(tNoise,vec2(x*.23+vS.x*1.7,y*.35-uTime*.22)).r; float str=smoothstep(.56,.80,a)*smoothstep(.30,.7,b), side=smoothstep(.36,.05,abs(x)), up=smoothstep(1.,.25,y)*smoothstep(0.,.06,y);
        float fl=smoothstep(.14,.0,abs(x+.03*sin(y*30.-uTime*5.)))*smoothstep(vS.y*1.1,0.,y)*(.4+1.1*b); gl_FragColor=vec4((vec3(.62,.60,1.05)*str*side*up*.9+vec3(.42,.26,1.5)*fl)*uGrow,1.); }` }))); m.renderOrder = 2; m.frustumCulled = false; this.group.add(m);
  }
  private falls(res: Disposer, base: { uTime: THREE.IUniform; tNoise: THREE.IUniform }) {
    const mat = res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: base, vertexShader: 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime; varying vec2 vUv; varying vec3 vW;
      void main(){ float t=uTime*.11, a=texture2D(tNoise,vec2(vW.x*.17,vW.y*.014+t*.5)).a, b=texture2D(tNoise,vec2(vW.x*.045,vW.y*.02+t)).r, c=texture2D(tNoise,vec2(vW.x*.4,vW.y*.05+t*2.)).r; float s=smoothstep(.42,.85,a*.55+b*.45)*(.5+c); float e=smoothstep(0.,.22,vUv.x)*smoothstep(1.,.78,vUv.x)*smoothstep(0.,.35,vUv.y); gl_FragColor=vec4(vec3(.23,.25,.46)*(s*.75+.20)*e,1.); }` }));
    for (const [x, y, z, w, h] of [[0.8, -13, -49.4, 7, 17], [5.2, -13, -49.2, 6, 16], [30, -8, -27, 5, 14]] as const) { const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(w, h)), mat); m.position.set(x, y, z); this.group.add(m); }
  }
  /** Pale breath lying in the hollow; it floods with light when the breakthrough comes. */
  private haze(res: Disposer, base: { uTime: THREE.IUniform; tNoise: THREE.IUniform }) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(10, 7.6)), res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...base, uFlare: this.flare }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uFlare; varying vec2 vUv;
      void main(){ float n=texture2D(tNoise,vUv*.21+uTime*.012).r, k=texture2D(tNoise,vUv*.55-uTime*.02).r, r=length(vUv); float a=smoothstep(1.,.15,r+(n-.5)*.7)*(.45+.9*k); gl_FragColor=vec4(mix(vec3(.011,.008,.020),vec3(.27,.33,.34),min(1.,uFlare))*a,1.); }` })));
    m.rotation.x = -Math.PI / 2; m.position.set(0, 0.22, -1.5); m.renderOrder = 1; this.group.add(m);
  }
  /** The burst itself: a fan of hard white thorns, each with its own length, shooting out of the crest. */
  private spikes(res: Disposer) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(8.4, 8.4)), res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uAge: this.age }, vertexShader: 'varying vec2 vP; void main(){ vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: `uniform float uAge; varying vec2 vP; float h(float n){ return fract(sin(n*91.7)*4375.5); }
      void main(){ float k=clamp(uAge/.42,0.,1.), r=length(vP), a=0.; for(int i=0;i<13;i++){ float f=float(i), t=(f+.7*h(f+2.))/13.*6.2832, L=mix(1.1,4.1,pow(h(f+7.),1.6))*(1.-pow(1.-min(1.,uAge/.11),3.)); vec2 d=vec2(cos(t),sin(t)); float x=dot(vP,d), y=abs(dot(vP,vec2(-d.y,d.x))), s=L*smoothstep(.25,1.,k)*.9, u=(x-s)/max(L-s,.01); float w=mix(.05,.13,h(f+4.))*(1.-u)*smoothstep(0.,.10,u); a+=u>0.&&u<1.?smoothstep(w,w*.2,y)+.25*smoothstep(w*4.,0.,y)*(1.-u):0.; }
        float core=exp(-r*r*mix(3.2,9.,k))*1.5; a=(a*1.7+core)*(1.-k)*(1.-k*.4); if(a<.004) discard; gl_FragColor=vec4(vec3(.92,.95,1.12)*a,1.); }` })));
    m.rotation.x = -0.59; m.renderOrder = 6; m.frustumCulled = false; m.visible = false; this.group.add(m); return m;
  }
  /** Where the light breaks out. */
  heart(out: THREE.Vector3) { return out.copy(this.crest.position); }
  burst() { this.flare.value = 1.5; this.age.value = 0; }
  /** Start the rite: plants unfurl, then the crest draws itself behind the hero. */
  begin() { this.on = true; this.grow.value = 0.25; this.bloom.value = 0; }
  end() { this.on = false; this.grow.value = 1; this.bloom.value = 0; this.flare.value = 0; this.age.value = 9; }
  update(dt: number, hero: THREE.Vector3) {
    if (!this.group.visible) return; this.grow.value = Math.min(1, damp(this.grow.value, 1.05, 1.7, dt)); this.bloom.value = this.on ? Math.min(1, this.bloom.value + dt * 1.15) : 0;
    this.crest.visible = this.bloom.value > 0; this.flare.value = damp(this.flare.value, 0, 2.6, dt); this.age.value += dt; this.star.visible = this.age.value < 0.42; this.star.position.copy(this.crest.position); this.crest.position.set(hero.x + 0.12, 2.55, hero.z - 0.45); this.crest.scale.setScalar(1.2); this.crest.rotation.z = -0.12;
  }
}
