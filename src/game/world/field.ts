import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Disposer, Rng, TAU, smooth } from '../util';
import { MASK_SIZE, fbm, grassDensity, rustMask } from './noise';
import { COMMON, injectVaryings, type Shared } from './surface';

/** The cliff-top meadow: ground, lavender grass, small ochre flowers and the cloud sea below. */
export class Field {
  group = new THREE.Group();
  private cloud: THREE.ShaderMaterial;
  constructor(shared: Shared, mask: THREE.Texture, colliders: number[][], res: Disposer, quality: number) {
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

    this.buildGrass(shared, colliders, res, quality);

    this.cloud = res.add(new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { ...shared, uA: { value: new THREE.Color('#5d6377') }, uB: { value: new THREE.Color('#aab0c2') }, uFog: { value: new THREE.Color('#555') } },
      vertexShader: 'varying vec3 vHtW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vHtW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `uniform sampler2D tNoise; uniform float uTime; uniform vec3 uA,uB,uFog; varying vec3 vHtW;
        void main(){ vec2 p=vHtW.xz*.0042; float t=uTime*.0035; vec2 w=texture2D(tNoise,p*.7+t).rg-.5; float a=texture2D(tNoise,p+w*.14+vec2(t,0.)).r, b=texture2D(tNoise,p*2.7-w*.2-vec2(t*1.6,t)).r, c=texture2D(tNoise,p*7.+w*.3).a;
        float d=a*.58+b*.30+c*.12; vec3 col=mix(uA*.55,uB,smoothstep(.30,.72,d)); float r=length(vHtW.xz)/260.; col=mix(col,uFog,smoothstep(.25,1.,r)); gl_FragColor=vec4(col,smoothstep(.12,.42,d+r)); }`,
    }));
    for (const [y, k] of [[-15, 0], [-11.5, 1]] as const) { const m = new THREE.Mesh(res.add(new THREE.CircleGeometry(k ? 200 : 420, 48)), this.cloud); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = -5 + k; this.group.add(m); }
  }
  setCloud(a: THREE.Color, b: THREE.Color, fog: THREE.Color) { this.cloud.uniforms.uA!.value.copy(a); this.cloud.uniforms.uB!.value.copy(b); this.cloud.uniforms.uFog!.value.copy(fog); }

  private buildGrass(shared: Shared, colliders: number[][], res: Disposer, quality: number) {
    const rnd = new Rng(5), blades: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 9; i++) {
      const a = rnd.range(0, TAU), r = rnd.range(0.02, 0.2), ox = Math.cos(a) * r, oz = Math.sin(a) * r, h = rnd.range(0.55, 1), w = rnd.range(0.009, 0.016), l = rnd.range(0.05, 0.2), f = rnd.range(0, TAU), dx = Math.cos(f), dz = Math.sin(f);
      const p: number[] = [], lx = Math.cos(a) * l, lz = Math.sin(a) * l;
      for (const [t, k] of [[0, 1], [0.5, 0.8]] as const) p.push(ox + lx * t * t - dx * w * k, h * t, oz + lz * t * t - dz * w * k, ox + lx * t * t + dx * w * k, h * t, oz + lz * t * t + dz * w * k);
      p.push(ox + lx, h * 0.96, oz + lz);
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array.from({ length: 15 }, (_, k) => (k % 3 === 1 ? 1 : 0)), 3)); g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4]); blades.push(g);
    }
    const tuft = res.add(mergeGeometries(blades)!); blades.forEach((b) => b.dispose());
    const mat = res.add(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }));
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
          attribute vec4 aVar; varying vec3 vHtW; varying vec4 vVar; varying float vK; uniform sampler2D tNoise; uniform float uTime,uWind; uniform vec4 uPush[8]; uniform vec4 uShock;`)
        .replace('#include <project_vertex>', `
          vec4 wp=instanceMatrix*vec4(transformed,1.); vec3 root=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; float k=clamp(position.y,0.,1.); float bend=k*k;
          vec2 fl=texture2D(tNoise,root.xz*.021+vec2(uTime*.045,uTime*.02)*uWind).rb-.45; wp.xz+=(fl*vec2(.75,.4)+vec2(sin(uTime*2.6+root.x*1.7+aVar.x*6.),cos(uTime*2.1+root.z*1.9))*.045)*uWind*bend*wp.y*1.5;
          for(int i=0;i<8;i++){ vec2 d=wp.xz-uPush[i].xz; float q=1.-smoothstep(0.,uPush[i].w+.001,length(d)); if(uPush[i].w>0.){ wp.xz+=normalize(d+.001)*q*.42*bend; wp.y*=1.-.55*q; } }
          { vec2 d=wp.xz-uShock.xy; float L=length(d), q=exp(-pow((L-uShock.z)*1.1,2.))*uShock.w; wp.xz+=normalize(d+.001)*q*.7*bend; wp.y*=1.-.4*q; }
          vHtW=wp.xyz; vVar=aVar; vK=k; vec4 mvPosition=modelViewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=modelMatrix*wp;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${COMMON.replace(/vec3 htBump[^\n]*\n/, '')}\nvarying vec4 vVar; varying float vK;`)
        .replace('#include <color_fragment>', `
          vec3 rootC=vec3(.034,.038,.085); vec3 tip=mix(vec3(.150,.190,.42),vec3(.36,.43,.70),vVar.x); tip=mix(tip,vec3(.095,.115,.33),step(.70,vVar.y)); tip=mix(tip,mix(vec3(.42,.15,.05),vec3(.60,.36,.17),vVar.x),vVar.z);
          diffuseColor.rgb=mix(rootC,tip,smoothstep(.02,.95,vK))*htGobo(vHtW.xz); diffuseColor.rgb+=tip*.16*pow(vK,3.);`)
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize(vNormal);')
        .replace('#include <fog_fragment>', '#ifdef USE_FOG\n float hf=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth); gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,hf);\n#endif');
    };
    mat.customProgramCacheKey = () => 'grass';
    // Bucket tufts into cells so off-screen grass is culled.
    const cell = 6.5, cells = new Map<string, { m: THREE.Matrix4; v: number[] }[]>(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3(); const total = Math.round(58000 * quality);
    for (let i = 0; i < total; i++) {
      const a = rnd.range(0, TAU), R = 29.5 * Math.sqrt(rnd.next()), x = Math.cos(a) * R, z = Math.sin(a) * R, d = grassDensity(x, z); if (rnd.next() > d) continue;
      let hit = false; for (const c of colliders) if (Math.hypot(x - c[0]!, z - c[1]!) < c[2]! * 0.8) { hit = true; break; } if (hit) continue;
      const h = rnd.range(0.26, 0.46) * (0.65 + 0.6 * fbm(x * 0.3, z * 0.3, 4096, 77, 2)) * (0.5 + 0.5 * d), w = rnd.range(0.9, 1.5);
      const m = new THREE.Matrix4().compose(P.set(x, -0.02, z), q.setFromAxisAngle(up, rnd.range(0, TAU)), S.set(w, h, w)); const key = `${Math.floor(x / cell)},${Math.floor(z / cell)}`; if (!cells.has(key)) cells.set(key, []);
      cells.get(key)!.push({ m, v: [rnd.next(), rnd.next(), rnd.next() < rustMask(x, z) * 0.26 + 0.012 ? rnd.range(0.6, 1) : 0, 0] });
    }
    for (const list of cells.values()) {
      const g = res.add(new THREE.BufferGeometry()); g.index = tuft.index; g.setAttribute('position', tuft.getAttribute('position')); g.setAttribute('normal', tuft.getAttribute('normal')); g.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap((l) => l.v)), 4));
      const im = res.add(new THREE.InstancedMesh(g, mat, list.length)); list.forEach((l, i) => im.setMatrixAt(i, l.m)); im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere!.radius += 1; im.name = 'grass'; this.group.add(im);
    }
    // Ochre seed-heads.
    const fg = res.add(new THREE.OctahedronGeometry(0.035, 0)), fm = res.add(new THREE.MeshLambertMaterial({ color: '#ffffff' })), spots: [number, number][] = [];
    for (let i = 0; i < 5200 * quality; i++) { const a = rnd.range(0, TAU), R = 28 * Math.sqrt(rnd.next()), x = Math.cos(a) * R, z = Math.sin(a) * R; if (grassDensity(x, z) > 0.4 && fbm(x * 0.4 + 5, z * 0.4, 4096, 91, 2) > 0.52) spots.push([x, z]); }
    const fl = res.add(new THREE.InstancedMesh(fg, fm, spots.length)), c = new THREE.Color();
    spots.forEach(([x, z], i) => { fl.setMatrixAt(i, new THREE.Matrix4().compose(P.set(x, rnd.range(0.28, 0.52), z), q.identity(), S.setScalar(rnd.range(0.6, 1.3)))); fl.setColorAt(i, c.set(rnd.pick(['#c98a56', '#d8b48a', '#b96a4a', '#e6d6c4']))); });
    fl.name = 'flowers'; this.group.add(fl);
  }
}
