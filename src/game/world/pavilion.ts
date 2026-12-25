import * as THREE from 'three';
import type { Kit } from '../assets';
import { CAMERA } from '../tuning';
import { Rng, type Disposer } from '../util';
import { patchDiorama, type Shared } from './surface';

const S = CAMERA.aloft, D2R = Math.PI / 180;
/** How far off the picture of the sky hangs, and how high the frame is there. */
const FAR = 150, TALL = 2 * Math.tan((S.fov * D2R) / 2) * FAR;
/** [ref 220 s] The planet: its middle, seen from the middle of the frame, and its radius, in heights of the frame. Taken from three points on its edge. */
const PLANET = { x: -1.098, y: 1.4985, r: 1.785 };
/** Rocks adrift between the railing and the planet. */
const ROCKS = 46;

/** [ref 219 to 224 s] Where the climb ends: a pavilion at the edge of everything, and a planet that fills half the sky. The camera never leaves its place, so whatever lies beyond the railing is one picture, drawn where the trailer has it. */
export class Pavilion {
  group = new THREE.Group(); /** What the camera is set on: a point beside the hero, who sits right of the middle. */ readonly eye = new THREE.Vector3(-1.5, 0, 0);
  constructor(kit: Kit, shared: Shared, res: Disposer) {
    const root = kit.gltf.pavilion!.scene; this.group.add(root); const base = { uTime: shared.uTime, tNoise: shared.tNoise };
    root.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const old = m.material as THREE.MeshStandardMaterial; patchDiorama(old, shared, old.name as 'stone' | 'wood' | 'leaf'); if (old.name !== 'stone') this.sway(old); m.castShadow = m.receiveShadow = true; });
    this.beyond(res, base); this.adrift(res, base);
  }
  /** Where in the world the edge of the planet is, `x` heights to the right of the middle of the frame. */
  edge(x: number, out: THREE.Vector3) { return out.set(x, PLANET.y - Math.sqrt(PLANET.r ** 2 - (x - PLANET.x) ** 2), 0).multiplyScalar(TALL).setZ(0).applyMatrix4(this.group.getObjectByName('beyond')!.matrixWorld); }
  /** Bells, chains and creepers hang in a light wind; how far each point may go is written in the model. */
  private sway(m: THREE.MeshStandardMaterial) {
    const paint = m.onBeforeCompile, key = 'aloft-' + m.name; m.onBeforeCompile = (s, r) => { paint.call(m, s, r); s.vertexShader = (/uniform float uTime/.test(s.vertexShader) ? '' : 'uniform float uTime;\n') + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat htB=uTime*.8+uv.y*6.283; transformed.xz+=uv.x*uv.x*vec2(sin(htB),cos(htB*.73))*.06;'); }; m.customProgramCacheKey = () => key;
  }
  /** Sky, planet, stars. Everything is measured in heights of the frame, from its middle. */
  private beyond(res: Disposer, base: { uTime: THREE.IUniform; tNoise: THREE.IUniform }) {
    const m = new THREE.Mesh(res.add(new THREE.PlaneGeometry(TALL * 3.6, TALL * 1.9)), res.add(new THREE.ShaderMaterial({ depthWrite: false, uniforms: base, vertexShader: `varying vec2 vP; void main(){ vP=position.xy/${TALL.toFixed(3)}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`, fragmentShader: /* glsl */ `uniform sampler2D tNoise; uniform float uTime; varying vec2 vP;
      float star(vec2 p,float n,float cut){ vec2 q=p*n, i=floor(q), f=fract(q)-.5; vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5453); vec2 d=f-(h.xy-.5)*.7; return step(cut,h.z)*smoothstep(.10,.0,length(d))*(.55+.45*sin(uTime*(.6+h.x*1.7)+h.y*40.)); }
      void main(){ vec2 c=vP-vec2(${PLANET.x},${PLANET.y}); float r=length(c), d=${PLANET.r}-r, a=atan(c.x,-c.y); /* along the edge: about .59 in the middle of the frame */
        vec4 n0=texture2D(tNoise,vP*.16+vec2(uTime*.0011,0.)), n1=texture2D(tNoise,vP*.47+.3); float w=r+(n0.g-.5)*.10+a*.05; vec4 n2=texture2D(tNoise,vec2(a*.30+uTime*.0009,w*1.55)), n3=texture2D(tNoise,vec2(a*.85+uTime*.0015+n2.r*.05,w*4.4+n2.g*.10)); /* clouds drawn out along the edge */
        vec3 sky=mix(vec3(.040,.042,.055),vec3(.104,.109,.140),smoothstep(1.05,-.15,length(vP-vec2(-.05,-.20))))*(.82+.36*n0.r); float neb=smoothstep(.46,.80,n0.r*.55+n1.g*.45);
        sky+=vec3(.120,.085,.260)*neb*(smoothstep(-.35,-.75,vP.x)*smoothstep(.25,-.2,vP.y)+smoothstep(.36,.62,vP.x)*smoothstep(.10,-.12,vP.y)*1.5); vec2 e0=(vP-vec2(.52,-.13))/vec2(.17,.13), e1=(vP-vec2(-.60,.02))/vec2(.16,.10); sky+=vec3(.085,.060,.185)*(exp(-dot(e0,e0))+exp(-dot(e1,e1)))*(.35+1.1*smoothstep(.35,.75,n1.r)); sky+=vec3(.75,.76,.86)*(star(vP+3.,21.,.80)*.8+star(vP+9.,47.,.86)*.5);
        // The day side is a sickle along the lower right; from there the cloud bands sink into the night.
        float lit=exp(-max(d,0.)*3.9)*smoothstep(-.25,.50,a)*smoothstep(1.32,.95,a), band=smoothstep(.30,.70,n2.r*.62+n3.a*.38), wisp=smoothstep(.44,.80,n3.r*.7+n2.b*.3);
        vec3 body=mix(vec3(.046,.048,.063),vec3(.098,.101,.124),band*.8)+vec3(.80,.79,.82)*lit*(.16+.52*band+.58*wisp)*(.62+.38*smoothstep(.0,.07,d));
        float air=(exp(-max(-d,0.)*15.)*.72+exp(-max(-d,0.)*4.2)*.28)*smoothstep(-.20,.50,a)*smoothstep(1.34,.95,a); vec3 col=mix(sky+vec3(.330,.335,.380)*air,body,smoothstep(-.004,.006,d));
        gl_FragColor=vec4(col,1.); }` })));
    const up = -S.pitch * D2R; m.name = 'beyond'; m.position.set(this.eye.x, S.lift + Math.sin(S.pitch * D2R) * S.dist + Math.sin(up) * FAR, Math.cos(S.pitch * D2R) * S.dist - Math.cos(up) * FAR); m.rotation.x = up; m.frustumCulled = false; m.renderOrder = -50; this.group.add(m);
  }
  /** Broken stone that hangs in the light of the sickle, each piece turning on its own. One draw. */
  private adrift(res: Disposer, base: { uTime: THREE.IUniform }) {
    const r = new Rng(220), g = res.add(new THREE.IcosahedronGeometry(1, 1)), P = g.attributes.position!, V = new THREE.Vector3(); for (let i = 0; i < P.count; i++) { V.fromBufferAttribute(P, i); const k = 0.72 + 0.4 * Math.abs(Math.sin(V.x * 5.1 + V.y * 3.3) * Math.cos(V.z * 4.7 - V.x * 2.2)); P.setXYZ(i, V.x * k, V.y * k * 0.72, V.z * k * 0.85); } g.computeVertexNormals();
    const m = new THREE.InstancedMesh(g, res.add(new THREE.ShaderMaterial({ uniforms: base, vertexShader: /* glsl */ `uniform float uTime; varying vec3 vN; varying float vK;
      void main(){ float id=float(gl_InstanceID), t=uTime*(.05+.09*fract(id*.618))+id*2.4, c=cos(t), s=sin(t); vec3 p=position, n=normal; p.xz=mat2(c,-s,s,c)*p.xz; n.xz=mat2(c,-s,s,c)*n.xz; vN=normalize(mat3(instanceMatrix)*n); vec4 w=instanceMatrix*vec4(p,1.); w.y+=sin(uTime*.23+id)*.28; w.x+=sin(uTime*.017+id*1.3)*1.6; vK=fract(id*.37); gl_Position=projectionMatrix*viewMatrix*modelMatrix*w; }`,
      fragmentShader: 'varying vec3 vN; varying float vK; void main(){ float l=max(0.,dot(normalize(vN),normalize(vec3(-.25,.62,-.55)))); gl_FragColor=vec4(mix(vec3(.026,.027,.036),vec3(.34,.34,.40),l*l*(.5+.8*vK)),1.); }' })), ROCKS); const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
    for (let i = 0; i < ROCKS; i++) { // most in a belt that follows the planet's edge from the lower left, the rest anywhere
      const belt = i < 30, k = r.next(), z = -r.range(16, 58), x = belt ? -0.78 + 0.85 * k + r.range(-0.05, 0.05) : r.range(-0.95, 0.95), y = belt ? -0.27 + 0.42 * k * k + r.range(-0.07, 0.03) : r.range(-0.3, 0.45), h = (TALL / FAR) * (6 - z); /* height of the frame there */
      M.compose(V.set(this.eye.x + x * h, 0.6 + Math.tan(-S.pitch * D2R) * (6 - z) + y * h * 1.06, z), Q.setFromEuler(E.set(r.range(0, 6), r.range(0, 6), r.range(0, 6))), new THREE.Vector3().setScalar((belt ? 0.0065 : 0.0045) * h * (0.35 + 1.5 * r.next() ** 3) * (i < 4 ? 2.6 : 1))); m.setMatrixAt(i, M);
    } m.name = 'adrift'; m.frustumCulled = false; this.group.add(m);
  }
}
