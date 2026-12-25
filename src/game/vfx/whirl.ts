import * as THREE from 'three';
import type { Disposer } from '../util';

/** Where the parts of the wheel lie, as parts of its outer edge: the hole in the middle, the crest of the mist, and how far the webs of lightning run out over the ground. */
export const WHIRL = { hole: 0.5, crest: 0.76, web: 1.75, rings: 34, spokes: 72 } as const;

/** [ref X-ExsgwHKQ8 141 s] A wheel of white mist that turns on the ground: its rim torn and full of pale grains, orbits of thin threads and sparks in the hole, one stretch of the inner edge burning white, and webs of lightning on the ground round it. All of it is one low bowl of a mesh; the pictures are worked out in it. */
export class Whirl {
  mesh: THREE.Mesh; private u = { uT: { value: 0 }, uAt: { value: new THREE.Vector4(0, 0, 0, 5) }, uOpen: { value: 0 }, uGone: { value: 0 }, uFlash: { value: 0 }, tNoise: { value: null as THREE.Texture | null } };
  constructor(res: Disposer, noise: THREE.Texture) {
    this.u.tNoise.value = noise; const { rings: N, spokes: M, web } = WHIRL, pos: number[] = [], idx: number[] = []; for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { pos.push(0.04 + (i / N) * (web - 0.04), (j / M) * Math.PI * 2, 0); if (i < N && j < M) { const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } }
    const g = res.add(new THREE.BufferGeometry()); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
    const m = res.add(new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, // the mist covers, its light only adds
      vertexShader: `uniform vec4 uAt; uniform float uT,uOpen,uGone; uniform sampler2D tNoise; varying vec2 vP; varying float vH;
        void main(){ float r=position.x, a=position.y, turn=a+uT*2.1, n=texture2D(tNoise,vec2(cos(turn),sin(turn))*r*.16+uT*.03).r, k=(r-${WHIRL.crest})/.17, h=exp(-k*k)*(.2+1.5*n*n*1.5)*uOpen*(1.-.5*uGone); vec2 p=vec2(cos(a),sin(a))*r; vP=p; vH=h;
          vec3 w=vec3(uAt.x+p.x*uAt.w*uOpen,uAt.y+.13+h*uAt.w*.26,uAt.z+p.y*uAt.w*uOpen); gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`,
      fragmentShader: `uniform sampler2D tNoise; uniform float uT,uOpen,uGone,uFlash; varying vec2 vP; varying float vH;
        vec2 spun(vec2 p,float w){ float c=cos(w), s=sin(w); return vec2(c*p.x-s*p.y,s*p.x+c*p.y); }
        vec4 tx(vec2 p){ return textureLod(tNoise,p,0.); } // read inside branches, so without the slopes a mipmap asks for
        void main(){ float r=length(vP), a=atan(vP.y,vP.x); vec2 q=spun(vP,uT*2.1); // each stretch of the radius works out only what is seen there
          float n=tx(q*.42+.1).r, m=tx(q*1.15+.5).g, keep=1.-smoothstep(uGone*1.4-.35,uGone*1.4,n*.6+m*.4+.02), k=smoothstep(.0,.5,uOpen)*(uGone>0.?1.-keep:1.); if(k<.004) discard;
          float rough=(n-.5)*.30+(m-.5)*.24, f=.5, mist=0., cover=0., lump=smoothstep(.28,.60,n*.65+m*.35); vec3 col=vec3(.055,.06,.10), add=vec3(0.);
          if(r>.24&&r<1.24){ f=tx(q*2.3+.2).r*.55+tx(spun(vP,uT*3.)*5.9+.6).g*.45; float tear=rough+(f-.5)*.16; mist=smoothstep(${WHIRL.hole}-.02,${WHIRL.hole}+.20,r+tear)*(1.-smoothstep(.90,1.02,r+tear*.8));
            float rim=smoothstep(.80,.96,r+tear*.8)*mist, grain=rim>.01?smoothstep(.50,.60,tx(q*7.3+.3).g*.6+f*.4):0.; vec3 fog=mix(vec3(.10,.13,.26),vec3(.28,.34,.62),clamp(lump*.75+f*.35,0.,1.)); fog=mix(fog,vec3(.86,.76,.88)*(.45+.75*grain),rim*(.30+.65*grain)); col=mix(col,fog,mist); cover=mist*(.70+.24*lump)*mix(1.,.62+.38*grain,rim);
            float at=fract((a+uT*4.4-1.9)/6.28318), arc=smoothstep(.0,.05,at)*(1.-smoothstep(.30,.42,at)), edge=1.-smoothstep(.0,.045,abs(r-${WHIRL.hole}-.03+(f-.5)*.05)); add+=vec3(1.5,1.5,1.75)*arc*edge; } // the stretch that burns
          float hole=1.-smoothstep(${WHIRL.hole}-.06,${WHIRL.hole}+.12,r+rough*.5);
          if(hole>.01){ float lane=r*19.+n*1.6, ring=pow(1.-abs(fract(lane)*2.-1.),7.)*smoothstep(.16,.30,r), dots=smoothstep(.70,.80,tx(spun(vP,uT*(4.2-3.*r))*4.6).g), heart=smoothstep(.34,.05,r+(m-.5)*.3)*.42; add+=(vec3(.34,.32,.30)*ring*.17+vec3(.75,.78,1.25)*dots*.55+vec3(.036,.040,.072)*uFlash)*hole; col=mix(col,vec3(.34,.37,.56),heart*(1.-mist)); cover=max(cover,max(hole*.70,heart)); } // orbits of threads and sparks
          if(r>.86){ float away=smoothstep(.92,1.04,r+rough*.5)*(1.-smoothstep(1.1,${WHIRL.web},r)), t=floor(uT*9.); if(away>.01){ float lit=smoothstep(.36,.56,tx(vP*.45+fract(t*.23)*7.).g); if(lit>.01){ vec2 p=vP*.30+fract(t*.37)*3.; float v=tx(p).r-tx(p*1.7+.37).g+(tx(p*5.3).b-.5)*.16; add+=vec3(.36,.42,.80)*(1.-smoothstep(.7,1.8,abs(v)/max(length(vec2(dFdx(v),dFdy(v))),1e-4)))*away*lit*(.75+1.3*uFlash); } cover=max(cover,away*.20*(1.-smoothstep(1.,1.4,r))); } } // webs on the ground, never twice the same
          add+=vec3(.105,.115,.21)*uFlash*mist*lump; cover*=k; add*=k; if(cover+add.b<.004) discard; gl_FragColor=vec4(col*cover+add,cover); }` }));
    this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 5; this.mesh.name = 'whirl'; this.mesh.visible = false;
  }
  /** `open` 0 to 1: how far it has spread; `gone` 0 to 1: how much of it has blown away; `flash`: the light of a bolt that has just come down in it. */
  show(at: THREE.Vector3, r: number, open: number, gone: number, flash: number, dt: number) { const u = this.u; u.uT.value += dt; u.uAt.value.set(at.x, at.y, at.z, r); u.uOpen.value = open; u.uGone.value = gone; u.uFlash.value = flash; this.mesh.visible = true; }
  clear() { this.mesh.visible = false; this.u.uT.value = 0; }
}
