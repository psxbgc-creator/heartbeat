// 이펙트 전부(그림 파일 없이 셰이더와 계산으로만). 알갱이, 큰 판(충격파·초승달·섬광·불덩이…), 번개, 궤적 띠.
import * as THREE from 'three';
const BL = {
  blending: THREE.CustomBlending,
  blendEquation: THREE.AddEquation,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  depthWrite: false,
  depthTest: false,
  transparent: true,
};
const NOISE = `float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x), mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x), f.y); }
float fbm(vec2 p){ return n2(p)*.55 + n2(p*2.1+3.7)*.3 + n2(p*4.3+9.1)*.15; }`;
const C = (h) => new THREE.Color(h),
  rnd = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)),
  TAU = Math.PI * 2;
export const K = {
  glow: 0,
  streak: 1,
  star: 2,
  flame: 3,
  ring: 4,
  petal: 5,
  smoke: 6,
  heart: 7,
  square: 8,
  diamond: 9,
  paw: 10,
  bubble: 11,
  rock: 12,
  drop: 13,
};
export const Q = {
  ring: 0,
  crescent: 1,
  flash: 2,
  beam: 3,
  fire: 4,
  lines: 5,
  hex: 6,
  slash: 8,
  disc: 9,
  circle: 10,
  heart: 11,
  star5: 12,
  paw: 13,
  crack: 14,
  burst: 15,
  bubble: 16,
};

export class Fx {
  constructor(scene) {
    this.scene = scene;
    this.time = 0;
    this.oy = 0; // 스매쉬판: 발판 높이만큼 위에 그린다(대전판은 늘 0)
    // ── 알갱이 ──
    const N = (this.N = 1200),
      pg = new THREE.PlaneGeometry(1, 1),
      g = new THREE.InstancedBufferGeometry();
    g.index = pg.index;
    g.setAttribute('position', pg.attributes.position);
    g.setAttribute('uv', pg.attributes.uv);
    this.aPos = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    this.aPar = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    this.aCol = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4);
    this.aMis = new THREE.InstancedBufferAttribute(new Float32Array(N * 2), 2);
    for (const [n, a] of [
      ['iPos', this.aPos],
      ['iPar', this.aPar],
      ['iCol', this.aCol],
      ['iMis', this.aMis],
    ]) {
      a.setUsage(THREE.DynamicDrawUsage);
      g.setAttribute(n, a);
    }
    this.pu = { uT: { value: 0 } };
    this.pm = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        ...BL,
        uniforms: this.pu,
        vertexShader: `attribute vec3 iPos; attribute vec4 iPar; attribute vec4 iCol; attribute vec2 iMis; varying vec2 vUv; varying vec3 vCol; varying float vK, vA, vSeed;
      void main(){ vUv = uv - .5; float c = cos(iPar.y), s = sin(iPar.y); vec2 p = position.xy * vec2(iPar.x * iCol.w, iPar.x); p = vec2(c*p.x - s*p.y, s*p.x + c*p.y);
        vec4 mv = viewMatrix * vec4(iPos, 1.); mv.xy += p; gl_Position = projectionMatrix * mv; vCol = iCol.rgb; vK = iPar.w; vA = iPar.z; vSeed = iMis.x; }`,
        fragmentShader: `uniform float uT; varying vec2 vUv; varying vec3 vCol; varying float vK, vA, vSeed; ${NOISE}
      void main(){ vec2 u = vUv * 2.; float r = length(u), a = 0., add = 1., core = 0.; int k = int(vK + .5);
        if (k == 0) { a = exp(-r*r*4.5); core = a*a; }
        else if (k == 1) { a = pow(max(0., 1. - abs(u.y)), 3.) * pow(max(0., 1. - abs(u.x)), 1.2); core = a; }
        else if (k == 2) { float d = abs(u.x) * abs(u.y); a = clamp(.035/(d + .02) - .3, 0., 1.) * max(0., 1. - r) + exp(-r*r*14.) * .9; core = a; }
        else if (k == 3) { float n = n2(u*2.2 + vec2(vSeed*17., -uT*2.6 + vSeed*9.)); a = smoothstep(1., .2, r + (n - .5) * .95); a *= a; core = a*a*.6; }
        else if (k == 4) { a = smoothstep(.14, 0., abs(r - .8)) * step(r, 1.); }
        else if (k == 5) { a = step(abs(u.x)*.7 + abs(u.y)*1.7, .8); add = 0.; }
        else if (k == 7) { vec2 h = u * 1.25; h.y = h.y * 1.1 + .2; float d = h.x*h.x + pow(h.y - .78 * sqrt(abs(h.x)), 2.); a = smoothstep(1., .82, d); core = smoothstep(.5, 0., d) * .6; }
        else if (k == 8) { a = step(max(abs(u.x), abs(u.y)), .92) * (.55 + .45 * step(.5, fract(u.y * 3. + vSeed * 7.))); }
        else if (k == 9) { float d = abs(u.x) * 1.7 + abs(u.y); a = smoothstep(.98, .9, d); core = smoothstep(.7, 0., d) * .8 + step(u.x * .6 + u.y, 0.) * .15; }
        else if (k == 10) { vec2 p = u * 1.1; float m = smoothstep(.36, .3, length((p - vec2(0., -.25)) * vec2(1., 1.25))); for (int i = 0; i < 4; i++) { float an = -.95 + float(i) * .633; m = max(m, smoothstep(.17, .12, length(p - vec2(sin(an), cos(an)) * .62 + vec2(0., .02)))); } a = m; core = m * .3; }
        else if (k == 11) { float rim = smoothstep(.75, .95, r) * step(r, 1.); vec3 iri = .5 + .5 * cos(6.2832 * (atan(u.y, u.x) / 6.2832 + vec3(0., .33, .67) + vSeed)); a = rim * .9 + smoothstep(.18, .0, length(u - vec2(-.35, .35))) * .9 + .08 * step(r, 1.); gl_FragColor = vec4(mix(vCol, iri, .55) * a * vA, a * vA * .25); return; }
        else if (k == 12) { float an = atan(u.y, u.x), rr = .72 + .22 * sin(an * 3. + vSeed * 20.) + .12 * sin(an * 5. + vSeed * 7.); float m = step(r, rr); a = m; add = 0.; float lit = .65 + .35 * dot(normalize(u + 1e-4), vec2(-.6, .8)); gl_FragColor = vec4(vCol * lit * m * vA, m * vA); return; }
        else if (k == 13) { vec2 p = u; float d = length(vec2(p.x, max(p.y + .2, 0.) * .55 + min(p.y + .2, 0.))) ; a = smoothstep(.62, .5, d) * smoothstep(1., .5, p.y + .2 - abs(p.x) * 1.2 + .8); core = smoothstep(.3, .0, length(p - vec2(-.15, -.2))) * .8; }
        else { float n = n2(u*1.7 + vSeed*31.); a = smoothstep(1., .15, r + (n - .5) * .7) * .75; add = 0.; }
        a *= vA; vec3 col = mix(vCol, vec3(1.), clamp(core, 0., 1.) * .75); gl_FragColor = vec4(col * a, a * (1. - add)); }`,
      }),
    );
    this.pm.frustumCulled = false;
    this.pm.renderOrder = 5;
    scene.add(this.pm);
    this.ps = [];
    this.free = [];
    for (let i = 0; i < N; i++) this.free.push({});
    // ── 큰 판 ──
    this.qs = [];
    const qg = new THREE.PlaneGeometry(1, 1);
    for (let i = 0; i < 56; i++) {
      const u = {
        uT: { value: 0 },
        uK: { value: 0 },
        uSeed: { value: 0 },
        uA: { value: 1 },
        uTime: this.pu.uT,
        uC1: { value: C(0xffffff) },
        uC2: { value: C(0xffffff) },
      };
      const m = new THREE.Mesh(
        qg,
        new THREE.ShaderMaterial({
          ...BL,
          side: THREE.DoubleSide,
          uniforms: u,
          vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
          fragmentShader: `uniform float uT, uK, uSeed, uA, uTime; uniform vec3 uC1, uC2; varying vec2 vUv; ${NOISE}
        void main(){ vec2 u = (vUv - .5) * 2.; float r = length(u), th = atan(u.y, u.x), a = 0., t = uT, add = 1.; vec3 col = uC1; int k = int(uK + .5);
          if (k == 0) { float R = mix(.2, .92, 1. - pow(1. - t, 3.)), w = mix(.2, .03, t); float d = abs(r - R); a = smoothstep(w, 0., d) * (1. - t); col = mix(uC2, uC1, smoothstep(0., w * .7, d)); }
          else if (k == 1) { float d1 = r - .92, d2 = length(u - vec2(.34, 0.)) - .86; float m = smoothstep(.03, -.03, d1) * smoothstep(-.02, .05, d2); float sw = smoothstep(0., .25, t * 4. - (u.y * .5 + .5) * 1.2 + .25);
            a = m * sw * pow(1. - t, 1.4) * step(u.x, .35); col = mix(uC2, uC1, smoothstep(0., .22, d2)); col = mix(col, vec3(1.), smoothstep(.05, 0., d2) * .8); }
          else if (k == 2) { float d = abs(u.x) * abs(u.y), ray = pow(abs(cos(th * 4. + uSeed * 6.)), 30.) + pow(abs(cos(th * 7. + uSeed * 3.)), 60.) * .6; float grow = 1. - pow(1. - t, 4.);
            a = (clamp(.05/(d + .012) - .4, 0., 2.) * max(0., 1. - r) + ray * smoothstep(grow, 0., r) * 1.2 + exp(-r*r*10.) * 1.6) * pow(1. - t, 2.); col = mix(uC1, uC2, clamp(a * .6, 0., 1.)); }
          else if (k == 3) { float w = mix(.55, .1, t), x = u.x + (n2(vec2(u.y * 5., uTime * 34. + uSeed)) - .5) * .3; a = (smoothstep(w, 0., abs(x)) + smoothstep(w * .35, 0., abs(x)) * 1.5) * (1. - t) * smoothstep(1., .85, abs(u.y)); col = mix(uC1, uC2, smoothstep(w * .6, 0., abs(x))); }
          else if (k == 4) { float n = fbm(u * 2.4 + vec2(uSeed * 7., -uTime * 1.6)), R = mix(.28, .96, 1. - pow(1. - t, 3.)); float m = smoothstep(R, R - .4, r + (n - .5) * .55); a = m * (1. - t * t);
            float q = clamp(r / R + (n - .5) * .7 + t * .9, 0., 1.5); col = mix(vec3(1., .98, .85), uC2, smoothstep(.15, .5, q)); col = mix(col, uC1, smoothstep(.45, .85, q)); col = mix(col, uC1 * .25, smoothstep(.85, 1.3, q)); }
          else if (k == 5) { float id = floor((th + 3.1416) * 28. / 6.2832), hh = h1(vec2(id, floor(uTime * 24.))); a = step(.72, hh) * smoothstep(.25 + hh * .3, 1., r) * .55 * uA * smoothstep(1.42, 1., r); }
          else if (k == 6) { vec2 p = abs(u); float hx = max(p.x * .866 + p.y * .5, p.y), R = mix(.45, .9, 1. - pow(1. - t, 3.)); a = (smoothstep(.07, 0., abs(hx - R)) * 1.3 + smoothstep(R, R - .5, hx) * .22 + smoothstep(.04, 0., abs(hx - R * .62)) * .5) * pow(1. - t, 1.5); col = mix(uC1, uC2, smoothstep(.05, 0., abs(hx - R))); }
          else if (k == 8) { float rev = step(u.x, mix(-1., 1.6, min(1., t * 5.))); a = pow(max(0., 1. - abs(u.y)), 5.) * smoothstep(1., .1, abs(u.x)) * rev * pow(1. - t, 1.2) * 1.6; col = mix(uC1, uC2, pow(max(0., 1. - abs(u.y)), 14.)); }
          else if (k == 10) { float rot = uTime * .8 + uSeed, ring = smoothstep(.02, 0., abs(r - .94)) + smoothstep(.012, 0., abs(r - .8)) + smoothstep(.012, 0., abs(r - .42)); float tri = 0.; for (int i = 0; i < 2; i++) { float aa = mod(th + rot + float(i) * 1.0472, 2.0944) - 1.0472, rt = .8 * .5 / cos(aa); tri += smoothstep(.016, 0., abs(r - rt)); }
            float tick = step(.5, fract((th - rot * 1.7) * 24. / 6.2832)) * smoothstep(.03, 0., abs(r - .87)); a = (ring + tri + tick + smoothstep(.95, .2, r) * .12) * smoothstep(0., .12, t) * (1. - smoothstep(.82, 1., t)) * step(r, 1.); col = mix(uC1, uC2, ring); }
          else if (k == 11) { vec2 h = u * 1.2; h.y = h.y * 1.1 + .22; float d = h.x*h.x + pow(h.y - .78 * sqrt(abs(h.x)), 2.); float pulse = 1. + .06 * sin(uTime * 22.); d /= pulse; a = (smoothstep(1., .9, d) * .55 + smoothstep(.1, 0., abs(d - .92)) * 1.4) * smoothstep(0., .15, t) * (1. - smoothstep(.85, 1., t)); col = mix(uC1, uC2, smoothstep(.12, 0., abs(d - .92))); }
          else if (k == 12) { float rr = mix(.4, 1., pow(abs(cos(th * 2.5 + 1.5708)), 1.5)), d = r / rr; a = (smoothstep(.95, .8, d) + exp(-r * r * 6.) * .8) * (1. - t * t); col = mix(uC1, uC2, smoothstep(.9, .2, d)); col = mix(col, vec3(1.), smoothstep(.45, 0., d) * .7); }
          else if (k == 13) { vec2 p = u * 1.05; float m = smoothstep(.42, .38, length((p - vec2(0., -.28)) * vec2(1., 1.2))); for (int i = 0; i < 4; i++) { float an = -.95 + float(i) * .633; m = max(m, smoothstep(.2, .16, length(p - vec2(sin(an), cos(an)) * .64 + vec2(0., .04)))); }
            float edge = m - smoothstep(.36, .3, length((p - vec2(0., -.28)) * vec2(1., 1.2))); a = m * (.8 + .2 * sin(uTime * 30.)) * smoothstep(0., .08, t) * (1. - smoothstep(.75, 1., t)); col = mix(uC1, uC2, smoothstep(.0, .6, 1. - r)); }
          else if (k == 14) { float an = atan(u.y, u.x), id = floor((an + 3.1416) / 6.2832 * 9.), wob = (h1(vec2(id, uSeed)) - .5) * .5, ca = (id + .5 + wob) / 9. * 6.2832 - 3.1416, d = abs(sin(an - ca)) * r;
            float jag = .012 + .01 * n2(vec2(r * 18., id + uSeed)), grow = smoothstep(0., .25, t) * (.4 + .6 * h1(vec2(id, 3.))); a = (smoothstep(jag, 0., d - (n2(vec2(r * 9., id)) - .5) * .04) * step(r, grow) + smoothstep(.25, .0, r) * .8) * (1. - smoothstep(.6, 1., t)); col = mix(uC1, uC2, smoothstep(.3, 0., r)); add = 0.; gl_FragColor = vec4(col * a * uA, a * uA * .7); return; }
          else if (k == 15) { float an = atan(u.y, u.x), sp = .62 + .38 * step(.5, fract(an / 6.2832 * 12. + uSeed)) , rr = sp * mix(.6, 1., smoothstep(0., .3, t)); float m = smoothstep(rr, rr - .04, r); float inner = smoothstep(rr * .72, rr * .68, r); a = m * (1. - smoothstep(.55, 1., t)); col = mix(uC1, uC2, inner); }
          else if (k == 16) { float rim = smoothstep(.78, .96, r) * step(r, 1.); vec3 iri = .5 + .5 * cos(6.2832 * (th / 6.2832 + vec3(0., .33, .67) + uTime * .3)); a = (rim + smoothstep(.22, 0., length(u - vec2(-.38, .38))) + .1 * step(r, 1.)) * uA; col = mix(uC1, iri, .6); add = .7; }
          else { a = smoothstep(1., .0, r) * uA * (1. - t); }
          a *= uA; gl_FragColor = vec4(col * a, a * (1. - add)); }`,
        }),
      );
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 4;
      scene.add(m);
      this.qs.push({ m, u, on: false });
    }
    // ── 번개 ──
    this.bolts = [];
    for (let i = 0; i < 14; i++) {
      const n = 18,
        geo = new THREE.BufferGeometry(),
        pos = new Float32Array(n * 2 * 3),
        sd = new Float32Array(n * 2),
        ix = [];
      for (let j = 0; j < n; j++) {
        sd[j * 2] = -1;
        sd[j * 2 + 1] = 1;
        if (j < n - 1) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
      }
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('sd', new THREE.BufferAttribute(sd, 1));
      geo.setIndex(ix);
      const u = { uA: { value: 1 }, uC: { value: C(0x66e0ff) } },
        m = new THREE.Mesh(
          geo,
          new THREE.ShaderMaterial({
            ...BL,
            side: THREE.DoubleSide,
            uniforms: u,
            vertexShader: `attribute float sd; varying float vS; void main(){ vS = sd; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
            fragmentShader: `uniform float uA; uniform vec3 uC; varying float vS; void main(){ float a = pow(1. - abs(vS), 1.6); vec3 c = mix(uC, vec3(1.), smoothstep(.35, .9, a)); gl_FragColor = vec4(c * a * uA * 1.5, 0.); }`,
          }),
        );
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 6;
      scene.add(m);
      this.bolts.push({ m, u, n, on: false });
    }
    // ── 궤적 띠 ──
    this.trails = [];
    for (let i = 0; i < 6; i++) {
      const n = 30,
        geo = new THREE.BufferGeometry(),
        pos = new Float32Array(n * 2 * 3),
        uv = new Float32Array(n * 2 * 2),
        ix = [];
      for (let j = 0; j < n - 1; j++) ix.push(j * 2, j * 2 + 1, j * 2 + 2, j * 2 + 1, j * 2 + 3, j * 2 + 2);
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
      geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2).setUsage(THREE.DynamicDrawUsage));
      geo.setIndex(ix);
      const u = {
          uC1: { value: C(0xffffff) },
          uC2: { value: C(0xffffff) },
          uFire: { value: 0 },
          uSym: { value: 0 },
          uTime: this.pu.uT,
        },
        m = new THREE.Mesh(
          geo,
          new THREE.ShaderMaterial({
            ...BL,
            side: THREE.DoubleSide,
            uniforms: u,
            vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
            fragmentShader: `uniform vec3 uC1, uC2; uniform float uFire, uTime, uSym; varying vec2 vUv; ${NOISE}
        void main(){ float age = clamp(vUv.x, 0., 1.), v = mix(vUv.y, 1. - abs(vUv.y * 2. - 1.), uSym), e = smoothstep(1.02, .9, v) * pow(v, mix(1.25, .7, uFire)) * 1.3; float n = mix(1., fbm(vec2(vUv.x * 5. - uTime * 3., v * 3.)) * 1.7, uFire);
          float a = pow(1. - age, 1.5) * e * n; a *= smoothstep(1., .82, age); float edge = pow(v, mix(3., 1.2, uFire)); vec3 c = mix(uC1, uC2, clamp(edge * (1. - age * .8), 0., 1.)); c = mix(c, vec3(1.), pow(edge, 4.) * (1. - age) * .8);
          gl_FragColor = vec4(c * a * 1.25, 0.); }`,
          }),
        );
      m.visible = false;
      m.frustumCulled = false;
      m.renderOrder = 3;
      scene.add(m);
      this.trails.push({ m, u, n, s: [], on: false, life: 0.2 });
    }
  }
  // 알갱이 하나
  p(o) {
    const q = this.free.pop();
    if (!q) return;
    q.x = o.x;
    q.y = o.y + this.oy;
    q.fl = 0.03 + this.oy;
    q.z = o.z ?? 0.3;
    q.vx = o.vx ?? 0;
    q.vy = o.vy ?? 0;
    q.vz = o.vz ?? 0;
    q.life = 0;
    q.max = o.life ?? 0.4;
    q.s0 = o.s0 ?? 0.1;
    q.s1 = o.s1 ?? q.s0;
    q.c0 = o.c0 ?? WHITE;
    q.c1 = o.c1 ?? q.c0;
    q.k = o.k ?? 0;
    q.drag = o.drag ?? 0;
    q.grav = o.grav ?? 0;
    q.rot = o.rot ?? 0;
    q.spin = o.spin ?? 0;
    q.st = o.st ?? 1;
    q.a = o.a ?? 1;
    q.seed = Math.random();
    q.fade = o.fade ?? 1.5;
    q.fin = o.fin ?? 0;
    q.floor = o.floor ?? false;
    this.ps.push(q);
  }
  // 큰 판 하나
  q(o) {
    const s = this.qs.find((s) => !s.on);
    if (!s) return null;
    s.on = true;
    s.t = -(o.delay ?? 0);
    s.life = o.life ?? 0.3;
    s.o = o;
    s.u.uK.value = o.k;
    s.u.uSeed.value = Math.random() * 10;
    s.u.uC1.value.set(o.c1 ?? 0xffffff);
    s.u.uC2.value.set(o.c2 ?? 0xffffff);
    s.u.uA.value = o.a ?? 1;
    s.u.uT.value = 0;
    s.m.position.set(o.x, o.y + this.oy, o.z ?? 0.35);
    s.rz = o.rot ?? 0;
    s.m.rotation.set(o.flat ? -Math.PI / 2 : 0, 0, s.rz);
    s.m.scale.set(o.sx, o.sy ?? o.sx, 1);
    s.m.visible = s.t >= 0;
    s.m.renderOrder = o.order ?? 4;
    return s;
  }
  bolt(x0, y0, x1, y1, o = {}) {
    const b = this.bolts.find((b) => !b.on);
    if (!b) return;
    b.on = true;
    b.t = 0;
    b.life = o.life ?? 0.18;
    b.a = [x0, y0 + this.oy, x1, y1 + this.oy];
    b.w = o.w ?? 0.07;
    b.jit = o.jit ?? 0.22;
    b.z = o.z ?? 0.4;
    b.next = 0;
    b.u.uC.value.set(o.c ?? 0x66e0ff);
    b.m.visible = true;
  }
  // 궤적 띠: 매 틱 add(끝점, 뿌리점, 축)로 점을 넣는다
  trail(o) {
    const t = this.trails.find((t) => !t.on && !t.s.length) ?? this.trails[0];
    t.on = true;
    t.s.length = 0;
    t.life = o.life ?? 0.2;
    t.u.uC1.value.set(o.c1);
    t.u.uC2.value.set(o.c2);
    t.u.uFire.value = o.fire ?? 0;
    t.u.uSym.value = o.sym ?? 0;
    t.m.visible = true;
    t.prev = null;
    return t;
  }
  trailAdd(t, a, b, piv) {
    if (!t) return;
    const S = t.s,
      pr = t.prev;
    if (pr && piv) {
      // 한 틱에 크게 휘두르면 축을 중심으로 호를 따라 사이 점을 채운다(직선으로 잘리지 않게)
      const a0 = Math.atan2(pr.ay - piv.y, pr.ax - piv.x),
        a1 = Math.atan2(a.y - piv.y, a.x - piv.x);
      let d = a1 - a0;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      const m = Math.min(10, Math.floor(Math.abs(d) / 0.16));
      const r0 = Math.hypot(pr.ax - piv.x, pr.ay - piv.y),
        r1 = Math.hypot(a.x - piv.x, a.y - piv.y),
        b0 = Math.hypot(pr.bx - piv.x, pr.by - piv.y),
        b1 = Math.hypot(b.x - piv.x, b.y - piv.y),
        ba0 = Math.atan2(pr.by - piv.y, pr.bx - piv.x);
      let bd = Math.atan2(b.y - piv.y, b.x - piv.x) - ba0;
      while (bd > Math.PI) bd -= TAU;
      while (bd < -Math.PI) bd += TAU;
      for (let k = 1; k <= m; k++) {
        const u = k / (m + 1),
          an = a0 + d * u,
          ra = r0 + (r1 - r0) * u,
          bn = ba0 + bd * u,
          rb = b0 + (b1 - b0) * u;
        S.unshift({
          ax: piv.x + Math.cos(an) * ra,
          ay: piv.y + Math.sin(an) * ra,
          az: pr.az + (a.z - pr.az) * u,
          bx: piv.x + Math.cos(bn) * rb,
          by: piv.y + Math.sin(bn) * rb,
          bz: pr.bz + (b.z - pr.bz) * u,
          age: (1 - u) * 0.016,
        });
      }
    }
    const s = { ax: a.x, ay: a.y, az: a.z, bx: b.x, by: b.y, bz: b.z, age: 0 };
    S.unshift(s);
    t.prev = s;
    if (S.length > t.n) S.length = t.n;
  }
  trailEnd(t) {
    if (t) t.on = false;
  }
  update(dt) {
    this.time += dt;
    this.pu.uT.value = this.time;
    // 알갱이
    const P = this.ps,
      ap = this.aPos.array,
      ar = this.aPar.array,
      ac = this.aCol.array,
      am = this.aMis.array;
    let n = 0;
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      q.life += dt;
      if (q.life >= q.max) {
        this.free.push(q);
        P[i] = P[P.length - 1];
        P.pop();
        i--;
        continue;
      }
      const u = q.life / q.max,
        dr = Math.exp(-q.drag * dt);
      q.vx *= dr;
      q.vy *= dr;
      q.vz *= dr;
      q.vy -= q.grav * dt;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.floor && q.y < q.fl) {
        q.y = q.fl;
        q.vy *= -0.35;
        q.vx *= 0.6;
      }
      q.rot += q.spin * dt;
      let rot = q.rot,
        st = q.st;
      if (q.k === 1) {
        rot = Math.atan2(q.vy, q.vx);
        st = q.st * (1 + Math.hypot(q.vx, q.vy) * 0.22);
      }
      const fo = Math.pow(1 - u, q.fade) * (q.fin ? Math.min(1, u / q.fin) : 1);
      ap[n * 3] = q.x;
      ap[n * 3 + 1] = q.y;
      ap[n * 3 + 2] = q.z;
      ar[n * 4] = q.s0 + (q.s1 - q.s0) * u;
      ar[n * 4 + 1] = rot;
      ar[n * 4 + 2] = q.a * fo;
      ar[n * 4 + 3] = q.k;
      ac[n * 4] = q.c0.r + (q.c1.r - q.c0.r) * u;
      ac[n * 4 + 1] = q.c0.g + (q.c1.g - q.c0.g) * u;
      ac[n * 4 + 2] = q.c0.b + (q.c1.b - q.c0.b) * u;
      ac[n * 4 + 3] = st;
      am[n * 2] = q.seed;
      n++;
    }
    this.pm.geometry.instanceCount = n;
    this.aPos.needsUpdate = this.aPar.needsUpdate = this.aCol.needsUpdate = this.aMis.needsUpdate = true;
    // 큰 판
    for (const s of this.qs)
      if (s.on) {
        s.t += dt;
        if (s.t < 0) continue;
        const o = s.o,
          u = s.t / s.life;
        if (u >= 1 && !o.hold) {
          s.on = false;
          s.m.visible = false;
          continue;
        }
        s.m.visible = true;
        const uu = o.hold ? (o.holdT ?? 0.3) : u;
        s.u.uT.value = uu;
        const e = 1 - Math.pow(1 - Math.min(1, uu), 3);
        if (o.sx1 !== undefined)
          s.m.scale.set(o.sx + (o.sx1 - o.sx) * e, (o.sy ?? o.sx) + ((o.sy1 ?? o.sx1) - (o.sy ?? o.sx)) * e, 1);
        if (o.spin) {
          s.rz += o.spin * dt;
          if (o.flat) s.m.rotation.z = s.rz;
        }
        if (o.vx) s.m.position.x += o.vx * dt;
        if (o.vy) s.m.position.y += o.vy * dt;
      }
    // 번개(짧은 간격으로 모양을 다시 꺾는다)
    for (const b of this.bolts)
      if (b.on) {
        b.t += dt;
        if (b.t >= b.life) {
          b.on = false;
          b.m.visible = false;
          continue;
        }
        b.u.uA.value = Math.pow(1 - b.t / b.life, 0.6) * (0.7 + 0.3 * Math.random());
        b.next -= dt;
        if (b.next > 0) continue;
        b.next = 0.04;
        const [x0, y0, x1, y1] = b.a,
          n2 = b.n,
          pos = b.m.geometry.attributes.position.array,
          dx = x1 - x0,
          dy = y1 - y0,
          L = Math.hypot(dx, dy) || 1,
          nx = -dy / L,
          ny = dx / L;
        let off = 0;
        for (let j = 0; j < n2; j++) {
          const u = j / (n2 - 1),
            env = Math.sin(u * Math.PI);
          off = off * 0.55 + (Math.random() - 0.5) * b.jit * L * 0.5;
          const o2 = off * env,
            cx = x0 + dx * u + nx * o2,
            cy = y0 + dy * u + ny * o2,
            w = b.w * (0.45 + 0.55 * env);
          pos[j * 6] = cx - nx * w;
          pos[j * 6 + 1] = cy - ny * w;
          pos[j * 6 + 2] = b.z;
          pos[j * 6 + 3] = cx + nx * w;
          pos[j * 6 + 4] = cy + ny * w;
          pos[j * 6 + 5] = b.z;
        }
        b.m.geometry.attributes.position.needsUpdate = true;
      }
    // 궤적 띠
    for (const t of this.trails) {
      const S = t.s;
      if (!S.length) {
        if (!t.on) t.m.visible = false;
        continue;
      }
      for (const s of S) s.age += dt;
      while (S.length && S[S.length - 1].age > t.life) S.pop();
      const pos = t.m.geometry.attributes.position.array,
        uv = t.m.geometry.attributes.uv.array,
        L = S.length;
      for (let j = 0; j < t.n; j++) {
        const s = S[Math.min(j, L - 1)];
        if (!s) break;
        pos[j * 6] = s.ax;
        pos[j * 6 + 1] = s.ay;
        pos[j * 6 + 2] = s.az;
        pos[j * 6 + 3] = s.bx;
        pos[j * 6 + 4] = s.by;
        pos[j * 6 + 5] = s.bz;
        const a = j < L ? s.age / t.life : 1;
        uv[j * 4] = a;
        uv[j * 4 + 1] = 1;
        uv[j * 4 + 2] = a;
        uv[j * 4 + 3] = 0;
      }
      t.m.geometry.attributes.position.needsUpdate = true;
      t.m.geometry.attributes.uv.needsUpdate = true;
      t.m.visible = L > 1;
    }
  }
  // 큰 판은 늘 카메라를 마주 보게(카메라가 돌아도 납작해 보이지 않게)
  face(cam) {
    for (const s of this.qs)
      if (s.on && !s.o.flat) {
        s.m.quaternion.copy(cam.quaternion);
        s.m.rotateZ(s.rz);
      }
  }
  clear() {
    for (const q of this.ps) this.free.push(q);
    this.ps.length = 0;
    for (const s of this.qs) {
      s.on = false;
      s.m.visible = false;
    }
    for (const b of this.bolts) {
      b.on = false;
      b.m.visible = false;
    }
    for (const t of this.trails) {
      t.on = false;
      t.s.length = 0;
      t.m.visible = false;
    }
  }

  // ───── 묶음 효과 ─────
  burst(x, y, n, o) {
    for (let i = 0; i < n; i++) {
      const an = (o.dir ?? 0) + rnd(-(o.spread ?? Math.PI), o.spread ?? Math.PI),
        sp = rnd(o.v0, o.v1);
      this.p({
        ...o,
        x: x + rnd(-1, 1) * (o.jx ?? 0),
        y: y + rnd(-1, 1) * (o.jy ?? 0),
        vx: Math.cos(an) * sp,
        vy: Math.sin(an) * sp + (o.up ?? 0),
        life: rnd(o.l0, o.l1),
        s0: rnd(o.sa ?? o.s0, o.sb ?? o.s0),
        s1: o.s1 ?? 0,
      });
    }
  }
  dust(x, n = 6, dir = 0, pw = 1) {
    for (let i = 0; i < n; i++)
      this.p({
        x: x + rnd(-0.15, 0.15),
        y: 0.06,
        z: rnd(-0.2, 0.4),
        vx: dir * rnd(0.5, 2) * pw + rnd(-0.8, 0.8),
        vy: rnd(0.2, 0.9) * pw,
        life: rnd(0.35, 0.7),
        s0: 0.14,
        s1: rnd(0.4, 0.7) * pw,
        c0: DUST,
        c1: DUST,
        k: K.smoke,
        drag: 2.5,
        a: 0.5,
        fade: 1.2,
      });
  }
  // 맞음: 겹친 자리에서 섬광 + 충격파 + 불꽃 줄기(여러 요소를 겹쳐 금방 사라지게)
  hit(x, y, dir, S, lv) {
    const p = [0.75, 1, 1.4, 1.9][lv],
      an = dir > 0 ? 0 : Math.PI;
    this.q({
      k: Q.flash,
      x,
      y,
      sx: 0.5 * p,
      sx1: 1.5 * p,
      life: 0.16 + lv * 0.03,
      c1: S.c1,
      c2: 0xffffff,
      rot: rnd(TAU),
    });
    this.q({ k: Q.ring, x, y, sx: 0.5 * p, sx1: 1.9 * p, life: 0.24 + lv * 0.04, c1: S.c1, c2: S.c2 });
    this.burst(x, y, 6 + lv * 5, {
      dir: an,
      spread: 1.15,
      v0: 4,
      v1: 11 + lv * 3,
      l0: 0.14,
      l1: 0.3 + lv * 0.05,
      k: K.streak,
      s0: 0.05 * p,
      s1: 0.012,
      st: 3.2,
      c0: S.k2,
      c1: S.k1,
      drag: 4.5,
      grav: 3,
    });
    this.burst(x, y, 4 + lv * 2, {
      v0: 1,
      v1: 4,
      l0: 0.15,
      l1: 0.3,
      k: K.star,
      sa: 0.1,
      sb: 0.26 * p,
      s1: 0,
      c0: S.k2,
      c1: S.k1,
      drag: 5,
    });
    if (S.id === 'rin') {
      if (lv >= 1)
        this.q({
          k: Q.crescent,
          x: x - dir * 0.1,
          y,
          sx: 0.5 * p,
          sx1: 1.35 * p,
          life: 0.22,
          c1: S.c1,
          c2: S.c2,
          rot: (dir > 0 ? Math.PI : 0) + rnd(-0.7, 0.7),
        });
      if (lv >= 2)
        for (let i = 0; i < 3 + lv; i++) {
          const a = rnd(TAU),
            r = rnd(0.5, 1.1) * p;
          this.bolt(x, y, x + Math.cos(a) * r, y + Math.sin(a) * r, {
            life: rnd(0.1, 0.2),
            w: 0.03 * p,
            c: S.c1,
            jit: 0.5,
          });
        }
    } else if (S.id === 'maya') {
      this.burst(x, y, 3 + lv * 3, {
        dir: an,
        spread: 1.5,
        v0: 0.6,
        v1: 3 + lv,
        l0: 0.25,
        l1: 0.5,
        k: K.flame,
        sa: 0.2 * p,
        sb: 0.42 * p,
        s1: 0.1,
        c0: S.k2,
        c1: S.k3,
        drag: 3,
        grav: -2.2,
      });
      this.burst(x, y, 4 + lv * 4, {
        dir: an,
        spread: 1.6,
        v0: 2,
        v1: 7,
        l0: 0.4,
        l1: 0.9,
        k: K.glow,
        sa: 0.03,
        sb: 0.07,
        s1: 0.01,
        c0: S.k2,
        c1: S.k1,
        drag: 2,
        grav: 7,
        floor: true,
      });
      if (lv >= 2) {
        this.q({ k: Q.fire, x, y, sx: 0.5 * p, sx1: 1.5 * p, life: 0.32, c1: S.c1, c2: S.c2 });
        this.burst(x, y + 0.2, 3, {
          v0: 0.3,
          v1: 1,
          l0: 0.6,
          l1: 0.9,
          k: K.smoke,
          sa: 0.3,
          sb: 0.5,
          s1: 0.8,
          c0: SMOKE,
          c1: SMOKE,
          drag: 1.5,
          grav: -1.4,
          a: 0.22,
          fin: 0.55,
        });
      }
    } else if (S.id === 'aria') {
      this.burst(x, y, 4 + lv * 3, {
        v0: 1.5,
        v1: 6 + lv,
        l0: 0.3,
        l1: 0.6,
        k: K.diamond,
        sa: 0.07,
        sb: 0.16 * p,
        s1: 0.02,
        c0: S.k2,
        c1: S.k1,
        drag: 3,
        grav: 4,
        spin: 6,
        rot: 1,
      });
      this.burst(x, y, 4 + lv * 2, {
        v0: 0.5,
        v1: 3,
        l0: 0.3,
        l1: 0.6,
        k: K.star,
        sa: 0.16,
        sb: 0.34 * p,
        s1: 0,
        c0: S.k2,
        c1: S.k3,
        drag: 4,
        grav: -1.5,
      });
      if (lv >= 1)
        this.q({ k: Q.star5, x, y, sx: 0.4 * p, sx1: 1.5 * p, life: 0.26, c1: S.c1, c2: S.c2, rot: rnd(TAU), spin: 3 });
    } else if (S.id === 'max') {
      this.q({
        k: Q.burst,
        x,
        y,
        sx: 0.5 * p,
        sx1: 1.7 * p,
        life: 0.2 + lv * 0.03,
        c1: S.c1,
        c2: 0xffffff,
        rot: rnd(TAU),
      });
      this.burst(x, y, 2 + lv * 3, {
        dir: an,
        spread: 1.4,
        v0: 2,
        v1: 5 + lv * 2,
        l0: 0.3,
        l1: 0.6,
        k: K.drop,
        sa: 0.06,
        sb: 0.12 * p,
        s1: 0.03,
        c0: SWEAT,
        c1: SWEAT,
        grav: 9,
        drag: 1.5,
      });
      if (lv >= 2) {
        this.burst(x, y - 0.2, 4 + lv * 2, {
          dir: an,
          spread: 1.6,
          v0: 2,
          v1: 7,
          l0: 0.5,
          l1: 0.9,
          k: K.rock,
          sa: 0.05,
          sb: 0.12,
          s1: 0.04,
          c0: S.k3,
          c1: S.k3,
          grav: 12,
          drag: 1,
          spin: 8,
          floor: true,
        });
        this.q({ k: Q.ring, x, y, sx: 0.6, sx1: 2.6 * p, life: 0.3, c1: S.c1, c2: 0xffffff, a: 0.8 });
      }
    } else if (S.id === 'mochi') {
      this.burst(x, y, 3 + lv * 2, {
        v0: 1.5,
        v1: 5 + lv,
        l0: 0.35,
        l1: 0.6,
        k: K.paw,
        sa: 0.1,
        sb: 0.2 * p,
        s1: 0.04,
        c0: S.k2,
        c1: S.k1,
        drag: 3,
        spin: 4,
      });
      this.burst(x, y, 3 + lv * 3, {
        dir: Math.PI / 2,
        spread: 1.6,
        v0: 0.5,
        v1: 2.5,
        l0: 0.5,
        l1: 1.0,
        k: K.bubble,
        sa: 0.08,
        sb: 0.2 * p,
        s1: 0.14,
        c0: S.k3,
        c1: S.k2,
        drag: 2,
        grav: -1.2,
      });
      if (lv >= 2)
        this.q({ k: Q.paw, x, y, sx: 0.4 * p, sx1: 1.3 * p, life: 0.3, c1: S.c1, c2: 0xffffff, rot: rnd(-0.5, 0.5) });
    } else if (S.id === 'haru') {
      this.burst(x, y, 4 + lv * 3, {
        dir: an,
        spread: 1.4,
        v0: 0.6,
        v1: 3 + lv,
        l0: 0.25,
        l1: 0.5,
        k: K.flame,
        sa: 0.18 * p,
        sb: 0.36 * p,
        s1: 0.05,
        c0: S.k2,
        c1: S.k1,
        drag: 3,
        grav: -2.5,
      });
      if (lv >= 2) this.q({ k: Q.fire, x, y, sx: 0.4 * p, sx1: 1.4 * p, life: 0.3, c1: S.c1, c2: S.c2 });
    } else if (S.id === 'nari' || S.id === 'soi') {
      this.q({
        k: Q.burst,
        x,
        y,
        sx: 0.35 * p,
        sx1: 1.05 * p,
        life: 0.18 + lv * 0.03,
        c1: S.c1,
        c2: 0xffffff,
        rot: rnd(TAU),
      });
      this.burst(x, y, 3 + lv * 2, {
        dir: an,
        spread: 1.3,
        v0: 2,
        v1: 6 + lv,
        l0: 0.2,
        l1: 0.4,
        k: K.diamond,
        sa: 0.05,
        sb: 0.1 * p,
        s1: 0.02,
        c0: S.k2,
        c1: S.k3,
        drag: 3,
        grav: 5,
        spin: 8,
      });
      if (lv >= 2) this.q({ k: Q.lines, x, y, sx: 1 * p, sx1: 2.2 * p, life: 0.22, c1: S.c1, c2: 0xffffff });
    } else if (S.id === 'poyong') {
      this.burst(x, y, 4 + lv * 3, {
        v0: 1,
        v1: 4 + lv,
        l0: 0.3,
        l1: 0.6,
        k: K.star,
        sa: 0.1,
        sb: 0.24 * p,
        s1: 0,
        c0: S.k2,
        c1: S.k1,
        drag: 3,
        spin: 5,
      });
      if (lv >= 1)
        this.q({ k: Q.star5, x, y, sx: 0.4 * p, sx1: 1.5 * p, life: 0.26, c1: S.c1, c2: S.c2, rot: rnd(TAU), spin: 3 });
    } else {
      this.burst(x, y, 3 + lv * 3, {
        dir: Math.PI / 2,
        spread: 1.6,
        v0: 1,
        v1: 4 + lv,
        l0: 0.35,
        l1: 0.7,
        k: K.heart,
        sa: 0.12,
        sb: 0.26 * p,
        s1: 0.05,
        c0: S.k2,
        c1: S.c1h,
        drag: 2.5,
        grav: -2.5,
      });
      for (let i = 0; i < 3 + lv * 2; i++)
        this.p({
          x: x + rnd(-0.5, 0.5) * p,
          y: y + rnd(-0.4, 0.4) * p,
          life: rnd(0.06, 0.16),
          k: K.square,
          s0: rnd(0.04, 0.12),
          s1: 0.04,
          st: rnd(2, 7),
          c0: Math.random() < 0.5 ? S.c1h : S.k1,
          c1: S.k2,
          fade: 0.3,
        });
      if (lv >= 2) this.q({ k: Q.heart, x, y, sx: 0.5 * p, sx1: 1.6 * p, life: 0.3, c1: S.c1, c2: 0xffffff });
    }
  }
  guard(x, y, dir) {
    this.q({ k: Q.hex, x, y, sx: 0.7, sx1: 1.25, life: 0.26, c1: 0x4f9dff, c2: 0xdff2ff });
    this.q({ k: Q.flash, x, y, sx: 0.3, sx1: 0.7, life: 0.12, c1: 0x9fd0ff, c2: 0xffffff, rot: rnd(TAU) });
    this.burst(x, y, 7, {
      dir: dir > 0 ? 0 : Math.PI,
      spread: 1.4,
      v0: 2,
      v1: 6,
      l0: 0.12,
      l1: 0.25,
      k: K.streak,
      s0: 0.035,
      s1: 0.01,
      st: 2.5,
      c0: WHITE,
      c1: GUARD,
      drag: 5,
    });
  }
  // 린: 벼락
  thunder(x, S) {
    for (let i = 0; i < 5; i++)
      this.bolt(x + rnd(-0.5, 0.5), 7.5, x + rnd(-0.12, 0.12), 0.05, {
        life: 0.3 + i * 0.05,
        w: 0.13 - i * 0.015,
        c: i < 2 ? 0xffffff : S.c1,
        jit: 0.14,
      });
    for (let i = 0; i < 7; i++) {
      const a = rnd(0.15, Math.PI - 0.15),
        r = rnd(0.8, 2.2);
      this.bolt(x, 0.1, x + Math.cos(a) * r, 0.1 + Math.sin(a) * r * 0.9, {
        life: rnd(0.18, 0.4),
        w: 0.04,
        c: S.c1,
        jit: 0.45,
      });
    }
    this.q({ k: Q.beam, x, y: 3.6, sx: 1.9, sy: 7.6, sx1: 0.5, sy1: 7.6, life: 0.42, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.ring, x, y: 0.04, flat: true, sx: 1, sx1: 6.5, life: 0.5, c1: S.c1, c2: 0xffffff });
    this.q({
      k: Q.ring,
      x,
      y: 0.05,
      flat: true,
      sx: 0.5,
      sx1: 3.5,
      life: 0.36,
      c1: 0xffffff,
      c2: 0xffffff,
      delay: 0.06,
    });
    this.q({ k: Q.flash, x, y: 0.9, sx: 1.5, sx1: 4.6, life: 0.3, c1: S.c1, c2: 0xffffff });
    this.burst(x, 0.2, 34, {
      dir: Math.PI / 2,
      spread: 1.45,
      v0: 4,
      v1: 15,
      l0: 0.25,
      l1: 0.6,
      k: K.streak,
      s0: 0.07,
      s1: 0.012,
      st: 3.4,
      c0: WHITE,
      c1: S.k1,
      drag: 3,
      grav: 9,
    });
    this.burst(x, 1, 14, {
      v0: 1,
      v1: 5,
      l0: 0.2,
      l1: 0.5,
      k: K.star,
      sa: 0.15,
      sb: 0.4,
      s1: 0,
      c0: WHITE,
      c1: S.k1,
      drag: 4,
    });
    this.dust(x, 12, 0, 1.6);
  }
  // 마야: 폭발
  blast(x, y, S, p = 1) {
    this.q({ k: Q.fire, x, y, sx: 0.8 * p, sx1: 3.3 * p, life: 0.55, c1: S.c1, c2: S.c2 });
    this.q({
      k: Q.fire,
      x,
      y: y + 0.3,
      sx: 0.5 * p,
      sx1: 2.2 * p,
      life: 0.42,
      c1: 0xff3a6a,
      c2: 0xffe08a,
      delay: 0.07,
      rot: 1.3,
    });
    this.q({ k: Q.ring, x, y, sx: 0.8, sx1: 5.2 * p, life: 0.4, c1: S.c1, c2: 0xfff2c0 });
    this.q({ k: Q.ring, x, y: 0.05, flat: true, sx: 1, sx1: 6 * p, life: 0.5, c1: S.c1, c2: 0xfff2c0 });
    this.q({ k: Q.flash, x, y, sx: 1.2, sx1: 4.2 * p, life: 0.26, c1: S.c2, c2: 0xffffff });
    this.burst(x, y, 22, {
      v0: 1.5,
      v1: 6 * p,
      l0: 0.35,
      l1: 0.8,
      k: K.flame,
      sa: 0.3,
      sb: 0.75 * p,
      s1: 0.12,
      c0: S.k2,
      c1: S.k3,
      drag: 2.6,
      grav: -3,
    });
    this.burst(x, y, 40, {
      v0: 3,
      v1: 13 * p,
      l0: 0.5,
      l1: 1.2,
      k: K.glow,
      sa: 0.03,
      sb: 0.09,
      s1: 0.01,
      c0: S.k2,
      c1: S.k1,
      drag: 1.6,
      grav: 9,
      floor: true,
    });
    this.burst(x, y, 16, {
      v0: 5,
      v1: 14,
      l0: 0.2,
      l1: 0.42,
      k: K.streak,
      s0: 0.07,
      s1: 0.015,
      st: 3,
      c0: WHITE,
      c1: S.k1,
      drag: 4,
    });
    this.burst(x, y + 0.3, 8, {
      v0: 0.4,
      v1: 1.6,
      l0: 0.8,
      l1: 1.4,
      k: K.smoke,
      sa: 0.5,
      sb: 0.9,
      s1: 1.5,
      c0: SMOKE,
      c1: SMOKE,
      drag: 1.2,
      grav: -1.4,
      a: 0.26,
      fin: 0.5,
    });
  }
  // 아리아: 빛기둥
  holy(x, S, big = 1) {
    this.q({ k: Q.beam, x, y: 3.8, sx: 2.6 * big, sy: 8, sx1: 0.6, sy1: 8, life: 0.5, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.ring, x, y: 0.05, flat: true, sx: 1, sx1: 6 * big, life: 0.5, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.star5, x, y: 1.1, sx: 1, sx1: 4.2 * big, life: 0.45, c1: S.c1, c2: S.c2, spin: 2 });
    this.q({ k: Q.flash, x, y: 1, sx: 1.4, sx1: 4.4 * big, life: 0.28, c1: S.c1, c2: 0xffffff });
    this.burst(x, 0.4, 30, {
      dir: Math.PI / 2,
      spread: 1.3,
      v0: 3,
      v1: 12,
      l0: 0.4,
      l1: 0.9,
      k: K.diamond,
      sa: 0.07,
      sb: 0.2,
      s1: 0.02,
      c0: S.k2,
      c1: S.k1,
      drag: 2.2,
      grav: 7,
      spin: 8,
      floor: true,
    });
    this.burst(x, 1, 18, {
      v0: 1,
      v1: 6,
      l0: 0.4,
      l1: 0.8,
      k: K.star,
      sa: 0.2,
      sb: 0.5,
      s1: 0,
      c0: S.k2,
      c1: S.k3,
      drag: 3,
      grav: -2,
    });
    this.dust(x, 8, 0, 1.4);
  }
  lance(x, S) {
    this.q({ k: Q.beam, x, y: 3.8, sx: 0.55, sy: 8, sx1: 0.12, sy1: 8, life: 0.22, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.ring, x, y: 0.05, flat: true, sx: 0.3, sx1: 1.6, life: 0.25, c1: S.c1, c2: 0xffffff });
    this.burst(x, 0.3, 5, {
      dir: Math.PI / 2,
      spread: 1.2,
      v0: 2,
      v1: 7,
      l0: 0.2,
      l1: 0.5,
      k: K.diamond,
      sa: 0.05,
      sb: 0.12,
      s1: 0.02,
      c0: S.k2,
      c1: S.k1,
      drag: 3,
      grav: 6,
      spin: 8,
    });
  }
  starPop(x, y, S, p = 1) {
    this.q({ k: Q.star5, x, y, sx: 0.5 * p, sx1: 2.4 * p, life: 0.34, c1: S.c1, c2: S.c2, spin: 3 });
    this.q({
      k: Q.ring,
      x,
      y: Math.min(y, 0.06),
      flat: y < 0.5,
      sx: 0.5,
      sx1: 3 * p,
      life: 0.34,
      c1: S.c1,
      c2: 0xffffff,
    });
    this.burst(x, y, 14, {
      dir: Math.PI / 2,
      spread: 1.5,
      v0: 2,
      v1: 8 * p,
      l0: 0.3,
      l1: 0.7,
      k: K.star,
      sa: 0.12,
      sb: 0.3,
      s1: 0,
      c0: S.k2,
      c1: S.k3,
      drag: 3,
      grav: 3,
    });
    this.burst(x, y, 10, {
      dir: Math.PI / 2,
      spread: 1.4,
      v0: 2,
      v1: 7,
      l0: 0.3,
      l1: 0.6,
      k: K.diamond,
      sa: 0.05,
      sb: 0.13,
      s1: 0.02,
      c0: S.k2,
      c1: S.k1,
      drag: 3,
      grav: 6,
      spin: 8,
    });
  }
  // 유메: 하트 폭발, 글리치
  heartBlast(x, y, S, p = 1) {
    this.q({ k: Q.heart, x, y, sx: 0.8 * p, sx1: 3.6 * p, life: 0.5, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.heart, x, y, sx: 0.4 * p, sx1: 2.2 * p, life: 0.4, c1: 0x9a2cff, c2: S.c2, delay: 0.06 });
    this.q({ k: Q.ring, x, y, sx: 0.6, sx1: 4.6 * p, life: 0.4, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.flash, x, y, sx: 1, sx1: 3.8 * p, life: 0.24, c1: S.c1, c2: 0xffffff });
    this.burst(x, y, 26, {
      v0: 1.5,
      v1: 9 * p,
      l0: 0.5,
      l1: 1.1,
      k: K.heart,
      sa: 0.12,
      sb: 0.34 * p,
      s1: 0.04,
      c0: S.k2,
      c1: S.c1h,
      drag: 2.2,
      grav: -1.5,
    });
    this.burst(x, y, 10, {
      v0: 0.4,
      v1: 2,
      l0: 0.5,
      l1: 1,
      k: K.smoke,
      sa: 0.4,
      sb: 0.8,
      s1: 1.3,
      c0: S.k3,
      c1: S.k3,
      drag: 1.4,
      grav: -1,
      a: 0.4,
      fin: 0.3,
    });
    this.glitch(x, y, 22, 1.6 * p, S);
  }
  glitch(x, y, n, r, S) {
    for (let i = 0; i < n; i++)
      this.p({
        x: x + rnd(-r, r),
        y: y + rnd(-r, r) * 0.8,
        life: rnd(0.05, 0.22),
        k: K.square,
        s0: rnd(0.03, 0.14),
        s1: 0.03,
        st: rnd(2, 9),
        c0: [S.c1h, S.k1, WHITE][i % 3],
        c1: S.k2,
        fade: 0.3,
      });
  }
  // 맥스: 땅 갈라짐 + 바위 + 큰 흙먼지
  quake(x, S, p = 1) {
    this.q({
      k: Q.crack,
      x,
      y: 0.03,
      flat: true,
      sx: 2.2 * p,
      sx1: 4.2 * p,
      life: 1.3,
      c1: 0x2a1408,
      c2: S.c1,
      rot: rnd(TAU),
    });
    this.q({ k: Q.ring, x, y: 0.05, flat: true, sx: 1, sx1: 7 * p, life: 0.5, c1: S.c1, c2: 0xffffff });
    this.q({
      k: Q.ring,
      x,
      y: 0.06,
      flat: true,
      sx: 0.5,
      sx1: 4.5 * p,
      life: 0.4,
      c1: 0xffffff,
      c2: 0xffffff,
      delay: 0.07,
    });
    this.q({ k: Q.burst, x, y: 0.9, sx: 1, sx1: 3.6 * p, life: 0.3, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.flash, x, y: 0.6, sx: 1.2, sx1: 4 * p, life: 0.25, c1: S.c1, c2: 0xffffff });
    this.burst(x, 0.2, 18 * p, {
      dir: Math.PI / 2,
      spread: 1.2,
      v0: 4,
      v1: 11 * p,
      l0: 0.7,
      l1: 1.3,
      k: K.rock,
      sa: 0.07,
      sb: 0.2,
      s1: 0.06,
      c0: S.k3,
      c1: S.k3,
      grav: 16,
      drag: 0.6,
      spin: 9,
      floor: true,
    });
    this.burst(x, 0.2, 16 * p, {
      dir: Math.PI / 2,
      spread: 1.5,
      v0: 3,
      v1: 10,
      l0: 0.25,
      l1: 0.5,
      k: K.streak,
      s0: 0.06,
      s1: 0.012,
      st: 3,
      c0: WHITE,
      c1: S.k1,
      drag: 3,
      grav: 8,
    });
    this.dust(x, 14, 0, 2 * p);
    this.dust(x - 1, 6, -1, 1.5);
    this.dust(x + 1, 6, 1, 1.5);
  }
  // 모찌: 거대 발바닥 도장, 비눗방울 터짐
  pawStamp(x, S) {
    this.q({ k: Q.paw, x, y: 1.2, sx: 3.4, sx1: 2.6, life: 0.5, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.paw, x, y: 0.04, flat: true, sx: 2.2, sx1: 2.6, life: 1.6, c1: S.k1.getHex(), c2: 0xffffff, a: 0.8 });
    this.q({ k: Q.ring, x, y: 0.05, flat: true, sx: 1, sx1: 6.5, life: 0.5, c1: S.c1, c2: 0xffffff });
    this.q({ k: Q.flash, x, y: 0.8, sx: 1.4, sx1: 4.4, life: 0.28, c1: S.c1, c2: 0xffffff });
    this.burst(x, 0.5, 18, {
      v0: 2,
      v1: 9,
      l0: 0.5,
      l1: 1,
      k: K.paw,
      sa: 0.12,
      sb: 0.3,
      s1: 0.05,
      c0: S.k2,
      c1: S.k1,
      drag: 2,
      grav: 4,
      spin: 6,
    });
    this.burst(x, 0.5, 22, {
      dir: Math.PI / 2,
      spread: 1.5,
      v0: 1,
      v1: 5,
      l0: 0.7,
      l1: 1.4,
      k: K.bubble,
      sa: 0.1,
      sb: 0.3,
      s1: 0.2,
      c0: S.k3,
      c1: S.k2,
      drag: 1.5,
      grav: -1.5,
    });
    this.dust(x, 12, 0, 1.6);
  }
  bubblePop(x, y, S, p = 1) {
    this.q({ k: Q.ring, x, y, sx: 0.4, sx1: 1.6 * p, life: 0.22, c1: S.c3 ?? S.c1, c2: 0xffffff });
    this.burst(x, y, 10, {
      v0: 1,
      v1: 5 * p,
      l0: 0.2,
      l1: 0.45,
      k: K.glow,
      sa: 0.04,
      sb: 0.09,
      s1: 0.01,
      c0: WHITE,
      c1: S.k3,
      drag: 3,
    });
    this.burst(x, y, 6, {
      v0: 0.6,
      v1: 2.5,
      l0: 0.4,
      l1: 0.8,
      k: K.bubble,
      sa: 0.06,
      sb: 0.14,
      s1: 0.1,
      c0: S.k3,
      c1: S.k2,
      drag: 2,
      grav: -1,
    });
  }
  // 기 모으기(초필살 준비): 캐릭터마다 다른 모양
  aura(x, y, S, dt) {
    if (S.id === 'max') {
      if (Math.random() < dt * 30)
        this.p({
          x: x + rnd(-0.7, 0.7),
          y: 0.05,
          vy: rnd(2, 4),
          life: 0.5,
          k: K.rock,
          s0: rnd(0.04, 0.1),
          s1: 0.03,
          c0: S.k3,
          c1: S.k3,
          grav: 4,
          spin: 6,
        });
      if (Math.random() < dt * 40)
        this.p({
          x: x + rnd(-0.5, 0.5),
          y: rnd(0.5, 2),
          vy: rnd(1, 3),
          life: rnd(0.3, 0.6),
          k: K.flame,
          s0: rnd(0.2, 0.4),
          s1: 0.05,
          c0: S.k2,
          c1: S.k1,
          grav: -2,
          a: 0.6,
        });
      return;
    }
    if (S.id === 'mochi') {
      if (Math.random() < dt * 40)
        this.p({
          x: x + rnd(-0.6, 0.6),
          y: rnd(0, 1),
          vy: rnd(0.6, 1.6),
          life: rnd(0.6, 1.1),
          k: K.bubble,
          s0: rnd(0.08, 0.18),
          s1: 0.12,
          c0: S.k3,
          c1: S.k2,
        });
      if (Math.random() < dt * 25)
        this.p({
          x: x + rnd(-0.6, 0.6),
          y: rnd(0.2, 1.2),
          vy: rnd(0.5, 1.5),
          life: 0.6,
          k: K.paw,
          s0: 0.12,
          s1: 0.04,
          c0: S.k2,
          c1: S.k1,
          rot: rnd(-0.5, 0.5),
        });
      return;
    }
    if (S.id === 'aria') {
      if (Math.random() < dt * 60)
        this.p({
          x: x + rnd(-0.7, 0.7),
          y: rnd(0, 1.4),
          vy: rnd(1, 3),
          life: rnd(0.4, 0.8),
          k: Math.random() < 0.5 ? K.star : K.diamond,
          s0: rnd(0.08, 0.2),
          s1: 0,
          c0: S.k2,
          c1: S.k1,
          spin: 5,
        });
      return;
    }
    if (S.id === 'yume') {
      if (Math.random() < dt * 50)
        this.p({
          x: x + rnd(-0.6, 0.6),
          y: rnd(0, 1.2),
          vy: rnd(1, 2.5),
          life: rnd(0.4, 0.8),
          k: K.heart,
          s0: rnd(0.1, 0.2),
          s1: 0.04,
          c0: S.k2,
          c1: S.c1h,
        });
      if (Math.random() < dt * 60) this.glitch(x, y + 0.9, 1, 0.8, S);
      return;
    }
    if (S.id === 'rin') {
      if (Math.random() < dt * 40) {
        const a = rnd(TAU),
          r = rnd(0.3, 0.9);
        this.bolt(x + Math.cos(a) * r * 0.5, y + Math.sin(a) * r, x + Math.cos(a + 1) * r, y + Math.sin(a + 1.4) * r, {
          life: 0.1,
          w: 0.025,
          c: S.c1,
          jit: 0.6,
        });
      }
      if (Math.random() < dt * 70)
        this.p({
          x: x + rnd(-0.6, 0.6),
          y: rnd(0, 0.3),
          vy: rnd(3, 7),
          life: rnd(0.25, 0.5),
          k: K.streak,
          s0: 0.04,
          s1: 0.01,
          st: 3,
          c0: WHITE,
          c1: S.k1,
        });
    } else {
      if (Math.random() < dt * 90)
        this.p({
          x: x + rnd(-0.45, 0.45),
          y: rnd(0, 1.2),
          vx: rnd(-0.4, 0.4),
          vy: rnd(1.5, 4),
          life: rnd(0.3, 0.6),
          k: K.flame,
          s0: rnd(0.25, 0.5),
          s1: 0.06,
          c0: S.k2,
          c1: S.k3,
          grav: -3,
          a: 0.9,
        });
      if (Math.random() < dt * 50)
        this.p({
          x: x + rnd(-0.6, 0.6),
          y: rnd(0, 0.6),
          vy: rnd(2, 5),
          life: rnd(0.4, 0.8),
          k: K.glow,
          s0: 0.06,
          s1: 0.01,
          c0: S.k2,
          c1: S.k1,
        });
    }
  }
}
const SWEAT = C(0xbfe8ff),
  WHITE = C(0xffffff),
  DUST = C(0xb9b2c8),
  SMOKE = C(0x3a2434),
  GUARD = C(0x4f9dff);
export const STYLE = {
  rin: {
    id: 'rin',
    c1: 0x38d8ff,
    c2: 0xe8fdff,
    k1: C(0x1e7bff),
    k2: C(0xcaf6ff),
    k3: C(0x2a4bff),
    t1: 0x1f8fff,
    t2: 0x9ff2ff,
  },
  maya: {
    id: 'maya',
    c1: 0xff6a1e,
    c2: 0xffd45a,
    k1: C(0xff2e62),
    k2: C(0xffe9a0),
    k3: C(0xc81e5a),
    t1: 0xff3d5c,
    t2: 0xffc23a,
  },
  aria: {
    id: 'aria',
    c1: 0xffc93a,
    c2: 0xfff3c4,
    k1: C(0xff7fc8),
    k2: C(0xfff6d0),
    k3: C(0xffa02e),
    t1: 0xff8fd0,
    t2: 0xfff0a8,
  },
  max: {
    id: 'max',
    c1: 0xffb020,
    c2: 0xfff2c0,
    k1: C(0xff3a2a),
    k2: C(0xfff2b0),
    k3: C(0x7a5236),
    t1: 0xff3a1a,
    t2: 0xffd040,
  },
  mochi: {
    id: 'mochi',
    c1: 0x7fd8ff,
    c2: 0xfff0f8,
    c3: 0x9fe8ff,
    k1: C(0xff8ac0),
    k2: C(0xffffff),
    k3: C(0x9fe8ff),
    t1: 0xff9ad0,
    t2: 0xb8f0ff,
  },
  yume: {
    id: 'yume',
    c1: 0xff2e93,
    c2: 0xffd0e6,
    k1: C(0x8a1cff),
    k2: C(0xffc4e0),
    k3: C(0x3a0a4a),
    c1h: C(0xff2e93),
    t1: 0xb01cff,
    t2: 0xff6ab8,
  },
};
export { C, rnd };
