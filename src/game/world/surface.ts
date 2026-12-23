import * as THREE from 'three';

/** Uniforms shared by reference across every patched material: update once, applies everywhere. */
export interface Shared {
  [k: string]: THREE.IUniform;
  uTime: { value: number }; tNoise: { value: THREE.Texture }; uGobo: { value: number }; uFogLow: { value: THREE.Vector3 };
  uWind: { value: number }; uPush: { value: THREE.Vector4[] }; uShock: { value: THREE.Vector4 }; uMist: { value: THREE.Color };
}
export const makeShared = (noise: THREE.Texture): Shared => ({
  uTime: { value: 0 }, tNoise: { value: noise }, uGobo: { value: 1 }, uFogLow: { value: new THREE.Vector3(-16, 3, 0) }, uWind: { value: 1 },
  uPush: { value: Array.from({ length: 8 }, () => new THREE.Vector4(0, -99, 0, 0)) }, uShock: { value: new THREE.Vector4(0, 0, 0, 0) }, uMist: { value: new THREE.Color('#888') },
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
export function patchDiorama(mat: THREE.MeshStandardMaterial, shared: Shared, kind: 'stone' | 'rock' | 'wood' | 'leaf' | 'metal' | 'glow') {
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared); injectVaryings(s);
    if (kind === 'glow') { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `totalEmissiveRadiance *= .35+.9*smoothstep(.3,.75,texture2D(tNoise,vHtW.xz*.05+uTime*.02).r);`); return; }
    const body = {
      stone: `vec4 a=htTri(vHtW,N,.23), b=htTri(vHtW,N,.9); float cr=smoothstep(.70,.90,a.g*.75+b.g*.25);
        diffuseColor.rgb*=mix(.55,1.25,a.r)*(.72+.5*b.a); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.30,.29,.34),cr);
        float moss=smoothstep(.52,.72,a.r*.6+b.r*.4)*smoothstep(.2,.9,N.y); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.08,.125),moss*.7); htH=b.a*.5+a.r*.5-cr*.9;`,
      rock: `vec4 a=htTri(vHtW*vec3(1.,1.8,1.),N,.10), b=htTri(vHtW*vec3(1.,1.5,1.),N,.42); float cr=smoothstep(.62,.85,a.g);
        diffuseColor.rgb*=mix(.4,1.5,a.r*.5+b.a*.5); diffuseColor.rgb*=mix(1.,.35,cr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.12,.20)*(.5+b.a),smoothstep(.45,.95,N.y)*.55); htH=a.r*1.6+b.a*.7+a.g*.9-cr;`,
      wood: `vec4 b=htTri(vHtW*vec3(3.,.6,3.),N,.7); diffuseColor.rgb*=.45+1.1*b.g; htH=b.g*.8;`,
      leaf: `diffuseColor.rgb*=.8+.5*texture2D(tNoise,vHtW.xz*.6).a;`,
      metal: `vec4 b=htTri(vHtW,N,.8); diffuseColor.rgb*=.5+.9*b.r; htH=b.a*.3;`,
    }[kind];
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>\nfloat htH=0.; { vec3 N=normalize(vHtN); ${body} float up=smoothstep(-.1,.7,N.y); diffuseColor.rgb*=mix(1.,htGobo(vHtW.xz+vHtW.y*.4),.35+.65*up); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n normal=htBump(normal,htH,${kind === 'rock' ? '.22' : '.05'});`);
  };
  mat.customProgramCacheKey = () => 'dio-' + kind;
  if (kind === 'leaf') mat.side = THREE.DoubleSide;
}

export interface CharUniforms { [k: string]: THREE.IUniform; uFlash: { value: THREE.Vector4 }; uDissolve: { value: number }; uRim: { value: THREE.Vector4 }; uTint: { value: THREE.Color } }
export const makeCharUniforms = (rim: THREE.ColorRepresentation, k: number, tint: THREE.ColorRepresentation = '#ffffff'): CharUniforms => {
  const c = new THREE.Color(rim); return { uFlash: { value: new THREE.Vector4(1, 1, 1, 0) }, uDissolve: { value: 0 }, uRim: { value: new THREE.Vector4(c.r, c.g, c.b, k) }, uTint: { value: new THREE.Color(tint) } };
};
/** Characters: rim light, hit flash and ash dissolve, with cloth weave detail in object space. */
export function patchCharacter(mat: THREE.MeshStandardMaterial, shared: Shared, u: CharUniforms) {
  const glow = mat.name === 'glow';
  mat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared, u); injectVaryings(s);
    s.vertexShader = s.vertexShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; varying vec3 vObj;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj=position;');
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; varying vec3 vObj; uniform vec4 uFlash; uniform float uDissolve; uniform vec4 uRim; uniform vec3 uTint;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float dn=texture2D(tNoise,vObj.xy*.9+vObj.z*.7).r*.7+texture2D(tNoise,vObj.zy*2.3).a*.3; if(dn<uDissolve*1.15-.05) discard;
        ${glow ? '' : 'vec4 cw=texture2D(tNoise,vObj.xy*1.7+vObj.z); diffuseColor.rgb*=uTint*(.62+.45*cw.r+.35*cw.a);'}`)
      .replace('#include <opaque_fragment>', `
        float fr=pow(1.-saturate(dot(normalize(normal),normalize(vViewPosition))),2.6); outgoingLight+=uRim.rgb*uRim.a*fr*(.45+.55*saturate(vHtN.y+.45));
        float ed=smoothstep(.10,.0,dn-uDissolve*1.15+.05)*step(.001,uDissolve); outgoingLight+=vec3(2.6,.55,.18)*ed*2.;
        outgoingLight=mix(outgoingLight,uFlash.rgb*2.2,uFlash.a); 
        #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'char-' + (glow ? 'g' : 'b');
}
