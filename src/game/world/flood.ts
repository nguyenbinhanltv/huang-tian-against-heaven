import * as THREE from 'three';
import { damp, type Disposer } from '../util';
import { Shades } from '../vfx/shades';
import { injectVaryings, type Shared } from './surface';

/** Boss stage: a flooded grey plain. Hard white glints come from a low back light on procedural normals. */
export class Flood {
  group = new THREE.Group();
  readonly cutLine = { value: new THREE.Vector4(0, 0, 0, 1) }; // start x, z, direction x, z
  readonly cutAge = { value: new THREE.Vector2(9, 0) }; // seconds since the cut, how open it still is
  readonly mound = { value: new THREE.Vector3(0, 0, 0) }; // where the great swells stand, x and z
  readonly ripples = { value: Array.from({ length: 10 }, () => new THREE.Vector4(0, 0, -99, 0)) }; // x, z, startTime, strength
  /** When the last of them began: once it has run out, no point of the water asks after any. */ private rung = { value: -99 };
  readonly sea = { value: new THREE.Vector3(0, 0, 0) }; // player x, z, storm swell 0-1
  readonly bodies = { value: Array.from({ length: 4 }, () => new THREE.Vector3(0, 0, 0)) }; // x, z, strength: who throws a streak on the water; the last two are false
  /** 1 while the sea lies like glass and the streaks upon it are shadows with a shape. */ readonly glass = { value: 0 };
  /** 1 while the camera sits at water level, where the sea must read as dark chop instead of a mirror. */ readonly low = { value: 0 };
  readonly glint = { value: new THREE.Color('#ffffff') };
  private ri = 0;
  constructor(shared: Shared, res: Disposer, shades: Shades, lean: THREE.Texture) {
    const g = res.add(new THREE.PlaneGeometry(2, 2, 200, 200)); g.rotateX(-Math.PI / 2);
    { const a = g.attributes.position!; const w = (v: number) => { const u = Math.abs(v); return Math.sign(v) * (30 * (Math.exp(2.05 * u) - 1) + 550 * Math.pow(u, 14)); }; for (let i = 0; i < a.count; i++) a.setXYZ(i, w(a.getX(i)), 0, w(a.getZ(i))); } // cells grow from 0.6 m in the arena to 1.5 m at its far side, so crests keep a clean outline and none is smaller than it need be
    const m = res.add(new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.3, metalness: 0.0 }));
    const H = /* glsl */ `
      uniform vec4 uCut; uniform vec2 uAge; uniform vec3 uSea,uMound; float htSwell(vec2 p){ float t=uTime; return sin(p.x*.16+p.y*.31+t*.9)*.05+sin(p.x*-.23+p.y*.19+t*.7)*.045+(texture2D(tNoise,p*.013+t*.008).r-.5)*.34; }
      // [ref 116.2 s] The cut: a dark groove with a lip thrown up on both sides, running away from the boss.
      vec3 htLine(vec2 p){ vec2 d=p-uCut.xy; float al=dot(d,uCut.zw), ac=dot(d,vec2(-uCut.w,uCut.z))+sin(al*.21)*.45+sin(al*.083+1.)*.7; return vec3(al,ac,smoothstep(-1.,5.,al)*smoothstep(0.,10.,uAge.x*230.-al)*uAge.y); }
      float htGroove(vec2 p){ if(uAge.y<.003) return 0.; vec3 l=htLine(p); float a=abs(l.y); return l.z*(1.35*exp(-pow((a-2.5)/1.25,2.))-1.0*exp(-l.y*l.y/1.5))*(1.+.16*sin(l.x*.9)+.12*sin(l.x*2.3+1.)); }
      // [ref 113 to 116 s] Storm swell: a broad mound rises in front of the hero on either hand, more roll behind, and the hero keeps a shallow saddle between them.
      float htHeave(vec2 p){ if(uSea.z<.003) return 0.; float t=uTime; vec2 w=texture2D(tNoise,p*.009+t*.0015).rg-.5; vec2 a=p-uMound.xy+w*9., q=p+w*14.;
        vec2 m1=(a-vec2(-13.5+sin(t*.31)*1.3,10.5))/vec2(11.5,5.2), m2=(a-vec2(21.,8.5+sin(t*.27)*.8))/vec2(13.,6.2), m3=(a-vec2(13.,-15.))/vec2(17.,6.5), m4=(a-vec2(-24.,-17.))/vec2(18.,5.5);
        float h=5.4*exp(-pow(dot(m1,m1),1.35))*(1.+.06*sin(t*.8))+4.6*exp(-pow(dot(m2,m2),1.3))*(1.+.07*sin(t*.7+2.))+3.1*exp(-dot(m3,m3))+2.3*exp(-dot(m4,m4));
        float roll=pow(.5+.5*sin(q.y*.20+q.x*.035+t*.75),2.2)*1.7+pow(.5+.5*sin(q.y*.13-q.x*.075+t*.55+1.7),2.6)*1.5; h+=roll*smoothstep(12.,34.,length(a));
        return h*uSea.z*mix(.05,1.,smoothstep(1.5,9.,length(p-uSea.xy))); }`;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { uCut: this.cutLine, uAge: this.cutAge, uMound: this.mound, uRip: this.ripples, uRung: this.rung, uGlint: this.glint, uSea: this.sea, uBody: this.bodies, uLow: this.low, uGlass: this.glass, tShade: { value: shades.rt.texture }, tLean: { value: lean } });
      injectVaryings(s);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nuniform sampler2D tNoise; uniform float uTime,uLow; varying float vCrest; varying vec2 vBig;${H}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>\n { vec2 p=(modelMatrix*vec4(position,1.)).xz; float td=htGroove(p), hv=htHeave(p); vCrest=hv; vBig=uSea.z<.003?vec2(0.):vec2(htHeave(p+vec2(.4,0.))-hv,htHeave(p+vec2(0.,.4))-hv)/.4; transformed.y+=htSwell(p)*smoothstep(6.,40.,length(p))*1.6+td+hv+uLow*((texture2D(tNoise,p*vec2(.045,.09)+uTime*vec2(.006,.02)).r-.42)*.62+(texture2D(tNoise,p*vec2(.13,.21)-uTime*vec2(.01,.03)).r-.45)*.22)*smoothstep(40.,8.,length(p-vec2(0.,-3.))); }`);
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', `varying vec3 vHtN; varying float vCrest; varying vec2 vBig; float rings; uniform vec4 uRip[10]; uniform float uRung; uniform vec3 uGlint; uniform vec3 uBody[4]; uniform float uLow,uGlass; uniform sampler2D tShade,tLean; ${H}
        // [ref] Wind fibres: thin slivers lying up and to the right. They bend the normal directly, so they stay crisp at any height scale.
        vec2 htFibre(vec2 p){ float t=uTime; vec2 w=texture2D(tNoise,p*.018-t*.005).rg-.5; float al=p.x*.93-p.y*.36, ac=p.x*.36+p.y*.93+w.x*5.; vec2 q=vec2(al*.36+w.y,ac*1.30+w.y*1.5);
          return vec2(texture2D(tNoise,q+vec2(-t*.02,t*.05)).r,texture2D(tNoise,q*vec2(1.7,1.9)+vec2(t*.03,t*.09)).r)-.5; }
        // [ref 113 s] Fine relief of the storm sea: strands combed along the wind and down the faces.
        vec3 htComb(vec2 p){ return vec3((texture2D(tNoise,p*.011+uTime*.002).rg-.5),.45+.9*smoothstep(.25,.75,texture2D(tNoise,p*.021+3.1).r)); } // slow warp, and where the sea is lively
        float htStrand(vec2 p,vec3 k,out vec2 s){ vec2 q=vec2(p.x*.96-p.y*.28,p.x*.28+p.y*.96)+k.xy*vec2(9.,8.), q2=vec2(p.x*.80+p.y*.60,-p.x*.60+p.y*.80)+k.xy*vec2(-3.,3.); float t=uTime;
          vec3 a=texture2D(tLean,q*vec2(.016,.060)+vec2(t*.004,t*.010)).rgb, b=texture2D(tLean,q*vec2(.045,.17)+vec2(-t*.007,t*.018)).rgb, c=texture2D(tLean,q2*vec2(.10,.27)+vec2(t*.012,t*.02)).rgb;
          vec2 g=a.yz*vec2(.028,.105)+b.yz*vec2(.0297,.1122)*k.z, h=c.yz*vec2(.035,.0945)*k.z; s=vec2(g.x*.96+g.y*.28+h.x*.80-h.y*.60,g.y*.96-g.x*.28+h.x*.60+h.y*.80); return a.x*1.75+(b.x*.66+c.x*.35)*k.z; }
        // Backlit sea: level water mirrors the low sun, faces turned to the lens go dark and glow brown where they are thin, and haze swallows the far side.
        vec3 htStorm(vec2 p,vec3 wp){ vec3 tc=cameraPosition-wp; float D=length(tc); vec3 V=tc/D; float e=max(.05,D*.0016); float b0=vCrest, g0=htGroove(p); vec2 big=vBig+vec2(htGroove(p+vec2(e*4.,0.))-g0,htGroove(p+vec2(0.,e*4.))-g0)/(e*4.); b0+=g0;
          vec2 u=p+vec2(b0*.5,-b0*1.3); vec3 comb=htComb(u); vec2 s; float h0=htStrand(u,comb,s); s*=mix(1.,.45,smoothstep(45.,130.,D));
          vec3 n=normalize(vec3(-big.x-s.x,1.,-big.y-s.y)), R=reflect(-V,n); R.y=abs(R.y); float nv=max(dot(n,V),.0), F=.035+.965*pow(1.-nv,4.2); vec3 L=normalize(vec3(-.09,.32,-1.)); float g=max(dot(R,L),0.);
          float face=smoothstep(.0,.55,-big.y), thin=smoothstep(.6,5.2,b0)*face; vec3 body=mix(vec3(.030,.021,.016),vec3(.235,.135,.068),thin*smoothstep(.12,.85,.65*texture2D(tNoise,p*vec2(.05,.09)).r+.35*texture2D(tNoise,p*vec2(.17,.31)+3.).r)*smoothstep(.2,1.3,h0));
          vec3 env=uMist*mix(1.0,.22,smoothstep(.12,.70,R.y))+vec3(1.,.70,.42)*pow(g,9.)*.30; vec3 glint=vec3(1.,.80,.56)*(pow(g,30.)*.22+pow(g,200.)*1.05);
          float crest=smoothstep(1.25,1.75,h0+b0*.03), lace=crest*(.25+.75*texture2D(tNoise,u*vec2(.9,1.7)).a); vec3 c=body*(1.-F)+env*F*1.25+uMist*lace*.30*(.4+.6*smoothstep(1.,4.,b0));
          if(uAge.y>.003){ vec3 l=htLine(p); float a=abs(l.y), rake=texture2D(tNoise,vec2(l.x*.085-a*.13,a*.045)).r, fine=texture2D(tNoise,vec2(l.x*.32-a*.5,a*.13)).a; float lip=smoothstep(1.1,2.1,a)*smoothstep(9.5*rake+1.5,1.8,a); float fm=l.z*lip*(.35+.65*fine)*smoothstep(.25,.62,rake+.35*smoothstep(4.,2.,a)); c=mix(c,vec3(.60,.55,.49)*(.55+.6*fine),clamp(fm*1.25,0.,1.)); c*=1.-.55*l.z*exp(-l.y*l.y*.7); }
          float k=1.-exp(-pow(max(D-44.,0.)/50.,1.5)); return mix(c,uMist*.98,k)+min(glint*F*4.2,vec3(1.05,.86,.62))*mix(1.,.11,k); }
        // [ours] A man seen only by his shadow: his picture, laid down from his feet toward the lens at twice his height. al runs along it, ac across, both in metres; it softens as it goes.
        ${Shades.glsl} float htMan(float al,float ac,float tile){ float s=al/(SHADE_WIN.y*2.); vec2 q=vec2(.5-ac/SHADE_WIN.x,s); if(q.x<.01||q.x>.99||s<0.||s>.995) return 0.; return texture2D(tShade,vec2((q.x+tile)*.5,q.y),.4+3.2*s).r*smoothstep(1.,.55,s)*(1.-.35*s); }
        // Long crests lying across the view, broken up by a slow warp, with finer chop riding on top.
        float chop; vec2 chopLean; // its height, and how it leans
        void htChop(vec2 p,float far){ float t=uTime; vec2 q=vec2(p.x*.55+p.y*.18,p.y)*.026+(texture2D(tNoise,p*.011+t*.004).rg-.5)*.11; vec3 a=texture2D(tLean,q+vec2(t*.004,t*.011)).rgb, b=texture2D(tLean,q*2.7+vec2(-t*.009,t*.016)).rgb, c=texture2D(tLean,q*7.3+vec2(t*.02,t*.026)).rgb*far;
          chop=a.x*1.15+b.x*.36+c.x*.085; vec2 g=a.yz*1.15+b.yz*.972+c.yz*.6205; if(uSea.z>.003){ vec3 d=texture2D(tLean,q*15.+vec2(-t*.03,t*.05),1.).rgb*far*uSea.z; chop+=d.x*.06; g+=d.yz*.9; } chopLean=vec2(g.x*.55,g.x*.18+g.y)*.026; }
        /* how the long swell leans; its height itself is asked for once */ vec2 htLean(vec2 p){ float a=cos(p.x*.16+p.y*.31+uTime*.9)*.05, b=cos(p.x*-.23+p.y*.19+uTime*.7)*.045; return vec2(a*.16-b*.23,a*.31+b*.19)*1.6; }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
        float far=1.-smoothstep(16.,48.,vFogDepth), e=max(.045,vFogDepth*.0035), hc=.8; rings=0.; vec2 P0=vHtW.xz, slope=vec2(0.); if(uSea.z<.45){ /* the storm has its own surface, and both are only worked out while they cross */ float rise=vCrest, k=2.1*(1.+.5*uSea.z); vec2 up=vBig; if(uAge.y>.003){ float g0=htGroove(P0); rise+=g0; up+=vec2(htGroove(P0+vec2(e,0.))-g0,htGroove(P0+vec2(0.,e))-g0)/e; }
        htChop(P0+vec2(rise*.25,-rise*1.1),far); /* unrolled down the face that looks at the camera */ hc=chop; float h0=chop*k+rise+htSwell(P0)*1.6; slope=chopLean*k+up*(1.+k*dot(chopLean,vec2(.25,-1.1)))+htLean(P0);
        float calm=1.-.93*uGlass; slope*=calm; /* a sea of glass, and on it every ring can be read */ if(uTime-uRung<2.4) for(int i=0;i<10;i++){ float a=uTime-uRip[i].z; if(a>0.&&a<2.4){ vec2 d=P0-uRip[i].xy; float L=length(d)+.001, x=L-a*mix(4.2,1.7,uGlass); float k=uRip[i].w*(1.-a/2.4); slope+=d/L*cos(x*4.6)*exp(-x*x*.8)*k*.9; if(uGlass>.01) rings=max(rings,k*(exp(-x*x*70.)+.55*exp(-(x+.42)*(x+.42)*90.))*smoothstep(0.,.25,a)); } }
        slope*=mix(.38,.8,far); float patch0=smoothstep(.41,.62,texture2D(tNoise,vec2(P0.x*.017+P0.y*.007,P0.y*.034)+vec2(uTime*.003,uTime*.006)).r+(hc-.8)*.22); // [ref] light gathers in drifts, with smooth dark water between
        float gather=mix(mix(.10,1.,patch0),.55+.45*patch0,uSea.z); vec2 fib=htFibre(P0+vec2(0.,-h0*1.1)); slope+=vec2(fib.y*.6,fib.x*1.15+fib.y*1.3)*mix(.25,1.,far)*gather*calm; slope*=mix(.62+.38*gather,1.,uSea.z); diffuseColor.rgb*=.55+.9*smoothstep(.55,1.05,hc);
        float lace=smoothstep(.10,.34,fib.x+fib.y*.6)*smoothstep(.90,1.2,hc)*far*gather*(.35+.65*uSea.z); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.47,.44),lace*.55*calm); }
        // [ref] Long dark streak from each body toward the lens, torn a little by the waves.
        float streak=0.; if(uGlass>.01) for(int i=0;i<4;i++){ if(uBody[i].z<.01) continue; vec2 d=P0-uBody[i].xy, c=normalize(cameraPosition.xz-uBody[i].xy); float al=dot(d,c), ac=dot(d,vec2(-c.y,c.x)); if(al<0.||al>8.||abs(ac)>3.) continue; ac+=slope.x*.22+(texture2D(tNoise,P0*vec2(.11,.23)+uTime*.012).r-.45)*.09*al; streak=max(streak,htMan(al+slope.y*.2,ac,i==0?0.:1.)*uBody[i].z*uGlass); }
        if(uGlass<.99) for(int i=0;i<2;i++){ vec2 d=P0-uBody[i].xy, c=normalize(cameraPosition.xz-uBody[i].xy); float al=dot(d,c), ac=dot(d,vec2(-c.y,c.x))+slope.x*.35+(hc-.8)*.5; streak=max(streak,smoothstep(-.1,.5,al)*exp(-al*.17)*smoothstep(1.,.35,abs(ac)/(.42+.055*max(al,0.)))*uBody[i].z*(1.-uGlass)); }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=normalize((viewMatrix*vec4(-slope.x,1.,-slope.y,0.)).xyz);')
        // Once the storm stands, its own colours are all that is seen: sun, shadow and lamps are not worked out for it.
        .replace('#include <lights_physical_fragment>', 'if(uSea.z<.45){\n#include <lights_physical_fragment>')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n reflectedLight.directSpecular=pow(reflectedLight.directSpecular*mix(.055,.26,far)*mix(.22,1.,smoothstep(.06,.42,normalize(cameraPosition-vHtW).y)),vec3(1.35)); }')
        .replace('#include <opaque_fragment>', `{ vec3 V=normalize(vViewPosition); float fr=pow(1.-saturate(dot(normal,V)),3.); outgoingLight+=uMist*(fr*.62+.036)*(1.-.50*uSea.z*far); if(uSea.z>.12) outgoingLight=mix(outgoingLight,htStorm(P0,vHtW),smoothstep(.12,.45,uSea.z)); if(uLow>.001){ // [ref 94 s] water level: near-black troughs, grey crests, spray caught on the lips
          float g1=texture2D(tNoise,P0*vec2(.21,.40)+vec2(uTime*.02,uTime*.05)).r, g2=texture2D(tNoise,P0*vec2(.80,1.5)-vec2(uTime*.03,uTime*.07)).r, g3=texture2D(tNoise,P0*vec2(.42,.80)+vec2(0.,uTime*.03)).a; float lip=smoothstep(.40,.78,g1*.42+g2*.33+g3*.25), nearK=smoothstep(60.,6.,vFogDepth);
          float fleck=texture2D(tNoise,P0*vec2(2.1,3.7)+vec2(uTime*.05,0.)).a; vec3 lo=mix(uMist*vec3(.085,.075,.065),uMist*vec3(.60,.57,.53),lip*(.65+.35*fleck))+vec3(.62,.60,.57)*smoothstep(.70,.95,fleck)*smoothstep(.45,.85,lip); outgoingLight=mix(outgoingLight,lo+outgoingLight*.16,uLow*nearK); }
        if(uGlass>.001){ /* a pale mirror under a sky without wind: light toward the far shore, ink where somebody stands */ float up=normalize(cameraPosition-vHtW).y, sheen=texture2D(tNoise,P0*vec2(.006,.021)+uTime*.0012).r; float cl=smoothstep(.36,.66,sheen*.7+.3*texture2D(tNoise,P0*vec2(.017,.062)-uTime*.002).r); vec3 mir=mix(vec3(.86,.62,.42),mix(vec3(.30,.27,.31),vec3(.085,.085,.125),smoothstep(.70,.94,up)),smoothstep(.44,.74,up)); mir*=.62+.62*cl; mir+=vec3(.42,.28,.16)*exp(-pow((P0.x-cameraPosition.x)/7.,2.))*smoothstep(.86,.46,up); outgoingLight=mix(outgoingLight,mir+outgoingLight*.08,uGlass*.94); outgoingLight+=vec3(1.,.93,.84)*rings*.30*uGlass; }
        outgoingLight=min(outgoingLight*(1.-mix(.74,.90,uGlass)*streak),vec3(1.7)); }\n#include <opaque_fragment>`);
    };
    m.customProgramCacheKey = () => 'flood';
    const w = new THREE.Mesh(g, m); w.receiveShadow = true; w.frustumCulled = false; w.name = 'water'; this.group.add(w);
  }
  /** Ease the storm swell in and out and keep its calm patch under the player. */
  update(p: THREE.Vector3, storm: boolean, dt: number, low = false, still = false) {
    this.glass.value = still ? Math.min(1, damp(this.glass.value, 1.04, 1.5, dt)) : this.glass.value < 0.004 ? 0 : damp(this.glass.value, 0, 3, dt);
    const m = this.mound.value, a = this.cutAge.value; m.x = damp(m.x, p.x, 0.22, dt); m.y = damp(m.y, p.z, 0.22, dt); a.x += dt; a.y = Math.max(0, 1 - Math.max(0, a.x - 0.5) / 1.5) ** 1.5;
    this.low.value = low ? 1 : damp(this.low.value, 0, 2.2, dt); const s = this.sea.value; s.set(p.x, p.z, damp(s.z, storm ? 1.03 : 0, storm ? 1.5 : 1.7, dt)); s.z = Math.min(1, s.z); }
  /** Call the swells up round `p`. */
  raise(p: THREE.Vector3) { this.mound.value.set(p.x, p.z, 0); }
  /** Open the sea from `a` along the unit vector `dir`. */
  cut(a: THREE.Vector3, dir: THREE.Vector3) { this.cutLine.value.set(a.x, a.z, dir.x, dir.z); this.cutAge.value.set(0, 1); }
  calm() { this.cutAge.value.set(9, 0); }
  ripple(x: number, z: number, t: number, k = 1) { this.rung.value = t; this.ripples.value[this.ri]!.set(x, z, t, k); this.ri = (this.ri + 1) % 10; }
}
