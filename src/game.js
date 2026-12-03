// 섬광 대전: 코드로만 만든 1대1 대전. 캐릭터·동작·이펙트·무대·소리 전부 계산으로 만든다.
import * as THREE from 'three';
import { OutlineEffect } from 'three/examples/jsm/effects/OutlineEffect.js';
import { buildGirl } from './girl.js';
import { RIN, MAYA, ARIA, YUME, MAX, MOCHI, MAX_T, LUNA, SPECS } from './look.js';
import { makePoser } from './anim.js';
import { ANIMS } from './moves.js';
import { LANGS, LANG, t, t as tr, homeName, applyNames, setLang } from './i18n.js';
import BUSTP from './busts.json';
import { unbake } from './bodies.js';
import { Fx, STYLE, K, Q, C, rnd } from './fx.js';
import { makeStage } from './stage.js';
import { audio, sfx, music } from './audio.js';

const $ = (id) => document.getElementById(id),
  QS = new URLSearchParams(location.search),
  TEST = QS.has('test');
const GRAV = 24,
  GL = 21,
  WALL = 3.9,
  TAU = Math.PI * 2,
  clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const HS = [0.075, 0.115, 0.165, 0.26],
  STUN = [0.3, 0.38, 0.46, 0.5],
  BSTUN = [0.17, 0.22, 0.28, 0.3];
const _a = new THREE.Vector3(),
  _b = new THREE.Vector3(),
  _c = new THREE.Vector3(),
  _t = new THREE.Vector3();

// ───────── 화면 ─────────
const view = $('view'),
  renderer = new THREE.WebGLRenderer({ canvas: $('cv'), antialias: true, preserveDrawingBuffer: TEST });
renderer.autoClear = false;
renderer.setClearColor(0x0b0920);
const outline = new OutlineEffect(renderer, { defaultThickness: 0.0028, defaultColor: [0.1, 0.05, 0.12] });
outline.autoClear = false;
const stageScene = new THREE.Scene(),
  charScene = new THREE.Scene(),
  fxScene = new THREE.Scene(),
  cam = new THREE.PerspectiveCamera(30, 1, 0.1, 80),
  cutCam = new THREE.PerspectiveCamera(20, 3, 0.1, 30);
charScene.add(new THREE.HemisphereLight(0xffffff, 0x8a80b0, 1.45));
const sun = new THREE.DirectionalLight(0xfff2e6, 2.0);
sun.position.set(-1.5, 3, 4);
charScene.add(sun);
const rim = new THREE.DirectionalLight(0xff7ab0, 0.7);
rim.position.set(2, 2, -4);
charScene.add(rim);
const HOME = {
  rin: 'rooftop',
  maya: 'boxing',
  aria: 'castle',
  yume: 'neon',
  max: 'wrestle',
  maxT: 'wrestleB',
  mochi: 'park',
  luna: 'moon',
  haru: 'shrine',
  poyong: 'galaxy',
  nari: 'stadium',
  soi: 'gym',
};
const stage = makeStage(stageScene),
  fx = new Fx(fxScene);
const bandScene = new THREE.Scene(),
  bandU = { uT: fx.pu.uT, uC: { value: C(0x38d8ff) }, uDir: { value: 1 } };
bandScene.add(
  new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms: bandU,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`,
      fragmentShader: `uniform float uT, uDir; uniform vec3 uC; varying vec2 vUv; float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  void main(){ float y = floor(vUv.y * 46.), sp = 2. + h1(vec2(y, 1.)) * 5., x = fract(vUv.x * (.6 + h1(vec2(y, 2.))) + uT * sp * uDir + h1(vec2(y, 3.))); float l = smoothstep(.0, .5, x) * smoothstep(1., .5, x) * step(.45, h1(vec2(y, 4.)));
    vec3 c = mix(uC * .16, uC * .5, vUv.y) + l * mix(uC, vec3(1.), .5) * .55; gl_FragColor = vec4(c, 1.); }`,
    }),
  ),
);
const bandCam = new THREE.Camera();
let VW = 1,
  VH = 1;
function resize() {
  VW = view.clientWidth || 1;
  VH = view.clientHeight || 1;
  const pr = Math.min(window.devicePixelRatio || 1, 2);
  renderer.setPixelRatio(pr);
  renderer.setSize(VW, VH, false);
  cam.aspect = VW / VH;
  cam.updateProjectionMatrix();
  stage.setPx?.((VH * pr) / 520);
  const w = Math.max(2, (VW * pr) | 0),
    h = Math.max(2, (VH * pr) | 0);
  GLO.rt.setSize(w >> 1, h >> 1);
  GLO.a.setSize(w >> 2, h >> 2);
  GLO.b.setSize(w >> 2, h >> 2);
}
// 이펙트 빛번짐: 이펙트만 따로 작게 그려 흐린 뒤 화면에 더한다(무대·캐릭터는 번지지 않는다)
const GLO = {
  on: true,
  ema: 0.016,
  rt: new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }),
  a: new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }),
  b: new THREE.WebGLRenderTarget(2, 2, { type: THREE.HalfFloatType }),
};
GLO.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
GLO.scene = new THREE.Scene();
GLO.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
GLO.quad.frustumCulled = false;
GLO.scene.add(GLO.quad);
GLO.blur = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } },
  depthTest: false,
  depthWrite: false,
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader:
    'uniform sampler2D t; uniform vec2 d; varying vec2 u; void main(){ vec4 c = texture2D(t, u) * .227; c += (texture2D(t, u + d * 1.385) + texture2D(t, u - d * 1.385)) * .316; c += (texture2D(t, u + d * 3.23) + texture2D(t, u - d * 3.23)) * .07; gl_FragColor = c; }',
});
GLO.add = new THREE.ShaderMaterial({
  uniforms: { t: { value: null }, k: { value: 1.35 } },
  depthTest: false,
  depthWrite: false,
  transparent: true,
  blending: THREE.AdditiveBlending,
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader:
    'uniform sampler2D t; uniform float k; varying vec2 u; void main(){ vec3 c = texture2D(t, u).rgb * k; gl_FragColor = vec4(c, 1.); }',
});
GLO.vig = new THREE.ShaderMaterial({
  uniforms: { asp: { value: 1 } },
  depthTest: false,
  depthWrite: false,
  transparent: true,
  vertexShader: 'varying vec2 u; void main(){ u = uv; gl_Position = vec4(position.xy, 0., 1.); }',
  fragmentShader:
    'uniform float asp; varying vec2 u; void main(){ vec2 q = (u - vec2(.5, .46)) * vec2(asp > 1. ? 1. : asp, asp > 1. ? 1. / asp : 1.) * 2.; float a = smoothstep(.75, 1.55, length(q)) * .5; gl_FragColor = vec4(.05, .02, .12, a); }',
});
function vignette() {
  GLO.quad.material = GLO.vig;
  GLO.vig.uniforms.asp.value = VW / VH;
  renderer.render(GLO.scene, GLO.cam);
}
function glowPass() {
  const pc = renderer.getClearColor(new THREE.Color()),
    pa = renderer.getClearAlpha();
  renderer.setClearColor(0x000000, 0);
  renderer.setRenderTarget(GLO.rt);
  renderer.clear();
  renderer.render(fxScene, cam);
  const pass = (src, dst, dx, dy) => {
    GLO.quad.material = GLO.blur;
    GLO.blur.uniforms.t.value = src.texture;
    GLO.blur.uniforms.d.value.set(dx / dst.width, dy / dst.height);
    renderer.setRenderTarget(dst);
    renderer.clear();
    renderer.render(GLO.scene, GLO.cam);
  };
  pass(GLO.rt, GLO.a, 1, 0);
  pass(GLO.a, GLO.b, 0, 1);
  pass(GLO.b, GLO.a, 2, 0);
  pass(GLO.a, GLO.b, 0, 2);
  renderer.setRenderTarget(null);
  renderer.setClearColor(pc, pa);
  renderer.setViewport(0, 0, VW, VH);
  GLO.quad.material = GLO.add;
  GLO.add.uniforms.t.value = GLO.b.texture;
  renderer.render(GLO.scene, GLO.cam);
}
addEventListener('resize', resize);
new ResizeObserver(resize).observe(view);

// ───────── 판 전체 상태 ─────────
const G = {
  state: 'load',
  now: 0,
  f: [],
  projs: [],
  hitstop: 0,
  slow: 0,
  freeze: null,
  round: 1,
  wins: [0, 0],
  timer: 60,
  cam: { x: 0, y: 1.1, d: 8, shake: 0 },
  dim: 1,
  flash: 0,
  t: 0,
  ai: [],
  koT: 0,
};
window.__game = G;

// ───────── 캐릭터 자료(기술표) ─────────
const leg = (s) => ({ tip: 'foot' + s, base: 'shin' + s, piv: 'leg' + s }),
  arm = (s, w = 0.085) => ({ tip: 'hand' + s, tube: w });
const wand = { tip: 'wand', base: 'handR', piv: 'armR' };
const CH = {
  rin: {
    key: 'rin',
    name: '린',
    sub: '번개 발차기',
    spec: RIN,
    walk: [2.9, 2.2],
    jv: 8.9,
    jx: 3.1,
    superName: '뇌섬 雷閃',
    ai: { far: 'S2', sr: 3.2 },
    moves: {
      p1: {
        anim: 'p1',
        sw: [[0.05, 0]],
        vel: [[0.05, 0.1, 1.6]],
        chain: ['p2', 0.13],
        trail: { ...arm('L'), t0: 0.05, t1: 0.15 },
        hits: [{ t: 0.07, d: 0.07, box: [0, 1.0, 0.9, 1.6], py: 1.3, dmg: 4, lv: 0, kb: [2.3, 0], hi: 1 }],
      },
      p2: {
        anim: 'p2',
        sw: [[0.1, 1]],
        vel: [[0.08, 0.14, 1.8]],
        chain: ['p3', 0.2],
        trail: { ...leg('R'), t0: 0.09, t1: 0.26 },
        hits: [{ t: 0.12, d: 0.09, box: [0, 1.28, 0.5, 1.3], py: 0.95, dmg: 6, lv: 1, kb: [2.6, 0], hi: 0 }],
      },
      p3: {
        anim: 'p3',
        sw: [[0.15, 2]],
        vel: [[0.1, 0.18, 1.5]],
        trail: { ...leg('L'), t0: 0.13, t1: 0.34 },
        hits: [{ t: 0.17, d: 0.1, box: [0, 1.3, 0.8, 1.9], py: 1.42, dmg: 9, lv: 2, kb: [4.6, 6.4], hi: 1 }],
      },
      k: {
        anim: 'k',
        sw: [
          [0.1, 1],
          [0.29, 2],
        ],
        vel: [[0.18, 0.32, 3.2]],
        trail: { ...leg('R'), t0: 0.1, t1: 0.46, life: 0.26 },
        hits: [{ t: 0.295, d: 0.08, box: [0.1, 1.2, 0.1, 2.1], py: 1.45, dmg: 13, lv: 2, kb: [3.4, 0], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.32)) {
            f.tipPos('footR', _a);
            fx.dust(_a.x, 7, f.face, 1.2);
            fx.q({ k: Q.ring, x: _a.x, y: 0.04, flat: true, sx: 0.4, sx1: 2.2, life: 0.3, c1: f.S.c1, c2: 0xffffff });
            G.cam.shake += 0.04;
            sfx.land();
          }
        },
      },
      air: {
        anim: 'air',
        air: true,
        sw: [[0.09, 1]],
        trail: { ...leg('L'), t0: 0.1, t1: 0.7 },
        hits: [{ t: 0.11, d: 0.6, box: [0, 1.05, -0.15, 1.0], dmg: 8, lv: 1, kb: [3.2, 0], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.11)) {
            f.vx = f.face * 5.2;
            f.vy = -7.5;
          }
          if (t > 0.11 && Math.random() < 0.6) {
            f.tipPos('footL', _a);
            fx.p({
              x: _a.x,
              y: _a.y,
              vx: -f.face * rnd(1, 3),
              vy: rnd(1, 3),
              life: 0.25,
              k: K.streak,
              s0: 0.04,
              s1: 0.01,
              st: 3,
              c0: f.S.k2,
              c1: f.S.k1,
            });
          }
        },
      },
      s1: {
        anim: 's1',
        special: true,
        sw: [
          [0.14, 2],
          [0.44, 2],
          [0.72, 2],
        ],
        vel: [[0.15, 0.8, 4.3]],
        trail: { tip: 'footL', base: 'shinL', piv: 'hips', t0: 0.15, t1: 0.84, life: 0.24 },
        hits: [
          { t: 0.15, d: 0.1, box: [-0.1, 1.2, 0.55, 1.7], dmg: 5, lv: 1, kb: [1.2, 0], hi: 1 },
          { t: 0.43, d: 0.1, box: [-0.1, 1.2, 0.55, 1.7], dmg: 5, lv: 1, kb: [1.2, 0], hi: 1 },
          { t: 0.72, d: 0.1, box: [-0.1, 1.25, 0.55, 1.75], dmg: 7, lv: 2, kb: [6, 6.5], hi: 1 },
        ],
        fn(f, o, t, ev, dt) {
          for (const tt of [0.16, 0.31, 0.46, 0.61, 0.76])
            if (ev(tt)) {
              fx.q({
                k: Q.ring,
                x: f.x,
                y: 1.05,
                flat: true,
                sx: 1.2,
                sx1: 3.2,
                life: 0.28,
                c1: f.S.c1,
                c2: 0xffffff,
                a: 0.8,
              });
              if (tt !== 0.31 && tt !== 0.61) sfx.wind();
            }
          if (t > 0.15 && t < 0.8)
            for (let i = 0; i < 2; i++) {
              const a = rnd(TAU),
                r = rnd(0.5, 1.1);
              fx.p({
                x: f.x + Math.cos(a) * r,
                y: 0.9 + rnd(-0.5, 0.7),
                z: Math.sin(a) * r * 0.5,
                vx: -Math.sin(a) * 7 + f.vx,
                vy: rnd(-0.5, 1.5),
                life: 0.2,
                k: K.streak,
                s0: 0.035,
                s1: 0.01,
                st: 4,
                c0: f.S.k2,
                c1: f.S.k1,
              });
            }
          if (ev(0.16) || ev(0.82)) fx.dust(f.x, 6, 0, 1.2);
        },
      },
      s2: {
        anim: 's2',
        special: true,
        sw: [[0.17, 2]],
        trail: { tip: 'footR', base: 'shinR', piv: 'hips', t0: 0.15, t1: 0.42, life: 0.26 },
        hits: [{ t: 0.18, d: 0.08, box: [0, 1.1, 0.3, 2.4], py: 1.3, dmg: 6, lv: 2, kb: [2.6, 7.2], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.2)) {
            sfx.slash();
            fx.q({
              k: Q.crescent,
              x: f.x + f.face * 0.5,
              y: 1.2,
              sx: 1.2,
              sx1: 2.6,
              life: 0.24,
              c1: f.S.c1,
              c2: f.S.c2,
              rot: f.face > 0 ? Math.PI : 0,
            });
            const q = fx.q({
              k: Q.crescent,
              x: f.x + f.face * 0.8,
              y: 1.1,
              sx: 1.25,
              sy: 1.9,
              life: 9,
              c1: f.S.c1,
              c2: f.S.c2,
              rot: f.face > 0 ? Math.PI : 0,
              hold: true,
              holdT: 0.28,
            });
            if (q)
              G.projs.push({
                own: f,
                x: f.x + f.face * 0.8,
                y: 1.1,
                vx: f.face * 7.6,
                life: 1.3,
                q,
                h: { dmg: 8, lv: 1, kb: [3, 0], hi: 1, chip: 1.5 },
              });
          }
          if (ev(0.14)) fx.dust(f.x, 5, -f.face);
          if (ev(0.66)) {
            fx.dust(f.x, 5);
            sfx.land();
          }
        },
      },
      super: { anim: 'super', special: true, fn: superRin },
    },
  },
  maya: {
    key: 'maya',
    name: '마야',
    sub: '불꽃 주먹',
    spec: MAYA,
    walk: [2.5, 1.9],
    jv: 8.6,
    jx: 2.8,
    superName: '메테오 배러지',
    ai: { far: 'S1', farMax: 3.6, sr: 2.2 },
    moves: {
      p1: {
        anim: 'p1',
        sw: [[0.04, 0]],
        vel: [[0.04, 0.09, 1.3]],
        chain: ['p2', 0.12],
        trail: { ...arm('L'), t0: 0.04, t1: 0.14 },
        hits: [{ t: 0.06, d: 0.07, box: [0, 0.98, 0.9, 1.6], py: 1.3, dmg: 4, lv: 0, kb: [2.0, 0], hi: 1 }],
      },
      p2: {
        anim: 'p2',
        sw: [[0.1, 1]],
        vel: [[0.08, 0.15, 1.8]],
        chain: ['p3', 0.22],
        trail: { ...arm('R', 0.1), t0: 0.1, t1: 0.25 },
        hits: [{ t: 0.125, d: 0.09, box: [0, 0.98, 0.5, 1.4], py: 0.98, dmg: 7, lv: 1, kb: [2.2, 0], hi: 0 }],
      },
      p3: {
        anim: 'p3',
        sw: [[0.15, 2]],
        vel: [[0.1, 0.18, 1.6]],
        trail: { ...arm('L', 0.11), t0: 0.14, t1: 0.32, life: 0.24 },
        hits: [{ t: 0.165, d: 0.1, box: [0, 0.95, 0.6, 2.1], py: 1.42, dmg: 9, lv: 2, kb: [2.2, 8], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.17)) {
            f.tipPos('handL', _a);
            fx.burst(_a.x, _a.y - 0.3, 6, {
              dir: Math.PI / 2,
              spread: 0.4,
              v0: 2,
              v1: 5,
              l0: 0.2,
              l1: 0.4,
              k: K.flame,
              sa: 0.15,
              sb: 0.3,
              s1: 0.05,
              c0: f.S.k2,
              c1: f.S.k3,
              grav: -2,
            });
          }
        },
      },
      k: {
        anim: 'k',
        sw: [[0.27, 2]],
        vel: [[0.2, 0.33, 3.4]],
        trail: { ...arm('R', 0.14), t0: 0.2, t1: 0.46, life: 0.28 },
        hits: [{ t: 0.29, d: 0.1, box: [0, 1.2, 0.3, 1.9], py: 1.25, dmg: 14, lv: 2, kb: [7.5, 3.6], hi: 1 }],
        fn(f, o, t, ev) {
          if (t > 0.05 && t < 0.27 && Math.random() < 0.5) {
            f.tipPos('handR', _a);
            fx.p({
              x: _a.x + rnd(-0.1, 0.1),
              y: _a.y + rnd(-0.1, 0.1),
              vy: rnd(0.5, 1.5),
              life: 0.3,
              k: K.flame,
              s0: 0.22,
              s1: 0.04,
              c0: f.S.k2,
              c1: f.S.k3,
              grav: -2,
            });
          }
          if (ev(0.3)) fx.dust(f.x + f.face * 0.5, 5, f.face);
        },
      },
      air: {
        anim: 'air',
        air: true,
        sw: [[0.1, 1]],
        trail: { ...arm('R', 0.13), t0: 0.09, t1: 0.7 },
        hits: [{ t: 0.12, d: 0.6, box: [0, 0.95, 0.1, 1.4], dmg: 9, lv: 1, kb: [2.6, 0], hi: 1 }],
      },
      s1: {
        anim: 's1',
        special: true,
        sw: [[0.17, 2]],
        vel: [
          [0.17, 0.38, 10.5],
          [0.38, 0.5, 2],
        ],
        trail: { ...arm('R', 0.2), t0: 0.17, t1: 0.52, life: 0.3 },
        hits: [{ t: 0.19, d: 0.22, box: [0, 1.25, 0.6, 1.7], py: 1.2, dmg: 14, lv: 2, kb: [8.5, 4.2], hi: 1, chip: 2 }],
        fn(f, o, t, ev, dt) {
          if (ev(0.17)) {
            sfx.fire();
            fx.dust(f.x, 8, -f.face, 1.4);
            fx.q({ k: Q.ring, x: f.x, y: 0.9, sx: 0.5, sx1: 2.2, life: 0.25, c1: f.S.c1, c2: f.S.c2 });
          }
          if (t > 0.17 && t < 0.46) {
            f.tipPos('handR', _a);
            for (let i = 0; i < 3; i++)
              fx.p({
                x: _a.x - f.face * rnd(0, 0.6),
                y: _a.y + rnd(-0.18, 0.18),
                vx: -f.face * rnd(0, 2),
                vy: rnd(0.2, 1.4),
                life: rnd(0.2, 0.45),
                k: K.flame,
                s0: rnd(0.25, 0.5),
                s1: 0.06,
                c0: f.S.k2,
                c1: f.S.k3,
                grav: -2.5,
              });
            fx.p({
              x: _a.x,
              y: _a.y,
              vx: -f.face * rnd(2, 6),
              vy: rnd(-1, 3),
              life: rnd(0.3, 0.7),
              k: K.glow,
              s0: 0.06,
              s1: 0.01,
              c0: f.S.k2,
              c1: f.S.k1,
              grav: 6,
              floor: true,
            });
            if (Math.random() < 0.4) fx.dust(f.x - f.face * 0.3, 1, -f.face);
          }
        },
      },
      s2: {
        anim: 's2',
        special: true,
        inv: 0.22,
        sw: [[0.12, 2]],
        trail: { ...arm('R', 0.18), t0: 0.12, t1: 0.6, life: 0.3 },
        hits: [
          { t: 0.13, d: 0.12, box: [-0.15, 0.85, 0.2, 2.3], dmg: 8, lv: 2, kb: [2.2, 9.8], hi: 1 },
          { t: 0.28, d: 0.16, box: [-0.3, 0.8, 1.2, 3.1], dmg: 5, lv: 1, kb: [2, 6.5], hi: 1 },
        ],
        fn(f, o, t, ev) {
          if (ev(0.13)) {
            sfx.fire();
            fx.dust(f.x, 8, 0, 1.3);
            fx.q({ k: Q.ring, x: f.x, y: 0.05, flat: true, sx: 0.6, sx1: 3, life: 0.35, c1: f.S.c1, c2: f.S.c2 });
            fx.q({
              k: Q.fire,
              x: f.x + f.face * 0.3,
              y: 0.9,
              sx: 0.8,
              sy: 1.6,
              sx1: 1.6,
              sy1: 3.4,
              life: 0.4,
              c1: f.S.c1,
              c2: f.S.c2,
            });
          }
          if (t > 0.13 && t < 0.56) {
            f.bone('hips', _a);
            const a = t * 26;
            for (let i = 0; i < 3; i++)
              fx.p({
                x: _a.x + Math.cos(a + i * 2.1) * 0.45,
                y: _a.y - 0.6 + rnd(0, 1.5),
                z: Math.sin(a + i * 2.1) * 0.3,
                vx: rnd(-0.5, 0.5),
                vy: rnd(0.5, 2.5),
                life: rnd(0.25, 0.5),
                k: K.flame,
                s0: rnd(0.25, 0.5),
                s1: 0.05,
                c0: f.S.k2,
                c1: f.S.k3,
                grav: -2,
              });
          }
          if (ev(0.84)) {
            fx.dust(f.x, 6);
            sfx.land();
          }
        },
      },
      super: { anim: 'super', special: true, fn: superMaya },
    },
  },
  aria: {
    key: 'aria',
    name: '아리아',
    sub: '별빛 공주',
    spec: ARIA,
    walk: [2.3, 1.9],
    jv: 8.7,
    jx: 2.6,
    superName: '로열 저지먼트',
    ai: { far: 'S1', sr: 4.6 },
    moves: {
      p1: {
        anim: 'p1',
        sw: [[0.05, 0]],
        vel: [[0.05, 0.1, 1.4]],
        chain: ['p2', 0.14],
        trail: { ...wand, t0: 0.05, t1: 0.17 },
        hits: [{ t: 0.07, d: 0.08, box: [0, 1.25, 0.9, 1.6], py: 1.25, dmg: 4, lv: 0, kb: [2.3, 0], hi: 1 }],
      },
      p2: {
        anim: 'p2',
        sw: [[0.1, 1]],
        vel: [[0.08, 0.14, 1.6]],
        chain: ['p3', 0.2],
        trail: { ...arm('L', 0.09), t0: 0.1, t1: 0.24 },
        hits: [{ t: 0.12, d: 0.09, box: [0, 1.0, 0.9, 1.7], py: 1.4, dmg: 5, lv: 1, kb: [2.4, 0], hi: 1 }],
      },
      p3: {
        anim: 'p3',
        sw: [[0.15, 2]],
        vel: [[0.1, 0.18, 1.5]],
        trail: { ...wand, t0: 0.14, t1: 0.33, life: 0.24 },
        hits: [{ t: 0.165, d: 0.1, box: [0, 1.2, 0.4, 2.3], py: 1.35, dmg: 8, lv: 2, kb: [2.3, 7.8], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.17)) {
            f.tipPos('wand', _a);
            fx.burst(_a.x, _a.y, 8, {
              v0: 1,
              v1: 4,
              l0: 0.25,
              l1: 0.5,
              k: K.star,
              sa: 0.12,
              sb: 0.26,
              s1: 0,
              c0: f.S.k2,
              c1: f.S.k3,
              drag: 3,
            });
            sfx.sparkle();
          }
        },
      },
      k: {
        anim: 'k',
        sw: [[0.28, 2]],
        vel: [[0.2, 0.32, 2.2]],
        trail: { ...wand, t0: 0.2, t1: 0.46, life: 0.26 },
        hits: [{ t: 0.3, d: 0.1, box: [0.1, 1.6, 0, 2.0], py: 1.1, dmg: 13, lv: 2, kb: [4.2, 5.6], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.31)) {
            fx.starPop(f.x + f.face * 1.05, 0.14, f.S, 1);
            fx.dust(f.x + f.face * 1.05, 6, f.face);
            G.cam.shake += 0.05;
            sfx.sparkle();
            sfx.land();
          }
        },
      },
      air: {
        anim: 'air',
        air: true,
        sw: [[0.1, 1]],
        trail: { ...wand, t0: 0.09, t1: 0.7 },
        hits: [{ t: 0.12, d: 0.6, box: [0, 1.15, -0.1, 1.3], dmg: 8, lv: 1, kb: [2.8, 0], hi: 1 }],
      },
      s1: {
        anim: 's1',
        special: true,
        trail: { ...wand, t0: 0.02, t1: 0.2 },
        fn(f, o, t, ev) {
          [0.2, 0.3, 0.4].forEach((tt, i) => {
            if (!ev(tt)) return;
            sfx.sparkle();
            const y = [1.25, 0.9, 1.55][i],
              x = f.x + f.face * 1.0,
              q = fx.q({
                k: Q.star5,
                x,
                y,
                sx: 0.62,
                life: 9,
                c1: f.S.c1,
                c2: f.S.c2,
                hold: true,
                holdT: 0.15,
                spin: -9 * f.face,
              });
            fx.burst(x, y, 6, {
              v0: 1,
              v1: 4,
              l0: 0.2,
              l1: 0.4,
              k: K.diamond,
              sa: 0.05,
              sb: 0.12,
              s1: 0.02,
              c0: f.S.k2,
              c1: f.S.k1,
              spin: 8,
            });
            if (q)
              G.projs.push({
                own: f,
                kind: 'star',
                x,
                y,
                vx: f.face * 6.4,
                vy: 0,
                life: 1.3,
                q,
                h: { dmg: 4, lv: i === 2 ? 1 : 0, kb: [2.2, 0], hi: 1, chip: 0.8 },
              });
          });
        },
      },
      s2: {
        anim: 's2',
        special: true,
        sw: [
          [0.15, 1],
          [0.4, 1],
          [0.66, 2],
        ],
        vel: [[0.15, 0.78, 1.7]],
        trail: { ...wand, t0: 0.15, t1: 0.82, life: 0.26 },
        hits: [
          { t: 0.18, d: 0.1, box: [-1.0, 1.0, 0.3, 1.9], dmg: 4, lv: 1, kb: [0.8, 0], hi: 1 },
          { t: 0.42, d: 0.1, box: [-1.0, 1.0, 0.3, 1.9], dmg: 4, lv: 1, kb: [0.8, 0], hi: 0 },
          { t: 0.66, d: 0.1, box: [-1.05, 1.05, 0.3, 2.0], dmg: 6, lv: 2, kb: [5, 6.4], hi: 1 },
        ],
        fn(f, o, t, ev) {
          for (const tt of [0.16, 0.4, 0.64])
            if (ev(tt)) {
              fx.q({
                k: Q.ring,
                x: f.x,
                y: 1.0,
                flat: true,
                sx: 1,
                sx1: 3,
                life: 0.3,
                c1: f.S.c1,
                c2: 0xffffff,
                a: 0.8,
              });
              sfx.sparkle();
            }
          if (t > 0.15 && t < 0.8)
            for (let i = 0; i < 2; i++) {
              const a = t * 20 + i * 3.14,
                r = 0.85;
              fx.p({
                x: f.x + Math.cos(a) * r,
                y: 1.0 + Math.sin(a * 0.7) * 0.25,
                z: Math.sin(a) * r * 0.5,
                vy: rnd(0, 0.8),
                life: 0.3,
                k: K.diamond,
                s0: 0.16,
                s1: 0.03,
                c0: f.S.k2,
                c1: f.S.k1,
                spin: 7,
                rot: a,
              });
            }
        },
      },
      super: { anim: 'super', special: true, fn: superAria },
    },
  },
  yume: {
    key: 'yume',
    name: '유메',
    sub: '지뢰계 하트',
    spec: YUME,
    walk: [2.6, 2.1],
    jv: 8.8,
    jx: 2.9,
    superName: '하트 브레이크',
    ai: { far: 'S1', mid: 'S2', sr: 2.2 },
    moves: {
      p1: {
        anim: 'p1',
        sw: [[0.05, 0]],
        vel: [[0.05, 0.1, 1.5]],
        chain: ['p2', 0.13],
        trail: { ...arm('R', 0.1), t0: 0.05, t1: 0.16 },
        hits: [{ t: 0.07, d: 0.07, box: [0, 1.0, 0.8, 1.7], py: 1.3, dmg: 4, lv: 0, kb: [2.2, 0], hi: 1 }],
      },
      p2: {
        anim: 'p2',
        sw: [[0.1, 1]],
        vel: [[0.08, 0.15, 1.9]],
        chain: ['p3', 0.21],
        hits: [{ t: 0.12, d: 0.09, box: [0, 0.9, 0.5, 1.3], py: 0.95, dmg: 6, lv: 1, kb: [2.3, 0], hi: 0 }],
      },
      p3: {
        anim: 'p3',
        sw: [[0.15, 2]],
        vel: [[0.1, 0.18, 1.5]],
        trail: { ...arm('L', 0.12), t0: 0.14, t1: 0.33, life: 0.24 },
        hits: [{ t: 0.165, d: 0.1, box: [0, 0.98, 0.5, 2.3], py: 1.4, dmg: 9, lv: 2, kb: [2.1, 8], hi: 1 }],
      },
      k: {
        anim: 'k',
        sw: [[0.28, 2]],
        vel: [[0.2, 0.32, 2.6]],
        trail: { ...leg('R'), t0: 0.26, t1: 0.44 },
        hits: [{ t: 0.3, d: 0.1, box: [0, 1.4, 0.5, 1.5], py: 1.0, dmg: 13, lv: 2, kb: [8.2, 3.2], hi: 0 }],
        fn(f, o, t, ev) {
          if (ev(0.3)) {
            f.tipPos('footR', _a);
            fx.q({
              k: Q.heart,
              x: _a.x + f.face * 0.15,
              y: _a.y,
              sx: 0.3,
              sx1: 1.2,
              life: 0.22,
              c1: f.S.c1,
              c2: 0xffffff,
            });
          }
        },
      },
      air: {
        anim: 'air',
        air: true,
        sw: [[0.09, 1]],
        trail: { ...leg('L'), t0: 0.1, t1: 0.7 },
        hits: [{ t: 0.11, d: 0.6, box: [-0.25, 0.8, -0.3, 0.9], dmg: 9, lv: 1, kb: [2.6, 0], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.11)) {
            f.vy = -9.5;
            f.vx *= 0.45;
          }
        },
      },
      s1: {
        anim: 's1',
        special: true,
        sw: [[0.18, 1]],
        fn(f, o, t, ev) {
          if (!ev(0.2)) return;
          sfx.heart();
          for (let i = G.projs.length - 1; i >= 0; i--)
            if (G.projs[i].own === f && G.projs[i].kind === 'mine') G.projs[i].life = 0;
          const x = f.x + f.face * 0.5,
            q = fx.q({ k: Q.heart, x, y: 1.35, sx: 0.5, life: 9, c1: f.S.c1, c2: 0xffffff, hold: true, holdT: 0.5 });
          if (q)
            G.projs.push({
              own: f,
              kind: 'mine',
              x,
              y: 1.35,
              vx: f.face * 3.7,
              vy: 4.6,
              grav: 14,
              life: 3.4,
              q,
              h: { dmg: 10, lv: 2, kb: [3, 7.4], hi: 1, chip: 2 },
            });
        },
      },
      s2: {
        anim: 's2',
        special: true,
        sw: [[0.36, 2]],
        trail: { ...arm('R', 0.13), t0: 0.34, t1: 0.52 },
        hits: [{ t: 0.37, d: 0.12, box: [0, 1.2, 0.4, 1.9], py: 1.15, dmg: 10, lv: 2, kb: [5, 4.6], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.12)) {
            sfx.glitch();
            fx.glitch(f.x, 0.9, 18, 0.7, f.S);
            f.holder.visible = false;
            f.inv = 0.26;
            f.noPush = true;
          }
          if (ev(0.3)) {
            let nx = clamp(o.x + f.face * 0.95, -WALL, WALL);
            if (Math.abs(nx - o.x) < 0.6) nx = clamp(o.x - f.face * 0.95, -WALL, WALL);
            f.x = nx;
            if (o.x !== f.x) f.face = o.x > f.x ? 1 : -1;
            f.holder.visible = true;
            f.noPush = false;
            fx.glitch(f.x, 0.9, 18, 0.7, f.S);
            sfx.glitch();
          }
          if (ev(0.375))
            for (const r of [0.8, -0.8])
              fx.q({
                k: Q.slash,
                x: f.x + f.face * 0.7,
                y: 1.15,
                sx: 2.6,
                sy: 0.4,
                life: 0.2,
                c1: f.S.c1,
                c2: 0xffffff,
                rot: r,
              });
        },
      },
      super: { anim: 'super', special: true, fn: superYume },
    },
  },
  max: {
    key: 'max',
    name: '맥스',
    sub: '복면 레슬러',
    spec: MAX,
    walk: [2.0, 1.6],
    jv: 8.2,
    jx: 2.4,
    superName: '타이탄 버스터',
    ai: { far: 'S1', mid: 'S1', sr: 2.0 },
    moves: {
      p1: {
        anim: 'p1',
        sw: [[0.07, 0]],
        vel: [[0.07, 0.12, 1.2]],
        chain: ['p2', 0.16],
        trail: { ...arm('R', 0.12), t0: 0.07, t1: 0.18 },
        hits: [{ t: 0.095, d: 0.08, box: [0, 1.15, 1.0, 1.75], py: 1.35, dmg: 5, lv: 0, kb: [2.6, 0], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.095)) sfx.chop();
        },
      },
      p2: {
        anim: 'p2',
        sw: [[0.1, 1]],
        vel: [[0.1, 0.16, 1.6]],
        chain: ['p3', 0.22],
        trail: { ...arm('L', 0.12), t0: 0.1, t1: 0.24 },
        hits: [{ t: 0.125, d: 0.09, box: [0, 1.1, 1.0, 1.7], py: 1.35, dmg: 7, lv: 1, kb: [2.6, 0], hi: 1 }],
      },
      p3: {
        anim: 'p3',
        sw: [[0.15, 2]],
        vel: [[0.12, 0.2, 1.4]],
        trail: { ...arm('R', 0.15), t0: 0.14, t1: 0.33, life: 0.24 },
        hits: [{ t: 0.17, d: 0.1, box: [0, 1.1, 0.7, 2.3], py: 1.4, dmg: 10, lv: 2, kb: [2.4, 8.4], hi: 1 }],
      },
      k: {
        anim: 'k',
        sw: [[0.27, 2]],
        vel: [[0.22, 0.34, 2.6]],
        trail: { ...leg('R'), t0: 0.26, t1: 0.46 },
        hits: [{ t: 0.29, d: 0.1, box: [0.1, 1.55, 0.5, 1.7], py: 1.2, dmg: 15, lv: 2, kb: [9, 3.6], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.29)) {
            f.tipPos('footR', _a);
            fx.q({ k: Q.burst, x: _a.x, y: _a.y, sx: 0.4, sx1: 1.4, life: 0.2, c1: f.S.c1, c2: 0xffffff });
            fx.dust(f.x, 5, -f.face, 1.2);
          }
        },
      },
      air: {
        anim: 'air',
        air: true,
        sw: [[0.12, 2]],
        hits: [{ t: 0.14, d: 0.6, box: [-0.45, 0.95, -0.4, 0.9], dmg: 11, lv: 2, kb: [3, 0], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.14)) {
            f.vy = Math.min(f.vy, -8.5);
            f.vx *= 0.6;
          }
          if (t > 0.14 && f.y < 0.25 && !f.slamFx) {
            f.slamFx = true;
            fx.quake(f.x + f.face * 0.3, f.S, 0.45);
            sfx.thud();
            G.cam.shake += 0.1;
          }
          if (ev(0.01)) f.slamFx = false;
        },
      },
      s1: {
        anim: 's1',
        special: true,
        sw: [[0.52, 2]],
        vel: [
          [0.16, 0.54, 7.6],
          [0.54, 0.7, 2.2],
        ],
        trail: { ...arm('R', 0.16), t0: 0.5, t1: 0.74, life: 0.26 },
        hits: [
          { t: 0.2, d: 0.48, box: [0.2, 1.35, 1.0, 1.75], py: 1.4, dmg: 15, lv: 2, kb: [8.5, 6.5], hi: 1, chip: 2 },
        ],
        fn(f, o, t, ev) {
          if (ev(0.16)) {
            sfx.roar();
            fx.dust(f.x, 8, -f.face, 1.5);
          }
          if (t > 0.16 && t < 0.54) {
            if (Math.random() < 0.5) fx.dust(f.x - f.face * 0.2, 1, -f.face);
            for (let i = 0; i < 2; i++)
              fx.p({
                x: f.x - f.face * rnd(0, 0.6),
                y: rnd(0.5, 1.8),
                vx: -f.face * rnd(2, 5),
                life: 0.2,
                k: K.streak,
                s0: 0.05,
                s1: 0.01,
                st: 5,
                c0: f.S.k2,
                c1: f.S.k1,
              });
          }
          if (ev(0.54)) {
            f.tipPos('handR', _a);
            fx.q({
              k: Q.burst,
              x: _a.x + f.face * 0.2,
              y: _a.y,
              sx: 0.6,
              sx1: 1.8,
              life: 0.25,
              c1: f.S.c1,
              c2: 0xffffff,
            });
          }
        },
      },
      s2: { anim: 's2', special: true, sw: [[0.1, 1]], vel: [[0.02, 0.16, 2.2]], fn: slamMax },
      super: { anim: 'super', special: true, fn: superMax },
    },
  },
  mochi: {
    key: 'mochi',
    name: '모찌',
    sub: '찹쌀떡 고양이',
    spec: MOCHI,
    walk: [2.8, 2.3],
    jv: 9.4,
    jx: 3.0,
    superName: '냥냥 메테오',
    ai: { far: 'S2', mid: 'S1', sr: 1.9 },
    moves: {
      p1: {
        anim: 'p1',
        sw: [[0.04, 0]],
        vel: [[0.04, 0.09, 1.6]],
        chain: ['p2', 0.12],
        trail: { ...arm('R', 0.07), t0: 0.04, t1: 0.14 },
        hits: [{ t: 0.06, d: 0.07, box: [0, 0.85, 0.25, 1.0], py: 0.7, dmg: 3.5, lv: 0, kb: [2, 0], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.06) && Math.random() < 0.4) sfx.meow();
        },
      },
      p2: {
        anim: 'p2',
        sw: [[0.09, 0]],
        vel: [[0.08, 0.13, 1.6]],
        chain: ['p3', 0.19],
        trail: { ...arm('L', 0.07), t0: 0.09, t1: 0.2 },
        hits: [{ t: 0.105, d: 0.08, box: [0, 0.85, 0.25, 1.0], py: 0.72, dmg: 4.5, lv: 1, kb: [2.2, 0], hi: 0 }],
      },
      p3: {
        anim: 'p3',
        sw: [[0.15, 1]],
        vel: [[0.15, 0.3, 3.2]],
        hits: [{ t: 0.16, d: 0.12, box: [0, 0.9, 0.3, 1.35], py: 0.9, dmg: 8, lv: 2, kb: [2.2, 8], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.15)) sfx.boing();
        },
      },
      k: {
        anim: 'k',
        sw: [[0.2, 2]],
        trail: { tip: 'tail3', base: 'tail1', piv: 'hips', t0: 0.18, t1: 0.42, life: 0.22 },
        hits: [{ t: 0.22, d: 0.16, box: [-1.15, 1.15, 0.1, 0.9], py: 0.6, dmg: 11, lv: 2, kb: [5, 3], hi: 0 }],
        fn(f, o, t, ev) {
          if (ev(0.2)) {
            sfx.wind();
            fx.q({ k: Q.ring, x: f.x, y: 0.5, flat: true, sx: 0.8, sx1: 2.4, life: 0.3, c1: f.S.c1, c2: 0xffffff });
          }
        },
      },
      air: {
        anim: 'air',
        air: true,
        sw: [[0.08, 1]],
        hits: [{ t: 0.08, d: 0.6, box: [-0.45, 0.45, -0.3, 0.5], dmg: 9, lv: 1, kb: [2.6, 0], hi: 1 }],
        fn(f, o, t, ev) {
          if (ev(0.08)) {
            f.vy = Math.min(f.vy, -10);
            f.vx *= 0.4;
            sfx.boing();
          }
          if (t > 0.08 && f.y < 0.2 && !f.slamFx) {
            f.slamFx = true;
            fx.q({
              k: Q.paw,
              x: f.x,
              y: 0.04,
              flat: true,
              sx: 1,
              sx1: 1.4,
              life: 0.8,
              c1: f.S.k1.getHex(),
              c2: 0xffffff,
              a: 0.7,
            });
            fx.dust(f.x, 8, 0, 1.2);
          }
          if (ev(0.01)) f.slamFx = false;
        },
      },
      s1: {
        anim: 's1',
        special: true,
        sw: [
          [0.2, 1],
          [0.45, 1],
          [0.68, 2],
        ],
        vel: [[0.2, 0.86, 6.4]],
        trail: { tip: 'head', base: 'hips', piv: 'hips', t0: 0.2, t1: 0.86, life: 0.18 },
        hits: [
          { t: 0.22, d: 0.12, box: [-0.2, 0.75, 0, 1.0], dmg: 4, lv: 1, kb: [1.2, 0], hi: 0 },
          { t: 0.45, d: 0.12, box: [-0.2, 0.75, 0, 1.0], dmg: 4, lv: 1, kb: [1.2, 0], hi: 0 },
          { t: 0.68, d: 0.12, box: [-0.2, 0.75, 0, 1.0], dmg: 6, lv: 2, kb: [5, 6], hi: 1 },
        ],
        fn(f, o, t, ev) {
          if (ev(0.2)) {
            sfx.boing();
            fx.dust(f.x, 6, -f.face, 1.2);
          }
          if (t > 0.2 && t < 0.86) {
            if (Math.random() < 0.35)
              fx.p({
                x: f.x - f.face * 0.3,
                y: rnd(0.2, 0.9),
                vy: rnd(0.3, 1),
                life: rnd(0.5, 0.9),
                k: K.bubble,
                s0: rnd(0.06, 0.14),
                s1: 0.1,
                c0: f.S.k3,
                c1: f.S.k2,
              });
            if (Math.random() < 0.18)
              fx.q({
                k: Q.paw,
                x: f.x - f.face * 0.2,
                y: 0.03,
                flat: true,
                sx: 0.4,
                life: 0.7,
                c1: f.S.k1.getHex(),
                c2: 0xffffff,
                a: 0.6,
                rot: f.face > 0 ? -1.57 : 1.57,
              });
          }
        },
      },
      s2: {
        anim: 's2',
        special: true,
        fn(f, o, t, ev) {
          if (ev(0.04)) sfx.meow();
          if (!ev(0.22)) return;
          sfx.pop();
          const x = f.x + f.face * 0.65,
            q = fx.q({ k: Q.bubble, x, y: 0.75, sx: 0.62, life: 9, c1: f.S.c3, c2: 0xffffff, hold: true, holdT: 0.5 });
          if (q)
            G.projs.push({
              own: f,
              kind: 'bubble',
              x,
              y: 0.75,
              y0: 0.75,
              vx: f.face * 2.4,
              vy: 0,
              life: 2.4,
              age: 0,
              q,
              h: { dmg: 7, lv: 1, kb: [2.4, 6], hi: 1, chip: 1 },
            });
        },
      },
      super: { anim: 'super', special: true, fn: superMochi },
    },
  },
};
// 맥스 T: 맥스의 파란 두건·타이즈판. 약 콤보·공중은 같고, 강·기술1·기술2·초필살이 다르다
CH.maxT = {
  ...CH.max,
  key: 'maxT',
  name: '맥스 T',
  sub: '맥스의 형 · 파란 복면',
  spec: MAX_T,
  superName: '브라더 버스터',
  ai: { far: 'S1', mid: 'S2', sr: 1.6 },
  moves: {
    ...CH.max.moves,
    k: {
      anim: 'k',
      sw: [[0.18, 2]],
      vel: [
        [0.1, 0.4, 4.2],
        [0.4, 0.62, 1.2],
      ],
      trail: { ...leg('R'), t0: 0.18, t1: 0.42 },
      hits: [{ t: 0.22, d: 0.16, box: [0.1, 1.6, 0.55, 1.45], py: 1.0, dmg: 14, lv: 2, kb: [10, 4], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.12)) {
          sfx.jump();
          fx.dust(f.x, 5, -f.face, 1.1);
        }
        if (ev(0.24)) {
          f.tipPos('footR', _a);
          fx.q({ k: Q.burst, x: _a.x, y: _a.y, sx: 0.5, sx1: 1.6, life: 0.22, c1: f.S.c1, c2: 0xffffff });
        }
        if (ev(0.64)) {
          fx.quake(f.x, f.S, 0.4);
          sfx.thud();
          G.cam.shake += 0.08;
        }
      },
    },
    s1: {
      anim: 's1',
      special: true,
      sw: [[0.5, 2]],
      vel: [
        [0.16, 0.56, 8.4],
        [0.56, 0.72, 2.6],
      ],
      hits: [{ t: 0.2, d: 0.5, box: [0.1, 1.35, 0.45, 1.45], py: 1.0, dmg: 16, lv: 3, kb: [11, 3.4], hi: 0, chip: 2 }],
      fn(f, o, t, ev) {
        if (ev(0.16)) {
          sfx.roar();
          fx.dust(f.x, 8, -f.face, 1.5);
        }
        if (t > 0.16 && t < 0.56) {
          if (Math.random() < 0.6) fx.dust(f.x - f.face * 0.2, 1, -f.face);
          for (let i = 0; i < 3; i++)
            fx.p({
              x: f.x - f.face * rnd(0, 0.8),
              y: rnd(0.4, 1.4),
              vx: -f.face * rnd(3, 6),
              life: 0.18,
              k: K.streak,
              s0: 0.05,
              s1: 0.01,
              st: 6,
              c0: f.S.k2,
              c1: f.S.k1,
            });
        }
        if (ev(0.54)) {
          fx.q({ k: Q.burst, x: f.x + f.face * 0.7, y: 1.0, sx: 0.7, sx1: 2.0, life: 0.25, c1: f.S.c1, c2: 0xffffff });
          G.cam.shake += 0.1;
        }
      },
    },
    s2: { anim: 's2', special: true, sw: [[0.1, 1]], vel: [[0.02, 0.16, 2.2]], fn: backdropMaxT },
    super: { anim: 'duo', special: true, fn: superDuo },
  },
};
CH.luna = {
  ...CH.rin,
  key: 'luna',
  name: '루나',
  sub: '달토끼',
  spec: LUNA,
  walk: [2.8, 2.2],
  jv: 9.6,
  jx: 3.2,
  superName: '문 래빗 저지먼트',
  ai: { far: 'S1', mid: 'S2', sr: 3.0 },
  moves: {
    ...CH.rin.moves,
    k: CH.maxT.moves.k,
    s1: { ...CH.aria.moves.s1, trail: { ...arm('R'), t0: 0.02, t1: 0.2 } },
    super: CH.aria.moves.super,
  },
};
STYLE.luna = {
  id: 'luna',
  c1: 0xffc6e0,
  c2: 0xfffaf0,
  k1: C(0xff8ab8),
  k2: C(0xfff4c8),
  k3: C(0xffb0d0),
  t1: 0xff9cc8,
  t2: 0xfff6d8,
};
STYLE.maxT = {
  ...STYLE.max,
  c1: 0x4aa8ff,
  c2: 0xdff2ff,
  k1: C(0x2a6aff),
  k2: C(0xe8f6ff),
  k3: C(0x3a4a7a),
  t1: 0x2a6aff,
  t2: 0x9fdcff,
};

// ═════════ 새 캐릭터 4명 ═════════
const bat = { tip: 'bat', base: 'handR', piv: 'armR' };
// 공(진짜 공 모양). 야구공: 흰 가죽 + 빨간 실밥 / 배구공: 노랑·파랑 띠
const ballTex = (kind) => {
  const cv = document.createElement('canvas');
  cv.width = 256;
  cv.height = 128;
  const g = cv.getContext('2d');
  if (kind === 'baseball') {
    g.fillStyle = '#fbf7ee';
    g.fillRect(0, 0, 256, 128);
    g.strokeStyle = '#d8283a';
    g.lineWidth = 3;
    for (const s of [-1, 1]) {
      g.beginPath();
      for (let x = 0; x <= 256; x += 4) {
        const y = 64 + s * (18 + 22 * Math.sin((x / 256) * Math.PI * 2));
        x ? g.lineTo(x, y) : g.moveTo(x, y);
      }
      g.stroke();
      for (let x = 0; x <= 256; x += 9) {
        const y = 64 + s * (18 + 22 * Math.sin((x / 256) * Math.PI * 2));
        g.beginPath();
        g.moveTo(x - 3, y - 4);
        g.lineTo(x + 3, y + 4);
        g.moveTo(x - 3, y + 4);
        g.lineTo(x + 3, y - 4);
        g.stroke();
      }
    }
  } else {
    const cs = ['#ffd23a', '#2a62d8', '#ffffff'];
    for (let i = 0; i < 6; i++) {
      g.fillStyle = cs[i % 3];
      g.fillRect(0, (i * 128) / 6, 256, 128 / 6 + 1);
    }
    g.strokeStyle = '#1a2a50';
    g.lineWidth = 2;
    for (let x = 0; x < 256; x += 64) {
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, 128);
      g.stroke();
    }
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
};
const BALLM = {},
  ballMesh = (kind) => {
    const m = (BALLM[kind] ??= new THREE.MeshLambertMaterial({ map: ballTex(kind) }));
    const r = kind === 'baseball' ? 0.075 : 0.115;
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 24, 16), m);
    charScene.add(b);
    return b;
  };
// 장식용 공(맞지 않음): 손에서 띄우거나 상대에게 날아가는 연출에 쓴다
function decoBall(f, kind, x, y, vx, vy, life, grav = 14) {
  const p = {
    own: f,
    kind: 'deco',
    mesh: ballMesh(kind),
    x,
    y,
    vx,
    vy,
    life,
    noHit: true,
    ball: kind === 'vball',
    upd(p, dt) {
      p.vy -= grav * dt;
      p.y += p.vy * dt;
    },
  };
  G.projs.push(p);
  return p;
}
function shootBall(f, kind, x, y, vx, vy, h, o = {}) {
  const p = {
    own: f,
    kind,
    mesh: ballMesh(kind),
    x,
    y,
    vx,
    vy,
    life: o.life ?? 1.4,
    h,
    r: kind === 'baseball' ? 0.2 : 0.26,
    ball: kind === 'vball',
    ...o,
  };
  G.projs.push(p);
  return p;
}
const killDeco = (f) => {
  for (const p of G.projs) if (p.own === f && p.kind === 'deco') p.life = 0;
};
// 상대가 앞쪽 일정 거리 안에 있으면 붙잡는다(초필살 시작). 막으면 깎기만.
function lockTry(f, o, near, far, dmg = 3) {
  const dx = (o.x - f.x) * f.face;
  if (!o.vulnerable() || dx < near || dx > far || o.y > 1.6) return false;
  f.sHit = true;
  _a.set(o.x, 1.0, 0);
  if (G.applyHit(f, o, { dmg, lv: 1, kb: [1.5, 0], hi: 1, chip: 3, lock: !o.canBlock(f) }, _a) !== 'block') {
    f.lock = o;
    o.setLocked();
    return true;
  }
  return false;
}
const foxFlame = (S, x, y, n = 1, s = 1) => {
  for (let i = 0; i < n; i++)
    fx.p({
      x: x + rnd(-0.08, 0.08) * s,
      y: y + rnd(-0.08, 0.08) * s,
      vx: rnd(-0.3, 0.3),
      vy: rnd(0.6, 1.8),
      life: rnd(0.25, 0.45),
      k: K.flame,
      s0: rnd(0.16, 0.3) * s,
      s1: 0.03,
      c0: S.k2,
      c1: S.k1,
      grav: -2.5,
    });
};

// 하루: 여우 요괴 소녀. 푸른 여우불
CH.haru = {
  key: 'haru',
  name: '하루',
  sub: '여우불 무녀',
  spec: SPECS.haru,
  walk: [2.9, 2.3],
  jv: 9.3,
  jx: 3.1,
  superName: '구미호 九尾狐',
  ai: { far: 'S1', mid: 'S2', sr: 5.0 },
  moves: {
    p1: {
      anim: 'p1',
      sw: [[0.06, 0]],
      vel: [[0.05, 0.1, 1.6]],
      chain: ['p2', 0.13],
      trail: { ...arm('R'), t0: 0.05, t1: 0.15 },
      hits: [{ t: 0.08, d: 0.07, box: [0, 0.95, 0.7, 1.45], py: 1.1, dmg: 3.5, lv: 0, kb: [2, 0], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.09)) {
          f.tipPos('handR', _a);
          fx.q({
            k: Q.slash,
            x: _a.x + f.face * 0.2,
            y: _a.y,
            sx: 1.4,
            sy: 0.4,
            life: 0.16,
            c1: f.S.c1,
            c2: 0xffffff,
            rot: f.face > 0 ? -0.6 : Math.PI + 0.6,
          });
        }
      },
    },
    p2: {
      anim: 'p2',
      sw: [[0.1, 1]],
      vel: [[0.08, 0.22, 1.8]],
      chain: ['p3', 0.24],
      trail: { tip: 'tail2', base: 'tail0', piv: 'hips', t0: 0.08, t1: 0.26, life: 0.2 },
      hits: [{ t: 0.12, d: 0.1, box: [-0.6, 1.0, 0.2, 1.0], py: 0.6, dmg: 5, lv: 1, kb: [2.4, 0], hi: 0 }],
      fn(f, o, t, ev) {
        if (t > 0.08 && t < 0.26) foxFlame(f.S, f.x + rnd(-0.6, 0.6), rnd(0.3, 0.8));
      },
    },
    p3: {
      anim: 'p3',
      sw: [[0.16, 1]],
      vel: [[0.15, 0.26, 2.6]],
      hits: [{ t: 0.17, d: 0.11, box: [0, 1.15, 0.6, 1.5], py: 1.05, dmg: 8, lv: 2, kb: [2.4, 8], hi: 1 }],
      fn(f, o, t, ev) {
        if (t > 0.02 && t < 0.15) {
          f.tipPos('handL', _a);
          foxFlame(f.S, _a.x, _a.y);
        }
        if (ev(0.17)) {
          f.tipPos('handR', _a);
          fx.q({ k: Q.fire, x: _a.x + f.face * 0.25, y: _a.y, sx: 0.4, sx1: 1.5, life: 0.3, c1: f.S.c1, c2: f.S.c2 });
          foxFlame(f.S, _a.x + f.face * 0.3, _a.y, 6, 1.3);
          sfx.fire();
        }
      },
    },
    k: {
      anim: 'k',
      sw: [[0.33, 2]],
      vel: [[0.12, 0.34, 1.8]],
      trail: { ...leg('L'), t0: 0.3, t1: 0.4 },
      hits: [{ t: 0.35, d: 0.1, box: [0.15, 1.25, 0, 1.7], py: 1.0, dmg: 12, lv: 2, kb: [4, 0], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.37)) {
          f.tipPos('footL', _a);
          fx.q({ k: Q.ring, x: _a.x, y: 0.04, flat: true, sx: 0.4, sx1: 2.4, life: 0.3, c1: f.S.c1, c2: 0xffffff });
          for (let i = 0; i < 8; i++) foxFlame(f.S, _a.x + rnd(-0.6, 0.6), 0.1, 1, 1.4);
          fx.dust(_a.x, 6);
          G.cam.shake += 0.06;
          sfx.fire();
        }
      },
    },
    air: {
      anim: 'air',
      air: true,
      sw: [[0.11, 1]],
      trail: { ...arm('R'), t0: 0.1, t1: 0.3 },
      hits: [{ t: 0.11, d: 0.4, box: [-0.1, 0.85, -0.3, 0.9], dmg: 8, lv: 1, kb: [2.6, 0], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.11)) {
          f.vy = Math.min(f.vy, -6);
          f.vx = f.face * 3.2;
        }
        if (t > 0.11) {
          f.tipPos('handR', _a);
          foxFlame(f.S, _a.x, _a.y);
        }
      },
    },
    s1: {
      anim: 's1',
      special: true,
      sw: [
        [0.22, 1],
        [0.42, 1],
      ],
      fn(f, o, t, ev) {
        if (t < 0.2) {
          f.tipPos('handR', _a);
          foxFlame(f.S, _a.x, _a.y, 1, 0.8);
        }
        const fire = (y, ph, dmg, big) => {
          f.tipPos('handR', _a);
          const x = _a.x + f.face * 0.2,
            q = fx.q({
              k: Q.flash,
              x,
              y,
              sx: big ? 0.5 : 0.36,
              life: 9,
              c1: f.S.c1,
              c2: 0xffffff,
              hold: true,
              holdT: 0.2,
            });
          if (q)
            G.projs.push({
              own: f,
              kind: 'foxfire',
              x,
              y,
              y0: y,
              ph,
              age: 0,
              big,
              vx: f.face * (big ? 5 : 5.8),
              vy: 0,
              life: 1.5,
              q,
              r: 0.22,
              h: { dmg, lv: big ? 2 : 0, kb: big ? [2.4, 6.5] : [1.8, 0], hi: 1, chip: 1 },
              upd(p, dt) {
                p.age += dt;
                p.y = p.y0 + 0.22 * Math.sin(p.age * 9 + p.ph);
                foxFlame(f.S, p.x - Math.sign(p.vx) * 0.05, p.y, 2, p.big ? 1.3 : 0.9);
              },
            });
        };
        if (ev(0.22)) {
          fire(1.25, 0, 4);
          fire(0.8, Math.PI, 4);
          sfx.fire();
        }
        if (ev(0.42)) {
          fire(1.02, 1.5, 7, true);
          sfx.fire();
        }
      },
    },
    s2: {
      anim: 's2',
      special: true,
      inv: 0.12,
      sw: [[0.2, 2]],
      vel: [[0.2, 0.5, 9.5]],
      hits: [
        { t: 0.2, d: 0.1, box: [-0.4, 0.8, 0.2, 1.3], dmg: 3, lv: 1, kb: [0.6, 0], hi: 1 },
        { t: 0.3, d: 0.1, box: [-0.6, 0.8, 0.2, 1.3], dmg: 3, lv: 1, kb: [0.6, 0], hi: 0 },
        { t: 0.4, d: 0.1, box: [-0.9, 0.6, 0.2, 1.3], dmg: 6, lv: 2, kb: [-4, 6.5], hi: 1 },
      ],
      fn(f, o, t, ev) {
        if (ev(0.2)) {
          sfx.slash();
          fx.dust(f.x, 8, -f.face, 1.4);
        }
        f.noPush = t > 0.18 && t < 0.56;
        if (t > 0.2 && t < 0.5) {
          for (let i = 0; i < 2; i++)
            fx.p({
              x: f.x - f.face * rnd(0, 0.9),
              y: rnd(0.3, 1.5),
              vx: -f.face * rnd(1, 4),
              life: 0.3,
              k: K.streak,
              s0: 0.06,
              s1: 0.01,
              st: 6,
              c0: f.S.k2,
              c1: f.S.k1,
            });
          foxFlame(f.S, f.x - f.face * rnd(0.2, 1.0), rnd(0.3, 1.3), 2, 1.2);
          if (Math.random() < 0.3)
            fx.q({
              k: Q.slash,
              x: f.x,
              y: rnd(0.7, 1.3),
              sx: 2.2,
              sy: 0.3,
              life: 0.12,
              c1: f.S.c1,
              c2: 0xffffff,
              rot: rnd(-0.5, 0.5),
            });
        }
      },
    },
    super: { anim: 'super', special: true, fn: superHaru },
  },
};
function superHaru(f, o, t, ev) {
  const S = f.S;
  if (t > 0.05 && t < 0.4) {
    f.bone('hips', _a);
    foxFlame(S, _a.x + f.face * rnd(0.3, 0.6), _a.y + rnd(-0.3, 0.2), 1);
  }
  if (ev(0.42)) {
    sfx.fire();
    fx.q({ k: Q.circle, x: f.x, y: 0.05, flat: true, sx: 2.0, life: 1.4, c1: S.c1, c2: 0xffffff });
    if (lockTry(f, o, -0.5, 5.6))
      fx.q({ k: Q.circle, x: o.x, y: 0.06, flat: true, sx: 2.6, life: 1.4, c1: S.c1, c2: 0xffffff });
  }
  if (ev(0.5) && !f.lock) f.skip(1.95);
  if (t > 0.42 && t < 1.45)
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (0.12 + (0.76 * i) / 8) + Math.sin(G.now * 5 + i) * 0.06,
        L = 1.1 + 0.25 * Math.sin(G.now * 7 + i * 2);
      /* 아홉 꼬리 불: 등 뒤로 부채꼴 */ if (Math.random() < 0.85)
        foxFlame(S, f.x - f.face * Math.cos(a) * L * 0.55, 0.9 + Math.sin(a) * L, 1, 1.2);
    }
  const o2 = f.lock;
  if (!o2) return;
  for (let i = 0; i < 9; i++)
    if (ev(0.55 + i * 0.1)) {
      const x = o2.x + rnd(-0.35, 0.35);
      fx.q({ k: Q.beam, x, y: 1.8, sx: 0.5, sy: 4, sx1: 0.1, sy1: 4, life: 0.2, c1: S.c1, c2: 0xffffff });
      for (let j = 0; j < 6; j++) foxFlame(S, x, rnd(0.1, 1.8), 1, 1.4);
      _a.set(x, 0.9 + rnd(0, 0.5), 0);
      G.applyHit(f, o2, { dmg: 2, lv: 0, kb: [0, 0], hi: i % 2, lock: true, stop: 0.03 }, _a);
      sfx.fire();
    }
  if (ev(1.5)) {
    const x = o2.x;
    f.lock = null;
    _a.set(x, 1.0, 0);
    G.applyHit(f, o2, { dmg: 20, lv: 3, kb: [3.2, 10], hi: 1 }, _a);
    fx.holy(x, S, 1.3);
    fx.blast(x, 1.0, S, 1);
    for (let j = 0; j < 30; j++) foxFlame(S, x + rnd(-0.6, 0.6), rnd(0, 3), 1, 2);
    sfx.boom();
    G.flash = 0.9;
    G.cam.shake += 0.3;
  }
}

// 나리: 야구 소녀. 방망이와 야구공
CH.nari = {
  key: 'nari',
  name: '나리',
  sub: '홈런 타자',
  spec: SPECS.nari,
  walk: [2.6, 2.0],
  jv: 8.6,
  jx: 2.8,
  superName: '만루 홈런',
  tips: { bat: [-0.02, -0.035, 0.62] },
  ai: { far: 'S1', mid: 'S2', sr: 2.4 },
  moves: {
    p1: {
      anim: 'p1',
      sw: [[0.05, 0]],
      vel: [[0.04, 0.1, 1.6]],
      chain: ['p2', 0.12],
      hits: [{ t: 0.07, d: 0.07, box: [0, 0.95, 0.8, 1.35], py: 1.1, dmg: 3.5, lv: 0, kb: [2, 0], hi: 1 }],
    },
    p2: {
      anim: 'p2',
      sw: [[0.11, 1]],
      vel: [[0.1, 0.18, 1.6]],
      chain: ['p3', 0.2],
      trail: { ...bat, t0: 0.1, t1: 0.2, life: 0.16 },
      hits: [{ t: 0.12, d: 0.08, box: [0, 1.3, 0.6, 1.4], py: 1.0, dmg: 5, lv: 1, kb: [2.4, 0], hi: 1 }],
    },
    p3: {
      anim: 'p3',
      sw: [[0.15, 1]],
      vel: [[0.14, 0.26, 2.2]],
      trail: { ...bat, t0: 0.14, t1: 0.28, life: 0.18 },
      hits: [{ t: 0.16, d: 0.12, box: [0, 1.3, 0.4, 1.9], py: 1.1, dmg: 8, lv: 2, kb: [2.4, 8.2], hi: 1 }],
    },
    k: {
      anim: 'k',
      sw: [[0.27, 2]],
      vel: [[0.27, 0.36, 2.4]],
      trail: { ...bat, t0: 0.26, t1: 0.42, life: 0.22 },
      hits: [{ t: 0.28, d: 0.1, box: [0, 1.5, 0.4, 1.5], py: 1.0, dmg: 14, lv: 2, kb: [9, 3.6], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.29)) {
          f.tipPos('bat', _a);
          fx.q({ k: Q.burst, x: _a.x, y: _a.y, sx: 0.5, sx1: 1.7, life: 0.22, c1: f.S.c1, c2: 0xffffff });
          fx.dust(f.x, 6, -f.face, 1.2);
          sfx.wind();
        }
      },
    },
    air: {
      anim: 'air',
      air: true,
      sw: [[0.11, 1]],
      trail: { ...bat, t0: 0.1, t1: 0.28 },
      hits: [{ t: 0.12, d: 0.38, box: [0, 1.05, -0.4, 1.0], dmg: 9, lv: 1, kb: [2.6, 0], hi: 1 }],
    },
    s1: {
      anim: 's1',
      special: true,
      sw: [[0.34, 2]],
      trail: { ...bat, t0: 0.34, t1: 0.46, life: 0.18 },
      fn(f, o, t, ev) {
        if (ev(0.06)) {
          f.tipPos('handL', _a);
          f.toss = decoBall(f, 'baseball', _a.x, _a.y + 0.05, 0, 4.2, 0.6, 12);
        }
        if (ev(0.36)) {
          killDeco(f);
          f.tipPos('bat', _a);
          const y = 1.05;
          fx.q({ k: Q.burst, x: f.x + f.face * 0.9, y, sx: 0.4, sx1: 1.3, life: 0.18, c1: f.S.c1, c2: 0xffffff });
          sfx.chop();
          shootBall(
            f,
            'baseball',
            f.x + f.face * 0.9,
            y,
            f.face * 11,
            0,
            { dmg: 9, lv: 1, kb: [3, 0], hi: 1, chip: 1.5 },
            { life: 1.1 },
          );
        }
      },
    },
    s2: {
      anim: 's2',
      special: true,
      sw: [[0.2, 1]],
      vel: [[0.2, 0.62, 7.6]],
      hits: [{ t: 0.22, d: 0.38, box: [0, 1.1, 0, 0.6], py: 0.35, dmg: 10, lv: 2, kb: [2, 6.5], hi: 0 }],
      fn(f, o, t, ev) {
        if (ev(0.2)) {
          sfx.wind();
          fx.dust(f.x, 8, -f.face, 1.3);
        }
        if (t > 0.22 && t < 0.62) {
          if (Math.random() < 0.8) fx.dust(f.x, 1, -f.face, 1.4);
          if (Math.random() < 0.5)
            fx.p({
              x: f.x - f.face * rnd(0, 0.8),
              y: rnd(0.1, 0.5),
              vx: -f.face * rnd(2, 5),
              life: 0.2,
              k: K.streak,
              s0: 0.05,
              s1: 0.01,
              st: 5,
              c0: f.S.k2,
              c1: f.S.k1,
            });
        }
      },
    },
    super: { anim: 'super', special: true, fn: superNari },
  },
};
function superNari(f, o, t, ev) {
  const S = f.S;
  if (t > 0.18 && t < 0.36 && !f.lock) {
    f.vx = Math.abs(o.x - f.x) > 1.15 ? f.face * 10 : 0;
    if (Math.random() < 0.6) fx.dust(f.x, 1, -f.face);
  } else if (!f.lock) f.vx = 0;
  if (ev(0.36)) {
    if (lockTry(f, o, -0.2, 1.7)) {
      f.tipPos('bat', _a);
      fx.q({ k: Q.burst, x: o.x, y: 1.1, sx: 0.4, sx1: 1.4, life: 0.2, c1: S.c1, c2: 0xffffff });
    }
    sfx.chop();
  }
  if (ev(0.42) && !f.lock) f.skip(2.15);
  const o2 = f.lock;
  if (!o2) return;
  f.vx = 0;
  if (t < 1.56) {
    o2.x = clamp(f.x + f.face * 1.05, -WALL, WALL);
    f.x = o2.x - f.face * 1.05;
  }
  for (const [tt, y] of [
    [0.56, 1.5],
    [0.76, 1.0],
  ])
    if (ev(tt)) {
      _a.set(o2.x - f.face * 0.1, y, 0);
      G.applyHit(f, o2, { dmg: 3, lv: 1, kb: [0, 0], hi: 1, lock: true, stop: 0.05 }, _a);
      fx.q({ k: Q.burst, x: _a.x, y, sx: 0.4, sx1: 1.5, life: 0.2, c1: S.c1, c2: 0xffffff });
      sfx.chop();
    }
  if (t > 0.8 && t < 1.55 && Math.random() < 0.6) {
    f.tipPos('bat', _a);
    fx.p({
      x: _a.x + rnd(-0.1, 0.1),
      y: _a.y + rnd(-0.1, 0.1),
      vy: rnd(0.5, 1.5),
      life: 0.4,
      k: K.glow,
      s0: rnd(0.08, 0.16),
      s1: 0.02,
      c0: S.k2,
      c1: S.k1,
    });
  }
  if (ev(1.2)) {
    sfx.charge();
    f.tipPos('bat', _a);
    fx.q({ k: Q.flash, x: _a.x, y: _a.y, sx: 0.6, sx1: 2, life: 0.3, c1: S.c1, c2: 0xffffff });
  }
  if (ev(1.57)) {
    f.lock = null;
    _a.set(o2.x, 1.0, 0);
    G.applyHit(f, o2, { dmg: 22, lv: 3, kb: [12, 9.5], hi: 1 }, _a);
    fx.q({ k: Q.burst, x: o2.x, y: 1.0, sx: 0.8, sx1: 3.4, life: 0.35, c1: S.c1, c2: 0xffffff });
    fx.q({ k: Q.lines, x: o2.x, y: 1.0, sx: 3, sx1: 5, life: 0.4, c1: S.c1, c2: 0xffffff });
    decoBall(f, 'baseball', o2.x, 1.1, f.face * 16, 9, 1.4, 2);
    sfx.boom();
    sfx.chop();
    G.flash = 1;
    G.cam.shake += 0.35;
  }
  for (let i = 0; i < 5; i++)
    if (ev(1.85 + i * 0.09)) {
      const x = f.x + f.face * rnd(1.5, 4.5),
        y = rnd(2.6, 4);
      fx.starPop(x, y, i % 2 ? S : { ...S, c1: 0xffd23a, c2: 0xffffff }, rnd(0.5, 0.9));
      fx.burst(x, y, 14, {
        v0: 1,
        v1: 4,
        l0: 0.4,
        l1: 0.8,
        k: K.star,
        sa: 0.06,
        sb: 0.12,
        s1: 0,
        c0: S.k2,
        c1: S.k1,
        grav: 2,
      });
      sfx.pop();
    }
}

// 소이: 배구 소녀. 왼손에 배구공
const sHand = (f) => {
  f.tipPos('handR', _a);
  return _a;
};
CH.soi = {
  key: 'soi',
  name: '소이',
  sub: '졸린 에이스',
  spec: SPECS.soi,
  walk: [2.7, 2.1],
  jv: 9.5,
  jx: 3.0,
  superName: '시간차 공격',
  ball: true,
  ai: { far: 'K', mid: 'S1', sr: 5.5, farMax: 6 },
  moves: {
    p1: {
      anim: 'p1',
      sw: [[0.06, 0]],
      vel: [[0.05, 0.1, 1.4]],
      chain: ['p2', 0.13],
      hits: [{ t: 0.08, d: 0.07, box: [0, 0.95, 0.5, 1.15], py: 0.85, dmg: 3.5, lv: 0, kb: [2, 0], hi: 0 }],
    },
    p2: {
      anim: 'p2',
      sw: [[0.12, 1]],
      vel: [[0.1, 0.18, 1.6]],
      chain: ['p3', 0.22],
      hits: [{ t: 0.13, d: 0.08, box: [0, 0.85, 1.0, 1.9], py: 1.4, dmg: 5, lv: 1, kb: [2.2, 0], hi: 1 }],
    },
    p3: {
      anim: 'p3',
      sw: [[0.16, 1]],
      vel: [[0.14, 0.26, 2.2]],
      trail: { ...arm('R'), t0: 0.15, t1: 0.26 },
      hits: [{ t: 0.17, d: 0.1, box: [0, 1.05, 0.6, 1.9], py: 1.2, dmg: 8, lv: 2, kb: [2.4, 8], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.17)) {
          sHand(f);
          fx.q({ k: Q.burst, x: _a.x + f.face * 0.2, y: _a.y, sx: 0.4, sx1: 1.3, life: 0.2, c1: f.S.c1, c2: 0xffffff });
        }
      },
    },
    k: {
      anim: 'k',
      sw: [[0.4, 1]],
      trail: { ...arm('R'), t0: 0.38, t1: 0.48 },
      fn(f, o, t, ev) {
        if (ev(0.06)) {
          f.tipPos('handL', _a);
          f.toss = decoBall(f, 'vball', _a.x + f.face * 0.05, _a.y + 0.08, 0, 4.4, 0.42, 9);
        }
        if (ev(0.42)) {
          killDeco(f);
          sHand(f);
          const x = _a.x + f.face * 0.25,
            y = Math.max(1.4, _a.y);
          fx.q({ k: Q.burst, x: x + f.face * 0.15, y, sx: 0.3, sx1: 1.4, life: 0.2, c1: f.S.c1, c2: 0xffffff });
          sfx.pop();
          shootBall(
            f,
            'vball',
            x,
            y,
            f.face * 8.6,
            -1.1,
            { dmg: 10, lv: 1, kb: [3, 0], hi: 1, chip: 1.5 },
            {
              life: 1.2,
              upd(p, dt) {
                p.age = (p.age ?? 0) + dt;
                p.y += 0.25 * Math.cos(p.age * 14) * dt * 6;
              },
            },
          );
        }
      },
    },
    air: {
      anim: 'air',
      air: true,
      sw: [[0.11, 1]],
      trail: { ...arm('R'), t0: 0.1, t1: 0.26 },
      hits: [{ t: 0.11, d: 0.38, box: [0, 0.95, -0.2, 1.1], dmg: 9, lv: 1, kb: [2.6, 0], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.11)) {
          f.vy = Math.min(f.vy, -5);
          sHand(f);
          fx.q({
            k: Q.burst,
            x: _a.x + f.face * 0.2,
            y: _a.y,
            sx: 0.3,
            sx1: 1.2,
            life: 0.18,
            c1: f.S.c1,
            c2: 0xffffff,
          });
        }
      },
    },
    s1: {
      anim: 's1',
      special: true,
      sw: [[0.48, 2]],
      trail: { ...arm('R'), t0: 0.47, t1: 0.58 },
      fn(f, o, t, ev) {
        const u = clamp((t - 0.18) / 0.62, 0, 1);
        f.y = u >= 1 ? 0 : 1.5 * Math.sin(Math.PI * u);
        f.vy = 0;
        if (ev(0.18)) {
          sfx.jump();
          fx.dust(f.x, 6, 0, 1.2);
        }
        if (ev(0.8)) {
          fx.dust(f.x, 5);
          sfx.land();
        }
        if (ev(0.5)) {
          sHand(f);
          const x = _a.x + f.face * 0.2,
            y = _a.y;
          fx.q({ k: Q.burst, x, y, sx: 0.5, sx1: 1.8, life: 0.22, c1: f.S.c1, c2: 0xffffff });
          sfx.chop();
          G.cam.shake += 0.05;
          shootBall(
            f,
            'vball',
            x,
            y,
            f.face * 6.5,
            -9,
            { dmg: 12, lv: 2, kb: [3, 6], hi: 1, chip: 2 },
            {
              life: 1.4,
              upd(p, dt) {
                p.vy -= 10 * dt;
                p.y += p.vy * dt;
                if (p.y < 0.13 && p.vy < 0) {
                  p.y = 0.13;
                  p.vy = 5.5;
                  p.vx *= 1.15;
                  fx.q({
                    k: Q.ring,
                    x: p.x,
                    y: 0.04,
                    flat: true,
                    sx: 0.4,
                    sx1: 2,
                    life: 0.3,
                    c1: f.S.c1,
                    c2: 0xffffff,
                  });
                  fx.dust(p.x, 5);
                  sfx.thud();
                }
              },
            },
          );
        }
      },
    },
    s2: {
      anim: 's2',
      special: true,
      sw: [[0.2, 1]],
      vel: [[0.18, 0.56, 7.2]],
      hits: [{ t: 0.2, d: 0.36, box: [0, 1.1, 0, 0.7], py: 0.4, dmg: 9, lv: 2, kb: [1.6, 7.6], hi: 0 }],
      fn(f, o, t, ev) {
        if (ev(0.2)) {
          sfx.wind();
          fx.dust(f.x, 8, -f.face, 1.3);
        }
        if (t > 0.2 && t < 0.56 && Math.random() < 0.8) fx.dust(f.x, 1, -f.face, 1.2);
        if (ev(0.3)) {
          sHand(f);
          fx.q({ k: Q.ring, x: _a.x, y: 0.3, sx: 0.3, sx1: 1.3, life: 0.2, c1: f.S.c1, c2: 0xffffff });
        }
      },
    },
    super: { anim: 'super', special: true, fn: superSoi },
  },
};
function superSoi(f, o, t, ev) {
  const S = f.S;
  if (ev(0.3)) {
    f.tipPos('handL', _a);
    decoBall(f, 'vball', _a.x, _a.y, 0, 3, 0.2, 0);
    sfx.pop();
  }
  if (ev(0.45)) {
    lockTry(f, o, -0.3, 6.5);
  }
  if (ev(0.5) && !f.lock) f.skip(2.0);
  const o2 = f.lock;
  if (!o2) return;
  for (let i = 0; i < 5; i++) {
    if (ev(0.5 + i * 0.16)) {
      sHand(f);
      const x = _a.x + f.face * 0.15,
        y = _a.y,
        tx = o2.x - f.face * 0.1,
        ty = rnd(0.7, 1.4),
        T0 = 0.09;
      killDeco(f);
      decoBall(f, 'vball', x, y, (tx - x) / T0, (ty - y) / T0, T0, 0);
      fx.q({ k: Q.burst, x, y, sx: 0.3, sx1: 1.1, life: 0.16, c1: S.c1, c2: 0xffffff });
      sfx.chop();
    }
    if (ev(0.59 + i * 0.16)) {
      _a.set(o2.x - f.face * 0.1, rnd(0.8, 1.4), 0);
      G.applyHit(f, o2, { dmg: 2.4, lv: i % 2, kb: [0, 0], hi: 1, lock: true, stop: 0.035 }, _a);
      fx.q({ k: Q.ring, x: _a.x, y: _a.y, sx: 0.3, sx1: 1.4, life: 0.2, c1: S.c1, c2: 0xffffff });
    }
    if (ev(0.58 + i * 0.16)) {
      f.tipPos('handL', _a);
      decoBall(f, 'vball', _a.x, _a.y, 0, 2.4, 0.1, 0);
    }
  }
  if (ev(1.5)) {
    sfx.charge();
    fx.q({ k: Q.flash, x: f.x, y: 2.2, sx: 0.6, sx1: 2.4, life: 0.3, c1: S.c1, c2: 0xffffff });
  }
  if (ev(1.62)) {
    killDeco(f);
    sHand(f);
    const x = _a.x,
      y = _a.y;
    decoBall(f, 'vball', x, y, (o2.x - x) / 0.07, (1.0 - y) / 0.07, 0.07, 0);
  }
  if (ev(1.69)) {
    f.lock = null;
    _a.set(o2.x, 1.0, 0);
    G.applyHit(f, o2, { dmg: 19, lv: 3, kb: [4, 10], hi: 1 }, _a);
    fx.q({ k: Q.burst, x: o2.x, y: 1.0, sx: 0.8, sx1: 3.4, life: 0.35, c1: S.c1, c2: 0xffffff });
    fx.quake(o2.x, S, 0.8);
    decoBall(f, 'vball', o2.x, 0.2, f.face * 3, 7, 1.2, 14);
    sfx.boom();
    G.flash = 0.9;
    G.cam.shake += 0.35;
  }
}

// 뽀용: 별 요정. 더듬이 끝 별, 별 부메랑
CH.poyong = {
  key: 'poyong',
  name: '뽀용',
  sub: '별 요정',
  spec: SPECS.poyong,
  walk: [2.7, 2.2],
  jv: 9.8,
  jx: 3.1,
  superName: '은하수 샤워',
  ai: { far: 'S1', mid: 'S2', sr: 5.5 },
  moves: {
    p1: {
      anim: 'p1',
      sw: [[0.06, 0]],
      vel: [[0.05, 0.1, 1.6]],
      chain: ['p2', 0.13],
      hits: [{ t: 0.08, d: 0.07, box: [0, 1.15, 0.4, 1.2], py: 0.85, dmg: 3.5, lv: 0, kb: [2, 0], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.09)) {
          f.bone('head', _a);
          fx.burst(_a.x + f.face * 0.5, _a.y + 0.1, 5, {
            v0: 1,
            v1: 3,
            l0: 0.2,
            l1: 0.35,
            k: K.star,
            sa: 0.08,
            sb: 0.14,
            s1: 0,
            c0: f.S.k2,
            c1: f.S.k1,
          });
          sfx.sparkle();
        }
      },
    },
    p2: {
      anim: 'p2',
      sw: [[0.1, 1]],
      vel: [[0.1, 0.18, 2.4]],
      chain: ['p3', 0.2],
      hits: [{ t: 0.11, d: 0.09, box: [0, 1.15, 0.2, 1.0], py: 0.6, dmg: 5, lv: 1, kb: [2.6, 0], hi: 0 }],
    },
    p3: {
      anim: 'p3',
      sw: [[0.15, 1]],
      vel: [[0.15, 0.3, 2.2]],
      hits: [{ t: 0.16, d: 0.12, box: [0, 1.1, 0.3, 1.5], py: 0.9, dmg: 8, lv: 2, kb: [2, 8], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.15)) {
          sfx.boing();
          fx.dust(f.x, 5);
        }
      },
    },
    k: {
      anim: 'k',
      sw: [[0.36, 2]],
      vel: [[0.14, 0.42, 3.2]],
      hits: [{ t: 0.38, d: 0.12, box: [-0.4, 1.25, 0, 1.0], py: 0.5, dmg: 13, lv: 2, kb: [3, 5], hi: 1 }],
      fn(f, o, t, ev) {
        if (ev(0.14)) {
          sfx.boing();
          fx.dust(f.x, 5);
        }
        if (t > 0.14 && t < 0.4 && Math.random() < 0.6)
          fx.p({
            x: f.x + rnd(-0.3, 0.3),
            y: f.y + rnd(0.3, 0.9),
            vy: rnd(0.5, 1),
            life: 0.4,
            k: K.star,
            s0: rnd(0.06, 0.12),
            s1: 0,
            c0: f.S.k2,
            c1: f.S.k1,
          });
        if (ev(0.42)) {
          fx.starPop(f.x + f.face * 0.3, 0.3, f.S, 0.9);
          fx.quake(f.x + f.face * 0.3, f.S, 0.4);
          sfx.thud();
          G.cam.shake += 0.08;
        }
      },
    },
    air: {
      anim: 'air',
      air: true,
      sw: [[0.05, 1]],
      hits: [{ t: 0.05, d: 0.45, box: [-0.45, 0.55, -0.3, 0.7], dmg: 8, lv: 1, kb: [2.6, 0], hi: 1 }],
      fn(f, o, t, ev) {
        if (Math.random() < 0.5)
          fx.p({
            x: f.x + rnd(-0.4, 0.4),
            y: f.y + rnd(0.2, 0.9),
            vx: -f.vx * 0.2,
            life: 0.35,
            k: K.star,
            s0: rnd(0.05, 0.1),
            s1: 0,
            c0: f.S.k2,
            c1: f.S.k1,
            spin: 6,
          });
      },
    },
    s1: {
      anim: 's1',
      special: true,
      sw: [[0.2, 1]],
      fn(f, o, t, ev) {
        if (!ev(0.2)) return;
        sfx.sparkle();
        const x = f.x + f.face * 0.6,
          y = 0.85,
          q = fx.q({ k: Q.star5, x, y, sx: 0.55, life: 9, c1: f.S.c1, c2: 0xffffff, hold: true, holdT: 0.15 });
        if (q)
          G.projs.push({
            own: f,
            kind: 'star',
            x,
            y,
            vx: f.face * 8.5,
            vy: 0,
            life: 2.2,
            q,
            keep: true,
            r: 0.25,
            dir: f.face,
            h: { dmg: 5, lv: 1, kb: [1.6, 0], hi: 1, chip: 1 },
            upd(p, dt) {
              p.vx -= p.dir * 11 * dt;
              q.m.rotation.z += dt * 14 * p.dir;
              if (p.noHit && !p.re && p.vx * p.dir < 0) {
                p.re = true;
                p.noHit = false;
              }
              if (p.vx * p.dir < 0 && Math.abs(p.x - f.x) < 0.4) p.life = 0;
            },
          });
      },
    },
    s2: {
      anim: 's2',
      special: true,
      sw: [[0.5, 2]],
      hits: [{ t: 0.5, d: 0.26, box: [-0.2, 0.95, -0.2, 0.9], py: 0.5, dmg: 11, lv: 2, kb: [3, 6], hi: 1 }],
      fn(f, o, t, ev) {
        const up = clamp((t - 0.16) / 0.3, 0, 1),
          dn = clamp((t - 0.5) / 0.22, 0, 1);
        f.y = t < 0.5 ? 1.7 * (1 - (1 - up) ** 2) : 1.7 * (1 - dn);
        f.vy = 0;
        f.vx = t > 0.16 && t < 0.5 ? -f.face * 0.8 : t >= 0.5 && t < 0.72 ? f.face * 8.5 : 0;
        if (ev(0.16)) {
          sfx.boing();
          fx.dust(f.x, 5);
        }
        if (t > 0.2 && t < 0.72 && Math.random() < 0.7)
          fx.p({
            x: f.x + rnd(-0.3, 0.3),
            y: f.y + rnd(0.2, 0.8),
            vx: -f.vx * 0.2,
            vy: rnd(-0.3, 0.3),
            life: 0.4,
            k: K.star,
            s0: rnd(0.06, 0.12),
            s1: 0,
            c0: f.S.k2,
            c1: f.S.k1,
            spin: 6,
          });
        if (ev(0.72)) {
          fx.starPop(f.x, 0.3, f.S, 0.8);
          fx.dust(f.x, 8);
          sfx.thud();
          G.cam.shake += 0.08;
        }
      },
    },
    super: { anim: 'super', special: true, fn: superPoyong },
  },
};
function superPoyong(f, o, t, ev) {
  const S = f.S;
  if (t > 0.05 && t < 1.4 && Math.random() < 0.5)
    fx.p({
      x: f.x + rnd(-0.6, 0.6),
      y: rnd(0.5, 2.2),
      vy: rnd(0.5, 2),
      life: 0.5,
      k: K.star,
      s0: rnd(0.08, 0.18),
      s1: 0,
      c0: S.k2,
      c1: S.k1,
    });
  if (ev(0.4)) {
    sfx.sparkle();
    fx.q({ k: Q.circle, x: f.x, y: 0.05, flat: true, sx: 1.8, life: 1.2, c1: S.c1, c2: 0xffffff });
    lockTry(f, o, -1, 5.8);
  }
  if (ev(0.5) && !f.lock) f.skip(1.95);
  const o2 = f.lock;
  if (!o2) return;
  for (let i = 0; i < 7; i++) {
    if (ev(0.42 + i * 0.13))
      fx.q({
        k: Q.star5,
        x: o2.x + rnd(-0.4, 0.4),
        y: 4.2,
        sx: 0.35,
        life: 0.22,
        c1: S.c1,
        c2: 0xffffff,
        vy: -16,
        spin: 6,
      });
    if (ev(0.6 + i * 0.13)) {
      _a.set(o2.x + rnd(-0.2, 0.2), rnd(0.8, 1.5), 0);
      fx.starPop(_a.x, _a.y, S, 0.4);
      G.applyHit(f, o2, { dmg: 2.1, lv: 0, kb: [0, 0], hi: i % 2, lock: true, stop: 0.03 }, _a);
      sfx.sparkle();
    }
  }
  if (ev(1.4)) {
    sfx.charge();
    fx.q({ k: Q.star5, x: o2.x, y: 6.5, sx: 2.6, life: 0.28, c1: S.c1, c2: 0xffffff, vy: -20, spin: 2 });
  }
  if (ev(1.62)) {
    f.lock = null;
    _a.set(o2.x, 1.0, 0);
    G.applyHit(f, o2, { dmg: 20, lv: 3, kb: [3, 10], hi: 1 }, _a);
    fx.starPop(o2.x, 1.0, S, 2.2);
    fx.quake(o2.x, S, 0.8);
    fx.burst(o2.x, 1, 24, {
      v0: 2,
      v1: 7,
      l0: 0.4,
      l1: 0.8,
      k: K.star,
      sa: 0.08,
      sb: 0.18,
      s1: 0,
      c0: S.k2,
      c1: S.k1,
      grav: 4,
    });
    sfx.boom();
    G.flash = 0.9;
    G.cam.shake += 0.35;
  }
}
STYLE.haru = {
  id: 'haru',
  c1: 0x4ad8ff,
  c2: 0xeafcff,
  k1: C(0x2a6aff),
  k2: C(0x7fe0ff),
  k3: C(0x7a3aff),
  t1: 0x3a9aff,
  t2: 0xbff4ff,
};
STYLE.nari = {
  id: 'nari',
  c1: 0xff4a5a,
  c2: 0xfff2e0,
  k1: C(0xff3a4a),
  k2: C(0xfff6e8),
  k3: C(0x2a3a8a),
  t1: 0xff5a6a,
  t2: 0xfff0d0,
};
STYLE.soi = {
  id: 'soi',
  c1: 0x2ad8c0,
  c2: 0xe8fff8,
  k1: C(0x18a8a0),
  k2: C(0xfff6c0),
  k3: C(0xffd23a),
  t1: 0x2ac8b8,
  t2: 0xfff0a0,
};
STYLE.poyong = {
  id: 'poyong',
  c1: 0xffd84a,
  c2: 0xfff8d8,
  c3: 0xffe88a,
  k1: C(0xffb02a),
  k2: C(0xfffbe0),
  k3: C(0xa88aff),
  t1: 0xffc23a,
  t2: 0xfff4b0,
};

// 초필살 각본 ─ 린: 스쳐 지나가며 벤 뒤, 등 돌린 채 발을 내리찍으면 벼락이 떨어진다
function superRin(f, o, t, ev, dt) {
  if (ev(0.37)) {
    sfx.slash();
    f.noPush = true;
    fx.dust(f.x, 8, -f.face, 1.5);
    fx.q({
      k: Q.slash,
      x: f.x + f.face * 2.6,
      y: 1.05,
      sx: 7.5,
      sy: 0.9,
      life: 0.4,
      c1: f.S.c1,
      c2: 0xffffff,
      rot: f.face > 0 ? 0 : Math.PI,
    });
    f.sx0 = f.x;
  }
  if (t > 0.37 && t < 0.52) {
    f.vx = f.face * 22;
    for (let i = 0; i < 3; i++)
      fx.p({
        x: f.x - f.face * rnd(0, 0.8),
        y: rnd(0.5, 1.5),
        vx: -f.face * rnd(2, 6),
        life: 0.22,
        k: K.streak,
        s0: 0.05,
        s1: 0.01,
        st: 5,
        c0: f.S.k2,
        c1: f.S.k1,
      });
  } else f.vx = 0;
  if (
    !f.sHit &&
    t > 0.37 &&
    t < 0.58 &&
    (o.x - f.x) * f.face < 0.45 &&
    Math.abs(o.x - f.sx0) < 4.2 &&
    o.y < 1.3 &&
    o.vulnerable()
  ) {
    f.sHit = true;
    _a.set(o.x, 1.05, 0);
    if (G.applyHit(f, o, { dmg: 4, lv: 2, kb: [2.5, 0], hi: 1, chip: 2, lock: !o.canBlock(f) }, _a) !== 'block') {
      f.lock = o;
      o.setLocked();
    }
  }
  if (ev(0.58)) {
    f.noPush = false;
    if (!f.lock) f.skip(1.62);
  }
  const o2 = f.lock;
  if (!o2) return;
  for (let i = 0; i < 8; i++)
    if (ev(0.62 + i * 0.055)) {
      const a = rnd(TAU),
        x = o2.x + rnd(-0.15, 0.15),
        y = 1.0 + rnd(-0.35, 0.4);
      sfx.slash();
      _a.set(x, y, 0);
      G.applyHit(f, o2, { dmg: 1.7, lv: 0, kb: [0, 0], hi: i % 2, lock: true, stop: 0.03 }, _a);
      fx.q({ k: Q.crescent, x, y, sx: 0.8, sx1: 2.4, life: 0.2, c1: f.S.c1, c2: f.S.c2, rot: a });
      fx.q({ k: Q.slash, x, y, sx: 3.4, sy: 0.35, life: 0.18, c1: f.S.c1, c2: 0xffffff, rot: a + 1.57 });
    }
  if (t > 1.05 && t < 1.34 && Math.random() < 0.5) {
    f.tipPos('footR', _a);
    fx.bolt(_a.x, _a.y, _a.x + rnd(-0.6, 0.6), _a.y + rnd(0.3, 1.2), { life: 0.1, w: 0.03, c: f.S.c1, jit: 0.5 });
  }
  if (ev(1.36)) {
    const x = o2.x;
    f.lock = null;
    _a.set(x, 1.0, 0);
    G.applyHit(f, o2, { dmg: 20, lv: 3, kb: [3.4, 9.6], hi: 1 }, _a, o2.x >= f.x ? 1 : -1);
    fx.thunder(x, f.S);
    sfx.bolt();
    G.flash = 0.9;
    G.cam.shake += 0.3;
    f.tipPos('footR', _a);
    fx.dust(_a.x, 6);
  }
}
// 마야: 몸통 한 방이 들어가면 난타, 마지막에 크게 감아 폭발 어퍼
function superMaya(f, o, t, ev, dt) {
  if (t > 0.3 && t < 0.44) {
    f.vx = Math.abs(o.x - f.x) > 0.85 ? f.face * 14 : 0;
    fx.p({
      x: f.x - f.face * 0.3,
      y: rnd(0.4, 1.3),
      vx: -f.face * rnd(1, 3),
      vy: rnd(0.5, 2),
      life: 0.35,
      k: K.flame,
      s0: 0.4,
      s1: 0.05,
      c0: f.S.k2,
      c1: f.S.k3,
      grav: -2,
    });
  } else if (!f.lock) f.vx = 0;
  if (ev(0.3)) {
    fx.dust(f.x, 7, -f.face, 1.4);
    sfx.fire();
  }
  if (ev(0.42)) sfx.swing(2);
  if (!f.sHit && t > 0.42 && t < 0.54 && o.vulnerable()) {
    f.tipPos('handR', _a);
    f.bone('armR', _b);
    const p = segBox(_b, _a, o.hurt, 0.26);
    if (p) {
      f.sHit = true;
      if (G.applyHit(f, o, { dmg: 4, lv: 2, kb: [2.5, 0], hi: 0, chip: 2, lock: !o.canBlock(f) }, p) !== 'block') {
        f.lock = o;
        o.setLocked();
      }
    }
  }
  if (ev(0.55) && !f.lock) f.skip(2.1);
  const o2 = f.lock;
  if (!o2) return;
  if (t < 1.62) {
    f.vx = t < 1.3 ? f.face * 0.7 : 0;
    o2.x = clamp(f.x + f.face * 0.82, -WALL, WALL);
    f.x = o2.x - f.face * 0.82;
  }
  for (let i = 0; i < 10; i++)
    if (ev(0.575 + i * 0.075)) {
      const L = i % 2 === 0;
      f.tipPos(L ? 'handL' : 'handR', _a);
      _a.x = o2.x - f.face * 0.12;
      _a.y += rnd(-0.12, 0.12);
      G.applyHit(f, o2, { dmg: 1.6, lv: i % 3 === 2 ? 1 : 0, kb: [0, 0], hi: L ? 1 : 0, lock: true, stop: 0.028 }, _a);
      sfx.swing(0);
    }
  if (ev(1.36)) sfx.charge();
  if (t > 1.36 && t < 1.62) {
    f.tipPos('handR', _a);
    for (let i = 0; i < 3; i++) {
      const a = rnd(TAU),
        r = rnd(0.8, 1.6);
      fx.p({
        x: _a.x + Math.cos(a) * r,
        y: _a.y + Math.sin(a) * r,
        vx: -Math.cos(a) * r * 5,
        vy: -Math.sin(a) * r * 5,
        life: 0.2,
        k: K.glow,
        s0: 0.1,
        s1: 0.03,
        c0: f.S.k2,
        c1: f.S.k1,
      });
    }
    fx.p({ x: _a.x, y: _a.y, life: 0.12, k: K.flame, s0: 0.5 + (t - 1.36) * 2.4, s1: 0.2, c0: f.S.k2, c1: f.S.k3 });
  }
  if (ev(1.64)) {
    f.lock = null;
    _a.set(o2.x - f.face * 0.1, 1.15, 0);
    const p = _a.clone();
    G.applyHit(f, o2, { dmg: 18, lv: 3, kb: [3, 11.8], hi: 1 }, p);
    fx.blast(p.x, p.y, f.S, 1.15);
    sfx.boom();
    G.flash = 0.8;
    G.cam.shake += 0.32;
    fx.dust(f.x, 10, 0, 1.6);
  }
  if (t > 1.64 && t < 2.0) {
    f.tipPos('handR', _a);
    for (let i = 0; i < 2; i++)
      fx.p({
        x: _a.x + rnd(-0.15, 0.15),
        y: _a.y + rnd(-0.3, 0.1),
        vy: rnd(0, 1),
        life: rnd(0.3, 0.5),
        k: K.flame,
        s0: rnd(0.3, 0.55),
        s1: 0.06,
        c0: f.S.k2,
        c1: f.S.k3,
        grav: -1.5,
      });
  }
  if (ev(2.2)) {
    fx.dust(f.x, 6);
    sfx.land();
  }
}
// 아리아: 상대 발밑에 마법진 → 빛의 창이 쏟아지고 큰 빛기둥으로 끝낸다(제자리에서 쓴다)
function superAria(f, o, t, ev, dt) {
  const S = f.S;
  if (ev(0.38)) {
    sfx.sparkle();
    fx.q({ k: Q.circle, x: f.x, y: 0.05, flat: true, sx: 1.8, life: 1.2, c1: S.c1, c2: 0xffffff });
    const dx = (o.x - f.x) * f.face;
    if (o.vulnerable() && dx > 0 && dx < 5.4 && o.y < 1.6) {
      f.sHit = true;
      fx.q({ k: Q.circle, x: o.x, y: 0.06, flat: true, sx: 2.8, life: 1.4, c1: S.c1, c2: 0xffffff });
      _a.set(o.x, 1.0, 0);
      if (G.applyHit(f, o, { dmg: 3, lv: 1, kb: [1.5, 0], hi: 1, chip: 3, lock: !o.canBlock(f) }, _a) !== 'block') {
        f.lock = o;
        o.setLocked();
      }
    }
  }
  if (ev(0.52) && !f.lock) f.skip(1.75);
  const o2 = f.lock;
  if (!o2) return;
  for (let i = 0; i < 7; i++)
    if (ev(0.58 + i * 0.12)) {
      const x = o2.x + rnd(-0.4, 0.4);
      fx.lance(x, S);
      sfx.sparkle();
      _a.set(x, 0.9 + rnd(0, 0.5), 0);
      G.applyHit(f, o2, { dmg: 2.1, lv: 0, kb: [0, 0], hi: i % 2, lock: true, stop: 0.03 }, _a);
    }
  if (t > 0.5 && t < 1.5 && Math.random() < 0.5) {
    f.tipPos('wand', _a);
    fx.p({
      x: _a.x + rnd(-0.15, 0.15),
      y: _a.y + rnd(-0.15, 0.15),
      vy: rnd(0.5, 2),
      life: 0.4,
      k: K.star,
      s0: rnd(0.1, 0.24),
      s1: 0,
      c0: S.k2,
      c1: S.k3,
    });
  }
  if (ev(1.56)) {
    const x = o2.x;
    f.lock = null;
    _a.set(x, 1.0, 0);
    G.applyHit(f, o2, { dmg: 20, lv: 3, kb: [3.2, 10], hi: 1 }, _a);
    fx.holy(x, S, 1.2);
    sfx.holy();
    G.flash = 0.9;
    G.cam.shake += 0.3;
  }
}
// 유메: 붙잡아 마구 할퀸 뒤 물러나 손가락을 튕기면 큰 하트가 터진다
function superYume(f, o, t, ev, dt) {
  const S = f.S;
  if (ev(0.37)) {
    sfx.glitch();
    fx.glitch(f.x, 1, 16, 0.8, S);
    fx.dust(f.x, 6, -f.face, 1.3);
  }
  if (t > 0.37 && t < 0.5) {
    f.vx = Math.abs(o.x - f.x) > 0.85 ? f.face * 15 : 0;
    if (Math.random() < 0.7) fx.glitch(f.x - f.face * 0.4, 1, 1, 0.6, S);
  } else if (!(f.lock && t > 1.24 && t < 1.42)) f.vx = 0;
  if (!f.sHit && t > 0.42 && t < 0.54 && o.vulnerable()) {
    const dx = (o.x - f.x) * f.face;
    if (dx > -0.1 && dx < 1.15 && o.y < 1.2) {
      f.sHit = true;
      _a.set(o.x - f.face * 0.1, 1.1, 0);
      if (G.applyHit(f, o, { dmg: 4, lv: 1, kb: [2, 0], hi: 1, chip: 2, lock: !o.canBlock(f) }, _a) !== 'block') {
        f.lock = o;
        o.setLocked();
      }
    }
  }
  if (ev(0.55) && !f.lock) f.skip(2.05);
  const o2 = f.lock;
  if (!o2) return;
  if (t < 1.24) {
    o2.x = clamp(f.x + f.face * 0.8, -WALL, WALL);
    f.x = o2.x - f.face * 0.8;
  }
  for (let i = 0; i < 9; i++)
    if (ev(0.58 + i * 0.07)) {
      _a.set(o2.x - f.face * 0.1, 1.0 + rnd(-0.35, 0.4), 0);
      const x = _a.x,
        y = _a.y;
      G.applyHit(f, o2, { dmg: 1.7, lv: i % 3 === 2 ? 1 : 0, kb: [0, 0], hi: i % 2, lock: true, stop: 0.028 }, _a);
      sfx.slash();
      fx.q({
        k: Q.slash,
        x,
        y,
        sx: 2.4,
        sy: 0.34,
        life: 0.16,
        c1: S.c1,
        c2: 0xffffff,
        rot: (i % 2 ? 0.85 : -0.85) + rnd(-0.2, 0.2),
      });
    }
  if (t > 1.24 && t < 1.42) f.vx = -f.face * 5.5;
  if (ev(1.3)) {
    fx.q({ k: Q.heart, x: o2.x, y: 1.1, sx: 0.3, sx1: 2.3, life: 0.4, c1: S.c1, c2: 0xffffff });
    sfx.heart();
  }
  if (ev(1.64)) {
    f.lock = null;
    _a.set(o2.x, 1.1, 0);
    const p = _a.clone();
    G.applyHit(f, o2, { dmg: 19, lv: 3, kb: [4, 10], hi: 1 }, p);
    fx.heartBlast(p.x, p.y, S, 1.3);
    sfx.boom();
    sfx.glitch();
    G.flash = 0.8;
    G.cam.shake += 0.3;
  }
}
// 잡은 상대를 붙들고 있는 자리
function hold(f, o, dx, dy) {
  o.x = clamp(f.x + f.face * dx, -WALL - 0.4, WALL + 0.4);
  o.y = Math.max(0, f.y + dy);
  o.vx = o.vy = 0;
  o.face = -f.face;
}
function grabTry(f, o) {
  const dx = (o.x - f.x) * f.face;
  if (!o.vulnerable() || o.y > 0.3 || o.state === 'jump' || dx < -0.1 || dx > 1.2) return false;
  f.lock = o;
  o.setLocked();
  o.cur = null;
  o.play('launch', 0.06);
  f.noPush = true;
  _a.set(o.x, 1.2, 0);
  fx.q({ k: Q.burst, x: o.x - f.face * 0.2, y: 1.2, sx: 0.4, sx1: 1.2, life: 0.18, c1: f.S.c1, c2: 0xffffff });
  sfx.chop();
  return true;
}
// 맥스: 바디슬램(잡기). 막을 수 없다.
function slamMax(f, o, t, ev) {
  if (t > 0.1 && t < 0.24 && !f.lock && !f.sHit) {
    if (grabTry(f, o)) f.sHit = true;
  }
  if (ev(0.25) && !f.lock) f.skip(1.0);
  const o2 = f.lock;
  if (!o2) return;
  const u = clamp((t - 0.3) / 0.48, 0, 1),
    e = u * u * (3 - 2 * u);
  if (t < 0.84) hold(f, o2, 0.85 - 0.6 * e, 0.25 + 1.7 * e);
  else hold(f, o2, 0.95, 0);
  if (ev(0.55)) sfx.roar();
  if (ev(0.84)) {
    f.lock = null;
    f.noPush = false;
    o2.y = 0;
    _a.set(o2.x, 0.4, 0);
    G.applyHit(f, o2, { dmg: 16, lv: 3, kb: [1.6, 4.6], hi: 1, unblock: true }, _a, f.face);
    fx.quake(o2.x, f.S, 0.85);
    sfx.thud();
    G.cam.shake += 0.25;
    G.flash = 0.4;
  }
}
// 맥스 T: 백드롭. 잡아 들어 뒤로 젖히며 상대를 머리 위로 넘겨 등 뒤에 꽂는다(못 막음)
function backdropMaxT(f, o, t, ev) {
  if (t > 0.1 && t < 0.24 && !f.lock && !f.sHit) {
    if (grabTry(f, o)) f.sHit = true;
  }
  if (ev(0.25) && !f.lock) f.skip(1.05);
  const o2 = f.lock;
  if (!o2) return;
  const u = clamp((t - 0.3) / 0.52, 0, 1),
    e = u * u * (3 - 2 * u),
    th = Math.PI * e;
  if (t < 0.84) hold(f, o2, 0.85 * Math.cos(th), 0.25 + 1.7 * Math.sin(th));
  else {
    hold(f, o2, -0.95, 0);
    o2.face = f.face;
  }
  if (ev(0.4)) sfx.roar();
  if (ev(0.84)) {
    f.lock = null;
    f.noPush = false;
    o2.y = 0;
    o2.face = f.face;
    _a.set(o2.x, 0.4, 0);
    G.applyHit(f, o2, { dmg: 17, lv: 3, kb: [2.2, 4.2], hi: 1, unblock: true }, _a, -f.face);
    fx.quake(o2.x, f.S, 0.9);
    sfx.thud();
    G.cam.shake += 0.28;
    G.flash = 0.4;
  }
}
// 맥스 T 초필살: 맥스와 같은 흐름 + 착지 뒤 앞으로 퍼지는 충격파 세 번
function superMaxT(f, o, t, ev) {
  if (t < 0.2) f.mtHit = false;
  if (f.lock) f.mtHit = true;
  superMax(f, o, t, ev);
  if (f.mtHit)
    for (let i = 0; i < 3; i++)
      if (ev(1.7 + i * 0.1)) {
        fx.quake(f.x + f.face * (0.9 + i * 0.8), f.S, 0.6 - i * 0.12);
        fx.q({
          k: Q.ring,
          x: f.x + f.face * (0.9 + i * 0.8),
          y: 0.1,
          sx: 0.4,
          sx1: 2.2,
          life: 0.3,
          c1: f.S.c1,
          c2: 0xffffff,
        });
        sfx.thud();
        G.cam.shake += 0.08;
      }
}

// 맥스 T 초필살(2인 협동): 형이 붙잡으면 동생 맥스가 화면 밖에서 달려 들어와 둘이 함께 들어 메치고, 양쪽에서 드롭킥
function helperOf(f) {
  if (!f.helper) {
    f.helper = new Fighter('max', 1, baked.max);
    f.helper.holder.visible = false;
  }
  return f.helper;
}
function helperTick(f, dt) {
  const h = f.helper;
  if (!h || !h.holder.visible) return;
  if (h.out) {
    h.x += h.face * 6 * dt;
    if (Math.abs(h.x - f.x) > 8) {
      h.holder.visible = false;
      h.out = false;
    }
  }
  h.place();
  h.po.update(dt);
  h.g.springs(dt);
  h.visual(dt);
}
function superDuo(f, o, t, ev, dt) {
  const S = f.S,
    SM = STYLE.max;
  if (ev(0.02)) sfx.roar();
  if (t > 0.3 && t < 0.56 && !f.lock) {
    f.vx = Math.abs(o.x - f.x) > 0.9 ? f.face * 13 : 0;
    if (Math.random() < 0.6) fx.dust(f.x - f.face * 0.3, 1, -f.face);
    if (grabTry(f, o)) {
      f.vx = 0;
      const lim = WALL - 1.0;
      if (o.x * f.face > lim) {
        o.x = f.face * lim;
        f.x = o.x - f.face * 0.75;
      }
    }
  } else if (!f.lock) f.vx = 0;
  if (ev(0.6) && !f.lock) {
    f.skip(3.75);
    return;
  }
  const o2 = f.lock,
    H = f.helper;
  if (!o2 && !(H && H.holder.visible)) return;
  f.vx = 0;
  // 동생 등장: 화면 밖 높은 곳에서 크게 뛰어들어 상대 뒤에 착지 → 컷인
  if (o2 && ev(0.6)) {
    const h = helperOf(f);
    h.holder.visible = true;
    h.state = 'atk';
    h.face = -f.face;
    h.out = false;
    h.x0 = o2.x + f.face * 5;
    h.x = h.x0;
    h.y = 3;
    h.cur = null;
    h.po.play(ANIMS.max.jump, 0, 0.12);
    sfx.roar();
  }
  const h = f.helper;
  if (h && h.holder.visible && !h.out) {
    if (t < 1.1) {
      const u = clamp((t - 0.6) / 0.5, 0, 1),
        tx = o2.x + f.face * 0.8;
      h.x = h.x0 + (tx - h.x0) * u;
      h.y = 3 * (1 - u) + 1.4 * Math.sin(Math.PI * u);
      if (Math.random() < 0.8)
        fx.p({
          x: h.x + rnd(-0.3, 0.3),
          y: h.y + rnd(0.6, 1.6),
          vx: -f.face * rnd(1, 3),
          vy: rnd(-2, 0),
          life: 0.25,
          k: K.streak,
          s0: 0.05,
          s1: 0.01,
          st: 5,
          c0: SM.k2,
          c1: SM.k1,
        });
    }
    if (ev(1.1)) {
      h.y = 0;
      h.x = o2.x + f.face * 0.8;
      h.po.play(ANIMS.max.duoH, 0.06, 1.1);
      fx.quake(h.x, SM, 0.9);
      fx.dust(h.x, 12, 0, 1.6);
      fx.q({ k: Q.ring, x: h.x, y: 0.05, flat: true, sx: 0.5, sx1: 4, life: 0.4, c1: SM.c1, c2: 0xffffff });
      sfx.thud();
      G.cam.shake += 0.3;
      G.flash = 0.5;
      G.freeze = { t: 0, dur: 0.95, f: h, hide: o2 };
      bandU.uC.value.set(SM.c1);
      bandU.uDir.value = f.face;
      $('cutT').textContent = tr('cameo');
      $('cut').className = 'on ' + (h.face > 0 ? 'l' : 'r');
      $('cut').style.setProperty('--c', '#' + new THREE.Color(SM.c1).getHexString());
      sfx.charge();
    }
    if (t > 3.75) {
      h.out = true;
      h.face = f.face;
      h.cur = null;
      h.po.play(ANIMS.max.walkF, 0.12);
    }
  }
  if (!o2 || !h) return;
  const mid = (f.x + h.x) / 2,
    u = clamp((t - 1.32) / 0.5, 0, 1),
    e = u * u * (3 - 2 * u);
  if (t < 1.84) {
    o2.x = t < 1.3 ? f.x + f.face * 0.75 : f.x + f.face * 0.75 + (mid - f.x - f.face * 0.75) * e;
    o2.y = 0.25 + 1.75 * e;
    o2.vx = o2.vy = 0;
    o2.face = -f.face;
  }
  if (t > 1.3 && t < 1.8 && Math.random() < 0.7) {
    for (const [x, SS] of [
      [f.x, S],
      [h.x, SM],
    ])
      fx.p({
        x: x + rnd(-0.4, 0.4),
        y: rnd(0.1, 1.4),
        vy: rnd(2, 4),
        life: 0.4,
        k: K.flame,
        s0: rnd(0.2, 0.36),
        s1: 0.05,
        c0: SS.k2,
        c1: SS.k1,
        grav: -2,
        a: 0.7,
      });
  }
  if (ev(1.78)) {
    fx.q({ k: Q.flash, x: mid, y: 2.1, sx: 0.6, sx1: 2.8, life: 0.3, c1: 0xffffff, c2: 0xffffff });
    sfx.charge();
  }
  if (ev(1.84)) {
    o2.y = 0;
    o2.x = mid;
    _a.set(mid, 0.5, 0);
    G.applyHit(f, o2, { dmg: 25, lv: 3, kb: [0, 0], hi: 1, lock: true, stop: 0.16 }, _a);
    o2.cur = null;
    o2.play('down', 0.04);
    fx.quake(f.x + f.face * 0.4, S, 1.1);
    fx.quake(h.x - f.face * 0.4, SM, 1.1);
    fx.q({ k: Q.burst, x: mid, y: 0.3, sx: 0.8, sx1: 3.4, life: 0.35, c1: S.c1, c2: SM.c1 });
    fx.burst(mid, 0.2, 8, {
      dir: Math.PI / 2,
      spread: 1.2,
      v0: 3,
      v1: 8,
      l0: 0.5,
      l1: 0.9,
      k: K.rock,
      sa: 0.04,
      sb: 0.08,
      s1: 0.04,
      c0: S.k3,
      c1: S.k3,
      grav: 12,
      spin: 8,
      floor: true,
    });
    sfx.thud();
    sfx.boom();
    G.flash = 0.8;
    G.cam.shake += 0.45;
    G.slow = 0.35;
  }
  if (t > 1.84 && t < 2.3) {
    o2.x = mid;
    o2.y = 0.35 * clamp((t - 1.95) / 0.3, 0, 1);
  }
  if (t > 2.3 && t < 2.48) {
    o2.x = mid;
    o2.y = 0.35 + (0.6 * (t - 2.3)) / 0.18;
  }
  if (t > 2.3 && t < 2.48)
    for (const [x, SS, d] of [
      [f.x, S, f.face],
      [h.x, SM, -f.face],
    ])
      fx.p({
        x: x - d * rnd(0, 0.6),
        y: rnd(0.8, 1.4),
        vx: d * rnd(3, 6),
        life: 0.2,
        k: K.streak,
        s0: 0.06,
        s1: 0.01,
        st: 6,
        c0: SS.k2,
        c1: SS.k1,
      });
  // 양쪽 드롭킥: 순간 느려지며 X자 섬광 + 이름 외침
  if (ev(2.48)) {
    f.lock = null;
    f.noPush = false;
    o2.x = mid;
    _a.set(mid, 1.0, 0);
    G.applyHit(f, o2, { dmg: 45, lv: 3, kb: [0.6, 10.5], hi: 1, unblock: true }, _a, f.face);
    fx.q({ k: Q.slash, x: mid, y: 1.0, sx: 5, sy: 0.7, life: 0.4, c1: S.c1, c2: 0xffffff, rot: 0.8 });
    fx.q({ k: Q.slash, x: mid, y: 1.0, sx: 5, sy: 0.7, life: 0.4, c1: SM.c1, c2: 0xffffff, rot: -0.8 });
    fx.q({ k: Q.burst, x: mid, y: 1.0, sx: 0.8, sx1: 3.6, life: 0.4, c1: S.c1, c2: 0xffffff });
    fx.q({ k: Q.burst, x: mid, y: 1.0, sx: 0.6, sx1: 3.0, life: 0.35, c1: SM.c1, c2: 0xffffff, delay: 0.05 });
    fx.q({ k: Q.lines, x: mid, y: 1.0, sx: 3, sx1: 6, life: 0.5, c1: 0xffffff, c2: 0xffffff });
    if (G.state === 'fight') announce(tr('duo'), 'win', 1300);
    sfx.boom();
    sfx.roar();
    G.flash = 1;
    G.cam.shake += 0.45;
    G.slow = Math.max(G.slow, 0.5);
  }
  if (ev(2.92)) {
    fx.dust(f.x, 6);
    fx.dust(h.x, 6);
    sfx.land();
  }
  if (ev(3.3)) {
    sfx.roar();
    for (const [x, SS] of [
      [f.x, S],
      [h.x, SM],
    ])
      fx.q({ k: Q.burst, x, y: 1.6, sx: 0.4, sx1: 1.6, life: 0.3, c1: SS.c1, c2: 0xffffff });
  }
}
// 맥스 초필살: 달려들어 잡고 → 높이 뛰어 → 거꾸로 내리꽂는다
function superMax(f, o, t, ev) {
  if (ev(0.34)) {
    sfx.roar();
    fx.dust(f.x, 8, -f.face, 1.5);
  }
  if (t > 0.34 && t < 0.5 && !f.lock) {
    f.vx = Math.abs(o.x - f.x) > 0.9 ? f.face * 13 : 0;
    if (Math.random() < 0.6) fx.dust(f.x - f.face * 0.3, 1, -f.face);
    if (grabTry(f, o)) f.vx = 0;
  } else if (!f.lock) f.vx = 0;
  if (ev(0.55) && !f.lock) f.skip(2.05);
  const o2 = f.lock;
  if (!o2) return;
  f.vx = 0;
  if (t < 0.86) hold(f, o2, 0.75, 0.2 + 0.4 * clamp((t - 0.6) / 0.26, 0, 1));
  else if (t < 1.62) {
    const u = (t - 0.86) / 0.76;
    /* 붙든 상대는 머리 위 */ f.y = 3.4 * Math.sin(Math.PI * Math.min(1, u * 1.05)) * (u < 0.5 ? 1 : 1);
    if (u > 0.5) f.y = 3.4 * (1 - ((u - 0.5) / 0.5) ** 2);
    f.vy = 0;
    hold(f, o2, 0.1, 1.6);
    if (Math.random() < 0.7)
      fx.p({
        x: f.x + rnd(-0.5, 0.5),
        y: f.y + rnd(0, 2),
        vy: u < 0.5 ? -6 : 8,
        life: 0.25,
        k: K.streak,
        s0: 0.05,
        s1: 0.01,
        st: 5,
        c0: f.S.k2,
        c1: f.S.k1,
      });
    if (ev(0.86)) {
      fx.quake(f.x, f.S, 0.5);
      sfx.jump();
    }
    if (ev(1.25)) {
      sfx.charge();
      fx.q({ k: Q.flash, x: f.x, y: f.y + 1.5, sx: 1, sx1: 3, life: 0.3, c1: f.S.c1, c2: 0xffffff });
    }
  }
  if (ev(1.62)) {
    f.y = 0;
    f.lock = null;
    f.noPush = false;
    hold(f, o2, 0.6, 0);
    _a.set(o2.x, 0.5, 0);
    G.applyHit(f, o2, { dmg: 30, lv: 3, kb: [2.5, 7], hi: 1, unblock: true }, _a, f.face);
    fx.quake(f.x + f.face * 0.4, f.S, 1.5);
    sfx.thud();
    sfx.boom();
    G.flash = 1;
    G.cam.shake += 0.45;
  }
}
// 모찌 초필살: 냥펀치 난타 → 한 손 들어 부르면 하늘에서 거대한 발바닥
function superMochi(f, o, t, ev) {
  const S = f.S;
  if (ev(0.36)) {
    sfx.meow();
    fx.dust(f.x, 6, -f.face, 1.2);
  }
  if (t > 0.38 && t < 0.52 && !f.lock) {
    f.vx = Math.abs(o.x - f.x) > 0.8 ? f.face * 11 : 0;
    const dx = (o.x - f.x) * f.face;
    if (o.vulnerable() && dx > -0.1 && dx < 1.0 && o.y < 1.2) {
      f.sHit = true;
      _a.set(o.x - f.face * 0.1, 0.8, 0);
      if (G.applyHit(f, o, { dmg: 3, lv: 1, kb: [2, 0], hi: 0, chip: 2, lock: !o.canBlock(f) }, _a) !== 'block') {
        f.lock = o;
        o.setLocked();
      }
      f.vx = 0;
    }
  } else if (!f.lock && !(t > 1.24 && t < 1.38)) f.vx = 0;
  if (ev(0.54) && !f.lock) f.skip(2.1);
  const o2 = f.lock;
  if (!o2) return;
  if (t < 1.24) {
    o2.x = clamp(f.x + f.face * 0.75, -WALL, WALL);
    f.x = o2.x - f.face * 0.75;
  }
  for (let i = 0; i < 10; i++)
    if (ev(0.56 + i * 0.065)) {
      _a.set(o2.x - f.face * 0.15, 0.6 + rnd(0, 0.5), 0);
      G.applyHit(f, o2, { dmg: 1.4, lv: i % 3 === 2 ? 1 : 0, kb: [0, 0], hi: i % 2, lock: true, stop: 0.026 }, _a);
      sfx.pop();
      fx.q({ k: Q.paw, x: _a.x, y: _a.y, sx: 0.25, sx1: 0.7, life: 0.18, c1: S.c1, c2: 0xffffff, rot: rnd(-0.6, 0.6) });
    }
  if (t > 1.24 && t < 1.38) f.vx = -f.face * 4.5;
  if (ev(1.38)) sfx.meow();
  if (ev(1.46)) {
    fx.q({
      k: Q.paw,
      x: o2.x,
      y: 7,
      sx: 3.2,
      life: 0.22,
      c1: S.c1,
      c2: 0xffffff,
      vy: -30,
      rot: f.face > 0 ? 0.2 : -0.2,
    });
    sfx.charge();
  }
  if (ev(1.66)) {
    f.lock = null;
    _a.set(o2.x, 0.6, 0);
    G.applyHit(f, o2, { dmg: 19, lv: 3, kb: [3, 8.5], hi: 1 }, _a);
    fx.pawStamp(o2.x, S);
    sfx.thud();
    sfx.boom();
    G.flash = 0.8;
    G.cam.shake += 0.35;
  }
}
// 선분(팔다리)과 상자(몸)가 닿는지. 닿으면 닿은 자리(몸 상자 안쪽으로 당긴 점)를 준다
const _hp = new THREE.Vector3();
function segBox(p0, p1, bx, r) {
  const x0 = bx.x0 - r,
    x1 = bx.x1 + r,
    y0 = bx.y0 - r,
    y1 = bx.y1 + r,
    dx = p1.x - p0.x,
    dy = p1.y - p0.y;
  let t0 = 0,
    t1 = 1;
  for (const [p, d, lo, hi] of [
    [p0.x, dx, x0, x1],
    [p0.y, dy, y0, y1],
  ]) {
    if (Math.abs(d) < 1e-6) {
      if (p < lo || p > hi) return null;
    } else {
      let a = (lo - p) / d,
        b = (hi - p) / d;
      if (a > b) [a, b] = [b, a];
      t0 = Math.max(t0, a);
      t1 = Math.min(t1, b);
      if (t0 > t1) return null;
    }
  }
  const cx = (bx.x0 + bx.x1) / 2,
    side = p0.x < cx ? -1 : 1;
  return _hp.set(cx + side * 0.16, clamp(p1.y, bx.y0 + 0.25, bx.y1 - 0.08), 0.3);
}

// ───────── 선수 ─────────
class Fighter {
  constructor(key, idx, baked) {
    this.c = CH[key];
    this.key = key;
    this.S = STYLE[key];
    this.idx = idx;
    this.A = ANIMS[key];
    this.g = buildGirl({ ...this.c.spec, baked });
    this.po = makePoser(this.g, this.A.base);
    this.holder = new THREE.Group();
    this.g.root.rotation.y = Math.PI / 2;
    this.holder.add(this.g.root);
    charScene.add(this.holder);
    this.mats = [this.g.mesh.material, this.g.face.mat];
    this.blink = rnd(1, 4);
    if (key === 'aria') this.po.st.handR = 'fist';
    setTimeout(() => this.g.face.warm(), 300 + idx * 400);
    for (const sd of ['L', 'R']) for (const k in this.g.hands[sd] ?? {}) this.mats.push(this.g.hands[sd][k].material);
    if (this.c.ball) this.hb = ballMesh('vball');
    this.inp = { l: 0, r: 0, u: 0 };
    this.buf = {};
    this.hurt = { x0: 0, x1: 0, y0: 0, y1: 0 };
    this.meter = 0;
    this.reset(idx ? 1.5 : -1.5, idx ? -1 : 1);
  }
  reset(x, face) {
    if (this.helper) {
      this.helper.holder.visible = false;
      this.helper.out = false;
    }
    Object.assign(this, {
      x,
      y: 0,
      vx: 0,
      vy: 0,
      face,
      hp: 100,
      hpShow: 100,
      state: 'idle',
      st: 0,
      pt: 0,
      mv: null,
      mvName: '',
      combo: 0,
      comboT: 0,
      stun: 0,
      inv: 0,
      flash: 0,
      shake: 0,
      juggle: 0,
      lock: null,
      noPush: false,
      cur: null,
      tr: null,
      airUsed: false,
      connected: false,
      connT: 0,
      sHit: false,
    });
    this.buf = {};
    this.inp.l = this.inp.r = this.inp.u = 0;
    this.play('idle', 0);
    this.place();
    this.po.update(0);
    this.g.springs(0.016, true);
  }
  bone(n, v) {
    return this.g.bones[this.g.B[n]].getWorldPosition(v);
  }
  tipPos(n, v) {
    const tp = this.c.tips?.[n];
    if (tp) return v.set(tp[0], tp[1], tp[2]).applyMatrix4(this.g.bones[this.g.B.handR].matrixWorld);
    if (n === 'wand') return v.set(-0.03, -0.04, 0.5).applyMatrix4(this.g.bones[this.g.B.handR].matrixWorld);
    this.bone(n, v);
    const par = { handL: 'foreL', handR: 'foreR', footL: 'shinL', footR: 'shinR' }[n];
    if (par) {
      this.bone(par, _t);
      _t.subVectors(v, _t).setLength(n[0] === 'h' ? 0.09 : 0.07);
      v.add(_t);
    }
    return v;
  }
  play(name, blend = 0.08, t0 = 0) {
    if (this.cur === name) return;
    this.cur = name;
    this.po.play(this.A[name], blend, t0);
  }
  press(n) {
    this.buf[n] = G.now;
  }
  take(n) {
    if (G.now - (this.buf[n] ?? -9) < 0.28) {
      this.buf[n] = -9;
      return true;
    }
    return false;
  }
  skip(t) {
    this.st = this.pt = t;
    this.po.play(this.A[this.mv.anim], 0.14, t);
  }
  vulnerable() {
    return (
      this.inv <= 0 &&
      !['down', 'getup', 'ko', 'win', 'locked'].includes(this.state) &&
      !(this.state === 'launch' && this.juggle > 3)
    );
  }
  canBlock(att) {
    if (G.state !== 'fight' || this.y > 0 || !(this.state === 'idle' || this.state === 'block')) return false;
    return att.x <= this.x ? this.inp.r : this.inp.l;
  }
  setLocked() {
    this.endMove();
    this.state = 'locked';
    this.vx = this.vy = 0;
    this.y = 0;
  }
  endMove() {
    if (this.helper && !this.helper.out) this.helper.holder.visible = false;
    this.mv = null;
    this.lock = null;
    this.noPush = false;
    this.holder.visible = true;
    if (this.tr) {
      fx.trailEnd(this.tr);
      this.tr = null;
    }
  }
  toIdle() {
    this.endMove();
    if (this.y < 0.02) this.y = 0;
    this.state = 'idle';
    this.st = 0;
    this.vx = 0;
    this.cur = null;
    this.play('idle', 0.12);
    this.juggle = 0;
  }
  startMove(name) {
    const mv = this.c.moves[name];
    this.endMove();
    this.state = 'atk';
    this.mv = mv;
    this.mvName = name;
    this.st = this.pt = 0;
    this.hitDone = [];
    this.connected = false;
    this.sHit = false;
    this.cur = null;
    this.play(mv.anim, 0.03);
    if (mv.air) this.airUsed = true;
    else this.vx = 0;
    if (mv.inv) this.inv = mv.inv;
    if (name === 'super') {
      this.meter = 0;
      G.superStart(this);
    }
  }
  land() {
    this.y = 0;
    this.vy = 0;
    if (this.state === 'launch') {
      this.endMove();
      this.state = 'down';
      this.st = 0;
      this.vx *= 0.35;
      this.cur = null;
      this.play('down', 0.07);
      fx.dust(this.x, 10, 0, 1.4);
      fx.q({
        k: Q.ring,
        x: this.x,
        y: 0.04,
        flat: true,
        sx: 0.5,
        sx1: 2.6,
        life: 0.3,
        c1: 0xcfc8e8,
        c2: 0xffffff,
        a: 0.5,
      });
      sfx.land();
      G.cam.shake += 0.06;
    } else if (this.state === 'jump' || this.state === 'atk') {
      this.toIdle();
      fx.dust(this.x, 4);
      sfx.land();
    }
  }
  update(dt, op) {
    const c = this.c,
      inp = this.inp;
    this.st += dt;
    this.inv = Math.max(0, this.inv - dt);
    switch (this.state) {
      case 'idle': {
        if (op.x !== this.x) this.face = op.x > this.x ? 1 : -1;
        const fwd = this.face > 0 ? inp.r : inp.l,
          back = this.face > 0 ? inp.l : inp.r;
        if (G.state !== 'fight') {
          this.vx = 0;
          this.play('idle', 0.15);
          break;
        }
        if (this.meter >= 100 && this.take('SP')) {
          this.startMove('super');
          break;
        }
        if (this.take('S1')) {
          this.startMove('s1');
          break;
        }
        if (this.take('S2')) {
          this.startMove('s2');
          break;
        }
        if (this.take('K')) {
          this.startMove('k');
          break;
        }
        if (this.take('P')) {
          this.startMove('p1');
          break;
        }
        if (inp.u) {
          this.state = 'jump';
          this.st = 0;
          this.vy = c.jv;
          this.vx = fwd ? this.face * c.jx : back ? -this.face * c.jx * 0.85 : 0;
          this.airUsed = false;
          this.cur = null;
          this.play('jump', 0.04);
          sfx.jump();
          fx.dust(this.x, 4);
          break;
        }
        if (fwd) {
          this.vx = this.face * c.walk[0];
          this.play('walkF', 0.1);
        } else if (back) {
          const threat =
            (op.state === 'atk' && Math.abs(op.x - this.x) < 2.4) ||
            G.projs.some((p) => p.own !== this && Math.abs(p.x - this.x) < 2.2);
          if (threat) {
            this.vx = 0;
            this.play('guard', 0.06);
          } else {
            this.vx = -this.face * c.walk[1];
            this.play('walkB', 0.1);
          }
        } else {
          this.vx = 0;
          this.play('idle', 0.12);
        }
        break;
      }
      case 'jump':
        this.vy -= GRAV * dt;
        if (!this.airUsed && G.state === 'fight' && (this.take('P') || this.take('K')) && this.st > 0.12)
          this.startMove('air');
        break;
      case 'atk':
        this.runMove(dt, op);
        break;
      case 'hit':
      case 'block':
        this.vx *= Math.exp(-9 * dt);
        if (this.st >= this.stun) this.toIdle();
        break;
      case 'launch':
        this.vy -= GL * dt;
        break;
      case 'down':
        this.vx *= Math.exp(-8 * dt);
        if (this.st >= 0.55) {
          if (this.hp <= 0) this.state = 'ko';
          else {
            this.state = 'getup';
            this.st = 0;
            this.cur = null;
            this.play('getup', 0.05);
            this.inv = 0.7;
          }
        }
        break;
      case 'getup':
        if (this.st >= 0.5) this.toIdle();
        break;
      case 'ko':
      case 'locked':
        this.vx = 0;
        break;
      case 'win':
        this.vx = 0;
        break;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.y <= 0 && this.vy < 0) this.land();
    if (this.y < 0) this.y = 0;
    this.x = clamp(this.x, -WALL, WALL);
    if (this.combo && !['hit', 'launch', 'locked', 'down'].includes(op.state)) {
      this.comboT += dt;
      if (this.comboT > 0.5) this.combo = 0;
    } else this.comboT = 0;
  }
  runMove(dt, op) {
    const mv = this.mv,
      t = this.st,
      p = this.pt;
    this.pt = t;
    const ev = (x) => p < x && t >= x;
    if (mv.air) this.vy -= GRAV * dt;
    else {
      let v = 0;
      for (const [a, b, vv] of mv.vel ?? []) if (t >= a && t < b) v = this.face * vv;
      this.vx = v;
    }
    for (const [ts, lv] of mv.sw ?? []) if (ev(ts)) sfx.swing(lv);
    mv.fn?.(this, op, t, ev, dt);
    if (this.state !== 'atk' || this.mv !== mv) return;
    if (mv.chain && t >= mv.chain[1] && this.take('P')) {
      this.startMove(mv.chain[0]);
      return;
    }
    if (this.connected && !mv.special && t < this.connT + 0.24) {
      if (this.meter >= 100 && this.take('SP')) return this.startMove('super');
      if (this.take('S1')) return this.startMove('s1');
      if (this.take('S2')) return this.startMove('s2');
    }
    if (this.st >= this.A[mv.anim].dur) {
      if (this.y > 0.02) {
        this.endMove();
        this.state = 'jump';
        this.cur = null;
        this.play('jump', 0.12, 0.6);
      } else this.toIdle();
    }
  }
  place() {
    const sh = this.shake > 0.002 ? (Math.random() - 0.5) * 2 * this.shake : 0;
    this.holder.position.set(this.x + sh, this.y, 0);
    const sc = this.c.spec.scale ?? 1;
    this.holder.scale.set(this.face * sc, sc, sc);
    this.holder.updateMatrixWorld();
  }
  pose(dt) {
    this.place();
    this.po.update(dt);
    const h = this.hurt;
    let x0 = 9,
      x1 = -9,
      y0 = 9,
      y1 = -9;
    for (const n of ['head', 'chest', 'hips', 'footL', 'footR']) {
      this.bone(n, _t);
      x0 = Math.min(x0, _t.x);
      x1 = Math.max(x1, _t.x);
      y0 = Math.min(y0, _t.y);
      y1 = Math.max(y1, _t.y);
    }
    this.bone('hips', _t);
    this.hy = Math.max(0, _t.y - 0.92);
    const cx = (x0 + x1) / 2,
      hw = Math.max(0.3, Math.min(0.5, (x1 - x0) / 2 + 0.14));
    h.x0 = cx - hw;
    h.x1 = cx + hw;
    h.y0 = y0 - 0.08;
    h.y1 = y1 + 0.2;
  }
  attack(op) {
    const mv = this.mv;
    if (this.state !== 'atk' || !mv) return;
    const t = this.st,
      tr = mv.trail;
    if (tr) {
      if (t >= tr.t0 && t < tr.t1) {
        if (!this.tr) {
          this.tr = fx.trail({
            c1: this.S.t1,
            c2: this.S.t2,
            fire: this.key === 'maya' ? 1 : 0,
            life: tr.life ?? 0.2,
            sym: tr.tube ? 1 : 0,
          });
          this.trC = null;
        }
        const a = this.tipPos(tr.tip, _a).clone();
        if (tr.tube) {
          if (this.trC) {
            const dx = a.x - this.trC.x,
              dy = a.y - this.trC.y,
              L = Math.hypot(dx, dy);
            if (L > 0.004) {
              this.trN = [-dy / L, dx / L];
            }
          }
          const n = this.trN ?? [0, 1];
          fx.trailAdd(
            this.tr,
            { x: a.x + n[0] * tr.tube, y: a.y + n[1] * tr.tube, z: a.z },
            { x: a.x - n[0] * tr.tube, y: a.y - n[1] * tr.tube, z: a.z },
          );
          this.trC = a;
        } else fx.trailAdd(this.tr, a, this.bone(tr.base, _b), this.bone(tr.piv, _c));
      } else if (this.tr) {
        fx.trailEnd(this.tr);
        this.tr = null;
        this.trN = null;
      }
    }
    (mv.hits ?? []).forEach((h, i) => {
      if (this.hitDone[i] || t < h.t || t > h.t + h.d || !op.vulnerable()) return;
      let p = null;
      if (h.box) {
        const a = this.x + this.face * h.box[0],
          b = this.x + this.face * h.box[1],
          x0 = Math.min(a, b),
          x1 = Math.max(a, b),
          y0 = this.y + h.box[2],
          y1 = this.y + h.box[3],
          hb = op.hurt;
        if (x0 < hb.x1 && x1 > hb.x0 && y0 < hb.y1 && y1 > hb.y0)
          p = _hp.set(
            (hb.x0 + hb.x1) / 2 - this.face * 0.16,
            clamp(
              h.py !== undefined ? this.y + h.py : (Math.max(y0, hb.y0) + Math.min(y1, hb.y1)) / 2 + 0.15,
              hb.y0 + 0.2,
              hb.y1 - 0.1,
            ),
            0.3,
          );
      } else p = segBox(this.bone(h.root, _b), this.tipPos(h.tip, _a), op.hurt, h.r);
      if (p) {
        this.hitDone[i] = true;
        G.applyHit(this, op, h, p);
      }
    });
  }
  holdBall() {
    const b = this.hb;
    if (!b) return;
    b.visible = !G.projs.some((p) => p.own === this && p.ball) && this.holder.visible;
    if (!b.visible) return;
    this.tipPos('handL', _a);
    this.bone('foreL', _t);
    _t.subVectors(_a, _t).setLength(0.1);
    b.position.copy(_a).add(_t);
    b.position.z += 0.04;
  }
  visual(dt) {
    this.holdBall();
    this.blink -= dt;
    if (this.blink < -0.11) this.blink = rnd(1.6, 4.5);
    const s = this.state;
    this.g.face.set(
      ['hit', 'launch', 'down', 'ko', 'locked', 'getup'].includes(s)
        ? 2
        : s === 'win'
          ? 3
          : s === 'block'
            ? 1
            : this.blink < 0
              ? 1
              : 0,
    );
    this.flash = Math.max(0, this.flash - dt * 7);
    this.shake *= Math.exp(-dt * 16);
    const e = this.flash * this.flash * 0.9;
    for (const m of this.mats) m.emissive.setRGB(e, e, e * 1.1);
  }
}

// ───────── 맞음 처리(사쿠라이식: 맞으면 꼭 멈추고, 맞은 쪽이 더 크게 떨린다. 세기에 따라 길이가 달라진다) ─────────
G.applyHit = (att, vic, h, pos, dirO) => {
  const dir = dirO ?? (vic.x >= att.x ? 1 : -1),
    lock = h.lock;
  att.connected = true;
  att.connT = att.st;
  if (!lock && !h.unblock && vic.canBlock(att)) {
    const chip = h.chip ?? 0;
    vic.hp = Math.max(1, vic.hp - chip);
    vic.state = 'block';
    vic.st = 0;
    vic.stun = BSTUN[h.lv];
    vic.vx = dir * (h.kb[0] * 0.5 + 1.4);
    vic.cur = null;
    vic.play('guard', 0.03);
    G.hitstop = HS[h.lv] * 0.6;
    fx.guard(pos.x, pos.y, dir);
    sfx.guard();
    att.meter = Math.min(100, att.meter + h.dmg * 0.4);
    vic.meter = Math.min(100, vic.meter + h.dmg * 0.4);
    vic.shake = 0.03;
    G.cam.shake += 0.02;
    return 'block';
  }
  const was = ['hit', 'launch', 'locked'].includes(vic.state);
  att.combo = was ? att.combo + 1 : 1;
  att.comboT = 0;
  const dmg = h.dmg * (att.mvName === 'super' ? 1 : Math.max(0.45, Math.pow(0.92, att.combo - 1)));
  vic.hp -= dmg;
  if (lock) vic.hp = Math.max(1, vic.hp);
  if (att.mvName !== 'super') att.meter = Math.min(100, att.meter + h.dmg * 1.25);
  vic.meter = Math.min(100, vic.meter + h.dmg * 0.7);
  const ko = vic.hp <= 0 && G.state === 'fight';
  vic.flash = 1;
  vic.shake = [0.035, 0.05, 0.075, 0.11][h.lv];
  att.shake = 0.01;
  G.hitstop = Math.max(G.hitstop, h.stop ?? HS[h.lv]);
  G.cam.shake += [0.025, 0.055, 0.11, 0.2][h.lv];
  fx.hit(pos.x, pos.y, dir, att.S, ko ? 3 : h.lv);
  sfx.hit(ko ? 3 : h.lv);
  vic.face = -dir;
  if (lock) {
    vic.cur = null;
    vic.play(h.hi ? 'hitHi' : 'hitLo', 0.02);
    return 'hit';
  }
  vic.endMove();
  if (ko) {
    vic.hp = 0;
    vic.state = 'launch';
    vic.st = 0;
    vic.vx = dir * Math.max(4.5, h.kb[0]);
    vic.vy = Math.max(7, h.kb[1]);
    vic.cur = null;
    vic.play('launch', 0.04);
    G.ko(att, vic);
  } else if (h.kb[1] > 0 || vic.y > 0.05 || vic.state === 'launch') {
    vic.state = 'launch';
    vic.st = 0;
    vic.juggle++;
    vic.vx = dir * h.kb[0] * (h.kb[1] > 0 ? 1 : 0.6);
    vic.vy = h.kb[1] > 0 ? h.kb[1] * (vic.juggle > 1 ? 0.82 : 1) : 4.6;
    vic.cur = null;
    vic.play('launch', 0.04);
  } else {
    vic.state = 'hit';
    vic.st = 0;
    vic.stun = STUN[h.lv];
    vic.vx = dir * h.kb[0];
    vic.cur = null;
    vic.play(h.hi ? 'hitHi' : 'hitLo', 0.02);
  }
  return 'hit';
};
G.superStart = (f) => {
  G.freeze = { t: 0, dur: 0.95, f };
  sfx.charge();
  bandU.uC.value.set(f.S.c1);
  bandU.uDir.value = -f.face;
  $('cutT').textContent = f.c.superName;
  $('cut').className = 'on ' + (f.face > 0 ? 'l' : 'r');
  $('cut').style.setProperty('--c', '#' + new THREE.Color(f.S.c1).getHexString());
  fx.q({ k: Q.ring, x: f.x, y: 0.05, flat: true, sx: 4, sx1: 0.5, life: 0.5, c1: f.S.c1, c2: 0xffffff });
  fx.q({ k: Q.flash, x: f.x, y: 1.1, sx: 0.6, sx1: 2.6, life: 0.3, c1: f.S.c1, c2: 0xffffff });
};
G.ko = (att, vic) => {
  G.state = 'ko';
  G.koT = 0;
  G.winner = att;
  G.loser = vic;
  G.slow = 2.0;
  G.cine = { t: 0, dur: 2.5, dir: vic.x >= att.x ? 1 : -1, fx: (att.x + vic.x) / 2, fy: 1.0 };
  G.flash = 1;
  G.cam.shake += 0.25;
  sfx.ko();
  music.stop();
  announce('K.O.', 'ko', 1800);
  G.won = false;
};

// ───────── 조작 ─────────
const human = { l: 0, r: 0, u: 0 };
let P1 = null;
const KEY = {
  KeyA: 'l',
  ArrowLeft: 'l',
  KeyD: 'r',
  ArrowRight: 'r',
  KeyW: 'u',
  ArrowUp: 'u',
  Space: 'u',
  KeyJ: 'P',
  KeyK: 'K',
  KeyU: 'S1',
  KeyI: 'S2',
  KeyL: 'SP',
  KeyO: 'SP',
};
const btn = (k, down) => {
  if (k === 'l' || k === 'r' || k === 'u') human[k] = down ? 1 : 0;
  else if (down && P1 && G.state === 'fight') P1.press(k);
};
addEventListener('keydown', (e) => {
  const k = KEY[e.code];
  if (!k) return;
  e.preventDefault();
  if (!e.repeat) {
    audio.start();
    btn(k, true);
  }
});
addEventListener('keyup', (e) => {
  const k = KEY[e.code];
  if (k) btn(k, false);
});
{
  const stick = $('stick'),
    knob = $('knob');
  let pid = null;
  const set = (e) => {
    const r = stick.getBoundingClientRect(),
      dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2),
      dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
    human.l = dx < -0.28 ? 1 : 0;
    human.r = dx > 0.28 ? 1 : 0;
    human.u = dy < -0.5 ? 1 : 0;
    const L = Math.hypot(dx, dy),
      k = L > 1 ? 1 / L : 1;
    knob.style.transform = `translate(${dx * k * 30}px, ${dy * k * 30}px)`;
  };
  stick.addEventListener('pointerdown', (e) => {
    audio.start();
    pid = e.pointerId;
    stick.setPointerCapture(pid);
    set(e);
    e.preventDefault();
  });
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === pid) set(e);
  });
  const up = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    human.l = human.r = human.u = 0;
    knob.style.transform = '';
  };
  stick.addEventListener('pointerup', up);
  stick.addEventListener('pointercancel', up);
  for (const b of document.querySelectorAll('#btns [data-b]')) {
    b.addEventListener('pointerdown', (e) => {
      audio.start();
      btn(b.dataset.b, true);
      b.classList.add('dn');
      e.preventDefault();
    });
    const u2 = () => b.classList.remove('dn');
    b.addEventListener('pointerup', u2);
    b.addEventListener('pointercancel', u2);
    b.addEventListener('pointerleave', u2);
  }
  document.addEventListener('contextmenu', (e) => e.preventDefault());
}

// ───────── 컴퓨터 상대 ─────────
class AI {
  constructor(f, skill = 0.5) {
    this.f = f;
    this.k = skill;
    this.t = 0;
    this.hold = 0;
    this.dir = 0;
    this.up = 0;
  }
  update(dt, op) {
    const f = this.f,
      inp = f.inp;
    this.t -= dt;
    this.hold -= dt;
    if (G.state !== 'fight') {
      inp.l = inp.r = inp.u = 0;
      return;
    }
    const set = () => {
      const fw = this.dir > 0,
        bk = this.dir < 0;
      inp.r = (f.face > 0 ? fw : bk) ? 1 : 0;
      inp.l = (f.face > 0 ? bk : fw) ? 1 : 0;
      inp.u = this.up;
    };
    if (this.t > 0) {
      if (this.hold <= 0 && this.dir < 0 && this.guarding) {
        this.dir = 0;
        this.guarding = false;
      }
      set();
      return;
    }
    this.t = rnd(0.07, 0.2) * (1.4 - this.k * 0.6);
    this.up = 0;
    this.guarding = false;
    const d = Math.abs(op.x - f.x),
      R = Math.random(),
      opAir = op.y > 0.35,
      opAtk = op.state === 'atk',
      ai = f.c.ai,
      k = this.k;
    if (f.state === 'atk') {
      if (f.connected && f.mv && !f.mv.special) {
        if (f.mv.chain && R < 0.6 + k * 0.35) f.press('P');
        else if (!f.mv.chain && R < 0.25 + k * 0.3) {
          if (f.meter >= 100 && R < 0.2) f.press('SP');
          else f.press(f.mvName === 'p3' ? 'S2' : 'S1');
        }
      }
      set();
      return;
    }
    if (f.state !== 'idle') {
      set();
      return;
    }
    const proj = G.projs.find((p) => p.own !== f && (p.x - f.x) * p.vx < 0 && Math.abs(p.x - f.x) < 2.6);
    if ((opAtk && d < 2.3 && R < 0.3 + k * 0.45) || (proj && R < 0.5 + k * 0.3)) {
      if (proj && R < 0.2) {
        this.up = 1;
        this.dir = 1;
      } else {
        this.dir = -1;
        this.hold = 0.4;
        this.guarding = true;
        this.t = 0.4;
      }
      set();
      return;
    }
    if (
      f.meter >= 100 &&
      op.vulnerable() &&
      op.y === 0 &&
      d < ai.sr &&
      (f.x - op.x) * f.face < 0 &&
      R < 0.25 + k * 0.3
    ) {
      f.press('SP');
      this.dir = 0;
      set();
      return;
    }
    if (opAir && d < 1.5 && op.vy < 2 && R < 0.35 + k * 0.4) {
      f.press('S2');
      this.dir = 0;
      set();
      return;
    }
    if (d > 2.7) {
      if (d < (ai.farMax ?? 9) && R < 0.24) {
        f.press(ai.far);
        this.dir = 0;
      } else if (R < 0.34) {
        this.up = 1;
        this.dir = 1;
      } else {
        this.dir = 1;
        this.t = rnd(0.15, 0.4);
      }
    } else if (d > 1.25) {
      if (R < 0.16 && d < 1.9) {
        f.press('K');
        this.dir = 0;
      } else if (R < 0.34) {
        f.press(ai.mid ?? 'S1');
        this.dir = 0;
      } else if (R < 0.44) {
        this.up = 1;
        this.dir = 1;
      } else if (R < 0.52) {
        this.dir = -1;
        this.t = 0.25;
      } else {
        this.dir = 1;
        this.t = rnd(0.1, 0.25);
      }
    } else {
      if (R < 0.5 + k * 0.1) {
        f.press('P');
        this.dir = 0;
      } else if (R < 0.64) {
        f.press('K');
        this.dir = 0;
      } else if (R < 0.72) {
        f.press('S2');
        this.dir = 0;
      } else if (R < 0.86) {
        this.dir = -1;
        this.t = 0.3;
      } else {
        this.up = 1;
        this.dir = -1;
      }
    }
    set();
  }
}

// ───────── 글자판 ─────────
const el = {
    hp: [$('hp0'), $('hp1')],
    hpd: [$('hpd0'), $('hpd1')],
    mt: [$('mt0'), $('mt1')],
    mb: [$('mb0'), $('mb1')],
    nm: [$('n0'), $('n1')],
    w: [$('w0'), $('w1')],
    cb: [$('combo0'), $('combo1')],
    tm: $('tm'),
    ann: $('ann'),
    flash: $('flash'),
  },
  last = {};
const setW = (k, e, v) => {
  v = Math.round(v * 10) / 10;
  if (last[k] !== v) {
    last[k] = v;
    e.style.width = v + '%';
  }
};
let annT = 0;
function announce(txt, cls = '', ms = 1200) {
  const a = el.ann;
  a.textContent = txt;
  a.className = '';
  void a.offsetWidth;
  a.className = 'show ' + cls;
  clearTimeout(annT);
  annT = setTimeout(() => (a.className = ''), ms);
}
function hud(dt) {
  G.f.forEach((f, i) => {
    f.hpShow += (f.hp - f.hpShow) * Math.min(1, dt * (f.hpShow > f.hp ? 2.2 : 10));
    setW('hp' + i, el.hp[i], Math.max(0, f.hp));
    setW('hpd' + i, el.hpd[i], Math.max(0, f.hpShow));
    setW('mt' + i, el.mt[i], f.meter);
    const full = f.meter >= 100;
    if (last['mf' + i] !== full) {
      last['mf' + i] = full;
      el.mb[i].classList.toggle('full', full);
      if (i === 0 && P1 === f) $('bSP').classList.toggle('ready', full);
    }
    const cb = f.combo >= 2 ? f.combo : 0;
    if (last['cb' + i] !== cb) {
      last['cb' + i] = cb;
      const e = el.cb[i];
      if (cb) {
        e.innerHTML = `<b>${cb}</b> HIT`;
        e.classList.remove('pop');
        void e.offsetWidth;
        e.classList.add('pop', 'on');
      } else e.classList.remove('on', 'pop');
    }
  });
  const tm = Math.ceil(G.timer);
  if (last.tm !== tm) {
    last.tm = tm;
    el.tm.textContent = tm;
    el.tm.classList.toggle('low', tm <= 10);
  }
  G.flash = Math.max(0, G.flash - dt * 4);
  const fl = Math.round(G.flash * 20) / 20;
  if (last.fl !== fl) {
    last.fl = fl;
    el.flash.style.opacity = fl * 0.75;
  }
}
function pips() {
  G.f.forEach((f, i) => {
    el.w[i].innerHTML = [0, 1].map((n) => `<i class="${G.wins[i] > n ? 'on' : ''}"></i>`).join('');
    el.nm[i].textContent = f.c.name;
  });
}

// ───────── 판 진행 ─────────
function clearProjs() {
  for (const p of G.projs) if (p.mesh) charScene.remove(p.mesh);
  G.projs.length = 0;
}
function startRound() {
  clearProjs();
  fx.clear();
  G.f[0].reset(-1.25, 1);
  G.f[1].reset(1.25, -1);
  G.timer = 60;
  G.hitstop = 0;
  G.slow = 0;
  G.freeze = null;
  G.cine = null;
  $('cut').className = '';
  G.state = 'intro';
  G.t = 0;
  G.introStep = 0;
  pips();
  G.cam.x = 0;
  G.cam.d = 9;
}
function tick(dt) {
  G.t += dt;
  if (G.state === 'intro') {
    if (G.introStep === 0 && G.t > 0.35) {
      G.introStep = 1;
      announce(G.wins[0] === 1 && G.wins[1] === 1 ? 'FINAL ROUND' : 'ROUND ' + G.round, 'rd', 1100);
      sfx.ui();
    }
    if (G.introStep === 1 && G.t > 1.55) {
      G.introStep = 2;
      announce('FIGHT!', 'ft', 800);
      sfx.bell();
      music.play();
    }
    if (G.introStep === 2 && G.t > 1.85) G.state = 'fight';
  }
  if (G.freeze) {
    const z = G.freeze;
    z.t += dt;
    fx.aura(z.f.x, z.f.y, z.f.S, dt);
    if (z.hide) {
      z.f.place();
      z.f.visual(dt);
    }
    if (z.t >= z.dur) {
      G.freeze = null;
      $('cut').className = '';
    }
    for (const f of G.f) {
      f.place();
      f.visual(dt);
    }
    return;
  }
  if (G.hitstop > 0) {
    G.hitstop -= dt;
    for (const f of G.f) {
      f.place();
      f.visual(dt * 0.3);
    }
    return;
  }
  const [a, b] = G.f;
  if (G.ai[0]) G.ai[0].update(dt, b);
  else if (P1 === a) {
    a.inp.l = human.l;
    a.inp.r = human.r;
    a.inp.u = human.u;
  }
  if (G.ai[1]) G.ai[1].update(dt, a);
  a.update(dt, b);
  b.update(dt, a);
  // 몸끼리 밀어내기
  if (
    !a.noPush &&
    !b.noPush &&
    Math.abs(a.y - b.y) < 0.9 &&
    !['down', 'ko', 'launch'].includes(a.state) &&
    !['down', 'ko', 'launch'].includes(b.state)
  ) {
    const dx = b.x - a.x,
      min = 0.64;
    if (Math.abs(dx) < min) {
      const s = dx >= 0 ? 1 : -1,
        pen = (min - Math.abs(dx)) / 2;
      a.x -= s * pen;
      b.x += s * pen;
      if (a.x < -WALL) {
        b.x += -WALL - a.x;
        a.x = -WALL;
      }
      if (a.x > WALL) {
        b.x -= a.x - WALL;
        a.x = WALL;
      }
      if (b.x < -WALL) {
        a.x += -WALL - b.x;
        b.x = -WALL;
      }
      if (b.x > WALL) {
        a.x -= b.x - WALL;
        b.x = WALL;
      }
    }
  }
  a.pose(dt);
  b.pose(dt);
  a.attack(b);
  b.attack(a);
  for (let i = G.projs.length - 1; i >= 0; i--) {
    const p = G.projs[i],
      o = p.own === a ? b : a,
      S = p.own.S;
    if (p.grav && p.kind === 'mine') {
      p.vy -= p.grav * dt;
      p.y += p.vy * dt;
      if (p.y <= 0.2) {
        p.y = 0.2;
        p.vx = 0;
        p.vy = 0;
        p.grav = 0;
        fx.q({ k: Q.ring, x: p.x, y: 0.04, flat: true, sx: 0.3, sx1: 1.4, life: 0.25, c1: S.c1, c2: 0xffffff });
        sfx.heart();
      }
    }
    p.x += p.vx * dt;
    p.life -= dt;
    p.upd?.(p, dt);
    if (p.q) p.q.m.position.set(p.x, p.y, 0.35);
    if (p.mesh) {
      p.mesh.position.set(p.x, p.y, 0.3);
      p.mesh.rotation.z -= (p.vx || 1) * dt * 2.2;
      p.mesh.rotation.x += dt * 9;
    }
    if (p.mesh || p.kind === 'foxfire') {
      if (p.mesh && !p.noHit && Math.random() < 0.8)
        fx.p({
          x: p.x - Math.sign(p.vx) * 0.1,
          y: p.y + rnd(-0.06, 0.06),
          vx: -p.vx * 0.15,
          life: 0.2,
          k: K.streak,
          s0: 0.035,
          s1: 0.01,
          st: 4,
          c0: S.k2,
          c1: S.k1,
        });
    } else if (p.kind === 'bubble') {
      p.age += dt;
      p.y = p.y0 + 0.22 * Math.sin(p.age * 3.4);
      const s = 0.62 + 0.04 * Math.sin(p.age * 9);
      p.q.m.scale.set(s, s * (1 - 0.05 * Math.sin(p.age * 9)), 1);
      if (Math.random() < 0.2)
        fx.p({
          x: p.x + rnd(-0.3, 0.3),
          y: p.y + rnd(-0.3, 0.3),
          vy: rnd(0.2, 0.6),
          life: 0.6,
          k: K.bubble,
          s0: rnd(0.04, 0.09),
          s1: 0.06,
          c0: S.k3,
          c1: S.k2,
        });
    } else if (p.kind === 'mine') {
      const s = 0.5 + 0.06 * Math.sin(G.now * 12);
      p.q.m.scale.set(s, s, 1);
      if (Math.random() < 0.15)
        fx.p({
          x: p.x + rnd(-0.2, 0.2),
          y: p.y + 0.1,
          vy: rnd(0.4, 1),
          life: 0.5,
          k: K.heart,
          s0: 0.08,
          s1: 0.02,
          c0: S.k2,
          c1: S.c1h,
        });
    } else if (p.kind === 'star') {
      if (Math.random() < 0.8)
        fx.p({
          x: p.x - Math.sign(p.vx) * 0.2,
          y: p.y + rnd(-0.2, 0.2),
          vx: -p.vx * 0.15,
          vy: rnd(-0.6, 0.6),
          life: 0.35,
          k: Math.random() < 0.5 ? K.star : K.diamond,
          s0: rnd(0.06, 0.16),
          s1: 0,
          c0: S.k2,
          c1: S.k1,
          spin: 6,
        });
    } else if (Math.random() < 0.7)
      fx.p({
        x: p.x - Math.sign(p.vx) * 0.2,
        y: p.y + rnd(-0.6, 0.6),
        vx: -p.vx * 0.2,
        vy: rnd(-0.5, 0.5),
        life: 0.25,
        k: K.streak,
        s0: 0.04,
        s1: 0.01,
        st: 3,
        c0: S.k2,
        c1: S.k1,
      });
    let dead = p.life <= 0 || Math.abs(p.x) > 7 || p.y < -0.5;
    const hb = o.hurt,
      rx = p.r ?? (p.kind === 'mine' ? 0.3 : p.kind === 'bubble' ? 0.35 : 0.25),
      ry = p.r ?? (p.kind === 'star' ? 0.3 : p.kind === 'bubble' ? 0.35 : 0.5);
    if (
      !dead &&
      !p.noHit &&
      o.vulnerable() &&
      p.x > hb.x0 - rx &&
      p.x < hb.x1 + rx &&
      p.y > hb.y0 - ry &&
      p.y < hb.y1 + ry
    ) {
      _hp.set(clamp(p.x, hb.x0, hb.x1), clamp(p.y, hb.y0 + 0.2, hb.y1 - 0.1), 0.3);
      G.applyHit(p.own, o, p.h, _hp, p.vx ? Math.sign(p.vx) : undefined);
      if (p.keep) p.noHit = true;
      else dead = true;
      p.hit = true;
    }
    if (dead && (p.mesh || p.kind === 'foxfire')) {
      if (p.mesh) {
        charScene.remove(p.mesh);
        p.mesh.geometry.dispose();
      }
      if (p.q) {
        p.q.o.hold = false;
        p.q.t = p.q.life;
      }
      if (p.kind === 'foxfire') {
        fx.q({ k: Q.flash, x: p.x, y: p.y, sx: 0.3, sx1: 1.2, life: 0.2, c1: S.c1, c2: 0xffffff });
        for (let j = 0; j < 6; j++) foxFlame(S, p.x, p.y);
      } else if (p.kind !== 'deco') {
        fx.q({ k: Q.ring, x: p.x, y: p.y, sx: 0.3, sx1: 1.4, life: 0.2, c1: S.c1, c2: 0xffffff });
        if (p.hit) sfx.pop();
      }
      G.projs.splice(i, 1);
      continue;
    }
    if (dead) {
      p.q.o.hold = false;
      p.q.t = p.q.life;
      if (p.kind === 'mine') {
        fx.heartBlast(p.x, Math.max(0.5, p.y), S, p.hit ? 0.9 : 0.5);
        if (p.hit) sfx.boom();
        else sfx.heart();
      } else if (p.kind === 'star') fx.starPop(p.x, p.y, S, 0.5);
      else if (p.kind === 'bubble') {
        fx.bubblePop(p.x, p.y, S, p.hit ? 1.2 : 0.7);
        sfx.pop();
      } else fx.q({ k: Q.ring, x: p.x, y: p.y, sx: 0.5, sx1: 1.8, life: 0.2, c1: S.c1, c2: 0xffffff });
      G.projs.splice(i, 1);
    }
  }
  for (const f of G.f) {
    f.g.springs(dt);
    f.visual(dt);
    helperTick(f, dt);
  }
  if (G.state === 'fight') {
    G.timer -= dt;
    if (G.timer <= 0) {
      G.timer = 0;
      const w = a.hp === b.hp ? null : a.hp > b.hp ? a : b;
      G.state = 'ko';
      G.koT = 0.9;
      G.winner = w;
      G.loser = w ? (w === a ? b : a) : null;
      G.won = false;
      G.timeup = true;
      announce('TIME UP', 'ko', 1500);
      music.stop();
      sfx.bell();
    }
  }
  if (G.state === 'ko') {
    G.koT += dt;
    const w = G.winner,
      l = G.loser;
    if (!G.won && G.koT > 2.1 && (!l || G.timeup || l.state === 'ko') && (!w || (w.state === 'idle' && w.y < 0.02))) {
      G.won = true;
      G.koT = 2.1;
      G.timeup = false;
      if (w) {
        w.state = 'win';
        w.cur = null;
        w.play('win', 0.15);
        G.wins[w.idx]++;
        pips();
        announce(t('wins', w.c.name) + (LANG === 'ja' ? '！' : '!'), 'win', 2200);
        sfx.bell();
        const perfect = w.hp >= 100;
        if (perfect) setTimeout(() => announce('PERFECT', 'ft', 1200), 1100);
      } else announce(t('draw'), 'win', 2000);
    }
    if (G.won && G.koT > 5.2) {
      if (G.wins[0] >= 2 || G.wins[1] >= 2) showResult();
      else {
        G.round++;
        startRound();
      }
    }
  }
}

// ───────── 카메라와 그리기 ─────────
function camera(dt) {
  const [a, b] = G.f,
    c = G.cam,
    z = G.freeze;
  const ign = (x, y) =>
      x.state === 'locked' ||
      (x.state === 'launch' && y.state === 'atk' && y.mvName === 'super' && y.mv?.anim === 'duo'),
    top = Math.max(ign(a, b) ? 0 : (a.hy ?? 0), ign(b, a) ? 0 : (b.hy ?? 0)) * 0.85;
  let x0 = Math.min(a.x, b.x),
    x1 = Math.max(a.x, b.x);
  for (const f of G.f)
    if (f.helper?.holder.visible && !f.helper.out && Math.abs(f.helper.x - f.x) < 6) {
      x0 = Math.min(x0, f.helper.x);
      x1 = Math.max(x1, f.helper.x);
    }
  let tx = (x0 + x1) / 2,
    ty = top * (top > 0.7 ? 0.95 : 0.55),
    half = (x1 - x0) / 2 + 1.05;
  const tf = Math.tan((cam.fov * Math.PI) / 360);
  let td = Math.max(VW > VH ? 5.4 : 6.2, half / (tf * cam.aspect)) * (1 + top * 0.16);
  if (z) {
    tx = z.f.x + z.f.face * 0.3;
    ty = 0;
    td = Math.min(td, 5.2);
  } else if (G.state === 'ko' && G.slow > 0 && G.loser) {
    tx = tx * 0.4 + G.loser.x * 0.6;
    td *= 0.82;
  } else if (G.state === 'ko' && G.won && G.winner) {
    tx = G.winner.x;
    td = 5.2;
    ty = 0;
  }
  const k = 1 - Math.exp(-dt * (z ? 9 : 5)),
    ky = 1 - Math.exp(-dt * (ty > c.y ? 14 : 6));
  c.x += (tx - c.x) * k;
  c.y += (ty - c.y) * ky;
  c.d += (td - c.d) * k;
  c.shake *= Math.exp(-dt * 9);
  if (c.shake > 0.45) c.shake = 0.45;
  const sx = (Math.random() - 0.5) * c.shake * 1.6,
    sy = (Math.random() - 0.5) * c.shake * 1.6;
  const ly = Math.max(0.92, c.d * tf * 2 * 0.29) + c.y;
  cam.position.set(c.x + sx, ly + 0.32 + sy, c.d);
  cam.lookAt(c.x + sx, ly - 0.08 + sy, 0);
  const ci = G.cine;
  if (ci) {
    ci.t += dt;
    const u = ci.t / ci.dur,
      sm = (x) => {
        x = clamp(x, 0, 1);
        return x * x * (3 - 2 * x);
      },
      env = sm(u / 0.22) * (1 - sm((u - 0.78) / 0.22)),
      l = G.loser,
      w = G.winner; // 마지막 한 방: 느린 화면에서 카메라가 맞은 쪽을 끼고 돈다
    l.bone('chest', _t);
    const k2 = 1 - Math.exp(-dt * 6);
    ci.fx += (_t.x * 0.7 + w.x * 0.3 - ci.fx) * k2;
    ci.fy += (Math.max(0.8, _t.y) * 0.6 + 0.45 - ci.fy) * k2;
    const ang = ci.dir * (0.25 + 1.0 * sm(u / 0.7)) * env,
      d = c.d + (4.3 - c.d) * env,
      px = ci.fx + Math.sin(ang) * d,
      pz = Math.cos(ang) * d,
      py = ly + 0.32 + (ci.fy + 0.5 + 0.5 * sm(u / 0.7) - ly - 0.32) * env;
    cam.position.set(c.x + (px - c.x) * env + sx, py + sy, c.d + (pz - c.d) * env);
    cam.lookAt(c.x + (ci.fx - c.x) * env + sx, ly - 0.08 + (ci.fy - ly + 0.08) * env + sy, 0);
    if (u >= 1) G.cine = null;
  }
  const U = stage.U;
  U.uT.value += dt;
  U.uCam.value = c.x;
  G.dim += ((z ? 0.28 : 1) - G.dim) * (1 - Math.exp(-dt * 10));
  U.uDim.value = G.dim;
  U.uFlash.value = G.flash * 0.25;
  U.uP1.value.set(a.x, 0, 0.3);
  U.uP2.value.set(b.x, 0, 0.3);
  G.f.forEach((f, i) => {
    const s = stage.shadows[i];
    f.bone('hips', _t);
    const h = Math.max(0, _t.y - 0.9),
      sc = 1 / (1 + h * 0.7);
    s.position.set(_t.x, 0.012, 0.05);
    s.scale.set(1.15 * sc, 0.62 * sc, 1);
    s.material.uniforms.uA.value = 0.55 * sc;
  });
}
function render() {
  renderer.setScissorTest(false);
  renderer.setViewport(0, 0, VW, VH);
  renderer.clear();
  renderer.render(stageScene, cam);
  outline.render(charScene, cam);
  renderer.render(fxScene, cam);
  if (G.state !== 'opening') {
    if (GLO.on) glowPass();
    vignette();
  }
  const z = G.freeze;
  if (z) {
    const u = z.t / z.dur,
      sl = Math.min(1, u * 6) * (1 - Math.max(0, (u - 0.86) / 0.14)),
      e = 1 - Math.pow(1 - sl, 3),
      bh = Math.round(VH * 0.3),
      by = Math.round(VH * 0.41),
      bx = Math.round((1 - e) * VW * -z.f.face);
    renderer.setScissorTest(true);
    renderer.setScissor(Math.max(0, bx), by, VW - Math.abs(bx), bh);
    renderer.setViewport(bx, by, VW, bh);
    renderer.render(bandScene, bandCam);
    renderer.clearDepth();
    z.f.bone('head', _t);
    cutCam.aspect = VW / bh;
    cutCam.fov = VW > VH ? 17 : 26;
    cutCam.updateProjectionMatrix();
    cutCam.position.set(_t.x + z.f.face * (1.5 - u * 0.25), _t.y + 0.02, 1.85);
    cutCam.lookAt(_t.x + z.f.face * 0.05, _t.y + 0.03, 0);
    const o = z.hide ?? G.f[1 - z.f.idx];
    o.holder.visible = false;
    outline.render(charScene, cutCam);
    o.holder.visible = true;
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, VW, VH);
  }
}
let lastMs = 0,
  petalT = 0;
function step(rdt, draw = true) {
  G.now += rdt;
  let sc = 1;
  if (G.slow > 0) {
    G.slow -= rdt;
    sc = G.cine ? 0.15 : 0.22;
  }
  const dt = rdt * sc;
  if (G.state === 'opening') opening(rdt);
  else if (G.state === 'ending') ending(rdt);
  else if (G.f.length === 2) {
    tick(dt);
    camera(rdt);
    hud(rdt);
  }
  petalT -= rdt;
  if (petalT <= 0 && (G.f.length === 2 || G.state === 'opening')) {
    petalT = 0.16;
    fx.p({
      x: G.cam.x + rnd(-7, 8),
      y: rnd(3.5, 5.5),
      z: rnd(-1.5, 1),
      vx: rnd(-1.2, -0.4),
      vy: rnd(-0.9, -0.5),
      life: rnd(4, 6),
      k: K.petal,
      s0: rnd(0.05, 0.09),
      s1: 0.05,
      c0: PETAL,
      c1: PETAL,
      spin: rnd(-3, 3),
      rot: rnd(TAU),
      a: 0.85,
      fade: 0.4,
      fin: 0.1,
    });
  }
  fx.update(G.freeze ? rdt : dt);
  fx.face(cam);
  if (draw) render();
}
const PETAL = C(0xffa8cf);
function loop(ms) {
  requestAnimationFrame(loop);
  const raw = (ms - lastMs) / 1000 || 0.016,
    rdt = Math.min(0.034, raw);
  lastMs = ms;
  if (G.state === 'fight' && raw < 0.2) {
    GLO.ema += (raw - GLO.ema) * 0.02;
    if (GLO.on && GLO.ema > 0.031) GLO.on = false; /* 느린 기기는 빛번짐을 끈다 */
  }
  if (HT.on) return;
  /* 하트 오프닝이 화면을 다 덮는 동안 3D는 쉰다 */ step(rdt);
}
window.__step = (n, dt = 1 / 60) => {
  for (let i = 0; i < n; i++) step(dt, i === n - 1);
};

// ───────── 메뉴: 오프닝 → 캐릭터 고르기(흉상) → 연속 대전(5번째 대장 맥스, 이기면 형 맥스 T가 복수하러) ─────────
const baked = {},
  LOADING = {};
const ROSTER = ['rin', 'maya', 'aria', 'yume', 'mochi', 'luna', 'haru', 'nari', 'soi', 'poyong'],
  HIDDEN = ['max', 'maxT'];
const UNL = {
  get on() {
    try {
      return localStorage.getItem('hb.unlock') === '1' || new URLSearchParams(location.search).get('unlock') === '1';
    } catch (e) {
      return false;
    }
  },
  set() {
    try {
      localStorage.setItem('hb.unlock', '1');
    } catch (e) {}
  },
};
const load = (k) => (baked[k] ? Promise.resolve(baked[k]) : (LOADING[k] ??= unbake(k).then((b) => (baked[k] = b))));
const shuffle = (a) => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = (Math.random() * (i + 1)) | 0;
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

// 흉상: 캐릭터를 따로 비춰 256×256 그림으로 굽는다(배경 투명)
const BUSTS = { ...BUSTP },
  bustScene = new THREE.Scene();
bustScene.add(new THREE.HemisphereLight(0xffffff, 0x8a80b0, 1.5));
{
  const l = new THREE.DirectionalLight(0xfff2e6, 2.1);
  l.position.set(-1.2, 2, 3);
  bustScene.add(l);
  const r = new THREE.DirectionalLight(0xff9ad0, 0.6);
  r.position.set(2, 1, -2);
  bustScene.add(r);
}
const bustCam = new THREE.PerspectiveCamera(24, 1, 0.05, 20),
  bustRT = new THREE.WebGLRenderTarget(256, 256, { samples: 4 });
bustRT.texture.colorSpace = THREE.SRGBColorSpace;
const BLOB = { mochi: 1, poyong: 1 };
function makeBust(f) {
  const k = f.key,
    H = f.holder,
    vis = H.visible,
    ry = f.g.root.rotation.y;
  charScene.remove(H);
  bustScene.add(H);
  H.visible = true;
  H.position.set(0, 0, 0);
  const sc = f.c.spec.scale ?? 1;
  H.scale.set(sc, sc, sc);
  f.g.root.rotation.y = 0.38;
  f.cur = null;
  f.play('idle', 0);
  f.po.update(0);
  f.g.face.set(0);
  if (f.hb) f.hb.visible = false;
  H.updateMatrixWorld(true);
  const hd = f.bone('head', new THREE.Vector3()),
    hp = f.bone('hips', new THREE.Vector3());
  let tx = hd.x,
    ty = hd.y + 0.05,
    tz = hd.z,
    d = 1.4;
  if (BLOB[k]) {
    ty = (hd.y + hp.y) / 2 + 0.08;
    d = 2.3;
  }
  if (k === 'max' || k === 'maxT') {
    ty += 0.1;
    d = 1.9;
  }
  bustCam.position.set(tx + 0.05, ty + 0.06, tz + d);
  bustCam.lookAt(tx, ty - 0.06, tz);
  const pc = renderer.getClearColor(new THREE.Color()),
    pa = renderer.getClearAlpha();
  renderer.setRenderTarget(bustRT);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  outline.render(bustScene, bustCam);
  const px = new Uint8Array(256 * 256 * 4);
  renderer.readRenderTargetPixels(bustRT, 0, 0, 256, 256, px);
  renderer.setRenderTarget(null);
  renderer.setClearColor(pc, pa);
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const cx = cv.getContext('2d'),
    im = cx.createImageData(256, 256);
  for (let y = 0; y < 256; y++) im.data.set(px.subarray((255 - y) * 1024, (256 - y) * 1024), y * 1024);
  cx.putImageData(im, 0, 0);
  BUSTS[k] = cv.toDataURL('image/png');
  bustScene.remove(H);
  charScene.add(H);
  H.visible = vis;
  f.g.root.rotation.y = ry;
  f.cur = null;
  const b = document.querySelector(`#roster [data-k="${k}"]`);
  if (b) {
    b.classList.remove('wait');
    b.querySelector('img').src = BUSTS[k];
    if (k === SEL && $('menu').className) info();
  }
}

// 오프닝: 캐릭터들이 한 명씩 하늘에서 내려와 뛰놀고, 다섯 명이 넘으면 먼저 온 친구가 손 흔들고 나간다
const OP = { list: [], pup: {}, on: false };
function puppet(k) {
  if (OP.pup[k]) return OP.pup[k];
  const f = new Fighter(k, 0, baked[k]);
  f.holder.visible = false;
  if (f.hb) f.hb.visible = false;
  const sh = stage.shadows[0].clone();
  sh.material = sh.material.clone();
  sh.visible = false;
  stageScene.add(sh);
  f.sh = sh;
  return (OP.pup[k] = f);
}
const spreadX = () => (VW > VH ? 3.2 : 1.7);
// 오프닝 뒤 무대: 하트 연출이 끝나면 고르기 화면 뒤로 무대만 천천히 보인다
function opening(dt) {
  const tf = Math.tan((cam.fov * Math.PI) / 360),
    d = Math.max(7.5, (spreadX() + 1.2) / (tf * cam.aspect));
  cam.position.set(0, 1.5 + d * 0.06, d);
  cam.lookAt(0, 1.15, 0);
  const U = stage.U;
  U.uT.value += dt;
  U.uCam.value = 0;
  U.uDim.value = 1;
  U.uFlash.value = 0;
  U.uP1.value.set(-50, 0, 0);
  U.uP2.value.set(50, 0, 0);
}
function openingShow(on) {
  OP.on = on;
  for (const p of OP.list) {
    p.f.holder.visible = on;
    p.f.sh.visible = on;
  }
  for (const s of stage.shadows) s.visible = !on;
}
function toOpening() {
  G.state = 'opening';
  $('app').classList.remove('res');
  $('app').classList.add('nopad');
  resize();
  music.stop();
  for (const f of G.f) {
    f.holder.visible = false;
    if (f.hb) f.hb.visible = false;
    if (f.helper) f.helper.holder.visible = false;
  }
  clearProjs();
  fx.clear();
  G.freeze = null;
  G.cine = null;
  $('cut').className = '';
  $('hud').classList.remove('on');
  $('stg').textContent = '';
  stage.setTheme('park');
  openingShow(true);
}

// 오프닝 하트: 하트가 마구 피어나 화면을 덮었다가 한 번에 터지며 제목이 튀어나온다
const HT = { on: false, t: 0, hs: [], burst: false };
function heartPath(g, x, y, s) {
  g.beginPath();
  g.moveTo(x, y + s * 0.35);
  g.bezierCurveTo(x - s * 0.05, y + s * 0.3, x - s * 0.5, y + s * 0.05, x - s * 0.5, y - s * 0.2);
  g.bezierCurveTo(x - s * 0.5, y - s * 0.48, x - s * 0.12, y - s * 0.55, x, y - s * 0.3);
  g.bezierCurveTo(x + s * 0.12, y - s * 0.55, x + s * 0.5, y - s * 0.48, x + s * 0.5, y - s * 0.2);
  g.bezierCurveTo(x + s * 0.5, y + s * 0.05, x + s * 0.05, y + s * 0.3, x, y + s * 0.35);
  g.closePath();
}
const HCOL = ['#ff3d8b', '#ff6aa8', '#ff9cc8', '#ffffff', '#e8247a', '#ffc2dc', '#ff4f6d'];
function heartsStart() {
  HT.on = true;
  HT.t = 0;
  HT.hs = [];
  HT.burst = false;
  HT.last = performance.now();
  $('open').classList.remove('show');
  requestAnimationFrame(heartsFrame);
}
function heartsFrame(now) {
  if (!HT.on) return;
  requestAnimationFrame(heartsFrame);
  const dt = Math.min(0.25, (now - HT.last) / 1000 || 0.016);
  /* 프레임이 밀려도 연출 시간은 실제 시간대로 */ HT.last = now;
  heartsStep(dt);
}
function heartsStep(dt) {
  const cv = $('hc'),
    W = cv.clientWidth,
    H = cv.clientHeight,
    pr = Math.min(2, devicePixelRatio || 1);
  if (cv.width !== ((W * pr) | 0)) {
    cv.width = (W * pr) | 0;
    cv.height = (H * pr) | 0;
  }
  const g = cv.getContext('2d');
  g.setTransform(pr, 0, 0, pr, 0, 0);
  g.clearRect(0, 0, W, H);
  HT.t += dt;
  const t = HT.t,
    M = Math.max(W, H);
  if (t < 1.7) {
    const n = Math.min(160 - HT.hs.length, Math.floor((3 + t * 24) * dt * 10 + Math.random()));
    for (let i = 0; i < n; i++)
      HT.hs.push({
        x: Math.random() * W,
        y: Math.random() * H,
        s: M * (0.08 + Math.random() * (0.1 + t * 0.2)),
        a: 0,
        c: HCOL[(Math.random() * HCOL.length) | 0],
        r: (Math.random() - 0.5) * 0.6,
        vy: -10 - Math.random() * 30,
        ph: Math.random() * 6,
      });
  }
  if (t >= 1.7 && !HT.burst) {
    HT.burst = true;
    for (const h of HT.hs) {
      const dx = h.x - W / 2,
        dy = h.y - H / 2,
        L = Math.hypot(dx, dy) || 1,
        sp = 900 + Math.random() * 900;
      h.vx = (dx / L) * sp;
      h.vy = (dy / L) * sp;
      h.out = true;
    }
    $('open').classList.add('show');
  }
  if (HT.burst && HT.hs.length < 40 && Math.random() < dt * 6)
    HT.hs.push({
      x: Math.random() * W,
      y: H + 40,
      s: M * (0.03 + Math.random() * 0.05),
      a: 0,
      c: HCOL[(Math.random() * HCOL.length) | 0],
      r: (Math.random() - 0.5) * 0.5,
      vy: -60 - Math.random() * 80,
      vx: 0,
      ph: Math.random() * 6,
      drift: true,
    });
  const beat = 1 + 0.08 * Math.max(0, Math.sin(t * 5.7)) ** 8;
  if (HT.burst) {
    const u = Math.min(1, (t - 1.7) / 0.35),
      b2 =
        (u < 1 ? u * (1.3 - 0.3 * u) : 1) *
        (1 +
          0.07 * Math.max(0, Math.sin((t - 1.7) * 5.7)) ** 10 +
          0.04 * Math.max(0, Math.sin((t - 1.7) * 5.7 - 0.9)) ** 10),
      S0 = Math.min(W * 0.95, H * 0.6);
    g.save();
    g.translate(W / 2, H * 0.47);
    g.shadowColor = '#ff2e7a';
    g.shadowBlur = 24;
    heartPath(g, 0, 0, S0 * b2);
    g.fillStyle = '#ff4f9a';
    g.fill();
    g.shadowBlur = 0;
    g.lineWidth = 8;
    g.strokeStyle = '#fff';
    g.stroke();
    g.globalAlpha = 0.5;
    heartPath(g, -S0 * 0.18 * b2, -S0 * 0.17 * b2, S0 * 0.2 * b2);
    g.fillStyle = '#fff';
    g.fill();
    g.restore();
  }
  for (let i = HT.hs.length - 1; i >= 0; i--) {
    const h = HT.hs[i];
    h.a = Math.min(1, h.a + dt * 5);
    if (h.out) {
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.s *= 1 + dt * 1.5;
      h.life = (h.life ?? 0) + dt;
      if (h.life > 0.9) {
        HT.hs.splice(i, 1);
        continue;
      }
    } else {
      h.y += h.vy * dt;
      if (h.drift) h.x += Math.sin(t * 2 + h.ph) * 20 * dt;
    }
    if (h.y < -h.s * 2 || h.x < -h.s * 2 || h.x > W + h.s * 2 || h.y > H + h.s * 3) {
      HT.hs.splice(i, 1);
      continue;
    }
    const pop = Math.min(1, h.a * 1.25),
      sc = (pop < 1 ? pop * (1.25 - 0.25 * pop) : 1) * (h.out ? 1 : beat);
    g.save();
    g.translate(h.x, h.y);
    g.rotate(h.r + Math.sin(t * 3 + h.ph) * 0.08);
    g.globalAlpha = h.drift ? 0.75 : 1;
    heartPath(g, 0, 0, h.s * sc);
    g.fillStyle = h.c;
    g.fill();
    if (h.s > 30 && !h.drift) {
      g.lineWidth = Math.max(2, h.s * 0.04);
      g.strokeStyle = '#fff8';
      g.stroke();
    }
    g.globalAlpha *= 0.55;
    heartPath(g, -h.s * 0.17 * sc, -h.s * 0.18 * sc, h.s * 0.18 * sc);
    g.fillStyle = '#fff';
    g.fill();
    g.restore();
  }
}
// 캐릭터 고르기
let SEL = 'rin';
let preT = 0;
function preloadSel() {
  clearTimeout(preT);
  preT = setTimeout(() => load(SEL), 350);
}
function showSelect() {
  HT.on = false;
  preloadSel();
  $('tools').classList.add('on');
  toOpening();
  $('open').className = '';
  $('menu').className = 'on';
  $('result').className = '';
  showSelectRoster();
  info();
}
function showSelectRoster() {
  $('roster').innerHTML = [...ROSTER, ...HIDDEN]
    .map((k) =>
      HIDDEN.includes(k) && !UNL.on
        ? `<button class="bust lock" disabled aria-label="${t('hidden')}"><b>?</b></button>`
        : `<button class="bust ${k}${BUSTS[k] ? '' : ' wait'}${k === SEL ? ' sel' : ''}" data-k="${k}"><img alt="" src="${BUSTS[k] ?? 'data:,'}"><span>${CH[k].name}</span></button>`,
    )
    .join('');
  for (const b of document.querySelectorAll('#roster [data-k]'))
    b.onclick = () => {
      audio.start();
      sfx.ui();
      SEL = b.dataset.k;
      preloadSel();
      for (const x of document.querySelectorAll('#roster .bust')) x.classList.toggle('sel', x === b);
      info();
    };
}
function info() {
  const k = SEL,
    c = CH[k],
    col = '#' + new THREE.Color(STYLE[k].c1).getHexString();
  $('pick').style.setProperty('--c', col);
  $('pick').innerHTML =
    `<div class="in">${BUSTS[k] ? `<img alt="" src="${BUSTS[k]}">` : ''}<div class="tx"><div class="nm">${c.name}</div><div class="sb">${c.sub}</div><span class="hm">${t('home', homeName(HOME[k]))}</span></div></div>`;
  $('go').onclick = () => {
    goFull();
    audio.start();
    sfx.ui();
    startLadder(k);
  };
}

// 연속 대전: 1~4번째는 랜덤, 5번째 대장 맥스, 맥스를 이기면 형 맥스 T가 복수하러 온다
// 연속 대전: 랜덤 6판(앞 4판은 지금 난이도, 5·6판은 조금씩 어렵게) → 대장 맥스 → 형 맥스 T
const SKILL = [0.45, 0.45, 0.45, 0.45, 0.51, 0.57],
  BOSS_SKILL = { max: 0.62, maxT: 0.68 };
function startLadder(me) {
  G.lad = {
    me,
    ops: [...shuffle(ROSTER.filter((k) => k !== me)).slice(0, 6), ...['max', 'maxT'].filter((k) => k !== me)],
    i: 0,
  };
  runStage();
}
const stageName = (l) =>
  l.ops[l.i] === 'max' ? t('bossStage') : l.ops[l.i] === 'maxT' ? t('revStage') : t('stage', l.i + 1);
async function runStage() {
  const l = G.lad,
    vs = l.ops[l.i];
  await startMatch(l.me, false, vs, BOSS_SKILL[vs] ?? SKILL[l.i] ?? 0.57);
  $('stg').textContent = stageName(l);
}
async function startMatch(me, auto, vs, skill) {
  $('tools').classList.remove('on');
  const rest = ROSTER.filter((k) => k !== me),
    other = vs ?? QS.get('vs') ?? rest[(Math.random() * rest.length) | 0];
  const need = [me, other, ...(other === 'maxT' || me === 'maxT' ? ['max'] : [])];
  if (need.some((k) => !baked[k])) {
    $('menu').className = '';
    $('result').className = '';
    $('open').className = '';
    $('ld').style.display = 'flex';
    await new Promise((r) => setTimeout(r, 30));
    await Promise.all(need.map(load));
    $('ld').style.display = 'none';
  }
  openingShow(false);
  for (const f of G.f) {
    charScene.remove(f.holder);
    if (f.hb) charScene.remove(f.hb);
    if (f.helper) charScene.remove(f.helper.holder);
  }
  G.f = [new Fighter(me, 0, baked[me]), new Fighter(other, 1, baked[other])];
  if (me === 'maxT' && !auto)
    G.f[0].c = {
      ...CH.maxT,
      superName: t('blueMeteor'),
      moves: { ...CH.maxT.moves, super: { anim: 'super', special: true, fn: superMaxT } },
    };
  /* 플레이어 맥스 T는 혼자 쓰는 필살기 */ P1 = auto ? null : G.f[0];
  G.ai = [
    auto ? new AI(G.f[0], 0.6) : null,
    new AI(G.f[1], +(QS.get('skill') ?? skill ?? (other === 'maxT' ? 0.6 : other === 'max' ? 0.55 : 0.45))),
  ];
  if (!G.lad || auto) $('stg').textContent = '';
  stage.setTheme(QS.get('th') ?? HOME[G.f[1].key] ?? 'rooftop');
  /* 상대의 홈 무대에서 싸운다 */ stage.U.uC1.value.set(G.f[0].S.c1);
  stage.U.uC2.value.set(G.f[1].S.c1);
  G.wins = [0, 0];
  G.round = 1;
  $('open').className = '';
  $('menu').className = '';
  $('result').className = '';
  $('hud').classList.add('on');
  $('app').classList.remove('nopad', 'res');
  resize();
  for (const k in last) delete last[k];
  startRound();
}
function showResult() {
  G.state = 'result';
  const w = G.wins[0] >= 2 ? G.f[0] : G.f[1],
    mine = P1 && w === P1,
    l = P1 && G.lad,
    vs = G.f[1].key;
  let T1,
    T2 = `${G.f[0].c.name} ${G.wins[0]} : ${G.wins[1]} ${G.f[1].c.name}`,
    next = '',
    again = t('again');
  if (!P1) {
    T1 = t('wins', w.c.name);
    again = t('replay');
  } else if (!mine) T1 = t('lose');
  else if (vs === 'max' && l && l.ops[l.i + 1] === 'maxT') {
    T1 = t('boss');
    T2 = t('bossNext');
    next = t('revenge');
  } else if (l && !l.ops[l.i + 1]) {
    return startEnding();
  } else if (l) {
    T1 = t('win');
    next = l.ops[l.i + 1] === 'max' ? t('bossGo') : t('next');
  } else T1 = t('win');
  $('app').classList.add('res');
  $('resT').textContent = T1;
  $('resS').textContent = T2;
  $('next').style.display = next ? '' : 'none';
  $('next').textContent = next;
  $('again').style.display = mine && next ? 'none' : '';
  $('again').textContent = again;
  $('again').className = 'big';
  $('toSel').textContent = t('toSel');
  $('result').className = 'on';
  if (l && mine && l.ops[l.i + 1])
    setTimeout(() => load(l.ops[l.i + 1]), 400); /* 다음 상대는 결과 화면에서 미리 받는다 */
}

// 엔딩: 내 홈 무대에서 혼자 승리 포즈, 하늘엔 불꽃놀이. 숨은 캐릭터 풀림.
const FWC = [0xff4f9a, 0xffd23a, 0x5ae8ff, 0xa88aff, 0x7aff8a, 0xffffff, 0xff7a3a];
function firework(x, y, z) {
  const c = C(FWC[(Math.random() * FWC.length) | 0]),
    c2 = C(FWC[(Math.random() * FWC.length) | 0]),
    n = 46 + ((Math.random() * 20) | 0),
    sp = rnd(3.4, 5.2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU + rnd(-0.05, 0.05),
      v = sp * rnd(0.85, 1.05);
    fx.p({
      x,
      y,
      z,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
      life: rnd(1.3, 1.8),
      k: K.glow,
      s0: rnd(0.17, 0.24),
      s1: 0.03,
      c0: c,
      c1: c2,
      drag: 1.6,
      grav: 1.4,
    });
  }
  fx.p({ x, y, z, life: 0.35, k: K.glow, s0: 1.4, s1: 0.2, c0: c, c1: c });
}
function startEnding() {
  G.state = 'ending';
  UNL.set();
  music.stop();
  const f = G.f[0],
    o = G.f[1];
  o.holder.visible = false;
  if (o.hb) o.hb.visible = false;
  if (o.helper) o.helper.holder.visible = false;
  clearProjs();
  fx.clear();
  stage.setTheme(HOME[f.key] ?? 'rooftop');
  Object.assign(f, { x: 0, y: 0, vx: 0, vy: 0, face: 1, state: 'win' });
  f.cur = null;
  f.play('win', 0.1);
  G.endT = 0;
  G.fwT = 0.3;
  $('hud').classList.remove('on');
  $('stg').textContent = '';
  $('app').classList.add('res', 'nopad');
  resize();
  $('resT').textContent = t('clear');
  $('resS').textContent = t('unlocked');
  $('next').style.display = 'none';
  $('again').style.display = '';
  $('again').className = 'big';
  $('again').textContent = t('restart');
  $('toSel').textContent = t('toSel');
  $('result').className = 'on end';
  sfx.win?.();
}
function ending(dt) {
  const f = G.f[0];
  G.endT += dt;
  f.place();
  f.po.update(dt);
  f.g.springs(dt);
  f.visual(dt);
  if (f.cur !== 'win' && G.endT > 0.5) {
    f.cur = null;
    f.play('win', 0.2);
  }
  G.fwT -= dt;
  if (G.fwT <= 0) {
    G.fwT = rnd(0.25, 0.6);
    const W = VW > VH ? 6.5 : 2.6;
    firework(rnd(-W, W), rnd(3.6, 5.6), rnd(-5, -2));
    if (Math.random() < 0.4) firework(rnd(-W, W), rnd(3.8, 5.8), rnd(-5, -2));
    sfx.pop?.();
  }
  f.bone('hips', _t);
  const sh = stage.shadows[0];
  sh.visible = true;
  stage.shadows[1].visible = false;
  sh.position.set(_t.x, 0.012, 0.05);
  sh.scale.set(1.15, 0.62, 1);
  const tf = Math.tan((cam.fov * Math.PI) / 360),
    d = VW > VH ? Math.max(9.5, 4.4 / (tf * cam.aspect)) : Math.max(8, 2.2 / (tf * cam.aspect));
  cam.position.set(0, 1.5, d);
  cam.lookAt(0, 2.3, 0);
  const U = stage.U;
  U.uT.value += dt;
  U.uCam.value = 0;
  U.uDim.value = 1;
  U.uFlash.value = 0;
  U.uP1.value.set(0, 0, 0);
  U.uP2.value.set(50, 0, 0);
}
$('next').onclick = () => {
  sfx.ui();
  G.lad.i++;
  runStage();
};
$('again').onclick = () => {
  sfx.ui();
  const l = G.lad;
  if (G.state === 'ending') return showSelect();
  if (P1 && l) return runStage();
  startMatch(G.f[0].key, !P1, G.f[1].key);
};
$('toSel').onclick = () => {
  sfx.ui();
  showSelect();
};
window.__end = () => {
  G.lad = { me: G.f[0].key, ops: ['maxT'], i: 0 };
  startEnding();
};

// 언어 바꾸기: 화면의 고정 문구와 캐릭터 이름을 한 번에 바꾼다
function applyLang() {
  applyNames(CH);
  document.documentElement.lang = LANG;
  document.title = t('doc');
  document.querySelector('#open .logo').innerHTML = t('logo');
  $('tap').textContent = t('tap');
  $('go').textContent = t('go');
  $('mute').textContent = audio.muted ? t('off') : t('on');
  $('ld').firstChild.nodeValue = t('loading');
  for (const b of document.querySelectorAll('#btns [data-b]')) b.textContent = t(b.dataset.b);
  $('lang').value = LANG;
  if ($('menu').className) {
    showSelectRoster();
    info();
  }
}
$('lang').innerHTML = Object.entries(LANGS)
  .map(([k, v]) => `<option value="${k}">${v}</option>`)
  .join('');
$('lang').onchange = (e) => {
  setLang(e.target.value);
  applyLang();
};
// 모바일은 시작할 때 전체화면으로
const touch = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window;
function goFull() {
  const d = document.documentElement;
  if (!touch || document.fullscreenElement || !d.requestFullscreen) return;
  d.requestFullscreen({ navigationUI: 'hide' }).catch(() => {});
}
$('open').onclick = () => {
  goFull();
  audio.start();
  sfx.ui();
  showSelect();
};
$('mute').onclick = () => {
  audio.start();
  audio.mute(!audio.muted);
  $('mute').textContent = audio.muted ? t('off') : t('on');
};

(async () => {
  resize();
  applyLang();
  if (QS.get('auto') || QS.get('p')) {
    try {
      for (const k of ['rin']) {
        baked[k] = await load(k);
        $('ldb').style.width = (k === 'rin' ? 50 : 100) + '%';
      }
    } catch (e) {
      $('ld').textContent = t('fail') + ': ' + e.message;
      throw e;
    }
  }
  $('ld').style.display = 'none';
  if (QS.get('auto')) await startMatch(QS.get('p') ?? 'rin', true);
  else if (QS.get('p')) await startMatch(QS.get('p'));
  else {
    toOpening();
    $('open').className = 'on';
    $('tools').classList.add('on');
    heartsStart();
  }
  window.__ready = true;
  if (!TEST) requestAnimationFrame(loop);
})();
window.__api = {
  CH,
  fx,
  sfx,
  startMatch,
  Fighter,
  OP,
  BUSTS,
  startLadder,
  showResult,
  HT,
  heartsStep,
  makeBust,
  puppet,
  load,
};
window.__T = async (ch, mv, dist, n, o = {}) => {
  if (G.f[0]?.key !== ch || G.f[1]?.key !== (o.vs ?? G.f[1]?.key) || G.state === 'menu' || G.state === 'opening')
    await startMatch(ch, true, o.vs);
  G.ai = [null, null];
  G.state = 'fight';
  G.hitstop = 0;
  G.slow = 0;
  G.freeze = null;
  fx.clear();
  clearProjs();
  const [a, b] = G.f;
  a.reset(-dist / 2, 1);
  b.reset(dist / 2, -1);
  a.meter = 100;
  if (o.guard) b.inp.r = 1;
  if (o.y) {
    a.y = o.y;
    a.state = 'jump';
    a.vy = 2;
  }
  if (o.hp) b.hp = o.hp;
  G.cam.x = 0;
  a.startMove(mv);
  for (let i = 0; i < 30; i++) camera(0.05);
  window.__step(n);
};
