import * as THREE from 'three';
import type { Disposer } from '../util';
import { injectVaryings, type Shared } from './surface';

/** Boss stage: a flooded grey plain. Hard white glints come from a low back light on procedural normals. */
export class Flood {
  group = new THREE.Group();
  readonly tide = { value: new THREE.Vector4(-60, 0, 5, 0) }; // z, height, width, foam
  readonly ripples = { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)) }; // x, z, startTime, strength
  readonly glint = { value: new THREE.Color('#ffffff') };
  private ri = 0;
  constructor(shared: Shared, res: Disposer) {
    const g = res.add(new THREE.PlaneGeometry(260, 260, 220, 220)); g.rotateX(-Math.PI / 2);
    const m = res.add(new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.3, metalness: 0.0 }));
    const H = /* glsl */ `
      uniform vec4 uTide; float htSwell(vec2 p){ float t=uTime; return sin(p.x*.16+p.y*.31+t*.9)*.05+sin(p.x*-.23+p.y*.19+t*.7)*.045+(texture2D(tNoise,p*.013+t*.008).r-.5)*.34; }
      float htTide(vec2 p){ float w=texture2D(tNoise,vec2(p.x*.02,uTime*.02)).r; float d=(p.y-uTide.x-(w-.5)*5.)/uTide.z; d*=d>0.?1.75:.8; float n=texture2D(tNoise,p*vec2(.055,.03)+uTime*.012).r-.5; return uTide.y*exp(-d*d)*(.72+.5*w+n*.34); }`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uTide: this.tide, uRip: this.ripples, uGlint: this.glint });
      injectVaryings(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform sampler2D tNoise; uniform float uTime; varying float vCrest;${H}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n { vec2 p=(modelMatrix*vec4(position,1.)).xz; float td=htTide(p); vCrest=td; transformed.y+=htSwell(p)*smoothstep(6.,40.,length(p))*1.6+td; transformed.z+=td*.35; }`);
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', `varying vec3 vHtN; varying float vCrest; uniform vec4 uRip[10]; uniform vec3 uGlint; ${H}
        // Long crests lying across the view, broken up by a slow warp, with finer chop riding on top.
        float htChop(vec2 p,float far){ float t=uTime; vec2 w=(texture2D(tNoise,p*.011+t*.004).rg-.5); vec2 q=vec2(p.x*.55+p.y*.18,p.y)*.026+w*.11;
          return texture2D(tNoise,q+vec2(t*.004,t*.011)).r*1.15+texture2D(tNoise,q*2.7+vec2(-t*.009,t*.016)).r*.36+texture2D(tNoise,q*7.3+vec2(t*.02,t*.026)).r*.085*far; }
        float htSurf(vec2 p,float far){ return htChop(p,far)*(2.1+uTide.y*.35)+htSwell(p)*1.6+htTide(p); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float far=1.-smoothstep(16.,48.,vFogDepth), e=max(.045,vFogDepth*.0035), hc=htChop(vHtW.xz,far); vec2 P0=vHtW.xz; float h0=htSurf(P0,far);
        vec2 slope=vec2(htSurf(P0+vec2(e,0.),far)-h0,htSurf(P0+vec2(0.,e),far)-h0)/e;
        for(int i=0;i<10;i++){ float a=uTime-uRip[i].z; if(a>0.&&a<2.4){ vec2 d=P0-uRip[i].xy; float L=length(d)+.001, x=L-a*4.2; slope+=d/L*cos(x*4.6)*exp(-x*x*.8)*uRip[i].w*(1.-a/2.4)*.9; } }
        slope*=mix(.38,.8,far); diffuseColor.rgb*=.55+.9*smoothstep(.55,1.05,hc);
        float foam=smoothstep(.40,1.,vCrest/4.5)*smoothstep(.42,.78,texture2D(tNoise,P0*vec2(.10,.05)+vec2(0.,uTime*.10)).g+vCrest*.03)*uTide.w; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.47,.44),foam);`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize((viewMatrix*vec4(-slope.x,1.,-slope.y,0.)).xyz);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular=pow(reflectedLight.directSpecular*mix(.055,.26,far)*mix(.22,1.,smoothstep(.06,.42,normalize(cameraPosition-vHtW).y)),vec3(1.35));')
        .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vViewPosition); float fr=pow(1.-saturate(dot(normal,V)),3.); outgoingLight+=uMist*(fr*.62+.036); outgoingLight=min(outgoingLight,vec3(1.7)); }\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'flood';
    const w = new THREE.Mesh(g, m); w.receiveShadow = true; w.frustumCulled = false; w.name = 'water'; this.group.add(w);
  }
  ripple(x: number, z: number, t: number, k = 1) { this.ripples.value[this.ri]!.set(x, z, t, k); this.ri = (this.ri + 1) % 10; }
}
