import * as THREE from 'three';
import { ARTS, TREE, knot, type Arts, type Knot } from './arts';
import type { Kit } from './assets';
import type { Post } from './post';
import { RAW } from './prints';
import { words } from './store';
import type { Shared } from './world/surface';
import { Rng, clamp, damp, hyp, type Disposer } from './util';

/** Units across the frame: the whole well, and the part one reads. [ref 211.2 and 212.5 s] */
export const WIDE = 77, NEAR = 29.6;
const FOV = 32, SPAN = [80, 50] as const, DEEP = -0.6, NEVER = 1e6, HOLD = 0.5;
const V = new THREE.Vector3();
/** One slip on the sheet they share, in pixels. */
const SHEET = { w: 96, h: 752 };
const LIB = /* glsl */ `uniform sampler2D tNoise; uniform float uT,uGrow;`;

/** What the screen hands over so the well can place things without React. */
export interface Panes { card: HTMLElement | null; ring: HTMLElement | null }

/** [ref 209 to 218 s] The well seen from straight above, with the meridian tree in its dark channel. It has a scene and a camera of its own and is drawn through the game's post chain while the world stands still. */
export class Well {
  scene = new THREE.Scene(); cam = new THREE.PerspectiveCamera(FOV, 16 / 9, 0.5, 400); panes: Panes = { card: null, ring: null }; /** The slip's picture in units, and the share of its height the bamboo fills. */ readonly slip = { w: 0.64, h: 4.28, full: 0.955 }; mark = ''; /** Shares of a full hold, 0 to 1. */ press = 0;
  private t = { value: 0 }; private grown = { value: 0 }; private wallMix = { value: 0 }; private tWall: { value: THREE.Texture }; private tDepth: { value: THREE.Texture }; private tSlip: { value: THREE.Texture };
  private view = { x: 0, y: 0, w: 120 }; private want = { x: 0, y: 0, w: WIDE }; private rate = 4; private clock = 0; private stage = 0; private holding = false; private fired = false; private aspect = 16 / 9; private px = 1920; private py = 1080; private ready = false; /** Somebody may come and look. */ private awake = true; private turn = 0; private hang?: () => Promise<void>; private strip?: () => void; private focus = { x: -13, y: 15.4 };
  private veins!: THREE.BufferGeometry; private dots!: THREE.InstancedBufferGeometry; private slips!: THREE.BufferGeometry; private span = new Map<string, [number, number]>(); private index = new Map<string, number>(); private ink: THREE.Mesh[] = []; private paths: THREE.Vector2[][] = []; private lit = new Set<string>();
  constructor(private arts: Arts, private shared: Shared, private res: Disposer, private post: Post, private sound: (s: 'ui' | 'soul' | 'break' | 'draw') => void, private pick: (id: string) => void) {
    const flat = (hex: number) => { const t = res.add(new THREE.DataTexture(new Uint8Array([hex >> 16, (hex >> 8) & 255, hex & 255, 255]), 1, 1)); t.needsUpdate = true; return t; };
    this.tWall = { value: flat(0x0a0c12) }; this.tDepth = { value: flat(0xaaaaaa) }; this.tSlip = { value: flat(0x20261f) };
    this.wall(); this.grow(); this.plant(); this.write(); this.spill(); this.light(true);
  }
  private mat(p: THREE.ShaderMaterialParameters) { return this.res.add(new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, ...p, uniforms: { tNoise: this.shared.tNoise, uT: this.t, uGrow: this.grown, ...p.uniforms } })); }
  private mesh(g: THREE.BufferGeometry, m: THREE.Material, order: number, name: string) { const o = new THREE.Mesh(this.res.add(g), m); o.frustumCulled = false; o.renderOrder = order; o.name = name; this.scene.add(o); return o; }

  /** The picture of the wall on a mesh that has the wall's own relief, so its rings shift against each other as the view travels. */
  private wall() {
    this.mesh(new THREE.PlaneGeometry(SPAN[0], SPAN[1], 200, 125), this.mat({ transparent: false, blending: THREE.NoBlending, uniforms: { tWall: this.tWall, tDepth: this.tDepth, uMix: this.wallMix },
      vertexShader: 'uniform sampler2D tDepth; varying vec2 vU; varying vec2 vP; void main(){ vU=vec2(uv.x,1.-uv.y); vP=position.xy; vec3 p=position; p.z=texture2D(tDepth,vU).r*3.-2.; float r=length(p.xy); if(r<10.6) p.z=-.3; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }',
      fragmentShader: `${LIB} uniform sampler2D tWall; uniform float uMix; varying vec2 vU; varying vec2 vP;
        void main(){ float r=length(vP); vec3 c=texture2D(tWall,vU).rgb; vec4 a=texture2D(tNoise,vP*.021), b=texture2D(tNoise,vP*.09); float l=dot(c,vec3(.3,.6,.1));
          c=mix(vec3(l),c,.80)*(.36+.60*a.r)*(r<10.2?mix(.78,.26,smoothstep(8.6,9.8,r))*(.35+1.1*b.g):mix(.215,.10,smoothstep(19.,27.,r)))+vec3(.0004,.0007,.0042)*step(10.2,r); c*=1.+1.6*smoothstep(.22,.6,l)*step(r,15.); c*=.62+.52*texture2D(tNoise,vP*.61).a+.34*texture2D(tNoise,vP*.37+.2).g; c=mix(c,vec3(1.,.99,.97),smoothstep(.80,.98,l)*step(r,4.6));
          // Something small and dark turns in the light at the bottom.
          { float k=uT*.21; vec2 q=mat2(cos(k),-sin(k),sin(k),cos(k))*(vP+vec2(0.,.12))/(.60+.10*b.r); float d=length(q), fish=max(step(0.,q.x)*step(d,1.),step(length(q-vec2(0.,.5)),.5)); fish*=1.-step(length(q+vec2(0.,.5)),.5); c=mix(c,vec3(.10,.09,.09),fish*.86*smoothstep(1.02,.94,d)); }
          // Daylight hangs in the dust on the upper left, and cold specks glint far out in the rock.
          float h=exp(-dot((vP-vec2(-16.6,6.8))/vec2(4.6,4.4),(vP-vec2(-16.6,6.8))/vec2(4.6,4.4)))*(.35+1.1*texture2D(tNoise,vP*.045+vec2(uT*.006,-uT*.004)).r); c+=vec3(.046,.049,.058)*h; c*=1.+1.7*h;
          float far=smoothstep(28.,33.,r)*smoothstep(.52,.66,a.b), tw=.5+.5*sin(uT*2.3+b.r*40.); c+=vec3(.05,.055,.42)*smoothstep(.80,.92,texture2D(tNoise,vP*.83).a)*smoothstep(.60,.85,texture2D(tNoise,vP*.31).g)*far*tw*1.4;
          gl_FragColor=vec4(c*uMix,1.); }` }), 0, 'well-wall');
  }

  /** Every link becomes a strand that wanders, forks and frays; the thin roots of a slip and the wires behind it share the mesh. */
  private grow() {
    const pos: number[] = [], shape: number[] = [], on: number[] = [], idx: number[] = [], r = new Rng(77);
    /** kind 0 is a vein, 1 a wire. `d0..d1` is where on its link a strand sits, so light can run along it. */
    const strand = (p: readonly (readonly [number, number])[], w: (k: number) => number, kind: number, d0: number, d1: number) => {
      const base = pos.length / 3; let run = r.range(0, 40); p.forEach(([x, y], i) => { const a = p[Math.max(0, i - 1)]!, b = p[Math.min(p.length - 1, i + 1)]!, dx = b[0] - a[0], dy = b[1] - a[1], l = hyp(dx, dy) || 1, k = i / (p.length - 1), h = w(k); if (i) run += hyp(x - p[i - 1]![0], y - p[i - 1]![1]); for (const s of [-1, 1]) { pos.push(x - (dy / l) * h * s, y + (dx / l) * h * s, DEEP); shape.push(run, s * h, h, kind * 2 + d0 + (d1 - d0) * k); on.push(NEVER); } if (i) { const n = base + i * 2; idx.push(n - 2, n - 1, n, n - 1, n + 1, n); } });
    };
    /** A crooked line from a to b: straight in the large, bent at every step in the small. */
    const crooked = (a: readonly [number, number], b: readonly [number, number], amp: number) => { let line: [number, number][] = [[...a], [...b]]; for (let n = 0; n < 4; n++) { const next: [number, number][] = [line[0]!]; for (let i = 1; i < line.length; i++) { const p = line[i - 1]!, q = line[i]!, dx = q[0] - p[0], dy = q[1] - p[1], k = r.range(-1, 1) * amp; next.push([(p[0] + q[0]) / 2 - dy * k, (p[1] + q[1]) / 2 + dx * k], q); } line = next; amp *= 0.86; } return line; };
    const twig = (x: number, y: number, a: number, l: number, w: number, at: number, deep: number) => { const e: [number, number] = [x + Math.cos(a) * l, y + Math.sin(a) * l], p = crooked([x, y], e, 0.24); strand(p, (k) => w * (1 - 0.86 * k), 0, at, at); if (deep > 0) for (let i = 0; i < 2; i++) { const q = p[Math.floor(p.length * r.range(0.35, 0.8))]!; twig(q[0], q[1], a + r.sign() * r.range(0.4, 1.0), l * r.range(0.35, 0.6), w * 0.55, at, deep - 1); } };
    const wire = (p: readonly [number, number][], w: number, d0 = 0, d1 = 1) => strand(p, () => w, 1, d0, d1);
    for (const l of TREE.links) {
      const a = knot(l.a)!, b = knot(l.b)!, start = on.length, A = [a.x, a.y] as const, B = [b.x, b.y] as const;
      if (l.kind === 'wire') { // straight, or one step sideways with a rounded elbow
        const n = 10, h = Math.sign(b.x - a.x) * 0.42; wire(l.bend ? [[a.x + h * 0.4, a.y], ...Array.from({ length: n }, (_, i): [number, number] => { const k = i / (n - 1), q = k * Math.PI / 2; return [b.x - h * 1.0 + h * Math.sin(q), a.y + Math.sign(b.y - a.y) * 0.42 * (1 - Math.cos(q))]; }), [b.x, b.y]] : [[a.x, a.y], [b.x, b.y]], 0.022);
      } else {
        const main = crooked(A, B, 0.15), [w0, w1] = l.w, dir = Math.atan2(b.y - a.y, b.x - a.x), len = hyp(b.x - a.x, b.y - a.y); strand(main, (k) => (w0 + (w1 - w0) * k) * (0.85 + 0.3 * Math.sin(k * 9 + a.x)), 0, 0, 1);
        if (w0 > 0.07 && r.next() < 0.75) strand(crooked([a.x + r.range(-0.12, 0.12), a.y + r.range(-0.12, 0.12)], B, 0.3), (k) => w0 * 0.36 * (1 - 0.3 * k), 0, 0, 1);
        const n = Math.round(len * (w0 > 0.07 ? 1.15 : 0.9)); for (let i = 0; i < n; i++) { const at = r.range(0.12, 0.95), q = main[Math.floor(at * (main.length - 1))]!; twig(q[0], q[1], dir + r.sign() * r.range(0.35, 1.05), r.range(0.45, 1.25) * (0.6 + w0 * 2), (w0 + (w1 - w0) * at) * 0.5 + 0.012, at, 1); }
        if (!b.links.some((id) => id !== a.id && TREE.links.some((m) => m.kind === 'vein' && m.a === b.id && m.b === id)) && b.art < 0) for (let i = 0; i < 2; i++) twig(b.x, b.y, dir + r.range(-0.8, 0.8), r.range(0.5, 1.0), w1 * 0.8 + 0.01, 1, 1);
      }
      this.span.set(l.a + '>' + l.b, [start, on.length]);
    }
    ARTS.forEach((t, i) => { // roots from the gate to the slip, and the first wire on its far side
      const g = knot(t.gate)!, first = knot(`${i}c0`)!, start = on.length, ex = t.x + t.side * 0.36, mid: [number, number] = [ex + t.side * 0.75, t.y + (g.y - t.y) * 0.35], root = (p: [number, number], q: [number, number], w: number, d0: number, d1: number) => strand(crooked(p, q, 0.2), (k) => w * (1 - 0.35 * k), 1, d0, d1);
      root([g.x, g.y], mid, 0.036, 0, 0.6); for (const [dy, w] of [[1.35, 0.024], [0.55, 0.020], [-0.25, 0.026], [-0.95, 0.018]] as const) root([mid[0] + r.range(-0.1, 0.1), mid[1] + dy * 0.32], [ex, t.y + dy], w, 0.6, 1);
      this.span.set('root' + i, [start, on.length]); const s2 = on.length; wire([[t.x - t.side * 0.33, first.y], [first.x, first.y]], 0.022); this.span.set('stem' + i, [s2, on.length]);
    });
    const g = (this.veins = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aShape', new THREE.Float32BufferAttribute(shape, 4)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.mesh(g, this.mat({ side: THREE.DoubleSide, vertexShader: 'attribute vec4 aShape; attribute float aOn; varying vec4 vS; varying float vOn; varying vec2 vP; void main(){ vS=aShape; vOn=aOn; vP=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `${LIB} varying vec4 vS; varying float vOn; varying vec2 vP;
        void main(){ float kind=step(1.5,vS.w), at=vS.w-2.*kind, lit=vOn>${(NEVER / 2).toFixed(1)}?0.:smoothstep(0.,.16,uT-vOn-at*.34), e=abs(vS.y)/vS.z; vec2 q=vec2(vS.x/1.7,vS.y)*2.1; vec4 n=texture2D(tNoise,q), m=texture2D(tNoise,q*.31+.37); float fresh=vOn>${(NEVER / 2).toFixed(1)}?0.:exp(-max(0.,uT-vOn-at*.34)*2.2)*lit;
          if(kind>.5){ float a=smoothstep(1.,.55,e)*uGrow; vec3 c=mix(vec3(.050,.052,.055),vec3(.42,.43,.50),lit)*(1.+fresh*1.5); gl_FragColor=vec4(c*a,a); return; }
          float lace=smoothstep(.22,.62,n.b+(m.a-.5)*.35), edge=smoothstep(1.,.70,e+(n.a-.5)*.75), rim=smoothstep(.55,.86,e), solid=max(lace,rim*.8);
          vec3 on=mix(vec3(.10,.10,.22),vec3(.33,.345,.52),solid)*(1.+.22*sin(vS.x*1.7-uT*2.6)+fresh*1.6), off=mix(vec3(.008,.007,.026),vec3(.050,.042,.125),solid)*(.65+.7*m.r);
          float aOn=edge*(.55+.45*solid), aOff=edge*(.20+.70*solid)*smoothstep(.22,.50,m.r+n.r*.25); float a=mix(aOff,aOn,lit)*uGrow; gl_FragColor=vec4(mix(off,on,lit)*a,a); }` }), 2, 'well-veins');
    // Where the shards of ink may travel: along each vessel's trunk.
    for (const t of TREE.trunks) this.paths.push(t.map((k) => new THREE.Vector2(k.x, k.y)));
  }

  private plant() {
    const n = TREE.knots.length, at = new Float32Array(n * 2), look = new Float32Array(n * 3).fill(NEVER), g = (this.dots = new THREE.InstancedBufferGeometry()); TREE.knots.forEach((k, i) => { at.set([k.x, k.y], i * 2); look[i * 3] = k.major ? 1 : 0; look[i * 3 + 2] = 0; this.index.set(k.id, i); });
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aAt', new THREE.InstancedBufferAttribute(at, 2)); g.setAttribute('aLook', new THREE.InstancedBufferAttribute(look, 3).setUsage(THREE.DynamicDrawUsage)); g.instanceCount = n;
    this.mesh(g, this.mat({ vertexShader: `attribute vec2 aAt; attribute vec3 aLook; varying vec2 vQ; varying vec3 vL; varying float vN; void main(){ vQ=position.xy*.95; vL=aLook; vN=fract(aAt.x*7.13+aAt.y*3.7); gl_Position=projectionMatrix*modelViewMatrix*vec4(aAt+vQ,${DEEP.toFixed(2)},1.); }`,
      fragmentShader: `${LIB} varying vec2 vQ; varying vec3 vL; varying float vN; // vL: great or small, when it opened, whether it could be opened now
        void main(){ float d=length(vQ), big=vL.x, age=uT-vL.y, open=vL.y>${(NEVER / 2).toFixed(1)}?0.:smoothstep(0.,.12,age), can=vL.z*(1.-open); float g1=smoothstep(.26,.09,d), g2=exp(-d*d/.075), core=smoothstep(.135,.070,d);
          vec3 hot=mix(vec3(.030,.055,.95),vec3(.95,.24,.022),big), c=open*(hot*(g1*.85+g2*.30)); float a=open*core*.9; c+=open*core*mix(vec3(.75,.80,1.0),vec3(1.0,.68,.32),big);
          float br=.5+.5*sin(uT*3.2+vN*6.3); vec3 idle=mix(vec3(.080,.086,.068),vec3(.62,.54,.50),big), halo=mix(vec3(.008,.010,.010),vec3(.060,.036,.032),big); float cl=1.-open; c+=cl*(idle*core*(1.+can*(.35+.45*br))+halo*(g1+g2*.35)*(1.+can*br)); a+=cl*core*.85; c+=can*vec3(.030,.040,.17)*g2*(.25+.55*br);
          float fl=open*exp(-max(age,0.)*2.6); c+=fl*vec3(1.2,.40,.07)*(exp(-d*d/(.05+clamp(age,0.,9.)*.5))*1.6); gl_FragColor=vec4(c,a)*uGrow*smoothstep(.95,.7,d); }` }), 5, 'well-knots');
  }

  /** The slips share one sheet; each technique's name is written on its own copy. */
  private write() {
    const pos: number[] = [], uv: number[] = [], on: number[] = [], idx: number[] = [], n = ARTS.length; ARTS.forEach((t, i) => { const b = i * 4; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) { pos.push(t.x + (x * this.slip.w) / 2, t.y + (y * this.slip.h) / 2, -0.45); uv.push((i + (x + 1) / 2) / n, (1 - y) / 2); on.push(NEVER); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); });
    const g = (this.slips = new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aOn', new THREE.Float32BufferAttribute(on, 1).setUsage(THREE.DynamicDrawUsage)); g.setIndex(idx);
    this.mesh(g, this.mat({ uniforms: { tSlip: this.tSlip }, vertexShader: 'attribute float aOn; varying vec2 vU; varying float vOn; void main(){ vU=uv; vOn=aOn; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `${LIB} uniform sampler2D tSlip; varying vec2 vU; varying float vOn; void main(){ vec4 t=texture2D(tSlip,vU); float lit=vOn>${(NEVER / 2).toFixed(1)}?0.:smoothstep(.2,.8,uT-vOn); float a=t.a*uGrow; gl_FragColor=vec4(mix(vec3(dot(t.rgb,vec3(.3,.6,.1))),t.rgb,.6)*mix(.16,.50,lit)*a,a); }` }), 4, 'well-slips');
  }
  /** Blue ink that breaks into slivers and jumps along the vessels. */
  private spill() {
    const g = this.res.add(new THREE.PlaneGeometry(2, 2)); for (let i = 0; i < 4; i++) {
      const m = this.mesh(g, this.mat({ blending: THREE.AdditiveBlending, uniforms: { uSeed: { value: i * 0.37 } }, vertexShader: 'varying vec2 vQ; void main(){ vQ=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: `${LIB} uniform float uSeed; varying vec2 vQ; void main(){ float f=floor(uT*11.+uSeed*9.), j=fract(sin(f*12.9+uSeed*78.)*43758.5); vec2 q=vQ; float a1=.7+uSeed*5.; q=mat2(cos(a1),-sin(a1),sin(a1),cos(a1))*q; vec2 u=vec2(q.x*.80,q.y*.15)+vec2(uSeed+j*.6,floor(uT*3.)*.21); float n=texture2D(tNoise,u).g, k=texture2D(tNoise,q*.16+uSeed+floor(uT*2.)*.11).r; float s=smoothstep(.70,.78,n)*smoothstep(.36,.56,k)*smoothstep(1.,.35,length(vQ)); float hot=smoothstep(.86,.95,n)*s; if(s<.01) discard; gl_FragColor=vec4((vec3(.003,.010,.70)*s+vec3(.05,.14,.8)*hot)*uGrow*(.6+.5*j),1.); }` }), 3, 'well-ink'); m.scale.setScalar(2.3); this.ink.push(m); }
  }

  /** The pictures come after the menu is up: nobody should wait for them to start a run. */
  async load(kit: Kit, r: THREE.WebGLRenderer, pour: (t: THREE.Texture, dead: () => boolean) => Promise<void>, dead: () => boolean) {
    const [wall, depth, slip] = (await Promise.all(kit.well.files!.map(kit.file))) as [Blob, Blob, Blob], blank = await createImageBitmap(slip, RAW); if (dead()) { blank.close(); return; }
    this.blank = blank; this.res.add({ dispose: () => blank.close() }); const c = document.createElement('canvas'), s = (this.sheet = this.res.add(new THREE.Texture(c))), bare = [this.tWall.value, this.tDepth.value] as const, none = this.tSlip.value; c.width = SHEET.w * ARTS.length; c.height = SHEET.h; this.letter(c); s.flipY = false; s.colorSpace = THREE.SRGBColorSpace; s.anisotropy = 4; s.needsUpdate = true;
    this.hang = async () => {
      const n = ++this.turn, gone = () => dead() || n !== this.turn, [w, d] = await Promise.all([kit.prints.make(wall), kit.prints.make(depth)]); w.colorSpace = THREE.SRGBColorSpace; d.format = THREE.RedFormat; w.anisotropy = d.anisotropy = 4;
      if (!gone()) await pour(w, gone); if (!gone()) await pour(d, gone); if (gone()) { kit.prints.drop(w); kit.prints.drop(d); return; } r.initTexture(s); this.tWall.value = w; this.tDepth.value = d; this.tSlip.value = s; this.ready = true;
    };
    this.strip = () => { this.turn++; if (!this.ready) return; this.ready = false; this.wallMix.value = 0; kit.prints.drop(this.tWall.value); kit.prints.drop(this.tDepth.value); [this.tWall.value, this.tDepth.value] = bare; this.tSlip.value = none; s.dispose(); };
    if (this.awake) await this.hang();
  }
  /** Sixty megabytes of pictures lie on the graphics card between two lives. While he fights they are taken down, and hung again as soon as he has fallen or won. */
  wake(on: boolean) { if (on === this.awake) return; this.awake = on; if (!on) this.strip?.(); else this.hang?.().catch((e: unknown) => console.warn('The well stays dark:', e)); }
  private blank?: ImageBitmap; private sheet?: THREE.Texture;
  /** The language changed. */
  label() { const t = this.sheet; if (!t) return; this.letter(t.image as HTMLCanvasElement); t.needsUpdate = true; }
  /** Every technique's name on its own slip, in the present language: one character under another in Chinese, a line turned on its side in the others. */
  private letter(c: HTMLCanvasElement) {
    const slip = this.blank!, x = c.getContext('2d')!, { w, h } = SHEET, W = words(), face = getComputedStyle(document.documentElement).getPropertyValue('--ti');
    const tall = this.slip.w / w / (this.slip.h / h); /* the picture is drawn wider than it is, so the writing is stretched to come out square */ x.textAlign = 'center'; x.textBaseline = 'middle'; x.clearRect(0, 0, c.width, c.height); // the slips have soft edges, and the old names must not show through them
    const ink = (s: string) => { x.fillStyle = '#0c0f0b'; x.fillText(s, 1.5, 1.5); x.fillStyle = '#e4e8da'; x.fillText(s, 0, 0); };
    ARTS.forEach((t, i) => {
      const name = W.arts[t.id].name, at = i * w + w / 2; x.drawImage(slip, i * w, 0); x.font = `40px ${face}`;
      if (W.signs) { const g = [...name], s = g.length > 5 ? 54 : 62, top = h / 2 - ((g.length - 1) * s) / 2; g.forEach((ch, k) => { x.setTransform(1, 0, 0, tall, at, top + k * s); ink(ch); }); }
      else { const room = 590 / tall, long = x.measureText(name).width; if (long > room) x.font = `${((40 * room) / long).toFixed(1)}px ${face}`; x.setTransform(0, tall, -1, 0, at, h / 2); ink(name); }
      x.resetTransform();
    });
  }

  /** Bring every colour in line with what is open. `now` skips the light running along the branches. */
  light(now = false) {
    const t = now ? -9 : this.t.value, open = this.arts.open, on = this.veins.getAttribute('aOn') as THREE.BufferAttribute, slip = this.slips.getAttribute('aOn') as THREE.BufferAttribute, look = this.dots.getAttribute('aLook') as THREE.BufferAttribute;
    const mark = (key: string, yes: boolean, a: THREE.BufferAttribute, from: number, to: number) => { if (yes === this.lit.has(key) && !now) return; if (yes) this.lit.add(key); else this.lit.delete(key); for (let i = from; i < to; i++) a.setX(i, yes ? t : NEVER); a.needsUpdate = true; };
    for (const l of TREE.links) { const [a, b] = this.span.get(l.a + '>' + l.b)!; mark('l' + l.a + '>' + l.b, open.has(l.a) && open.has(l.b), on, a, b); }
    ARTS.forEach((s, i) => { const yes = open.has(s.gate), [a, b] = this.span.get('root' + i)!, [c, d] = this.span.get('stem' + i)!; mark('r' + i, yes, on, a, b); mark('s' + i, yes, slip, i * 4, i * 4 + 4); mark('c' + i, yes && open.has(`${i}c0`), on, c, d); });
    TREE.knots.forEach((k, i) => { const yes = open.has(k.id), had = this.lit.has('k' + k.id); if (yes !== had || now) { if (yes) this.lit.add('k' + k.id); else this.lit.delete('k' + k.id); look.setY(i, yes ? t : NEVER); } look.setZ(i, this.arts.can(k) ? 1 : 0); }); look.needsUpdate = true;
  }

  /** [ref 209 to 211.5 s] The view falls back until the whole well is in sight, the tree lights up in it, then the view drops onto one part. */
  enter() { this.wake(true); this.clock = 0; this.stage = 0; this.press = 0; this.holding = false; this.grown.value = 0; Object.assign(this.view, { x: 0, y: 0, w: 46 }); Object.assign(this.want, { x: 0, y: 0, w: this.wide }); this.rate = 5; this.post.fade = 1; this.post.kick(0.55, 0.8); this.choose(''); this.light(true); }
  private get wide() { return Math.min(WIDE, 48.6 * this.aspect); }
  /** Skip the way in. */
  settle() { this.stage = 2; this.grown.value = 1; this.clock = 9; this.post.fade = 0; this.post.smear = 0; Object.assign(this.want, this.focus, { w: Math.min(NEAR, this.wide) }); Object.assign(this.view, this.want); }
  look(id: string) { const k = knot(id); if (!k) return; Object.assign(this.focus, { x: k.x, y: k.y }); if (this.stage === 2) Object.assign(this.want, this.focus); }
  resize(w: number, h: number) { this.px = w; this.py = h; this.aspect = w / h; this.cam.aspect = this.aspect; this.cam.updateProjectionMatrix(); }
  /** Units under one screen pixel. */
  private get unit() { return this.view.w / this.px; }

  // ---- hands ----
  private choose(id: string) { if (id === this.mark) return; this.mark = id; this.press = 0; this.holding = this.fired = false; this.pick(id); if (id) this.sound('ui'); }
  /** The knot under a point of the frame, if any. */
  point(x: number, y: number) { if (this.stage < 2) return ''; let best = '', d = Math.max(22, 0.42 / this.unit); for (const k of TREE.knots) { const p = this.spot(k), q = hyp(p.x - x, p.y - y); if (q < d) { d = q; best = k.id; } } this.choose(best); return best; }
  /** Drag the view by screen pixels. */
  drag(dx: number, dy: number) { this.want.x -= dx * this.unit; this.want.y += dy * this.unit; this.rate = 16; this.hem(); }
  zoom(f: number) { this.want.w = clamp(this.want.w * f, 24, this.wide); this.rate = 9; this.hem(); }
  private hem() { const w = this.want, h = w.w / this.aspect; w.x = clamp(w.x, -Math.max(0, 38.6 - w.w / 2), Math.max(0, 38.6 - w.w / 2)); w.y = clamp(w.y, -Math.max(0, 24.4 - h / 2), Math.max(0, 24.4 - h / 2)); }
  hold(on: boolean) { this.holding = on; if (!on) this.fired = false; }
  /** From the knot in hand to the nearest one that way. */
  step(dx: number, dy: number) {
    if (this.stage < 2) return; const from = knot(this.mark) ?? { x: this.view.x, y: this.view.y }; let best: Knot | null = null, bs = 1e9;
    for (const k of TREE.knots) { const x = k.x - from.x, y = k.y - from.y, along = x * dx + y * dy, off = Math.abs(x * dy - y * dx); if (along < 0.15 || k.id === this.mark) continue; const s = along + off * 2.4; if (s < bs) { bs = s; best = k; } }
    if (!best) return; this.choose(best.id); const m = this.want.w * 0.28; if (Math.abs(best.x - this.want.x) > m || Math.abs(best.y - this.want.y) > m / this.aspect) { this.want.x = best.x; this.want.y = best.y; this.rate = 7; this.hem(); }
  }
  /** Where a knot is on the frame, in pixels. */
  spot(k: { x: number; y: number }) { V.set(k.x, k.y, DEEP).project(this.cam); return { x: (V.x * 0.5 + 0.5) * this.px, y: (0.5 - V.y * 0.5) * this.py }; }

  /** Runs on wall-clock time while the world stands still. True on the frame a knot opens. */
  update(rdt: number) {
    this.clock += rdt; this.t.value += rdt; const v = this.view, w = this.want, was = { x: v.x, y: v.y }; let opened = false; this.wallMix.value = damp(this.wallMix.value, this.ready ? 1 : 0.0, 6, rdt); this.post.fade = damp(this.post.fade, 0, 6, rdt);
    if (this.stage === 0 && this.clock > 0.7) { this.stage = 1; } if (this.stage >= 1) this.grown.value = Math.min(1, this.grown.value + rdt / 0.3);
    if (this.stage === 1 && this.clock > 1.5) { const first = TREE.trunks[0]![0]!; this.stage = 2; Object.assign(w, !this.arts.open.size && this.aspect > 1.9 ? { x: first.x - 1, y: first.y + 1 } /* a long screen is too low to show it otherwise */ : this.focus, { w: Math.min(NEAR, this.wide) }); this.hem(); this.rate = 9; this.post.kick(0.5, 0.45); if (!this.arts.open.size) this.choose(TREE.trunks[0]![0]!.id); /* somebody new is shown where to begin */ }
    const k = 1 - Math.exp(-this.rate * rdt); v.x += (w.x - v.x) * k; v.y += (w.y - v.y) * k; v.w += (w.w - v.w) * k;
    // The frame smears along its own travel, as the trailer's does.
    const sx = (v.x - was.x) / v.w, sy = ((v.y - was.y) / v.w) * this.aspect, f = rdt > 0 ? Math.min(2.2, 1 / 60 / rdt) * 2.4 : 0; this.post.slide.set(clamp(sx * f, -0.12, 0.12), clamp(sy * f, -0.12, 0.12)); this.post.center.set(0.5, 0.5);
    const d = v.w / this.aspect / 2 / Math.tan((FOV * Math.PI) / 360); this.cam.position.set(v.x, v.y, d); this.cam.updateMatrixWorld();
    this.ink.forEach((m, i) => { const p = this.paths[i]!, n = p.length - 1, u = (((this.t.value * (0.055 + i * 0.012) + i * 0.31) % 2) + 2) % 2, s = (u > 1 ? 2 - u : u) * n, a = Math.min(n - 1, Math.floor(s)), q = p[a]!, z = p[a + 1]!, j = Math.floor(this.t.value * 7 + i); m.position.set(q.x + (z.x - q.x) * (s - a) + Math.sin(j * 9.7) * 0.25, q.y + (z.y - q.y) * (s - a) + Math.cos(j * 6.1) * 0.25, DEEP); });
    const mark = knot(this.mark); if (mark) {
      const can = this.arts.can(mark); this.press = this.holding && !this.fired && can ? Math.min(1, this.press + rdt / HOLD) : Math.max(0, this.press - rdt * 3); if (this.press >= 1 && this.arts.unlock(mark.id)) { opened = this.fired = true; this.press = 0; this.light(); this.sound('break'); this.focus = { x: mark.x, y: mark.y }; }
      this.place(mark);
    }
    return opened;
  }
  /** Set the card and the arcs beside the knot in hand. The screen calls it too, right after it has drawn a new card. */
  place(mark = knot(this.mark)) {
    if (!mark) return; { const p = this.spot(mark), c = this.panes.card, ring = this.panes.ring; if (ring) ring.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`; if (c) { const wide = c.offsetWidth, tall = c.offsetHeight, gap = this.px * 0.042, left = p.x + gap + wide > this.px - 8 && p.x - gap - wide > 8; c.style.transform = `translate(${(left ? p.x - gap - wide : Math.min(p.x + gap, this.px - wide - 8)).toFixed(1)}px,${clamp(p.y - this.px * 0.035, 8, Math.max(8, this.py - tall - 8)).toFixed(1)}px)`; c.style.setProperty('--k', this.press.toFixed(3)); c.classList.toggle('flip', left); } }
  }
  /** How far the way in has come, 0 to 2, for tests and staged scenes. */
  get arrived() { return this.stage === 2 && Math.abs(this.view.w - this.want.w) < 0.2; }
  get across() { return this.view.w; }
}
