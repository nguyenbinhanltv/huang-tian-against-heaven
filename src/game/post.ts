import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { share } from './comfort';
import { WOUND } from './tuning';
import { clamp } from './util';
import type { Mood } from './world/moods';

const ACROSS = new THREE.Vector2(1, 0), DOWN = new THREE.Vector2(0, 1);

/** Can this card smooth the edges of a picture kept in 11 bits a channel? It is half as much to move as 16 bits, four times over for every point, and it holds nothing below zero: a leaf's edge that came out darker than black used to end as a stray dot of colour. */
const slim = (r: THREE.WebGLRenderer) => { const gl = r.getContext() as WebGL2RenderingContext; if (!gl.getExtension('EXT_color_buffer_float')) return false; const n = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.R11F_G11F_B10F, gl.SAMPLES) as Int32Array | null; return !!n && Math.max(0, ...n) >= 4; };

/** three's bloom without its last step. That one lays the glow over the smoothed picture, so the card has to fetch every sample back and settle them all a second time, which took a third of the frame. Here the glow stays a small picture of its own, and the grade adds it. */
class Glow extends UnrealBloomPass {
  private quad = new FullScreenQuad();
  get texture() { return this.renderTargetsHorizontal[0]!.texture; }
  private lay(r: THREE.WebGLRenderer, m: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget) { this.quad.material = m; r.setRenderTarget(to); r.clear(); this.quad.render(r); }
  override render(r: THREE.WebGLRenderer, _to: THREE.WebGLRenderTarget, from: THREE.WebGLRenderTarget) {
    const clear = r.autoClear, hp = this.materialHighPassFilter, sum = this.compositeMaterial.uniforms; r.autoClear = false; hp.uniforms.tDiffuse!.value = from.texture; hp.uniforms.luminosityThreshold!.value = this.threshold; this.lay(r, hp, this.renderTargetBright);
    let last = this.renderTargetBright; for (let i = 0; i < this.nMips; i++) { const m = this.separableBlurMaterials[i]!, u = m.uniforms, h = this.renderTargetsHorizontal[i]!, v = this.renderTargetsVertical[i]!; u.colorTexture!.value = last.texture; u.direction!.value = ACROSS; this.lay(r, m, h); u.colorTexture!.value = h.texture; u.direction!.value = DOWN; this.lay(r, m, v); last = v; }
    sum.bloomStrength!.value = this.strength; sum.bloomRadius!.value = this.radius; sum.bloomTintColors!.value = this.bloomTintColors; this.lay(r, this.compositeMaterial, this.renderTargetsHorizontal[0]!); r.autoClear = clear;
  }
  override dispose() { super.dispose(); this.quad.dispose(); }
}

/** Bloom plus a single grade pass: radial smear with RGB split, flash, tone map, tint, vignette, grain. */
export class Post {
  composer: EffectComposer; private pass: RenderPass; private bloom: Glow; private grade: ShaderPass; private rt: THREE.WebGLRenderTarget;
  smear = 0; private smearRate = 3; center = new THREE.Vector2(0.5, 0.5); flash = 0; flashCol = new THREE.Color('#e9e4ff'); /** How red the edge of the frame stands, 0 to 1. */ hurt = 0; private woundT = 9; private woundK = 0; /** The same red while life hangs by a thread, set every frame. */ pulse = 0; fade = 0; letter = 0; /** 0 to 1: how far the frame darkens round a hot effect. Set every frame, it clears itself. */ dim = 0; /** Lens flare: screen x, y (0-1, y up) and strength. */ flare = new THREE.Vector3(); /** 0 to 1: the world as the spirit sees it, dark and blue. */ sense = 0; /** The spirit's own light: screen x, y (0-1, y up) and strength. */ wisp = new THREE.Vector3(0.5, 0.5, 0); /** Where the air swims: screen x, y (0-1, y up), how far round it in heights of the frame, and how much. */ rip = new THREE.Vector4(0.5, 0.5, 0.17, 0); /** How far the picture slid this frame, in shares of the frame: it smears along that. */ slide = new THREE.Vector2();
  constructor(private r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, samples: number) {
    const s = r.getDrawingBufferSize(new THREE.Vector2()); this.rt = new THREE.WebGLRenderTarget(s.x, s.y, { ...(slim(r) ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType }), samples, resolveDepthBuffer: false /* nobody reads it */ }); this.composer = new EffectComposer(r, this.rt);
    this.composer.addPass((this.pass = new RenderPass(scene, cam))); this.bloom = new Glow(new THREE.Vector2(s.x / 2, s.y / 2), 0.6, 0.5, 1.0);
    // Cap what feeds the blur, so stacked HDR effects glow without whiting out the frame.
    const hp = this.bloom.materialHighPassFilter, cut = 'gl_FragColor = mix( outputColor, texel, alpha );'; if (!hp.fragmentShader.includes(cut)) console.warn('Bloom cap not applied: three.js changed its high-pass shader'); hp.fragmentShader = hp.fragmentShader.replace(cut, `${cut} { float mx = max( gl_FragColor.r, max( gl_FragColor.g, gl_FragColor.b ) ); gl_FragColor.rgb *= min( 1., 1.25 / max( mx, 1e-4 ) ); }`);
    this.composer.addPass(this.bloom);
    this.grade = new ShaderPass(new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null }, tGlow: { value: this.bloom.texture }, uSmear: { value: 0 }, uCen: { value: new THREE.Vector2(0.5, 0.5) }, uFlash: { value: new THREE.Vector4() }, uExp: { value: 1 }, uTint: { value: new THREE.Color('#fff') }, uSat: { value: 1 }, uCon: { value: 1 }, uVig: { value: 0.5 }, uTime: { value: 0 }, uHurt: { value: 0 }, uFade: { value: 0 }, uAsp: { value: 1.78 }, uLet: { value: 0 }, uFlare: { value: this.flare }, uSlide: { value: this.slide }, uSense: { value: 0 }, uWisp: { value: this.wisp }, uRip: { value: this.rip } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: `uniform sampler2D tDiffuse,tGlow; uniform float uSmear,uExp,uSat,uCon,uVig,uTime,uHurt,uFade,uAsp,uLet,uSense; uniform vec2 uCen,uSlide; uniform vec4 uFlash,uRip; uniform vec3 uTint,uFlare,uWisp; varying vec2 vUv;
        // One hexagonal iris ghost, t along the line from the light past the middle of the frame, clear of the player.
        vec3 ghost(vec2 uv,float t,float r,vec3 c){ vec2 q=abs((uv-mix(uFlare.xy,vec2(.60,.53),t))*vec2(uAsp,1.)); float h=max(q.x*.866+q.y*.5,q.y); return c*(1.-smoothstep(r*.72,r,h))*(.38+.34*smoothstep(r*.4,r,h)); }
        vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
        void main(){ vec2 uv=vUv, rp=vec2(0.); float rr=9.;
        if(uRip.w>.004){ // [ref 175 s] air that swims round a hole in it; the time is a whole number of waves in ten seconds, where it starts over
          rp=(uv-uRip.xy)*vec2(uAsp,1.); rr=length(rp)/uRip.z; if(rr<1.){ float q=(1.-rr)*(1.-rr)*smoothstep(0.,.12,rr); uv+=rp/max(rr*uRip.z,1e-3)/vec2(uAsp,1.)*(sin(rr*21.-uTime*6.9115)*.046-.030)*q*uRip.z*4.*uRip.w; } }
        vec2 d=uCen-uv; float L=length(d*vec2(uAsp,1.)); vec3 c;
        if(uSmear>.004){ vec3 s=vec3(0.); float w=0.; float amt=uSmear*(.05+.30*smoothstep(.08,.9,L)); float j=fract(sin(dot(uv,vec2(12.9898,78.233)))*43758.5453);
          for(int i=0;i<14;i++){ float t=(float(i)+j)/14.*amt; s+=vec3(texture2D(tDiffuse,uv+d*(t*1.12+uSmear*.020)).r,texture2D(tDiffuse,uv+d*t).g,texture2D(tDiffuse,uv+d*(t*.90-uSmear*.020)).b); } c=s/14.; s=vec3(0.); /* the glow is soft already and needs half as many */
          for(int i=0;i<7;i++){ float t=(float(i)+j)/7.*amt; s+=vec3(texture2D(tGlow,uv+d*(t*1.12+uSmear*.020)).r,texture2D(tGlow,uv+d*t).g,texture2D(tGlow,uv+d*(t*.90-uSmear*.020)).b); } c+=s/7.; c*=1.+uSmear*.30; }
        else if(dot(uSlide,uSlide)>9e-6){ vec3 s=vec3(0.); float j=fract(sin(dot(uv,vec2(12.9898,78.233)))*43758.5453); for(int i=0;i<12;i++) s+=texture2D(tDiffuse,uv+uSlide*((float(i)+j)/12.-.5)).rgb; c=s/12.; s=vec3(0.); for(int i=0;i<4;i++) s+=texture2D(tGlow,uv+uSlide*((float(i)+j)/4.-.5)).rgb; c+=s/4.; }
        else { vec2 e=(uv-.5)*(.0012+.0030*uSense); c=vec3(texture2D(tDiffuse,uv+e).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uv-e).b)+texture2D(tGlow,uv).rgb; }
        if(uFlare.z>.004){ vec2 q=(uv-uFlare.xy)*vec2(uAsp,1.); vec3 f=vec3(1.9,.62,.42)*exp(-dot(q,q)*1500.)+vec3(.9,.16,.10)*exp(-dot(q,q)*130.)*.55+vec3(1.,.20,.12)*exp(-abs(q.y)*330.)*exp(-abs(q.x)*4.5)*.55;
          f+=ghost(uv,.28,.030,vec3(.40,.17,.08))+ghost(uv,.62,.014,vec3(.60,.16,.10))+ghost(uv,1.18,.040,vec3(.30,.17,.09))+ghost(uv,1.52,.062,vec3(.42,.08,.07))+ghost(uv,1.66,.066,vec3(.34,.07,.07))+ghost(uv,2.1,.022,vec3(.30,.20,.10)); c+=f*uFlare.z; }
        c=mix(c,uFlash.rgb*1.1,uFlash.a*(1.-smoothstep(.0,1.3,L)*.55)*.8); c*=uExp*uTint; c=aces(c*.82); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,uSat); c=mix(vec3(.18),c,uCon);
        if(uSense>.002){ // [ref 50.95 against 52.0 s] mid tones to a third, highlights kept, colour deeper and bluer, and a pool of light round the spirit
          vec2 w=(uv-uWisp.xy)*vec2(uAsp,1.); float R=length(w), g=dot(max(c,0.),vec3(.2126,.7152,.0722)), lit=exp(-R*R*16.)*uWisp.z; vec3 n=max(c,0.);
          // what is brown or yellow loses its warmth first, so that a valley in gold light turns as blue as the meadow
          float hot=clamp((min(n.r,n.g)-n.b)/max(g,.004),0.,1.)*smoothstep(.6,1.1,n.r/max(n.g,.002)); n=max(mix(vec3(g),n,mix(1.6,1.,hot)),0.)*mix(vec3(.74,.96,1.45),vec3(.42,.86,1.6),hot)+g*hot*vec3(.0,.08,1.2); n*=mix(.17,.60,smoothstep(.05,.80,g));
          n=max(n,0.)*(1.+.8*lit)+vec3(.006,.012,.036)*lit;
          vec3 a=(vec3(R)-vec3(.158,.142,.114))/vec3(.012,.010,.024); n+=vec3(.015,.011,.036)*exp(-a*a)*smoothstep(.45,.97,abs(w.x)/max(R,1e-3))*uWisp.z; // a lens far too close to it
          c=mix(c,n,uSense);
          if(rr<1.5){ // the hole itself, which only the spirit sees: dark, with a thin ring round a point of light
            float k=uSense*uRip.w, a=atan(rp.y,rp.x); c*=1.-.93*k*(1.-smoothstep(.10,.95,rr+.10*sin(a*5.+uTime*1.2566)*rr)); float ring=(rr-.235)/.015; c+=vec3(.20,.24,.34)*exp(-ring*ring)*(.35+.65*smoothstep(-.6,.9,sin(a+uTime*.62832)))*k+vec3(.75,.95,1.5)*exp(-rr*rr*640.)*k; } }
        vec2 q=(uv-.5)*vec2(1.,.92); float v=smoothstep(.28,.88,length(q)*1.25); c*=1.-v*min(.92,uVig+.22*uSense);
        c=pow(max(c,0.),vec3(1./2.2));
        if(uHurt>.002){ // [ref UeINBNgiOGY 34.05 and 57.55 s] a narrow red frame, a tenth of the picture's height wide, stronger above and below and most of all where two sides meet
          vec2 e=pow(clamp(1.-min(uv,1.-uv)*vec2(uAsp/.09,1./.115),0.,1.),vec2(1.4,1.25)); c=mix(c,vec3(.78,.17,.10),1.-(1.-.26*e.x*uHurt)*(1.-.36*e.y*uHurt)); }
        c+=(fract(sin(dot(uv*vec2(913.,517.)+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*.022; c*=1.-uFade; c*=step(uLet,uv.y)*step(uLet,1.-uv.y); gl_FragColor=vec4(c,1.); }`,
    })); this.grade.needsSwap = false; /* it goes to the screen, so nobody needs the picture it was made from again; with a swap the composer took a second one just as large, by turns */ this.composer.addPass(this.grade);
  }
  /** Draw another scene through the same chain. */
  look(scene: THREE.Scene, cam: THREE.Camera) { this.pass.scene = scene; this.pass.camera = cam; }
  /** How many times each edge is sampled; the buffers are made again at their next use. */
  smooth(samples: number) { for (const t of [this.composer.renderTarget1, this.composer.renderTarget2]) if (t.samples !== samples) { t.dispose(); t.samples = samples; } }
  /** A blow has landed on the hero. */
  wound(k = 1) { this.woundT = 0; this.woundK = k; }
  /** Wash the red off at once, for a new run or a picture that must be clean. */
  heal() { this.woundT = 9; this.hurt = this.pulse = 0; }
  kick(k: number, secs: number) { this.smear = Math.max(this.smear, k); this.smearRate = k / secs; }
  apply(m: Mood, t: number, rdt: number) {
    this.smear = Math.max(0, this.smear - this.smearRate * rdt); this.flash = Math.max(0, this.flash - rdt * 5); { const t = (this.woundT += rdt), s = clamp((t - 0.1) / 0.17); /* measured: full for 0.12 s, half at 0.2 s, a quarter at 0.35 s, then a long tail */ this.hurt = Math.max(this.pulse, t > 3 ? 0 : this.woundK * (0.6 * (1 - s * s * (3 - 2 * s)) + 0.4 * Math.exp(-2.2 * Math.max(0, t - WOUND.hold)))); } const u = this.grade.uniforms;
    u.uSmear!.value = this.smear * share('shake'); u.uCen!.value.copy(this.center); u.uFlash!.value.set(this.flashCol.r, this.flashCol.g, this.flashCol.b, this.flash * share('flash')); u.uExp!.value = m.exposure * (1 - 0.76 * this.dim); this.dim = 0; u.uTint!.value.copy(m.tint); u.uSat!.value = m.sat; u.uCon!.value = m.contrast; u.uVig!.value = m.vignette; u.uTime!.value = t % 10; u.uHurt!.value = this.hurt; u.uFade!.value = this.fade; u.uLet!.value = this.letter; u.uSense!.value = this.sense; this.bloom.strength = m.bloom;
  }
  resize(w: number, h: number, dpr: number) { this.composer.setPixelRatio(dpr); this.composer.setSize(w, h); this.bloom.setSize((w * dpr) / 2, (h * dpr) / 2); this.grade.uniforms.uAsp!.value = w / h; }
  render() { this.composer.render(); }
  dispose() { this.bloom.dispose(); this.grade.material.dispose(); this.grade.dispose(); this.composer.dispose(); this.rt.dispose(); this.r.setRenderTarget(null); }
}
