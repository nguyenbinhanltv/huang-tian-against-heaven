import * as THREE from 'three';
import { Disposer, Rng, TAU, smooth } from '../util';
import { MASK_SIZE, fbm, grassDensity, rustMask } from './noise';
import { coilBed, makeDragonTexture } from './dragon';
import { tufts, type Grass } from './grass';
import { injectVaryings, soak, type Shared } from './surface';

/** [ref] Where the meadow's grass stands: clumps of long lavender blades with short turf between them; colour drifts come from the plants in flora.ts. */
export function meadow(colliders: number[][], quality: number) {
  const rnd = new Rng(6), clump = (x: number, z: number) => smooth(0.40, 0.66, fbm(x * 0.55 + 3, z * 0.55, 4096, 77, 3));
  return tufts(rnd, { count: Math.round(62000 * quality), radius: 29.5, colliders, density: (x, z) => grassDensity(x, z), height: (x, z, d) => rnd.range(0.24, 0.36) * (0.55 + 0.45 * d) * (1 + 1.05 * clump(x, z)) * (1 - 0.8 * coilBed(x, z)) /* it lies bare enough to be seen */, rust: (x, z) => rustMask(x, z) * 0.07 + 0.008, dusk: 0 });
}

/** The cliff-top meadow: ground, lavender grass, small ochre flowers and the cloud sea below. */
export class Field {
  group = new THREE.Group(); /** Shared by every stage that stands above the clouds. */ sea = new THREE.Group();
  private cloud: THREE.ShaderMaterial;
  constructor(shared: Shared, mask: THREE.Texture, /** Where its tufts stand: see `meadow`. */ turf: readonly number[], res: Disposer, grass: Grass) {
    // Ground disc that falls away past the rim.
    const rings = 44, seg = 128, pos: number[] = [0, 0, 0], idx: number[] = [];
    for (let r = 1; r <= rings; r++) for (let s = 0; s < seg; s++) {
      const a = (s / seg) * TAU, R = 40 * Math.pow(r / rings, 0.9), x = Math.cos(a) * R, z = Math.sin(a) * R;
      const edge = 29.5 + 3.5 * (fbm(Math.cos(a) * 2 + 8, Math.sin(a) * 2 + 8, 4096, 3, 3) - 0.5) * 2, drop = smooth(edge - 1.5, edge + 5, R);
      pos.push(x, (fbm(x * 0.12 + 50, z * 0.12 + 50, 4096, 8, 3) - 0.5) * 0.5 * smooth(20, 27, R) - drop * drop * 19, z);
    }
    for (let s = 0; s < seg; s++) idx.push(0, 1 + ((s + 1) % seg), 1 + s);
    for (let r = 0; r < rings - 1; r++) for (let s = 0; s < seg; s++) { const a = 1 + r * seg + s, b = 1 + r * seg + ((s + 1) % seg); idx.push(a, b, a + seg, b, b + seg, a + seg); }
    const gg = res.add(new THREE.BufferGeometry()); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); gg.setIndex(idx); gg.computeVertexNormals();
    const gm = res.add(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 })), dragon = res.add(makeDragonTexture());
    gm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { tMask: { value: mask }, tDragon: { value: dragon } }); injectVaryings(s);
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; uniform sampler2D tMask,tDragon;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float htH, inlay, along, htGrain; { vec2 p=vHtW.xz; vec4 m=texture2D(tMask,p/${MASK_SIZE.toFixed(1)}+.5);
          vec4 a=texture2D(tNoise,p*.047), b=texture2D(tNoise,p*.21), c=texture2D(tNoise,p*.83);
          float cr=smoothstep(.70,.92,b.g*.7+a.g*.3)*(1.-m.r);
          // [ref] Rain-cut rills: long shallow ridges running down the bare path.
          vec2 rp=vec2(p.x*.94+p.y*.34,p.y*.94-p.x*.34)+(b.rg-.5)*1.5; float rill=texture2D(tNoise,rp*vec2(.52,.10)).g*.65+texture2D(tNoise,rp*vec2(1.35,.27)+.4).g*.35, cut=smoothstep(.44,.86,rill)*(1.-smoothstep(.1,.5,m.r));
          vec3 dirt=mix(vec3(.150,.118,.092),vec3(.46,.385,.30),a.r*.55+b.r*.45)*(.74+.42*c.a)*mix(1.12,.50,cut);
          vec3 turf=mix(vec3(.040,.046,.090),vec3(.15,.175,.32),b.a*.6+c.r*.4); turf=mix(turf,vec3(.20,.10,.06)*(.5+c.a),m.g*.16);
          vec3 cl=mix(dirt,turf,smoothstep(.12,.55,m.r+(c.a-.5)*.35)); cl=mix(cl,cl*vec3(.34,.30,.33),cr);
          float cliff=1.-smoothstep(.55,.9,normalize(vHtN).y); cl=mix(cl,vec3(.075,.068,.08)*(.4+1.4*texture2D(tNoise,vec2(p.x+p.y,vHtW.y*2.)*.09).g),cliff);
          float leaf=smoothstep(.80,.86,texture2D(tNoise,p*1.7).a)*smoothstep(.5,.7,a.b); cl=mix(cl,vec3(.42,.20,.08),leaf*.6);
          vec2 du=htCoil(p); inlay=texture2D(tDragon,vec2(du.x,du.y*.5+.5)).r*step(abs(du.y),1.)*step(.004,min(du.x,1.-du.x)); /* the seam in the angle falls between tail and head */ inlay*=smoothstep(.14,.46,b.a*.45+c.r*.35+a.r*.35)*(1.-.75*cliff); along=du.x+(c.a-.5)*.03; htGrain=smoothstep(.25,.7,c.r*.6+b.a*.4);
          cl=mix(cl,vec3(.60,.62,.56)*(.62+.55*c.a)*mix(1.,.80,m.r),inlay*.92); diffuseColor.rgb=cl*m.b*htGobo(p); htH=inlay*.30+b.r*.35+c.a*.30+texture2D(tNoise,p*2.3).a*.10-cr*.8-cut*.75; }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=htBump(normal,htH,.085);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n if(uCoilRun.x>.003){ float l=htCoilLit(along,0.); l=l*2.6/(1.+.55*l); totalEmissiveRadiance+=mix(vec3(.06,.13,.42),vec3(.30,.44,.80),inlay*inlay)*inlay*l*(.45+.55*htGrain); }');
      soak(s, -0.2, 0.5);
    };
    gm.customProgramCacheKey = () => 'ground';
    const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; ground.name = 'ground'; this.group.add(ground);

    for (const _ of grass.planting(this.group, turf));

    this.cloud = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...shared, uA: { value: new THREE.Color('#5d6377') }, uB: { value: new THREE.Color('#aab0c2') }, uFog: { value: new THREE.Color('#555') } },
      vertexShader: 'varying vec3 vHtW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vHtW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime,uRace; uniform vec3 uA,uB,uFog,uSheet; varying vec3 vHtW;
        void main(){ vec2 p=vHtW.xz*.0042; float t=(uTime+uRace)*.0035; vec2 w=texture2D(tNoise,p*.7+t).rg-.5; float a=texture2D(tNoise,p+w*.14+vec2(t,0.)).r, b=texture2D(tNoise,p*2.7-w*.2-vec2(t*1.6,t)).r, c=texture2D(tNoise,p*7.+w*.3).a;
        float d=a*.58+b*.30+c*.12; vec3 col=mix(uA*.55,uB,smoothstep(.30,.72,d)); float r=length(vHtW.xz)/260.; col=mix(col,uFog,smoothstep(.25,1.,r)); if(uSheet.z>.004){ float n=length(vHtW.xz-uSheet.xy)/27.+(b-.5)*2.2+(c-.5)*.5, k=smoothstep(.33,.60,d); col+=vec3(.40,.60,1.50)*uSheet.z*(1.7*exp(-n*n*1.5)+.40*exp(-n*n*.22))*(.05+k*k); } /* lightning inside: thick cloud glows, the gaps stay dark */ gl_FragColor=vec4(col,smoothstep(.12,.42,d+r)); }`,
    }));
    for (const [y, k] of [[-15, 0], [-11.5, 1]] as const) { const m = new THREE.Mesh(res.add(new THREE.CircleGeometry(k ? 200 : 420, 48)), this.cloud); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -5 + k; this.sea.add(m); }
  }
  setCloud(a: THREE.Color, b: THREE.Color, fog: THREE.Color) { this.cloud.uniforms.uA!.value.copy(a); this.cloud.uniforms.uB!.value.copy(b); this.cloud.uniforms.uFog!.value.copy(fog); }
}
