import * as THREE from 'three';
import type { Disposer } from '../util';
import type { Shared } from './surface';

export class Sky {
  group = new THREE.Group();
  private sky: THREE.ShaderMaterial; private rain: THREE.ShaderMaterial; private mote: THREE.ShaderMaterial;
  constructor(shared: Shared, res: Disposer) {
    this.sky = res.add(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...shared, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uEmber: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 0.2, -1) }, uStorm: { value: 0 }, uFlash: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uStorm,uFlash; uniform vec3 uTop,uHor,uEmber,uSun; varying vec3 vD;
        void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec2 p=d.xz/(h+.22); float t=uTime*.004; vec2 w=texture2D(tNoise,p*.05+t).rg-.5;
        float a=texture2D(tNoise,p*.09+w*.12+vec2(t*1.5,0.)).r, b=texture2D(tNoise,p*.24-w*.1+vec2(0.,t*2.)).r; float c=a*.68+b*.32;
        vec3 col=mix(uHor,uTop,smoothstep(.0,.55,h)); col*=mix(1.,.45+1.1*smoothstep(.28,.72,c),smoothstep(.02,.25,h)*(.55+.45*uStorm));
        float s=max(dot(d,normalize(uSun)),0.); float gap=smoothstep(.56,.72,c)*smoothstep(.03,.18,h); col+=uEmber*gap*(pow(s,3.)*.42+.05); col+=uEmber*pow(s,18.)*.12;
        col+=vec3(.55,.5,1.)*uFlash*(.25+smoothstep(.45,.8,c)); gl_FragColor=vec4(col,1.); }`,
    }));
    const dome = new THREE.Mesh(res.add(new THREE.SphereGeometry(10, 32, 20)), this.sky); dome.frustumCulled = false; dome.renderOrder = -100; dome.name = 'sky'; this.group.add(dome);

    const n = 1500, p = new Float32Array(n * 6), k = new Float32Array(n * 2); for (let i = 0; i < n; i++) { const x = Math.random(), y = Math.random(), z = Math.random(); p.set([x, y, z, x, y, z], i * 6); k.set([0, 1], i * 2); }
    const rg = res.add(new THREE.BufferGeometry()); rg.setAttribute('position', new THREE.BufferAttribute(p, 3)); rg.setAttribute('aK', new THREE.BufferAttribute(k, 1));
    this.rain = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uAmt: { value: 0 }, uC: { value: new THREE.Vector3() } },
      vertexShader: 'attribute float aK; uniform float uTime; uniform vec3 uC; varying float vA; void main(){ vec3 b=vec3(44.,24.,44.); vec3 o=position*b; o.y-=uTime*(24.+position.x*9.); o.x-=uTime*5.; vec3 w=mod(o-uC,b)-b*.5+uC; w.y+=6.; w+=vec3(.16,.75,0.)*aK*(.6+position.z*.8); vA=(.25+.75*position.y)*(1.-aK*.8); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }',
      fragmentShader: 'uniform float uAmt; varying float vA; void main(){ gl_FragColor=vec4(vec3(.62,.64,.70)*vA*uAmt*.34,1.); }',
    }));
    const rain = new THREE.LineSegments(rg, this.rain); rain.frustumCulled = false; rain.name = 'rain'; this.group.add(rain);

    const mn = 260, mp = new Float32Array(mn * 3); for (let i = 0; i < mn * 3; i++) mp[i] = Math.random(); const mg = res.add(new THREE.BufferGeometry()); mg.setAttribute('position', new THREE.BufferAttribute(mp, 3));
    this.mote = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...shared, uAmt: { value: 1 }, uC: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color('#cfc8ff') }, uPx: { value: 700 } },
      vertexShader: 'uniform float uTime,uPx; uniform vec3 uC; varying float vA; void main(){ vec3 b=vec3(26.,9.,26.); vec3 o=position*b+vec3(sin(uTime*.4+position.y*20.),uTime*.18*(.4+position.x),cos(uTime*.3+position.x*20.)); vec3 w=mod(o-uC,b)-b*.5+uC; w.y=abs(w.y); vA=.35+.65*sin(uTime*1.4+position.z*40.); vec4 v=viewMatrix*vec4(w,1.); gl_Position=projectionMatrix*v; gl_PointSize=uPx*(.02+.045*position.z*position.z)/-v.z*2.; }',
      fragmentShader: 'uniform float uAmt; uniform vec3 uCol; varying float vA; void main(){ float d=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(uCol*max(vA,0.)*pow(max(1.-d,0.),2.5)*uAmt*1.5,1.); }',
    }));
    const motes = new THREE.Points(mg, this.mote); motes.frustumCulled = false; motes.name = 'motes'; this.group.add(motes);
  }
  set(top: THREE.Color, hor: THREE.Color, ember: THREE.Color, sun: THREE.Vector3, storm: number, flash: number) { const u = this.sky.uniforms; u.uTop!.value.copy(top); u.uHor!.value.copy(hor); u.uEmber!.value.copy(ember); u.uSun!.value.copy(sun); u.uStorm!.value = storm; u.uFlash!.value = flash; }
  weather(c: THREE.Vector3, rain: number, motes: number, moteCol: THREE.Color, h: number) { this.rain.uniforms.uC!.value.copy(c); this.rain.uniforms.uAmt!.value = rain; this.mote.uniforms.uC!.value.copy(c); this.mote.uniforms.uAmt!.value = motes; this.mote.uniforms.uCol!.value.copy(moteCol); this.mote.uniforms.uPx!.value = h; }
}
