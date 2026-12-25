import * as THREE from 'three';
import { PAL } from '../fx';
import type { Disposer } from '../util';

/** A war banner of light: a shaft, and a long cloth that stands out from it in the wind and frays towards its end. One draw, and none while it is not raised. */
export class Banner {
  mesh: THREE.Mesh; u: { tNoise: THREE.IUniform; uAt: THREE.IUniform<THREE.Vector3>; uT: THREE.IUniform<number>; /** 0 to 1, how far it has unrolled. */ uUp: THREE.IUniform<number>; uA: THREE.IUniform<number>; /** How torn it is. */ uTorn: THREE.IUniform<number>; uHurt: THREE.IUniform<number>; uC: THREE.IUniform<THREE.Color> };
  constructor(res: Disposer, noise: THREE.Texture, tall: number) {
    this.u = { tNoise: { value: noise }, uAt: { value: new THREE.Vector3() }, uT: { value: 0 }, uUp: { value: 0 }, uA: { value: 0 }, uTorn: { value: 0 }, uHurt: { value: 0 }, uC: { value: PAL.paleGold.clone() } };
    const long = tall * 0.66, geo = new THREE.PlaneGeometry(0.95, long, 9, 7).translate(0.475, tall - long / 2 - 0.12, 0), n = geo.attributes.position!.count, pole = new THREE.PlaneGeometry(0.16, tall).translate(0, tall / 2, 0), pos = [...geo.attributes.position!.array, ...pole.attributes.position!.array], uv = [...geo.attributes.uv!.array, ...pole.attributes.uv!.array], all = res.add(new THREE.BufferGeometry());
    all.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); all.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); all.setAttribute('aCloth', new THREE.Float32BufferAttribute([...Array(n).fill(1), ...Array(pos.length / 3 - n).fill(0)], 1)); all.setIndex([...geo.index!.array, ...[...pole.index!.array].map((i) => i + n)]); geo.dispose(); pole.dispose();
    const m = res.add(new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: this.u,
      vertexShader: `uniform vec3 uAt; uniform float uT,uUp; attribute float aCloth; varying vec2 vU; varying float vC,vS;
        void main(){ vU=uv; vC=aCloth; vec3 right=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0])); float w=aCloth*uv.x, a=uT*3.3-uv.x*4.2+uv.y*1.6; vS=cos(a)*w; vec3 p=uAt+right*(position.x*mix(1.,uUp,aCloth)+.05*sin(a)*w)+vec3(0.,position.y*mix(uUp,1.,aCloth)+(.10*sin(a)-.16*uv.x)*w,0.); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uT,uA,uUp,uTorn,uHurt; uniform vec3 uC; varying vec2 vU; varying float vC,vS;
        void main(){ if(vC<.5){ float x=abs(vU.x-.5)*2., core=smoothstep(.34,.0,x)+.35*smoothstep(1.,.1,x), end=smoothstep(0.,.05,vU.y)*smoothstep(1.,.97,vU.y); float a=core*end*uA; gl_FragColor=vec4(uC*(.9+uHurt)*a,a*.35); return; }
        vec4 n=texture2D(tNoise,vU*vec2(.22,.42)+vec2(-uT*.045,uT*.01)), f=texture2D(tNoise,vU*vec2(.7,1.2)-vec2(uT*.09,0.));
        // the free edge frays, more of it with every blow; the end is cut like a swallow's tail
        float fray=vU.x+(n.r-.5)*.5+(f.g-.5)*.22, edge=smoothstep(1.02-.55*uTorn,.80-.60*uTorn,fray), tail=smoothstep(-.02,.05,vU.y-.16*(1.-abs(vU.x-.5)*2.)), hole=smoothstep(.0,.08,n.g-.62*uTorn+.12), on=edge*tail*hole*step(1.-uUp,1.-vU.x*(1.-uUp)+.001);
        // two of the eight signs one above the other, as they are cut into the altar's stones: three bars each, whole or parted
        vec2 q=vec2((vU.x-.47)*.95,(vU.y-.56)*2.05); float row=(q.y+.62)*6.2, n0=floor(row), bar=smoothstep(.30,.20,abs(fract(row)-.5))*step(0.,n0)*step(n0,6.)*step(.5,abs(n0-3.)), parted=step(.5,abs(n0-3.))*(step(abs(n0-1.),.4)+step(abs(n0-4.),.4)+step(abs(n0-6.),.4)), ink=bar*smoothstep(.30,.27,abs(q.x))*(1.-parted*smoothstep(.065,.045,abs(q.x)))*(.6+.7*f.r);
        float hem=smoothstep(.055,.0,min(vU.x,min(1.-vU.y,vU.y+.03))), body=.20+.22*n.b+.17*vS; vec3 c=uC*(body*.62+hem*.55+ink*1.15)+vec3(1.,.93,.78)*(ink*.22+uHurt*.9); float a=on*uA; gl_FragColor=vec4(c*a,a*(.50+.22*ink)); }` }));
    this.mesh = new THREE.Mesh(all, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 17; this.mesh.visible = false; this.mesh.name = 'banner';
  }
}
