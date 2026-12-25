import * as THREE from 'three';
import type { Disposer } from '../util';
import { MOON } from './lanterns';
import type { Shared } from './surface';

export class Sky {
  group = new THREE.Group();
  private sky: THREE.ShaderMaterial; private rain: THREE.ShaderMaterial; private mote: THREE.ShaderMaterial;
  constructor(shared: Shared, res: Disposer) {
    this.sky = res.add(new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { ...shared, uTop: { value: new THREE.Color() }, uHor: { value: new THREE.Color() }, uEmber: { value: new THREE.Color() }, uSun: { value: new THREE.Vector3(0, 0.2, -1) }, uStorm: { value: 0 }, uFlash: { value: 0 }, uBank: { value: 0 }, uGale: { value: 0 }, uMoon: { value: 0 } },
      vertexShader: 'varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.); gl_Position=p.xyww; }',
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uRace,uStorm,uFlash,uBank,uGale,uMoon; uniform vec3 uTop,uHor,uEmber,uSun; varying vec3 vD;
        void main(){ vec3 d=normalize(vD); float h=max(d.y,0.); vec2 p=d.xz/(h+.22); float t=(uTime+uRace)*.004; vec2 w=texture2D(tNoise,p*.05+t).rg-.5;
        float a=texture2D(tNoise,p*.09+w*.12+vec2(t*1.5,0.)).r, b=texture2D(tNoise,p*.24-w*.1+vec2(0.,t*2.)).r; float c=a*.68+b*.32;
        vec3 col=mix(uHor,uTop,smoothstep(.0,.55,h)); col*=mix(1.,.45+1.1*smoothstep(.28,.72,c),smoothstep(.02,.25,h)*(.55+.45*uStorm));
        float s=max(dot(d,normalize(uSun)),0.); float gap=smoothstep(.56,.72,c)*smoothstep(.03,.18,h); col+=uEmber*gap*(pow(s,3.)*.42+.05); col+=uEmber*pow(s,18.)*.12;
        if(uBank>.001){ // [ref 94 s] over the flood: banks of torn cloud low in the west, lit from behind
          float az=atan(d.x,-d.z), tt=uTime*.0016; vec2 q=vec2(az*.92+tt,d.y*2.5), w2=texture2D(tNoise,q*.9+.2).rg-.5; q+=w2*vec2(.10,.05);
          float f0=texture2D(tNoise,q*.62+.13).r*.50+texture2D(tNoise,q*1.7).r*.30+texture2D(tNoise,q*4.6).r*.14+texture2D(tNoise,q*11.).r*.06; vec2 L=normalize(vec2(-.21-az,.31-d.y)*vec2(.92,2.5)+1e-4)*.045; vec2 r=q+L;
          float f1=texture2D(tNoise,r*.62+.13).r*.50+texture2D(tNoise,r*1.7).r*.30+texture2D(tNoise,r*4.6).r*.14+texture2D(tNoise,r*11.).r*.06;
          float cover=smoothstep(.36,.54,f0), edge=clamp((f0-f1)*5.+.35,0.,1.), g=exp(-pow((az+.21)/.30,2.)-pow((d.y-.30)/.13,2.)), wide=exp(-pow((az+.25)/.75,2.)-pow((d.y-.42)/.30,2.));
          vec3 open=mix(uHor*1.12,vec3(.64,.60,.55),wide*.7); open=mix(open,vec3(1.36,.44,.02),g*.66); vec3 cloud=uHor*mix(.72,1.0,edge)+vec3(1.15,.26,-.06)*edge*g*.75; vec3 bank=mix(open,cloud,cover*.92); bank+=vec3(1.15,.26,-.06)*cover*(1.-cover)*4.*g*.42;
          col=mix(col,mix(uHor*.86,bank,smoothstep(.045,.20,d.y)),uBank); }
        if(uGale>.001){ // [ref 113 s] haze to the water line, and just above it a broken bank of cloud burning from behind
          float az=atan(d.x,-d.z); vec2 q=vec2(az*1.15+uTime*.002,d.y*7.), w3=texture2D(tNoise,q*.8).rg-.5; q+=w3*vec2(.12,.10); float n=texture2D(tNoise,q*.9+.4).r*.62+texture2D(tNoise,q*vec2(2.6,3.4)).r*.38; vec3 cl=mix(uHor*.80,vec3(1.75,1.25,.84)*mix(1.,.55,smoothstep(.1,.9,abs(az+.05))),smoothstep(.40,.62,n)); col=mix(col,mix(uHor*.98,cl,smoothstep(.006,.026,d.y)),uGale); }
        if(uMoon>.001){ // [ours] over the practice ground: a full moon with its seas, cloud drifting across it, and stars where the sky is clear
          vec3 m=normalize(vec3(${MOON.x},${MOON.y},-1.)), x=normalize(cross(vec3(0.,1.,0.),m)), y=cross(m,x); vec2 q=vec2(dot(d,x),dot(d,y))/.056; float r=length(q), veil=smoothstep(.50,.70,c), sea=texture2D(tNoise,q*.19+.37).r*.7+texture2D(tNoise,q*.52+.1).r*.3;
          float disc=smoothstep(1.,.955,r)*step(0.,-d.z), halo=exp(-r*.62)*.34+exp(-r*.16)*.16; vec2 g=floor(d.xy/max(.2,-d.z)*150.); float k=fract(sin(dot(g,vec2(127.1,311.7)))*43758.5453); vec2 f=fract(d.xy/max(.2,-d.z)*150.)-.5;
          col+=vec3(.75,.83,1.)*smoothstep(.988,1.,k)*smoothstep(.30,.05,length(f))*(.5+.5*sin(uTime*(1.+k*40.)+k*900.))*smoothstep(.08,.3,h)*(1.-veil)*.55*uMoon; col+=vec3(.52,.62,.92)*halo*(1.-.35*veil)*uMoon; col=mix(col,vec3(1.04,1.03,.96)*mix(1.12,.62,smoothstep(.42,.60,sea))*(1.-.10*r*r),disc*(1.-.72*veil)*uMoon); }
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
  /** 0 to 1: how much of the flood stage's cloud bank replaces the plain sky. */
  set gale(k: number) { this.sky.uniforms.uGale!.value = k; }
  /** 0 to 1: how far the moon is out. */
  set moon(k: number) { this.sky.uniforms.uMoon!.value = k; }
  set bank(k: number) { this.sky.uniforms.uBank!.value = k; }
  set(top: THREE.Color, hor: THREE.Color, ember: THREE.Color, sun: THREE.Vector3, storm: number, flash: number) { const u = this.sky.uniforms; u.uTop!.value.copy(top); u.uHor!.value.copy(hor); u.uEmber!.value.copy(ember); u.uSun!.value.copy(sun); u.uStorm!.value = storm; u.uFlash!.value = flash; }
  weather(c: THREE.Vector3, rain: number, motes: number, moteCol: THREE.Color, h: number) { this.rain.uniforms.uC!.value.copy(c); this.rain.uniforms.uAmt!.value = rain; this.mote.uniforms.uC!.value.copy(c); this.mote.uniforms.uAmt!.value = motes; this.mote.uniforms.uCol!.value.copy(moteCol); this.mote.uniforms.uPx!.value = h; }
}
