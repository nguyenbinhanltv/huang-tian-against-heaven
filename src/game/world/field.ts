import * as THREE from 'three';
import { Disposer, Rng, TAU, smooth } from '../util';
import { MASK_SIZE, fbm, grassDensity, rustMask } from './noise';
import { Grass } from './grass';
import { injectVaryings, type Shared } from './surface';

/** The cliff-top meadow: ground, lavender grass, small ochre flowers and the cloud sea below. */
export class Field {
  group = new THREE.Group(); /** Shared by every stage that stands above the clouds. */ sea = new THREE.Group();
  private cloud: THREE.ShaderMaterial;
  constructor(shared: Shared, mask: THREE.Texture, colliders: number[][], res: Disposer, quality: number, grass: Grass) {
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
    const gm = res.add(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95 }));
    gm.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared, { tMask: { value: mask } }); injectVaryings(s);
      s.fragmentShader = s.fragmentShader.replace('varying vec3 vHtN;', 'varying vec3 vHtN; uniform sampler2D tMask;')
        .replace('#include <color_fragment>', `#include <color_fragment>
          float htH; { vec2 p=vHtW.xz; vec4 m=texture2D(tMask,p/${MASK_SIZE.toFixed(1)}+.5);
          vec4 a=texture2D(tNoise,p*.047), b=texture2D(tNoise,p*.21), c=texture2D(tNoise,p*.83);
          float cr=smoothstep(.70,.92,b.g*.7+a.g*.3)*(1.-m.r);
          vec3 dirt=mix(vec3(.150,.118,.092),vec3(.46,.385,.30),a.r*.55+b.r*.45)*(.66+.6*c.a);
          vec3 turf=mix(vec3(.040,.046,.090),vec3(.15,.175,.32),b.a*.6+c.r*.4); turf=mix(turf,vec3(.20,.10,.06)*(.5+c.a),m.g*.35);
          vec3 cl=mix(dirt,turf,smoothstep(.12,.55,m.r+(c.a-.5)*.35)); cl=mix(cl,cl*vec3(.34,.30,.33),cr);
          float cliff=1.-smoothstep(.55,.9,normalize(vHtN).y); cl=mix(cl,vec3(.075,.068,.08)*(.4+1.4*texture2D(tNoise,vec2(p.x+p.y,vHtW.y*2.)*.09).g),cliff);
          float leaf=smoothstep(.80,.86,texture2D(tNoise,p*1.7).a)*smoothstep(.5,.7,a.b); cl=mix(cl,vec3(.42,.20,.08),leaf*.6);
          diffuseColor.rgb=cl*m.b*htGobo(p); htH=b.r*.35+c.a*.42+texture2D(tNoise,p*2.3).a*.16-cr*.8; }`)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n normal=htBump(normal,htH,.085);');
    };
    gm.customProgramCacheKey = () => 'ground';
    const ground = new THREE.Mesh(gg, gm); ground.receiveShadow = true; ground.name = 'ground'; this.group.add(ground);

    this.plant(grass, colliders, res, quality);

    this.cloud = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...shared, uA: { value: new THREE.Color('#5d6377') }, uB: { value: new THREE.Color('#aab0c2') }, uFog: { value: new THREE.Color('#555') } },
      vertexShader: 'varying vec3 vHtW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vHtW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime; uniform vec3 uA,uB,uFog; varying vec3 vHtW;
        void main(){ vec2 p=vHtW.xz*.0042; float t=uTime*.0035; vec2 w=texture2D(tNoise,p*.7+t).rg-.5; float a=texture2D(tNoise,p+w*.14+vec2(t,0.)).r, b=texture2D(tNoise,p*2.7-w*.2-vec2(t*1.6,t)).r, c=texture2D(tNoise,p*7.+w*.3).a;
        float d=a*.58+b*.30+c*.12; vec3 col=mix(uA*.55,uB,smoothstep(.30,.72,d)); float r=length(vHtW.xz)/260.; col=mix(col,uFog,smoothstep(.25,1.,r)); gl_FragColor=vec4(col,smoothstep(.12,.42,d+r)); }`,
    }));
    for (const [y, k] of [[-15, 0], [-11.5, 1]] as const) { const m = new THREE.Mesh(res.add(new THREE.CircleGeometry(k ? 200 : 420, 48)), this.cloud); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -5 + k; this.sea.add(m); }
  }
  setCloud(a: THREE.Color, b: THREE.Color, fog: THREE.Color) { this.cloud.uniforms.uA!.value.copy(a); this.cloud.uniforms.uB!.value.copy(b); this.cloud.uniforms.uFog!.value.copy(fog); }

  private plant(grass: Grass, colliders: number[][], res: Disposer, quality: number) {
    const rnd = new Rng(6), P = new THREE.Vector3(), S = new THREE.Vector3(), q = new THREE.Quaternion();
    grass.scatter(this.group, rnd, { count: Math.round(58000 * quality), radius: 29.5, colliders, density: grassDensity, height: (x, z, d) => rnd.range(0.26, 0.46) * (0.65 + 0.6 * fbm(x * 0.3, z * 0.3, 4096, 77, 2)) * (0.5 + 0.5 * d), rust: (x, z) => rustMask(x, z) * 0.26 + 0.012, dusk: 0 });
    // Ochre seed-heads.
    const fg = res.add(new THREE.OctahedronGeometry(0.035, 0)), fm = res.add(new THREE.MeshLambertMaterial({ color: '#ffffff' })), spots: [number, number][] = [];
    for (let i = 0; i < 5200 * quality; i++) { const a = rnd.range(0, TAU), R = 28 * Math.sqrt(rnd.next()), x = Math.cos(a) * R, z = Math.sin(a) * R; if (grassDensity(x, z) > 0.4 && fbm(x * 0.4 + 5, z * 0.4, 4096, 91, 2) > 0.52) spots.push([x, z]); }
    const fl = res.add(new THREE.InstancedMesh(fg, fm, spots.length)), c = new THREE.Color();
    spots.forEach(([x, z], i) => { fl.setMatrixAt(i, new THREE.Matrix4().compose(P.set(x, rnd.range(0.28, 0.52), z), q.identity(), S.setScalar(rnd.range(0.6, 1.3)))); fl.setColorAt(i, c.set(rnd.pick(['#c98a56', '#d8b48a', '#b96a4a', '#e6d6c4']))); });
    fl.name = 'flowers'; this.group.add(fl);
  }
}
