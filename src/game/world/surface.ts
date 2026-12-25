import * as THREE from 'three';
import { COIL, HEARTH, POOL } from '../tuning';
import { STUFFS } from '../whole';

/** three works every lamp out for every point of every surface, lit or not. Ours are out most of the time and reach 16 m when they burn, so a point asks first whether the lamp burns and whether its light gets there. */
{ const C = THREE.ShaderChunk, name = 'lights_fragment_begin', take = 'getPointLightInfo( pointLight, geometryPosition, directLight );', use = 'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );', at = C[name].indexOf(take), to = C[name].indexOf(use, at);
  if (at < 0 || to < 0) console.warn('Lamps are not skipped: three.js changed its light loop'); else C[name] = C[name].slice(0, at) + `directLight.visible = false; if ( dot( pointLight.color, pointLight.color ) > 0. ) ${take}` + C[name].slice(at + take.length, to) + `if ( directLight.visible ) ${use}` + C[name].slice(to + use.length); }

/** Uniforms shared by reference across every patched material: update once, applies everywhere. */
export interface Shared {
  [k: string]: THREE.IUniform;
  uTime: { value: number }; /** Seconds of drift a storm has driven the clouds ahead of the clock. */ uRace: { value: number }; /** A flash inside the sea of clouds: where (x, z in the world) and how strong. */ uSheet: { value: THREE.Vector3 }; tNoise: { value: THREE.Texture }; uGobo: { value: number }; uFogLow: { value: THREE.Vector3 };
  uWind: { value: number }; uPush: { value: THREE.Vector4[] }; uShock: { value: THREE.Vector4 }; /** Chest of the hero, so foliage in front of it can thin out. */ uHero: { value: THREE.Vector3 }; uMist: { value: THREE.Color }; /** The formation on the ground: x, z, radius, how plainly it shows. */ uWard: { value: THREE.Vector4 }; /** Once it is the hero's: where the eye was, in radii from the middle, how far the blue has come from there, how much of its time is left. */ uTurn: { value: THREE.Vector4 }; tWard: { value: THREE.Texture };
  /** Light struck low among the blades, one for each of the flashes in `fx`: x, z, how far it carries, how hot it still is. */ uHearth: { value: THREE.Vector4[] }; uHearthC: { value: THREE.Color[] }; /** The hottest of them; nothing is worked out while it is 0. */ uHot: { value: number };
  /** Rain on the ground: how wet the stone is, and how thick the drops fall on it. Nothing is worked out while it is dry. */ uWet: { value: THREE.Vector2 }; /** Water that stands on the summit: x, z, how far it reaches, how brightly it shines (below 0: red). */ uPool: { value: THREE.Vector4[] };
  /** The dragon in the ground: how brightly each of its lengths shines. */ uCoil: { value: number[] }; /** Whether any does, where the light that runs along it has got to (0 tail, 1 head), how strong that is. */ uCoilRun: { value: THREE.Vector3 };
}
export const makeShared = (noise: THREE.Texture, ward: THREE.Texture): Shared => ({
  uTime: { value: 0 }, uRace: { value: 0 }, uSheet: { value: new THREE.Vector3() }, tNoise: { value: noise }, uGobo: { value: 1 }, uFogLow: { value: new THREE.Vector3(-16, 3, 0) }, uWind: { value: 1 },
  uPush: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uShock: { value: new THREE.Vector4(0, 0, 0, 0) }, uHero: { value: new THREE.Vector3() }, uMist: { value: new THREE.Color('#888') }, uWard: { value: new THREE.Vector4(0, 0, 1, 0) }, uTurn: { value: new THREE.Vector4(0, 0, 0, 1) }, tWard: { value: ward },
  uHearth: { value: Array.from({ length: HEARTH.count }, () => new THREE.Vector4(0, 0, 1, 0)) }, uHearthC: { value: Array.from({ length: HEARTH.count }, () => new THREE.Color()) }, uHot: { value: 0 }, uWet: { value: new THREE.Vector2() }, uPool: { value: Array.from({ length: POOL.count }, () => new THREE.Vector4()) }, uCoil: { value: Array.from({ length: COIL.lengths }, () => 0) }, uCoilRun: { value: new THREE.Vector3() },
});

export const COMMON = /* glsl */ `
uniform sampler2D tNoise; uniform float uTime; uniform float uGobo; uniform vec3 uFogLow; uniform vec3 uMist; uniform vec4 uWard; uniform vec4 uTurn; uniform sampler2D tWard; uniform vec4 uHearth[${HEARTH.count}]; uniform vec3 uHearthC[${HEARTH.count}]; uniform float uHot; uniform vec2 uWet; uniform vec4 uPool[${POOL.count}]; uniform float uCoil[${COIL.lengths}]; uniform vec3 uCoilRun;
varying vec3 vHtW;
// Dappled canopy light sliding slowly over the ground.
float htGobo(vec2 p){ vec2 d=vec2(uTime*.0035,uTime*.0021); float old=step(1.01,uGobo), a=texture2D(tNoise,p*mix(.041,.030,old)+d+old*vec2(.62,.18)).r, b=texture2D(tNoise,p*.12-d*1.7).a, c=texture2D(tNoise,p*.022+.4).r;
  float leaf=smoothstep(mix(.46,.475,old),mix(.60,.63,old),mix(a*.62+b*.38,a*.80+b*.20,old)); // above 1: old trees, whose crowns let through fewer, larger pools of sun
  return mix(1., mix(.46,1.70,leaf)*mix(.70,1.12,smoothstep(.35,.65,c)), uGobo); }
// [ref X-ExsgwHKQ8 53.6 s] The diagram of a formation, in the light of a sunset that is not there. It lies on whatever stands in it, up to a man's height, and its edges are as ragged as what they lie on.
vec3 htWard(vec3 c){ if(uWard.w<.003) return c; vec2 d=(vHtW.xz-uWard.xy)/uWard.z; float r=length(d); if(r>1.) return c;
  vec4 a=texture2D(tNoise,vHtW.xz*.27), b=texture2D(tNoise,vHtW.xz*1.9+vHtW.y*.7); float m=texture2D(tWard,d*.5+.5+(a.rg-.5)*.020).r, ink=smoothstep(.26,.62,m+(b.a-.5)*.40), l=dot(c,vec3(.3,.59,.11));
  float k=(ink*(.80+.20*sin(uTime*1.7-r*7.))+.10*(1.-r)*a.b)*uWard.w*smoothstep(1.,.93,r)*smoothstep(2.7,.9,vHtW.y); vec3 lit=mix(vec3(1.02,.27,.17),vec3(1.12,.46,.29),b.r);
  if(uTurn.z>0.){ float far=uTurn.z-length(d-uTurn.xy)+(a.r-.5)*.22, t=smoothstep(0.,.10,far), rim=smoothstep(.905,.92,r)*smoothstep(.985,.97,r)*step(1.-uTurn.w,fract(atan(d.x,-d.y)/6.2832)); // ours now: the colour turns, and what is lit of the rim is the time left
    float low=smoothstep(1.25,.45,vHtW.y); k=mix(k,(k*1.15+(.12+.09*a.b)*uWard.w*smoothstep(1.,.96,r))*low,t); /* it keeps to the ground, and the ground takes its colour */ lit=mix(lit,mix(vec3(.05,.24,1.25),vec3(.22,.62,1.55),ink*(.55+.45*b.r)),t)+vec3(.5,.8,1.1)*(1.-smoothstep(0.,.13,abs(far-.05)))*step(uTurn.z,1.89); k=max(k,rim*t*.95*uWard.w*(.7+.3*b.a)*low); }
  return mix(c,lit*(.14+.60*uWard.w+l*1.5),clamp(k,0.,1.)); }
// The dragon in the ground: how far along its body, how far beside it (-1 to 1), and how brightly it shines there. j frays the seams between its lengths.
vec2 htCoil(vec2 p){ float a=atan(p.y,p.x); return vec2(a/6.28318+.5,(length(p)-(${COIL.mid.toFixed(2)}${COIL.sway.map(([n, p, k]) => `+${k.toFixed(3)}*sin(a*${n.toFixed(1)}+${p.toFixed(2)})`).join('')}))/${COIL.half.toFixed(2)}); }
float htCoilLit(float u,float j){ float d=(u-uCoilRun.y)*14., e=(u-uCoilRun.y)*60.; return uCoil[int(clamp(u*${COIL.lengths.toFixed(1)}+j,0.,${(COIL.lengths - 0.01).toFixed(2)}))]*(.72+.28*sin(u*230.-uTime*2.6))+uCoilRun.z*(1.6*exp(-d*d)+2.2*exp(-e*e)); }
// [ref X-ExsgwHKQ8 126.4 to 128.6 s] A blow lights the meadow from inside: the light sits at the roots, so the blades round it burn from the ground up, those farther out only at the tips, and every blade takes it in its own measure. own: what sets this blade apart, k: how far up it.
vec3 htHearth(vec3 c,float own,float k){ if(uHot+uCoilRun.x<.003) return c; vec3 s=vec3(0.); float q=0.;
  if(uCoilRun.x>.003){ vec2 u=htCoil(vHtW.xz); float w=1.-u.y*u.y*.42; if(w>0.){ float l=htCoilLit(u.x,(own-.5)*.5)*w*w*(1.15-.75*k); q+=l*.5; s+=vec3(.20,.30,.46)*l; } } // the blades over it stand in its light
  if(uHot>.003) for(int i=0;i<${HEARTH.count};i++){ vec4 h=uHearth[i]; if(h.w<.003) continue; float r=length(vHtW.xz-h.xy)/h.z; if(r>1.) continue; float f=1.-r*r; f*=f*h.w; q+=f; s+=uHearthC[i]*f*mix(1.30-.60*k,.25+.85*k,smoothstep(.05,.65,r)); }
  if(q<.003) return c; // in so much light nothing keeps its own colour
  return mix(c,dot(c,vec3(.3,.59,.11))*s/max(max(s.r,s.g),s.b),min(q*1.1,.85))+s*(.22+.95*own*own)*(.35+1.15*texture2D(tNoise,vHtW.xz*.9+vHtW.y*.5).a); }
// Drops on wet stone: every cell of two grids has one that lands at its own place and moment and leaves a ring behind. Which way the water leans.
vec2 htRings(vec2 p){ vec2 g=vec2(0.); for(int i=0;i<2;i++){ vec2 q=p*(i==0?2.1:3.3)+float(i)*7.7, id=floor(q), d=fract(q)-.5; vec3 h=fract(sin(vec3(dot(id,vec2(127.1,311.7)),dot(id,vec2(269.5,183.3)),dot(id,vec2(113.5,71.9)))+float(i))*43758.5);
  float s=uTime*(1.3+.5*h.x)+h.y*9., t=fract(s); if(fract(h.z+floor(s)*.618)>uWet.y) continue; d-=(h.xy-.5)*.42; float r=length(d), w=(r-t*.30)*30.; g+=d/max(r,.03)*sin(clamp(w,-3.1416,3.1416))*(1.-t)*(1.-t); } return g; }
vec3 htBump(vec3 N, float h, float s){ vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); float hx=dFdx(h)*s, hy=dFdy(h)*s; vec3 r1=cross(py,N), r2=cross(N,px); float det=dot(px,r1); return normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2)); }
vec4 htTri(vec3 p, vec3 n, float s){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(tNoise,p.zy*s)*w.x+texture2D(tNoise,p.xz*s)*w.y+texture2D(tNoise,p.xy*s)*w.z; }
`;
const FOG = /* glsl */ `
gl_FragColor.rgb = htWard(gl_FragColor.rgb);
#ifdef USE_FOG
  float htf = 1. - exp(-fogDensity*fogDensity*vFogDepth*vFogDepth);
  float low = 1. - smoothstep(uFogLow.x, uFogLow.y, vHtW.y);
  htf = clamp(htf + low*(1.-htf)*uFogLow.z, 0., 1.);
  gl_FragColor.rgb = mix(gl_FragColor.rgb, mix(fogColor, uMist, low*.6), htf);
#endif`;
type Shader = THREE.WebGLProgramParametersWithUniforms;
export function injectVaryings(s: Shader) {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vHtW; varying vec3 vHtN;')
    .replace('#include <project_vertex>', `#include <project_vertex>
      { vec4 q=vec4(transformed,1.); vec3 nn=objectNormal;
      #ifdef USE_INSTANCING
        q=instanceMatrix*q; nn=mat3(instanceMatrix)*nn;
      #endif
      vHtW=(modelMatrix*q).xyz; vHtN=normalize(mat3(modelMatrix)*nn); }`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON}\nvarying vec3 vHtN;`).replace('#include <fog_fragment>', FOG);
}

/** What rain does to a surface that has just been painted and has its bumps in `htH`: it darkens, and the water gathers in whatever lies lower than `lo` to `hi`. There it is level, smooth, carries the clouds, and shows a ring for every drop. Dry, all of it costs three comparisons. */
export function soak(s: Shader, lo = 0, hi = 0.8, pools = false) {
  const F = '#include <roughnessmap_fragment>', E = '#include <emissivemap_fragment>', f = (x: number) => x.toFixed(3);
  s.fragmentShader = s.fragmentShader.replace(F, `float htFilm=0., htPool=0., htLit=0.; if(uWet.x>.003){ float flat_=smoothstep(.55,.92,normalize(vHtN).y); vec4 a=texture2D(tNoise,vHtW.xz*.083+.3); htFilm=uWet.x*flat_*smoothstep(.38,.62,(1.-smoothstep(${f(lo)},${f(hi)},htH))*.62+a.r*.55-.30+uWet.x*.14); ${pools ? `vec4 b=texture2D(tNoise,vHtW.xz*.37); for(int i=0;i<${POOL.count};i++){ vec4 q=uPool[i]; if(q.z<.05) continue; float d=length(vHtW.xz-q.xy)/q.z; if(d>1.3) continue; d+=(b.r-.5)*.42+(a.a-.5)*.30; float k=smoothstep(1.02,.95,d)*flat_; if(k>htFilm) htFilm=k; htPool=max(htPool,k); htLit+=q.w*k; diffuseColor.rgb*=mix(1.,mix(.62,.34,smoothstep(.95,.35,d)),k); }` : ''} diffuseColor.rgb*=1.-uWet.x*mix(.14,.34,flat_)*(1.-.4*htFilm); }\n${F}\n roughnessFactor=mix(mix(roughnessFactor,.55,uWet.x*.7),.10,htFilm);`)
    .replace(E, `${E}\n if(htFilm>.003){ vec2 rg=uWet.y>.003?htRings(vHtW.xz)*.16:vec2(0.); normal=normalize(mix(normal,(viewMatrix*vec4(rg.x,1.,rg.y,0.)).xyz,htFilm)); vec3 V=normalize(vViewPosition), R=(vec4(reflect(-V,normal),0.)*viewMatrix).xyz; float fr=pow(clamp(1.-dot(normal,V),0.,1.),3.), sky=smoothstep(.30,.72,texture2D(tNoise,vHtW.xz*.02+R.xz/max(R.y,.2)*.16+uTime*.003).r); totalEmissiveRadiance+=uMist*(.16+1.5*fr)*(.35+1.5*sky)*htFilm*(1.+.2*htPool); diffuseColor.rgb*=1.-.5*htFilm;${pools ? ` if(abs(htLit)>.003){ float n=texture2D(tNoise,vHtW.xz*.21+vec2(uTime*.23,-uTime*.17)).r, m=texture2D(tNoise,vHtW.xz*.47-vec2(uTime*.31,uTime*.11)).g, web=pow(1.-abs(n-.5)*2.,18.)+.8*pow(1.-abs(m-.5)*2.,22.), l=abs(htLit); totalEmissiveRadiance+=(htLit>0.?vec3(.17,.25,1.35):vec3(1.5,.05,.04))*l*(.30+.5*l)+(htLit>0.?vec3(.55,.62,1.3):vec3(1.35,.55,.45))*l*l*2.4*web; }` : ''} }`);
}
const WET = new Set(['summit', 'altar', 'dale', 'stone', 'rock', 'crag']);
/** Weathered stone, rock, bark and bronze for the diorama. */
export function patchDiorama(mat: THREE.MeshStandardMaterial, shared: Shared, kind: 'dale' | 'summit' | 'altar' | 'vale' | 'bark' | 'crag' | 'stone' | 'rock' | 'wood' | 'leaf' | 'metal' | 'glow') {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared); injectVaryings(s); if (kind === 'altar') { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vHtU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvHtU=uv;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vHtU;'); }
    if (kind === 'glow') { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= .35+.9*smoothstep(.3,.75,texture2D(tNoise,vHtW.xz*.05+uTime*.02).r);`); return; }
    const body = {
      // Cobbled crown on the flat, bedded rock on the cliff below it.
      summit: `vec2 p=vHtW.xz; vec4 a=texture2D(tNoise,p*.045), b=texture2D(tNoise,p*.21), c=texture2D(tNoise,p*.83); float flt=smoothstep(.55,.85,N.y);
        vec2 wp=p+(b.rg-.5)*1.1+(c.rg-.5)*.22; float slab=1.-smoothstep(.36,.70,texture2D(tNoise,wp*.155).b), peb=1.-smoothstep(.36,.74,texture2D(tNoise,wp.yx*.37+.3).b), chip=1.-smoothstep(.3,.8,texture2D(tNoise,wp*.86).b);
        float hs=mix(peb*.55+chip*.2,slab*.85+chip*.15,smoothstep(.40,.62,a.r)); vec3 st=mix(vec3(.060,.057,.060),vec3(.235,.212,.185),b.r*.5+c.a*.55)*(.55+.6*hs)*(.7+.6*b.a);
        vec3 soil=mix(vec3(.020,.018,.022),vec3(.082,.060,.048),c.a*.7+b.a*.3), top=mix(soil,st,smoothstep(.16,.6,hs)); float moss=smoothstep(.50,.72,a.a*.5+b.r*.5); top=mix(top,mix(vec3(.060,.062,.040),vec3(.105,.068,.045),c.r)*(.5+c.a),moss*.6);
        vec4 ta=htTri(vHtW*vec3(1.,1.8,1.),N,.10), tb=htTri(vHtW*vec3(1.,1.5,1.),N,.42); vec3 cl=diffuseColor.rgb*mix(.45,1.7,ta.r*.5+tb.a*.5)*mix(1.,.4,smoothstep(.62,.85,ta.g));
        diffuseColor.rgb=mix(cl,top*(.55+1.5*diffuseColor.g),flt); htH=mix(ta.r*1.6+tb.a*.7+ta.g*.9,hs*.9+c.a*.28+b.r*.3,flt);`,
      // Eroded beds. vHtU.x counts them from the top down: each opens with an undercut and ends in a worn lip. vHtU.y is 0 on soil and on the flat plates.
      altar: `vec4 a=htTri(vHtW,N,.11), b=htTri(vHtW,N,.47), c=htTri(vHtW,N,1.7); float B=vHtU.x*128.+(b.r-.5)*.30+(c.r-.5)*.10, w=fwidth(B), id=floor(B), f=B-id, h1=fract(sin(id*12.99)*4375.85), h2=fract(sin(id*78.23)*2473.5), st=vHtU.y*(1.-smoothstep(.45,1.1,w));
        float ed=smoothstep(0.,w*2.4,f)*smoothstep(0.,w*2.4,1.-f), cut=mix(mix(.22,.70,h1),1.16,smoothstep(.05,mix(.34,.85,h2),f))+.28*smoothstep(.70,.96,f), sub=abs(fract(B*3.+h1*5.+a.b*1.5)-.5); cut*=1.-.38*smoothstep(.15+w*3.,0.,sub)*smoothstep(.35,.62,b.a)*(1.-smoothstep(.10,.24,w)); float bed=mix(.62,cut,ed);
        float pit=smoothstep(.34,.27,c.r*.6+b.a*.4)*(1.-vHtU.y)*smoothstep(-.6,.8,vHtW.z), cr=smoothstep(.70,.90,b.g)*(1.-.6*st);
        diffuseColor.rgb*=mix(.66,1.36,b.a*.45+c.a*.55)*mix(1.,bed,st)*mix(vec3(1.),mix(vec3(1.10,.96,.90),vec3(.86,.94,1.02),h2),st*.8)*(1.-.5*cr)*(1.-.28*pit); htH=st*smoothstep(0.,.45,f)*smoothstep(1.,.80,f)*.85+b.r*.55+c.r*.22-cr*.5-pit*.35;`,
      stone: `vec4 a=htTri(vHtW,N,.23), b=htTri(vHtW,N,.9); float cr=smoothstep(.70,.90,a.g*.75+b.g*.25);
        diffuseColor.rgb*=mix(.55,1.25,a.r)*(.72+.5*b.a); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.30,.29,.34),cr);
        float moss=smoothstep(.52,.72,a.r*.6+b.r*.4)*smoothstep(.2,.9,N.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.08,.125),moss*.7); htH=b.a*.5+a.r*.5-cr*.9;`,
      rock: `vec4 a=htTri(vHtW*vec3(1.,1.8,1.),N,.10), b=htTri(vHtW*vec3(1.,1.5,1.),N,.42); float cr=smoothstep(.62,.85,a.g);
        diffuseColor.rgb*=mix(.4,1.5,a.r*.5+b.a*.5); diffuseColor.rgb*=mix(1.,.35,cr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.12,.20)*(.5+b.a),smoothstep(.45,.95,N.y)*.55); htH=a.r*1.6+b.a*.7+a.g*.9-cr;`,
      // Boulders and masonry of the valley floor: grey-green stone under yellow moss.
      dale: `vec4 a=htTri(vHtW,N,.16), b=htTri(vHtW*vec3(1.,1.4,1.),N,.55); float cr=smoothstep(.66,.88,a.g*.6+b.g*.4), ms=smoothstep(.38,.62,a.a*.5+b.r*.5)*smoothstep(.05,.75,N.y);
        diffuseColor.rgb*=1.5*mix(.5,1.35,a.r*.5+b.a*.5)*mix(1.,.38,cr); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.045,.052,.012),vec3(.19,.20,.052),b.a),ms*.85); htH=a.r*.9+b.a*.7-cr*.8+ms*.3;`,
      // Big weathered faces: broad streaks and seams, no small-scale scaling that would read as bark from afar.
      crag: `vec4 a=htTri(vHtW*vec3(1.,.55,1.),N,.055), b=htTri(vHtW*vec3(1.,1.6,1.),N,.19), c=htTri(vHtW,N,.7); float cr=max(smoothstep(.70,.92,a.g*.6+b.g*.4),smoothstep(.62,.9,htTri(vHtW*vec3(1.,.22,1.),N,.34).g)*.75);
        diffuseColor.rgb*=1.75*mix(.55,1.45,a.r*.6+b.r*.4)*(.78+.4*c.a)*mix(1.,.42,cr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.15,.165)*(.6+.8*b.a),smoothstep(.5,.95,N.y)*.7); htP=(a.rga-.5)*1.0+(b.arg-.5)*.95+(c.gra-.5)*.5;`,
      // Far valley: weathered rock grown over with pale lichen, and white scars that run through it.
      vale: `vec4 a=htTri(vHtW*vec3(1.,.5,1.),N,.050), b=htTri(vHtW*vec3(1.,1.3,1.),N,.17), c=htTri(vHtW,N,.55); float cr=smoothstep(.55,.85,a.g*.5+b.g*.5), li=smoothstep(.52,.70,b.a*.55+a.a*.45)*smoothstep(.40,.72,c.g), sc=smoothstep(.86,.97,htTri(vHtW,N,.031).g)*smoothstep(.35,.6,b.r);
        diffuseColor.rgb*=1.5*mix(.45,1.6,a.r*.5+b.r*.5)*(.7+.6*c.a)*mix(1.,.38,cr); diffuseColor.rgb+=vec3(.40,.38,.62)*(li*.75+sc*.9); htP=(a.rga-.5)*1.1+(b.arg-.5)*1.1+(c.gra-.5)*.6;`,
      wood: `vec4 b=htTri(vHtW*vec3(3.,.6,3.),N,.7); diffuseColor.rgb*=.45+1.1*b.g; htP=(b.gra-.5)*vec3(1.,.3,1.);`,
      bark: `vec4 a=htTri(vHtW*vec3(4.2,.42,4.2),N,.42), b=htTri(vHtW*vec3(7.,.8,7.),N,.6); float rib=smoothstep(.30,.72,a.g*.55+b.r*.45); diffuseColor.rgb*=mix(1.55,.28,rib)*(.7+.6*b.a); htP=(b.gra-.5)*vec3(1.3,.15,1.3)+(a.gra-.5)*vec3(1.2,.1,1.2);`,
      leaf: `diffuseColor.rgb*=.8+.5*texture2D(tNoise,vHtW.xz*.6).a;`,
      metal: `vec4 b=htTri(vHtW,N,.8); diffuseColor.rgb*=.5+.9*b.r; htH=b.a*.3;`,
    }[kind];
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nfloat htH=0.; vec3 htP=vec3(0.); { vec3 N=normalize(vHtN); ${body} float up=smoothstep(-.1,.7,N.y); diffuseColor.rgb*=mix(1.,htGobo(vHtW.xz+vHtW.y*.4),.35+.65*up); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${kind === 'crag' || kind === 'vale' || kind === 'wood' || kind === 'bark' ? 'normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz)' : `normal=htBump(normal,htH,${{ rock: '.22', summit: '.16', altar: '.075' }[kind as string] ?? '.05'})`};`);
    if (WET.has(kind)) if (kind === 'summit') soak(s, 0.35, 0.95, true); else soak(s);
  };
  mat.customProgramCacheKey = () => 'dio-' + kind;
  if (kind === 'leaf') mat.side = THREE.DoubleSide;
}

export interface CharUniforms { [k: string]: THREE.IUniform; uFlash: { value: THREE.Vector4 }; uDissolve: { value: number }; /** Where on the body it falls to ash first, and how much that place has to say in it. */ uWound: { value: THREE.Vector4 }; uForm: { value: number }; uRim: { value: THREE.Vector4 }; uTint: { value: THREE.Color } }
export const makeCharUniforms = (rim: THREE.ColorRepresentation, k: number, tint: THREE.ColorRepresentation = '#ffffff'): CharUniforms => {
  const c = new THREE.Color(rim); return { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uDissolve: { value: 0 }, uWound: { value: new THREE.Vector4() }, uForm: { value: 0 }, uRim: { value: new THREE.Vector4(c.r, c.g, c.b, k) }, uTint: { value: new THREE.Color(tint) } };
};
/** How soon a spot of a body turns to ash, 0 to 1. The figure and its shadow ask the same. */
const ASH = 'uniform float uDissolve; uniform vec4 uWound; float ash(vec3 o){ float n=texture2D(tNoise,o.xy*.9+o.z*.7).r*.7+texture2D(tNoise,o.zy*2.3).a*.3; return mix(n,min(1.,distance(o,uWound.xyz)*.8),uWound.w); }';
/** What the shadow of somebody is drawn with while he falls to ash, so that it goes when he goes and not all at once afterwards. */
export function ashen(shared: Shared, u: CharUniforms) {
  const m = new THREE.MeshDepthMaterial(); m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tNoise: shared.tNoise, uDissolve: u.uDissolve, uWound: u.uWound }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj; uniform sampler2D tNoise; ' + ASH).replace('#include <alphatest_fragment>', 'if(ash(vObj)<uDissolve*1.15-.05) discard;');
  }; m.customProgramCacheKey = () => 'ash'; return m;
}
/** Characters: rim light, hit flash and ash dissolve, with cloth weave detail in object space. A figure or a weapon is one mesh of many kinds of stuff (whole.ts): each point knows the number of its kind, and what that means is looked up here. */
export function patchCharacter(mat: THREE.MeshStandardMaterial, shared: Shared, u: CharUniforms, outline = false) {
  const worn = !!mat.map, stuff = { value: new Float32Array(STUFFS * 4) }, lit = { value: new Float32Array(STUFFS * 3) }; mat.userData.show = () => { stuff.value.set(mat.userData.stuff); lit.value.set(mat.userData.lit); }; mat.userData.show(); // a painted picture carries its own folds and grime, so the noise goes easy on it
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, u, { uStuff: stuff, uLit: lit }); injectVaryings(s);
    s.vertexShader = s.vertexShader.replace('varying vec3 vHtN;', `varying vec3 vHtN; varying vec3 vObj; varying vec4 vStuff; varying vec3 vLit; uniform vec4 uStuff[${STUFFS}]; uniform vec3 uLit[${STUFFS}];`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position; { int k=int(color.a*255.+.5); vStuff=uStuff[k]; vLit=uLit[k]; }');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; varying vec3 vObj; varying vec4 vStuff; varying vec3 vLit; uniform vec4 uFlash; uniform float uForm; uniform vec4 uRim; uniform vec3 uTint; ' + ASH)
      .replace('#include <color_fragment>', `#include <color_fragment>
        if(!gl_FrontFacing&&vStuff.z<.25) discard; // this kind has no other side
        float dn=ash(vObj); if(dn<uDissolve*1.15-.05) discard;
        float fs=uForm>.0 ? texture2D(tNoise,vec2((vHtW.x+vHtW.z*.8)*1.9,vHtW.y*.22-uTime*.9)).r : 0.; if(uForm>.5&&fs<.37) discard; // brushed streaks when a body turns to blood
        vec4 cw=texture2D(tNoise,vObj.xy*1.7+vObj.z); ${worn ? `diffuseColor.rgb*=uTint*(.80+.24*cw.r+.18*cw.a); if(!gl_FrontFacing&&vMapUv.x<.4063&&vMapUv.y>.375) diffuseColor.rgb=uTint*vec3(.030,.024,.088)*(.45+4.*dot(diffuseColor.rgb,vec3(.3,.6,.1))); // the coat and its sleeves are lined in indigo` : 'diffuseColor.rgb*=uTint*(.62+.45*cw.r+.35*cw.a);'}
        float wv=texture2D(tNoise,vObj.xy*9.+vObj.z*5.).a, inky=1.-${worn ? 'smoothstep(.010,.034,dot(sampledDiffuseColor.rgb' : 'smoothstep(.004,.022,dot(vColor.rgb'},vec3(.3,.6,.1))); diffuseColor.rgb*=1.+(wv-.5)*.36*(1.-inky)*step(.75,vStuff.z);
        diffuseColor.rgb=mix(diffuseColor.rgb,vColor.rgb,vStuff.w); // what glows is neither dyed nor worn`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=mix(vStuff.x,${worn ? '.5' : '.38'},inky*.9*(1.-vStuff.w)); // near-black hair is wet and catches the light`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor=vStuff.y;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance=vLit;')
      .replace('#include <opaque_fragment>', `
        float fr=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),2.6); outgoingLight+=uRim.rgb*uRim.a*fr*(.45+.55*saturate(vHtN.y+.45));
        float ed=smoothstep(.10,.0,dn-uDissolve*1.15+.05)*step(.001,uDissolve); outgoingLight+=vec3(2.6,.55,.18)*ed*2.;
        outgoingLight=mix(outgoingLight,mix(vec3(.045,.004,.006),vec3(.47,.046,.036),smoothstep(.42,.60,fs))+vec3(.75,.24,.19)*fr*smoothstep(.45,.7,fs),uForm*.94);
        ${outline ? '{ float g=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),1.5); outgoingLight=mix(outgoingLight,uFlash.rgb*(.16+.5*dn)+outgoingLight*vec3(1.1,.3,.3)+uFlash.rgb*2.8*smoothstep(.35,.95,g),uFlash.a); }' : 'outgoingLight=mix(outgoingLight,uFlash.rgb*2.2,uFlash.a);'}
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => (outline ? 'beast' : 'char') + (worn ? 'w' : '');
}
