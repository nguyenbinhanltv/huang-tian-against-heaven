import * as THREE from 'three';
import { damp, type Disposer } from '../util';
import { injectVaryings, type Shared } from './surface';

/** Boss stage: a flooded grey plain. Hard white glints come from a low back light on procedural normals. */
export class Flood {
  group = new THREE.Group();
  readonly tide = { value: new THREE.Vector4(-60, 0, 5, 0) }; // z, height, width, foam
  readonly ripples = { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)) }; // x, z, startTime, strength
  readonly sea = { value: new THREE.Vector3(0, 0, 0) }; // player x, z, storm swell 0-1
  readonly bodies = { value: [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)] }; // x, z, strength: who throws a streak on the water
  /** 1 while the camera sits at water level, where the sea must read as dark chop instead of a mirror. */ readonly low = { value: 0 };
  readonly glint = { value: new THREE.Color('#ffffff') };
  private ri = 0;
  constructor(shared: Shared, res: Disposer) {
    const g = res.add(new THREE.PlaneGeometry(260, 260, 280, 280)); g.rotateX(-Math.PI / 2);
    { const a = g.attributes.position!; const w = (v: number) => Math.sign(v) * 130 * Math.pow(Math.abs(v) / 130, 1.65); for (let i = 0; i < a.count; i++) a.setXYZ(i, w(a.getX(i)), 0, w(a.getZ(i))); } // cells shrink toward the arena, so crests keep a clean outline
    const m = res.add(new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.3, metalness: 0.0 }));
    const H = /* glsl */ `
      uniform vec4 uTide; uniform vec3 uSea; float htSwell(vec2 p){ float t=uTime; return sin(p.x*.16+p.y*.31+t*.9)*.05+sin(p.x*-.23+p.y*.19+t*.7)*.045+(texture2D(tNoise,p*.013+t*.008).r-.5)*.34; }
      // Bent, uneven crest. Every bend is measured from the player's own x, so the wave arrives exactly when the dodge window says.
      float htTide(vec2 p){ float w=texture2D(tNoise,vec2(p.x*.02,uTime*.02)).r, w0=texture2D(tNoise,vec2(uSea.x*.02,uTime*.02)).r, x=p.x-uSea.x;
        float bend=(w-w0)*8.+(sin(p.x*.11+uTime*.3)-sin(uSea.x*.11+uTime*.3))*2.4; float d=(p.y-uTide.x-bend)/uTide.z; d*=d>0.?1.6:.7; d=pow(abs(d)+1e-4,.72); float n=texture2D(tNoise,p*vec2(.055,.03)+uTime*.012).r-.5;
        float d2=(p.y-uTide.x+10.+bend*.6)/3.6; return uTide.y*(exp(-d*d)*(mix(.50,1.12,.5+.5*cos(x*.19))+n*.55)+.42*exp(-d2*d2)*(.6+.6*sin(p.x*.17+1.3))); }
      // [ref] Storm swell: three warped hill trains crossing at angles, kept low around the player so footing stays readable.
      float htHeave(vec2 p){ if(uSea.z<.003) return 0.; float t=uTime; vec2 q=p+vec2(sin(p.y*.07+t*.21)*4.,sin(p.x*.06-t*.17)*3.5);
        float a=pow(.5+.5*sin(q.x*.085+q.y*.21+t*.85),2.4)*1.7, b=pow(.5+.5*sin(-q.x*.15+q.y*.17+t*.7+1.7),2.8)*1.35, c=pow(.5+.5*sin(q.x*.26+q.y*.11+t*1.1+4.),3.)*.6;
        return (a+b+c-.5)*uSea.z*mix(.03,1.,smoothstep(2.5,12.,length(p-uSea.xy))); }`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uTide: this.tide, uRip: this.ripples, uGlint: this.glint, uSea: this.sea, uBody: this.bodies, uLow: this.low });
      injectVaryings(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform sampler2D tNoise; uniform float uTime,uLow; varying float vCrest;${H}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n { vec2 p=(modelMatrix*vec4(position,1.)).xz; float td=htTide(p); vCrest=td; transformed.y+=htSwell(p)*smoothstep(6.,40.,length(p))*1.6+td+htHeave(p)+uLow*((texture2D(tNoise,p*vec2(.045,.09)+uTime*vec2(.006,.02)).r-.42)*.62+(texture2D(tNoise,p*vec2(.13,.21)-uTime*vec2(.01,.03)).r-.45)*.22)*smoothstep(40.,8.,length(p-vec2(0.,-3.))); transformed.z+=td*.35; }`);
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', `varying vec3 vHtN; varying float vCrest; uniform vec4 uRip[10]; uniform vec3 uGlint; uniform vec3 uBody[2]; uniform float uLow; ${H}
        // [ref] Wind fibres: thin slivers lying up and to the right. They bend the normal directly, so they stay crisp at any height scale.
        vec2 htFibre(vec2 p){ float t=uTime; vec2 w=texture2D(tNoise,p*.018-t*.005).rg-.5; float al=p.x*.93-p.y*.36, ac=p.x*.36+p.y*.93+w.x*5.; vec2 q=vec2(al*.36+w.y,ac*1.30+w.y*1.5);
          return vec2(texture2D(tNoise,q+vec2(-t*.02,t*.05)).r,texture2D(tNoise,q*vec2(1.7,1.9)+vec2(t*.03,t*.09)).r)-.5; }
        // Long crests lying across the view, broken up by a slow warp, with finer chop riding on top.
        float htChop(vec2 p,float far){ float t=uTime; vec2 w=(texture2D(tNoise,p*.011+t*.004).rg-.5); vec2 q=vec2(p.x*.55+p.y*.18,p.y)*.026+w*.11;
          return texture2D(tNoise,q+vec2(t*.004,t*.011)).r*1.15+texture2D(tNoise,q*2.7+vec2(-t*.009,t*.016)).r*.36+texture2D(tNoise,q*7.3+vec2(t*.02,t*.026)).r*.085*far+texture2D(tNoise,q*15.+vec2(-t*.03,t*.05)).r*.060*far*uSea.z; }
        float htSurf(vec2 p,float far){ float rise=htTide(p)+htHeave(p); /* unrolled down the face that looks at the camera */ return htChop(p+vec2(rise*.25,-rise*1.1),far)*(2.1+uTide.y*.35)*(1.+.5*uSea.z)+htSwell(p)*1.6+rise; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float far=1.-smoothstep(16.,48.,vFogDepth), e=max(.045,vFogDepth*.0035), hc=htChop(vHtW.xz+vec2(vHtW.y*.25,-vHtW.y*1.1),far); vec2 P0=vHtW.xz; float h0=htSurf(P0,far);
        vec2 slope=vec2(htSurf(P0+vec2(e,0.),far)-h0,htSurf(P0+vec2(0.,e),far)-h0)/e;
        for(int i=0;i<10;i++){ float a=uTime-uRip[i].z; if(a>0.&&a<2.4){ vec2 d=P0-uRip[i].xy; float L=length(d)+.001, x=L-a*4.2; slope+=d/L*cos(x*4.6)*exp(-x*x*.8)*uRip[i].w*(1.-a/2.4)*.9; } }
        slope*=mix(.38,.8,far); float patch0=smoothstep(.41,.62,texture2D(tNoise,vec2(P0.x*.017+P0.y*.007,P0.y*.034)+vec2(uTime*.003,uTime*.006)).r+(hc-.8)*.22); // [ref] light gathers in drifts, with smooth dark water between
        float gather=mix(mix(.10,1.,patch0),.55+.45*patch0,uSea.z); vec2 fib=htFibre(P0+vec2(0.,-h0*1.1)); slope+=vec2(fib.y*.6,fib.x*1.15+fib.y*1.3)*mix(.25,1.,far)*gather; slope*=mix(.62+.38*gather,1.,uSea.z); diffuseColor.rgb*=.55+.9*smoothstep(.55,1.05,hc);
        float lace=smoothstep(.10,.34,fib.x+fib.y*.6)*smoothstep(.90,1.2,hc)*far*gather*(.35+.65*uSea.z); float foam=smoothstep(.40,1.,vCrest/4.5)*smoothstep(.42,.78,texture2D(tNoise,P0*vec2(.10,.05)+vec2(0.,uTime*.10)).g+vCrest*.03)*uTide.w; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.47,.44),max(foam,lace*.55));
        // [ref] Long dark streak from each body toward the lens, torn a little by the waves.
        float streak=0.; for(int i=0;i<2;i++){ vec2 d=P0-uBody[i].xy, c=normalize(cameraPosition.xz-uBody[i].xy); float al=dot(d,c), ac=dot(d,vec2(-c.y,c.x))+slope.x*.35+(hc-.8)*.5; streak=max(streak,smoothstep(-.1,.5,al)*exp(-al*.17)*smoothstep(1.,.35,abs(ac)/(.42+.055*max(al,0.)))*uBody[i].z); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize((viewMatrix*vec4(-slope.x,1.,-slope.y,0.)).xyz);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular=pow(reflectedLight.directSpecular*mix(.055,.26,far)*mix(.22,1.,smoothstep(.06,.42,normalize(cameraPosition-vHtW).y)),vec3(1.35));')
        .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vViewPosition); float fr=pow(1.-saturate(dot(normal,V)),3.); outgoingLight+=uMist*(fr*.62+.036)*(1.-.50*uSea.z*far); float hill=smoothstep(.20,1.,htHeave(P0)*.30+vCrest*.27); outgoingLight*=1.-.48*hill*uSea.z*(1.-fr); outgoingLight+=vec3(.34,.135,.040)*pow(hill,2.5)*uSea.z*(.10+.90*fr)*(.2+1.3*texture2D(tNoise,vHtW.xy*.11+uTime*.01).r); if(uLow>.001){ // [ref 94 s] water level: near-black troughs, grey crests, spray caught on the lips
          float g1=texture2D(tNoise,P0*vec2(.21,.40)+vec2(uTime*.02,uTime*.05)).r, g2=texture2D(tNoise,P0*vec2(.80,1.5)-vec2(uTime*.03,uTime*.07)).r, g3=texture2D(tNoise,P0*vec2(.42,.80)+vec2(0.,uTime*.03)).a; float lip=smoothstep(.40,.78,g1*.42+g2*.33+g3*.25), nearK=smoothstep(60.,6.,vFogDepth);
          float fleck=texture2D(tNoise,P0*vec2(2.1,3.7)+vec2(uTime*.05,0.)).a; vec3 lo=mix(uMist*vec3(.085,.075,.065),uMist*vec3(.60,.57,.53),lip*(.65+.35*fleck))+vec3(.62,.60,.57)*smoothstep(.70,.95,fleck)*smoothstep(.45,.85,lip); outgoingLight=mix(outgoingLight,lo+outgoingLight*.16,uLow*nearK); }
        outgoingLight=min(outgoingLight*(1.-.74*streak),vec3(1.7)); }\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'flood';
    const w = new THREE.Mesh(g, m); w.receiveShadow = true; w.frustumCulled = false; w.name = 'water'; this.group.add(w);
  }
  /** Ease the storm swell in and out and keep its calm patch under the player. */
  update(p: THREE.Vector3, storm: boolean, dt: number, low = false) { this.low.value = low ? 1 : damp(this.low.value, 0, 2.2, dt); const s = this.sea.value; s.set(p.x, p.z, damp(s.z, storm ? 1 : 0, storm ? 1.5 : 0.9, dt)); }
  ripple(x: number, z: number, t: number, k = 1) { this.ripples.value[this.ri]!.set(x, z, t, k); this.ri = (this.ri + 1) % 10; }
}
