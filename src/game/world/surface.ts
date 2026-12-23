import * as THREE from 'three';

/** Uniforms shared by reference across every patched material: update once, applies everywhere. */
export interface Shared {
  [k: string]: THREE.IUniform;
  uTime: { value: number }; tNoise: { value: THREE.Texture }; uGobo: { value: number }; uFogLow: { value: THREE.Vector3 };
  uWind: { value: number }; uPush: { value: THREE.Vector4[] }; uShock: { value: THREE.Vector4 }; /** Chest of the hero, so foliage in front of it can thin out. */ uHero: { value: THREE.Vector3 }; uMist: { value: THREE.Color };
}
export const makeShared = (noise: THREE.Texture): Shared => ({
  uTime: { value: 0 }, tNoise: { value: noise }, uGobo: { value: 1 }, uFogLow: { value: new THREE.Vector3(-16, 3, 0) }, uWind: { value: 1 },
  uPush: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uShock: { value: new THREE.Vector4(0, 0, 0, 0) }, uHero: { value: new THREE.Vector3() }, uMist: { value: new THREE.Color('#888') },
});

export const COMMON = /* glsl */ `
uniform sampler2D tNoise; uniform float uTime; uniform float uGobo; uniform vec3 uFogLow; uniform vec3 uMist;
varying vec3 vHtW;
// Dappled canopy light sliding slowly over the ground.
float htGobo(vec2 p){ vec2 d=vec2(uTime*.0035,uTime*.0021); float a=texture2D(tNoise,p*.041+d).r, b=texture2D(tNoise,p*.12-d*1.7).a, c=texture2D(tNoise,p*.022+.4).r;
  float leaf=smoothstep(.46,.60,a*.62+b*.38); return mix(1., mix(.46,1.70,leaf)*mix(.70,1.12,smoothstep(.35,.65,c)), uGobo); }
vec3 htBump(vec3 N, float h, float s){ vec3 px=dFdx(-vViewPosition), py=dFdy(-vViewPosition); float hx=dFdx(h)*s, hy=dFdy(h)*s; vec3 r1=cross(py,N), r2=cross(N,px); float det=dot(px,r1); return normalize(abs(det)*N-sign(det)*(hx*r1+hy*r2)); }
vec4 htTri(vec3 p, vec3 n, float s){ vec3 w=pow(abs(n),vec3(4.)); w/=w.x+w.y+w.z; return texture2D(tNoise,p.zy*s)*w.x+texture2D(tNoise,p.xz*s)*w.y+texture2D(tNoise,p.xy*s)*w.z; }
`;
const FOG = /* glsl */ `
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

/** Weathered stone, rock, bark and bronze for the diorama. */
export function patchDiorama(mat: THREE.MeshStandardMaterial, shared: Shared, kind: 'summit' | 'altar' | 'crag' | 'stone' | 'rock' | 'wood' | 'leaf' | 'metal' | 'glow') {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared); injectVaryings(s);
    if (kind === 'glow') { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= .35+.9*smoothstep(.3,.75,texture2D(tNoise,vHtW.xz*.05+uTime*.02).r);`); return; }
    const body = {
      // Cobbled crown on the flat, bedded rock on the cliff below it.
      summit: `vec2 p=vHtW.xz; vec4 a=texture2D(tNoise,p*.045), b=texture2D(tNoise,p*.21), c=texture2D(tNoise,p*.83); float flt=smoothstep(.55,.85,N.y);
        vec2 wp=p+(b.rg-.5)*1.1+(c.rg-.5)*.22; float slab=1.-smoothstep(.36,.70,texture2D(tNoise,wp*.155).b), peb=1.-smoothstep(.36,.74,texture2D(tNoise,wp.yx*.37+.3).b), chip=1.-smoothstep(.3,.8,texture2D(tNoise,wp*.86).b);
        float hs=mix(peb*.55+chip*.2,slab*.85+chip*.15,smoothstep(.40,.62,a.r)); vec3 st=mix(vec3(.060,.057,.060),vec3(.235,.212,.185),b.r*.5+c.a*.55)*(.55+.6*hs)*(.7+.6*b.a);
        vec3 soil=mix(vec3(.020,.018,.022),vec3(.082,.060,.048),c.a*.7+b.a*.3), top=mix(soil,st,smoothstep(.16,.6,hs)); float moss=smoothstep(.50,.72,a.a*.5+b.r*.5); top=mix(top,mix(vec3(.060,.062,.040),vec3(.105,.068,.045),c.r)*(.5+c.a),moss*.6);
        vec4 ta=htTri(vHtW*vec3(1.,1.8,1.),N,.10), tb=htTri(vHtW*vec3(1.,1.5,1.),N,.42); vec3 cl=diffuseColor.rgb*mix(.45,1.7,ta.r*.5+tb.a*.5)*mix(1.,.4,smoothstep(.62,.85,ta.g));
        diffuseColor.rgb=mix(cl,top*(.55+1.5*diffuseColor.g),flt); htH=mix(ta.r*1.6+tb.a*.7+ta.g*.9,hs*.9+c.a*.28+b.r*.3,flt);`,
      // Eroded beds: lines wander with height on the steep parts and die out on the flats.
      altar: `vec4 a=htTri(vHtW,N,.11), b=htTri(vHtW,N,.47), c=htTri(vHtW,N,1.6); float y=vHtW.y+(a.r-.5)*.55+(b.r-.5)*.07, vein=smoothstep(.30,.02,abs(fract(y*5.+a.b)-.5))*smoothstep(.12,.5,b.a*.4+a.a*.6), bed=texture2D(tNoise,vec2(y*.42,a.a*.03+.3)).r, fine=.5+.5*sin(y*31.+a.b*6.), flt=smoothstep(.88,.985,N.y), cr=smoothstep(.64,.86,b.g);
        diffuseColor.rgb*=mix(.68,1.34,b.a*.5+c.a*.5)*mix(mix(.62,1.4,bed)*mix(.86,1.08,fine),1.,flt*.85)*mix(1.,.45,cr*.8)*mix(1.,.30,vein*(1.-flt)); htH=bed*.8*(1.-flt*.75)+fine*.22*(1.-flt)-vein*.7*(1.-flt)+b.r*.8+b.a*.4-cr*.6;`,
      stone: `vec4 a=htTri(vHtW,N,.23), b=htTri(vHtW,N,.9); float cr=smoothstep(.70,.90,a.g*.75+b.g*.25);
        diffuseColor.rgb*=mix(.55,1.25,a.r)*(.72+.5*b.a); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.30,.29,.34),cr);
        float moss=smoothstep(.52,.72,a.r*.6+b.r*.4)*smoothstep(.2,.9,N.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.08,.125),moss*.7); htH=b.a*.5+a.r*.5-cr*.9;`,
      rock: `vec4 a=htTri(vHtW*vec3(1.,1.8,1.),N,.10), b=htTri(vHtW*vec3(1.,1.5,1.),N,.42); float cr=smoothstep(.62,.85,a.g);
        diffuseColor.rgb*=mix(.4,1.5,a.r*.5+b.a*.5); diffuseColor.rgb*=mix(1.,.35,cr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.12,.20)*(.5+b.a),smoothstep(.45,.95,N.y)*.55); htH=a.r*1.6+b.a*.7+a.g*.9-cr;`,
      // Big weathered faces: broad streaks and seams, no small-scale scaling that would read as bark from afar.
      crag: `vec4 a=htTri(vHtW*vec3(1.,.55,1.),N,.055), b=htTri(vHtW*vec3(1.,1.6,1.),N,.19), c=htTri(vHtW,N,.7); float cr=max(smoothstep(.70,.92,a.g*.6+b.g*.4),smoothstep(.62,.9,htTri(vHtW*vec3(1.,.22,1.),N,.34).g)*.75);
        diffuseColor.rgb*=1.75*mix(.55,1.45,a.r*.6+b.r*.4)*(.78+.4*c.a)*mix(1.,.42,cr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.155,.15,.165)*(.6+.8*b.a),smoothstep(.5,.95,N.y)*.7); htP=(a.rga-.5)*1.0+(b.arg-.5)*.95+(c.gra-.5)*.5;`,
      wood: `vec4 b=htTri(vHtW*vec3(3.,.6,3.),N,.7); diffuseColor.rgb*=.45+1.1*b.g; htP=(b.gra-.5)*vec3(1.,.3,1.);`,
      leaf: `diffuseColor.rgb*=.8+.5*texture2D(tNoise,vHtW.xz*.6).a;`,
      metal: `vec4 b=htTri(vHtW,N,.8); diffuseColor.rgb*=.5+.9*b.r; htH=b.a*.3;`,
    }[kind];
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nfloat htH=0.; vec3 htP=vec3(0.); { vec3 N=normalize(vHtN); ${body} float up=smoothstep(-.1,.7,N.y); diffuseColor.rgb*=mix(1.,htGobo(vHtW.xz+vHtW.y*.4),.35+.65*up); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n ${kind === 'crag' || kind === 'wood' ? 'normal=normalize(normal+(viewMatrix*vec4(htP,0.)).xyz)' : `normal=htBump(normal,htH,${{ rock: '.22', summit: '.16', altar: '.075' }[kind as string] ?? '.05'})`};`);
  };
  mat.customProgramCacheKey = () => 'dio-' + kind;
  if (kind === 'leaf') mat.side = THREE.DoubleSide;
}

export interface CharUniforms { [k: string]: THREE.IUniform; uFlash: { value: THREE.Vector4 }; uDissolve: { value: number }; uForm: { value: number }; uRim: { value: THREE.Vector4 }; uTint: { value: THREE.Color } }
export const makeCharUniforms = (rim: THREE.ColorRepresentation, k: number, tint: THREE.ColorRepresentation = '#ffffff'): CharUniforms => {
  const c = new THREE.Color(rim); return { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uDissolve: { value: 0 }, uForm: { value: 0 }, uRim: { value: new THREE.Vector4(c.r, c.g, c.b, k) }, uTint: { value: new THREE.Color(tint) } };
};
/** Characters: rim light, hit flash and ash dissolve, with cloth weave detail in object space. */
export function patchCharacter(mat: THREE.MeshStandardMaterial, shared: Shared, u: CharUniforms) {
  const glow = mat.name === 'glow';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, u); injectVaryings(s);
    s.vertexShader = s.vertexShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; varying vec3 vObj; uniform vec4 uFlash; uniform float uDissolve,uForm; uniform vec4 uRim; uniform vec3 uTint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dn=texture2D(tNoise,vObj.xy*.9+vObj.z*.7).r*.7+texture2D(tNoise,vObj.zy*2.3).a*.3; if(dn<uDissolve*1.15-.05) discard;
        float fs=uForm>.0 ? texture2D(tNoise,vec2((vHtW.x+vHtW.z*.8)*1.9,vHtW.y*.22-uTime*.9)).r : 0.; if(uForm>.5&&fs<.37) discard; // brushed streaks when a body turns to blood
        ${glow ? '' : `vec4 cw=texture2D(tNoise,vObj.xy*1.7+vObj.z); diffuseColor.rgb*=uTint*(.62+.45*cw.r+.35*cw.a);
        float wv=texture2D(tNoise,vObj.xy*9.+vObj.z*5.).a, inky=1.-smoothstep(.004,.022,dot(vColor.rgb,vec3(.3,.6,.1))); ${mat.name === 'cloth' ? 'diffuseColor.rgb*=1.+(wv-.5)*.36*(1.-inky);' : ''}`}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        ${glow ? '' : 'roughnessFactor=mix(roughnessFactor,.38,inky*.9);'} // near-black hair is wet and catches the light`)
      .replace('#include <opaque_fragment>', `
        float fr=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),2.6); outgoingLight+=uRim.rgb*uRim.a*fr*(.45+.55*saturate(vHtN.y+.45));
        float ed=smoothstep(.10,.0,dn-uDissolve*1.15+.05)*step(.001,uDissolve); outgoingLight+=vec3(2.6,.55,.18)*ed*2.;
        outgoingLight=mix(outgoingLight,mix(vec3(.045,.004,.006),vec3(.47,.046,.036),smoothstep(.42,.60,fs))+vec3(.75,.24,.19)*fr*smoothstep(.45,.7,fs),uForm*.94);
        outgoingLight=mix(outgoingLight,uFlash.rgb*2.2,uFlash.a);
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'char-' + (glow ? 'g' : mat.name === 'cloth' ? 'c' : 'b');
}
