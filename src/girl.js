// 여캐 공장: 코드 뼈대(19개 + 머리카락 사슬) + 한 장 살갗(몸·머리 한 덩어리) + 그린 얼굴 + 툰 재질.
// 몸 단면은 MPFB2(CC0)에서 잰 성인 여성 표(femTable.json)를 쓰고, 비율만 5.6등신으로 바꾼다(머리 크게, 다리 7% 길게, 팔다리 가늘게).
// Meshy 데이터는 쓰지 않는다. 동작은 anim.js의 자세 값으로만 만든다.
import * as THREE from 'three';
import { Builder, jointBlend as jb, sstep, shade } from './loftkit.js';
import { mixTable, addBody } from './bodykit.js';
import { attachHands } from './hand.js';
import T from './femTable.json';
const OLDP = typeof location !== 'undefined' && new URLSearchParams(location.search).get('plate') === '0'; // 비교용: 예전 얼굴판(세게 당겨 그림)
const sdEllipse = (x, y, a, b) => {
  const k0 = Math.hypot(x / a, y / b),
    k1 = Math.hypot(x / (a * a), y / (b * b));
  return (k0 * (k0 - 1)) / k1;
}; // iq 타원 거리(근사)
export const BONES = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'clavL',
  'armL',
  'foreL',
  'handL',
  'clavR',
  'armR',
  'foreR',
  'handR',
  'legL',
  'shinL',
  'footL',
  'legR',
  'shinR',
  'footR',
];
const PARENT = {
  spine: 'hips',
  chest: 'spine',
  neck: 'chest',
  head: 'neck',
  clavL: 'chest',
  armL: 'clavL',
  foreL: 'armL',
  handL: 'foreL',
  clavR: 'chest',
  armR: 'clavR',
  foreR: 'armR',
  handR: 'foreR',
  legL: 'hips',
  shinL: 'legL',
  footL: 'shinL',
  legR: 'hips',
  shinR: 'legR',
  footR: 'shinR',
};
export const ARM_DIR = [0.6428, -0.766, 0]; // 쉬는 자세의 왼팔 방향(40도 벌려 내림)
const TAU = Math.PI * 2,
  wrapA = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
export const mixC = (a, b, t) => {
  t = Math.min(1, Math.max(0, t));
  const m = (s) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * t);
  return (m(16) << 16) | (m(8) << 8) | m(0);
};
const GRAD = (() => {
  const d = new Uint8Array([120, 120, 120, 255, 205, 205, 205, 255, 255, 255, 255, 255]),
    t = new THREE.DataTexture(d, 3, 1, THREE.RGBAFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
export const toon = (map) => new THREE.MeshToonMaterial({ map, gradientMap: GRAD });
// 얼굴 그림(미소녀풍): s는 턱 0 ~ 정수리 0.5로 맞춘 높이, a는 정면에서 잰 각. 살색이면 null(=비침)을 돌려준다.
// mode 0 뜬 눈, 1 깜빡, 2 아픔(> <), 3 웃음(^ ^). 눈은 크고 낮게, 홍채 3단 + 하이라이트 3개, 입은 작게.
export function faceC(s, a, F, PAL, mode = 0) {
  let c = null;
  const f = Math.abs(a),
    SK = PAL.skin;
  if (!F.noBlush) {
    const bl = Math.hypot((f - (F.ex + 0.2)) / 0.2, (s - (F.ey - F.eh * 0.95)) / 0.03);
    if (bl < 1) c = mixC(SK, PAL.blush, (mode === 2 ? 0.75 : 0.58) * (1 - bl * bl));
    if (c !== null)
      for (const k of [-1, 0, 1]) {
        const hx = (f - (F.ex + 0.2) - k * 0.055) / 0.012 + (s - (F.ey - F.eh * 0.95)) / 0.012;
        if (Math.abs(hx) < 0.42 && Math.abs(s - (F.ey - F.eh * 0.95)) < 0.011) c = mixC(SK, PAL.blush, 0.95);
      }
  } // 볼 빗금
  if (!F.noNose && Math.hypot((a - 0.01) / 0.016, (s - (F.ey - F.eh * 0.78)) / 0.006) < 1) c = shade(SK, 0.8); // 코: 작은 점
  const mw = F.mw ?? 0.07,
    ma = a / mw,
    m0 = F.ey - F.eh * 1.5; // 입
  if (mode === 3) {
    const my = (s - (m0 + 0.006)) / 0.022;
    if (Math.abs(ma) < 1.25 && my < 0 && Math.hypot(ma / 1.25, my) < 1) {
      c = PAL.mouth;
      if (Math.hypot(ma / 0.8, (my + 1) / 0.6) < 1) c = mixC(PAL.mouth, 0xffb0b8, 0.8);
    }
  } else if (mode === 2) {
    if (Math.abs(ma) < 0.8 && Math.abs(s - m0 + 0.004 - 0.004 * Math.sin(ma * 7)) < 0.0042) c = PAL.mouth;
  } else {
    const my = s - (m0 + (F.smile ?? 0.012) * ma * ma);
    if (Math.abs(ma) < 1 && Math.abs(my) < 0.0042 * (1.25 - ma * ma * 0.5)) c = PAL.mouth;
    if (F.fang && ma > 0.25 && ma < 0.6 && my < 0 && my > -0.011 * (1 - Math.abs(ma - 0.42) / 0.18)) c = PAL.white;
  }
  for (const sg of [-1, 1]) {
    const u = ((a - sg * F.ex) / F.ew) * sg,
      v0 = (s - F.ey) / F.eh,
      v = v0 - F.tilt * u; // u: 바깥쪽이 +
    if (F.noBrow) {
      /* 눈썹 없음 */
    } else {
      const bu = ((a - sg * (F.ex + 0.02)) / 0.19) * sg,
        bv =
          (s - (F.ey + F.eh * 1.62 + (F.browTilt + (mode === 2 ? -0.5 : 0)) * bu * F.eh * 0.6 - 0.008 * bu * bu)) /
          0.0058; // 눈썹: 가는 호
      if (Math.abs(bu) < 1 && Math.abs(bv) < 1 - 0.5 * Math.max(0, bu)) c = PAL.brow;
    }
    if (mode === 1) {
      if (Math.abs(u) < 1.08 && Math.abs(v + 0.1 + 0.4 * (1 - u * u)) < 0.13) c = PAL.lash;
      if (u > 0.85 && u < 1.4 && Math.abs(v + 0.02 - (u - 0.85) * 0.5) < 0.1) c = PAL.lash;
      continue;
    }
    if (mode === 3) {
      if (Math.abs(u) < 1.08 && Math.abs(v + 0.25 - 0.55 * (1 - u * u)) < 0.15) c = PAL.lash;
      continue;
    }
    if (mode === 2) {
      const t = (u + 1) / 2;
      if (t > 0 && t < 1 && Math.abs(Math.abs(v) - 0.72 * t) < 0.15) c = PAL.lash;
      continue;
    }
    if (F.eyeFn) {
      const r = F.eyeFn(u, v, sg, SK);
      if (r !== undefined) c = r;
      continue;
    } // 캐릭터 전용 눈 그림
    const e = Math.hypot(u, v * (v > 0 ? F.top : 1.05));
    {
      const cr = Math.hypot(u, (v - 0.2) * F.top);
      if (cr > 1.2 && cr < 1.26 && v > 0.6 && Math.abs(u) < 0.7) c = shade(SK, 0.8);
    } // 쌍꺼풀 선
    if (F.shadow && e >= 1 && e < 1.55 && v < -0.05) c = mixC(SK, F.shadow, 0.6 * (1 - (e - 1) / 0.55)); // 눈 밑 붉은 그늘(지뢰계 화장)
    if (e < 1) {
      c = v > 0.4 ? shade(PAL.white, 0.82) : PAL.white; // 흰자(위는 눈꺼풀 그늘)
      const iu = u / (F.irisW ?? 0.7) + 0.05,
        iv = (v + 0.04) / 0.98,
        ie = Math.hypot(iu, iv);
      if (ie < 1) {
        c = mixC(PAL.irisD, PAL.iris, sstep(0.55, -0.35, iv)); // 홍채: 위는 짙게, 아래는 밝게
        if (iv < -0.15 && ie > 0.38) c = mixC(c, PAL.irisL, 0.85 * sstep(-0.15, -0.75, iv)); // 아래 밝은 초승달
        if (ie > 0.88) c = shade(PAL.irisD, 0.72); // 테두리
        if (Math.hypot(iu / 0.4, (iv - 0.08) / 0.46) < 1) c = mixC(PAL.pupil, PAL.irisD, sstep(0.3, -0.5, iv) * 0.5);
        if (iv > 0.5) c = shade(c, 0.6); // 속눈썹 그림자
        if (Math.hypot((iu - 0.3 * sg) / 0.16, (iv + 0.55) / 0.12) < 1) c = mixC(c, PAL.irisL, 0.9); // 아래 반짝임
      }
      if (
        Math.hypot((u + 0.26 * sg + 0.04) / 0.27, (v - 0.36) / 0.3) < 1 ||
        Math.hypot(u - 0.24 * sg, v + 0.38) < 0.12 ||
        Math.hypot(u + 0.02 * sg, v - 0.02) < 0.055
      )
        c = PAL.white; // 하이라이트(두 눈 같은 쪽)
      if (!F.sdf && v > 0 && e > 0.83) c = PAL.lash; // 위 속눈썹(굵게)
    } else if (!F.sdf && e < 1 + 0.15 * sstep(-0.45, 0.25, v)) c = PAL.lash;
    else if (e < 1.05 && v < -0.6 && Math.abs(u) < 0.5) c = shade(SK, 0.66); // 아래 속눈썹 선
    if (F.sdf) {
      // iq 2D SDF: 눈 윤곽까지의 실제 거리(미터)로 속눈썹을 그린다 → 위·옆 굵기가 일정하고 끝이 가늘게 빠진다
      const aw = F.ew * 0.13,
        ah = (F.eh * 0.68) / (v > 0 ? F.top : 1.05),
        d = sdEllipse(u * aw, v * F.eh * 0.68, aw, ah),
        t = sstep(-0.5, 0.3, v),
        W = F.sdf;
      if (d > -W * (0.0072 + 0.003 * Math.max(0, u)) * t && d < W * 0.0018 * t && v > -0.35) c = PAL.lash;
    }
    if (!F.male) {
      const t = (u - 0.7) / 0.72,
        vc = 0.34 + t * 0.42 + t * t * 0.12;
      if (t > 0 && t < 1 && Math.abs(v - vc) < 0.25 * (1 - t) * (1 - t) + 0.02) c = PAL.lash;
    } // 눈꼬리(위로 가늘게 빠진다)
    if (!F.male) {
      const t = (u - 0.45) / 0.5,
        vc = 0.98 + t * 0.3;
      if (t > 0 && t < 1 && Math.abs(v - vc) < 0.1 * (1 - t) && v > 0) c = PAL.lash;
    } // 속눈썹 한 가닥
  }
  if (F.extra) {
    const e = F.extra(s, a, mode, c);
    if (e !== undefined) c = e;
  } // 캐릭터별 덧그림(수염, 고양이 입 등)
  return c;
}
export function buildGirl(spec) {
  if (spec.build) return spec.build(spec);
  globalThis.__bt0 = performance.now();
  const PAL = spec.pal,
    M = mixTable(spec.table ?? T, spec.body ?? { f_fit: 0.6, f_avg: 0.4 }),
    S = spec.S ?? 0.853,
    LEG = spec.LEG ?? 1.07;
  const jt = (n) => M.joints[n].map((v) => v * S),
    hip0 = jt('upperleg01.L'),
    ext = hip0[1] * (LEG - 1),
    up = (n) => {
      const p = jt(n);
      return [p[0], p[1] + ext, p[2]];
    };
  const LS = spec.legSpread ?? 0,
    LX = hip0[0] + LS * 0.5,
    hipY = hip0[1] * LEG,
    hz = hip0[2],
    chinY = M.head.chin * S + ext,
    sh = ((p) => [p[0] * (spec.shW ?? 1), p[1], p[2]])(up('upperarm01.L'));
  const la = Math.hypot(...jt('lowerarm01.L').map((v, c) => v - jt('upperarm01.L')[c])),
    lf = Math.hypot(...jt('wrist.L').map((v, c) => v - jt('lowerarm01.L')[c])) * 0.96;
  const P = {
    hips: [0, hipY + 0.045, hz],
    spine: [0, up('spine03')[1], hz - 0.005],
    chest: [0, up('spine01')[1] - 0.05, hz],
    neck: [0, up('neck01')[1], hz - 0.012],
    head: [0, chinY + 0.025, hz],
  };
  for (const [sd, sg] of [
    ['L', 1],
    ['R', -1],
  ]) {
    P['clav' + sd] = [sg * 0.025, sh[1] + 0.004, sh[2] - 0.01];
    P['arm' + sd] = [sg * sh[0], sh[1], sh[2] - 0.01];
    P['fore' + sd] = P['arm' + sd].map((v, c) => v + ARM_DIR[c] * la * (c ? 1 : sg));
    P['hand' + sd] = P['fore' + sd].map((v, c) => v + ARM_DIR[c] * lf * (c ? 1 : sg));
    P['leg' + sd] = [sg * LX, hipY, hz];
    P['shin' + sd] = [sg * (LX + 0.008 + LS * 0.6), jt('lowerleg01.L')[1] * LEG, hz + 0.012];
    P['foot' + sd] = [sg * (LX + 0.014 + LS * 0.9), jt('foot.L')[1] * LEG, hz - 0.004];
  }
  const root = new THREE.Group(),
    bones = [],
    B = {},
    add = (name, parent, pos) => {
      const bn = new THREE.Bone();
      bn.name = name;
      B[name] = bones.length;
      bones.push(bn);
      const pp = parent ? P[parent] : [0, 0, 0];
      bn.position.set(pos[0] - pp[0], pos[1] - pp[1], pos[2] - pp[2]);
      (parent ? bones[B[parent]] : root).add(bn);
      P[name] = pos;
      return bn;
    };
  for (const n of BONES) add(n, PARENT[n], P[n]);
  // 머리카락·옷자락 사슬(스프링 뼈): pts가 n+1개면 뼈 n개
  const chains = [],
    addChain = (name, parent, pts, o = {}) => {
      const ids = [];
      pts.slice(0, -1).forEach((p, i) => {
        add(name + i, i ? name + (i - 1) : parent, p);
        ids.push(B[name + i]);
      });
      chains.push({
        ids,
        dirs: pts
          .slice(0, -1)
          .map((p, i) => new THREE.Vector3(pts[i + 1][0] - p[0], pts[i + 1][1] - p[1], pts[i + 1][2] - p[2])),
        stiff: o.stiff ?? 6,
        drag: o.drag ?? 0.35,
        grav: o.grav ?? 2.2,
        tails: null,
      });
      return ids;
    };
  const b = new Builder(2048, OLDP ? 0.03 : (spec.blendK ?? 0.036));
  b.prog = spec.onProg;
  const BS = spec.posScale ?? 1;
  const ctx = {
    BS,
    P,
    B,
    la,
    lf,
    hipY,
    chinY,
    hz,
    shY: sh[1],
    waistY: P.spine[1],
    chestY: P.chest[1] + 0.05,
    PAL,
    b,
    addChain,
    sstep,
    shade,
    mixC,
    jb,
  };
  ctx.lt = Math.hypot(...P.shinL.map((v, c) => v - P.legL[c]));
  ctx.ls = Math.hypot(...P.footL.map((v, c) => v - P.shinL[c]));
  // ── 머리: 턱 아래(HB)에서 정수리까지 세로 로프트. 높이는 sN(턱 0 ~ 정수리 0.5)로 맞춰 얼굴·머리선을 그린다
  const HH = spec.headH ?? 0.292,
    HB = chinY - 0.006,
    HZ = hz + 0.012,
    k5 = HH / 0.5,
    F = spec.eye;
  Object.assign(ctx, { HH, HB, HZ, k5 });
  const headIdx = b.L.length;
  const sNorm = (s) => s / k5,
    inHair = (s, a) => sNorm(s) > spec.hairLine(a);
  b.loft({
    pts: [
      [0, HB, HZ],
      [0, HB + HH, HZ],
    ],
    ref: [0, 0, 1],
    ds: 0.006,
    m: 64,
    tile: [0, 0, 1024, 1024],
    aa: 1,
    keys: spec.headKeys
      ? spec.headKeys.map((r, i) =>
          i < 3 ? [r[0], r[1] * (spec.neckW ?? 1), r[2] * (spec.neckW ?? 1), r[3] * (spec.neckW ?? 1), r[4]] : r,
        )
      : ((k) =>
          k.map((r, i) =>
            i < 3
              ? [r[0], r[1] * (spec.neckW ?? 1), r[2] * (spec.neckW ?? 1), r[3] * (spec.neckW ?? 1), r[4]]
              : [
                  (r[0] * HH) / 0.292,
                  ((r[1] * HH) / 0.292) * (spec.headW ?? 1) * (1 + (spec.jaw ?? 0) * Math.max(0, 1 - r[0] / 0.13)),
                  (r[2] * HH) / 0.292,
                  (r[3] * HH) / 0.292,
                  r[4],
                ],
          ))([
          [-0.09, 0.018, 0.018, 0.018, 2],
          [-0.03, 0.026, 0.026, 0.026, 2],
          [0, 0.03, 0.03, 0.03, 2],
          [0.016, 0.058, 0.062, 0.05, 2.1],
          [0.045, 0.09, 0.094, 0.082, 2.2],
          [0.085, 0.108, 0.106, 0.1, 2.3],
          [0.135, 0.116, 0.108, 0.112, 2.4],
          [0.185, 0.115, 0.104, 0.114, 2.3],
          [0.235, 0.102, 0.09, 0.103, 2.2],
          [0.268, 0.076, 0.066, 0.078, 2.1],
          [0.286, 0.04, 0.035, 0.04, 2],
          [0.292, 0.012, 0.012, 0.012, 2],
        ]),
    bump: (s, th) => {
      const a = wrapA(th - Math.PI / 2),
        e = sstep(-0.006, 0.014, sNorm(s) - spec.hairLine(a));
      return e * spec.hairVol(sNorm(s), a) * k5 * (1 - 0.97 * sstep(0.455, 0.5, sNorm(s)));
    },
    color: (s, p, th) => {
      const a = wrapA(th - Math.PI / 2),
        n = sNorm(s);
      if (spec.headC) {
        const c = spec.headC(n, a, ctx);
        if (c !== undefined) return c;
      }
      if (inHair(s, a)) return spec.hairC(n, a, ctx);
      return PAL.skin;
    },
    weight: (s) => {
      const t = sstep(-0.02, 0.04, s);
      return [
        [B.neck, 1 - t],
        [B.head, t],
      ];
    },
  });
  {
    const n0 = b.L.length;
    spec.hairParts?.(ctx); // 머리 다발(양갈래·포니테일 등)은 몸과 녹여 붙이지 않는다: 붙이면 등·어깨에 닿는 곳에서 삼각형마다 머리색/옷색이 번갈아 톱니가 생긴다
    if (!OLDP && spec.hairSolo !== false)
      for (let i = n0; i < b.L.length; i++) {
        const l = b.L[i];
        if (!l.solo && !l.prio) l.solo = true;
      }
  }
  if (spec.ahoge !== 0) {
    const T = HB + HH,
      sg = spec.ahoge ?? 1; // 정수리 삐침 머리 한 가닥(귀여움 포인트)
    b.loft({
      pts: [
        [0, T - 0.012, HZ - 0.012],
        [sg * 0.006, T + 0.03, HZ + 0.0],
        [sg * 0.024, T + 0.062, HZ + 0.03],
        [sg * 0.05, T + 0.066, HZ + 0.072],
        [sg * 0.07, T + 0.04, HZ + 0.1],
      ],
      ref: [1, 0, 0],
      ds: 0.005,
      m: 12,
      tile: [1280, 1024, 64, 256],
      keys: [
        [0, 0.02, 0.02, 0.02, 2],
        [0.04, 0.015, 0.012, 0.012, 2],
        [0.1, 0.013, 0.009, 0.009, 2],
        [0.15, 0.008, 0.006, 0.006, 2],
        [0.185, 0.003, 0.003, 0.003, 2],
      ],
      color: () => mixC(PAL.hair, PAL.hairL, 0.25),
      weight: () => [[B.head, 1]],
    });
  }
  // ── 몸: 표로 짓는다. 옷은 색과 얇은 두께(bump)로 입힌다
  const cz = (y) => hz,
    ang = (p) => wrapA(Math.atan2(p.z - cz(p.y), p.x) - Math.PI / 2);
  const JN = {
    hip: [0, hipY, hz],
    neck: P.neck,
    shoulder: P.armL,
    elbow: P.foreL,
    wrist: P.handL,
    hip2: P.legL,
    knee: P.shinL,
    ankle: P.footL,
  };
  const tiles = {
    torso: [1024, 0, 512, 512],
    upperL: [1536, 0, 128, 512],
    upperR: [1664, 0, 128, 512],
    thighL: [1792, 0, 128, 512],
    thighR: [1920, 0, 128, 512],
  };
  const torsoIdx = b.L.length;
  const gs = (y, c, w) => Math.exp(-(((y - c) / w) ** 2)),
    BW = spec.waistIn ?? 0.1,
    BH = spec.hipOut ?? 0.2,
    wy = P.spine[1] - 0.02;
  addBody(b, M, JN, {
    glute: OLDP ? 0 : (spec.glute ?? 0.02),
    back: OLDP
      ? undefined
      : (y) => 1 - BW * gs(y, wy, 0.07) + BH * gs(y, hipY - 0.03, 0.06) - 0.06 * gs(y, wy + 0.16, 0.06) * 0,
    front: OLDP ? undefined : (y) => 1 - 0.05 * gs(y, wy, 0.06),
    scale: S,
    tiles,
    topY: chinY - 0.004,
    crotchUp: spec.crotchUp ?? 0.03,
    crotchCap: spec.crotchCap ?? 0.7,
    thighOut: spec.thighOut ?? 0,
    hipFlare: spec.hipFlare ?? 0,
    flareW: spec.flareW,
    flareShift: spec.flareShift,
    ease: { upper: spec.armEase ?? 0.88, thigh: spec.legEase ?? 0.95, torso: spec.torsoEase ?? 1 },
    bump: (part, sg) =>
      part === 'torso'
        ? (y, th) => spec.torsoBump?.(y, wrapA(th - Math.PI / 2), ctx) ?? 0
        : part === 'upper'
          ? (s) => spec.armBump?.(s, ctx) ?? 0
          : (s, th) => spec.legBump?.(s, th, ctx, sg) ?? 0,
    color: (part, sg) =>
      part === 'torso'
        ? (y, p, th) => spec.torsoC(y, wrapA(th - Math.PI / 2), ctx)
        : part === 'upper'
          ? (s, p) =>
              s < (OLDP ? 0.035 : (spec.shoulderS ?? 0.08))
                ? (spec.shoulderC?.(p.y, ang(p), ctx) ?? spec.armC(s, ctx))
                : spec.armC(s, ctx)
          : (s, p, th) =>
              s < 0.02
                ? spec.torsoC(Math.min(p.y, hipY), ang(p), ctx)
                : spec.legC(s, sg > 0 ? th : Math.PI - th, ctx, p),
    weight: (part, sg) => {
      const sd = sg > 0 ? 'L' : 'R';
      if (part === 'torso')
        return (y, p) => {
          const ax = Math.abs(p.x),
            s2 = p.x > 0 ? 'L' : 'R',
            a = jb(y, P.spine[1], 0, 0.06),
            c = jb(y, P.chest[1], 0, 0.06),
            n = jb(y, P.neck[1], 0, 0.035),
            h = jb(y, P.head[1], 0, 0.03);
          const cl = 0.5 * sstep(0.05, 0.13, ax) * sstep(sh[1] - 0.09, sh[1], y) * (1 - n),
            ul = 0.6 * sstep(hipY + 0.03, hipY - 0.07, y) * sstep(0.02, 0.09, ax),
            r = 1 - cl - ul;
          return [
            [B.hips, r * (1 - a)],
            [B.spine, r * a * (1 - c)],
            [B.chest, r * c * (1 - n)],
            [B.neck, r * n * (1 - h)],
            [B.head, r * n * h],
            [B['clav' + s2], cl],
            [B['leg' + s2], ul],
          ];
        };
      if (part === 'upper')
        return (s) => {
          const q = jb(s, 0, 0, 0.08),
            e = jb(s, la, 0.006, 0.07),
            w = jb(s, la + lf, 0.012, 0.035);
          return [
            [B['clav' + sd], 1 - q],
            [B['arm' + sd], q * (1 - e)],
            [B['fore' + sd], e * (1 - w)],
            [B['hand' + sd], w],
          ];
        };
      return (s) => {
        const h = sstep(-0.07, 0.02, s),
          k = jb(s, ctx.lt, 0.025, 0.075),
          a = jb(s, ctx.lt + ctx.ls, 0.015, 0.05);
        return [
          [B.hips, 1 - h],
          [B['leg' + sd], h * (1 - k)],
          [B['shin' + sd], k * (1 - a)],
          [B['foot' + sd], a],
        ];
      };
    },
  });
  b.L[torsoIdx].prio = (p) => (p.y < chinY - 0.01 ? 0.03 : 0); // 겹치는 자리의 그림은 몸통이 맡는다
  const hands = {};
  for (const [sd, sg] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const A = P['foot' + sd],
      heel = [A[0], 0.047 * BS, A[2] - 0.05 * BS],
      toe = [A[0] + sg * 0.012 * BS, 0.032 * BS, A[2] + 0.155 * BS],
      fl = Math.hypot(...toe.map((v, c) => v - heel[c])),
      sp = spec.shoe ?? {};
    b.loft({
      pts: [heel, toe],
      ref: [0, 1, 0],
      ds: 0.006,
      m: 20,
      tile: [1024 + (sg > 0 ? 0 : 256), 512, 256, 256],
      keys: [
        [0, 0.02, 0.03, 0.03, 2.2],
        [0.02, 0.038, 0.056 + (sp.high ?? 0), 0.045, 2.5],
        [0.07, 0.043, 0.062 + (sp.high ?? 0) * 0.6, 0.045, 2.5],
        [fl / BS - 0.06, 0.047, 0.046, 0.04, 2.5],
        [fl / BS - 0.018, 0.04, 0.034, 0.034, 2.3],
        [fl / BS, 0.015, 0.014, 0.014, 2],
      ].map((r) => [r[0] * BS, r[1] * BS, r[2] * BS, r[3] * BS, r[4]]),
      color: (s, p) => spec.shoeC(s, p, fl, ctx),
      weight: (s) => [[B['foot' + sd], 1]],
    });
    if (spec.glove) {
      const H = P['hand' + sd],
        d = [ARM_DIR[0] * sg, ARM_DIR[1], 0]; // 권투 글러브: 손목 고리 + 둥근 주먹 덩어리
      const GS = spec.gloveS ?? BS;
      b.loft({
        pts: [H.map((v, c) => v - d[c] * 0.035 * GS), H.map((v, c) => v + d[c] * 0.15 * GS)],
        ref: [0, 0, 1],
        ds: 0.006,
        m: 22,
        tile: [1536 + (sg > 0 ? 0 : 256), 512, 256, 256],
        keys: [
          [0, 0.036, 0.036, 0.036, 2],
          [0.03, 0.042, 0.04, 0.04, 2.1],
          [0.05, 0.04, 0.038, 0.038, 2.1],
          [0.085, 0.064, 0.058, 0.06, 2.3],
          [0.135, 0.068, 0.06, 0.062, 2.4],
          [0.172, 0.05, 0.046, 0.046, 2.2],
          [0.185, 0.02, 0.02, 0.02, 2],
        ].map((r) => [r[0] * GS, r[1] * GS, r[2] * GS, r[3] * GS, r[4]]),
        shift: (s) => [0, 0.012 * GS * sstep(0.05 * GS, 0.1 * GS, s)],
        color: (s, p, th) => spec.gloveC(s, th, ctx),
        weight: () => [[B['hand' + sd], 1]],
      });
    }
  }
  const _t0 = performance.now();
  const geo = spec.baked ? spec.baked.geo : b.geometry({ skin: spec.cell ?? 0.007 });
  const _t1 = performance.now();
  globalThis.__bt = [(globalThis.__bt0 ? _t0 - globalThis.__bt0 : 0) | 0, (_t1 - _t0) | 0];
  const tex = spec.baked ? spec.baked.tex : b.texture(),
    mesh = new THREE.SkinnedMesh(geo, toon(tex));
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;
  if (!spec.glove)
    for (const sd of ['L', 'R']) {
      hands[sd] = attachHands(bones[B['hand' + sd]], P['hand' + sd], P['fore' + sd], {
        skin: spec.handSkin ?? PAL.skin,
        size: spec.handSize ?? 0.86,
      });
      for (const k in hands[sd]) hands[sd][k].material = toon(hands[sd][k].material.map);
    }
  const setHand = (sd, kind) => {
    for (const k in hands[sd] ?? {}) hands[sd][k].visible = k === kind;
  };
  setHand('L', 'fist');
  setHand('R', 'fist');
  // 스프링 뼈(three-vrm의 VRMSpringBone 방식을 줄여 옮김): 꼬리점을 벌레(verlet)로 움직이고, 뼈가 그 점을 보게 돌린다
  // 방향은 행렬로만 다룬다(좌우를 뒤집어 세운 캐릭터에서도 같게 돌게)
  const springs = makeSprings(bones, B, chains, spec.headR ?? 0.135, spec.headUp ?? 0.13);
  // 얼굴 판: 눈·입·볼은 머리 겉면 바로 위에 얹은 고운 판에 따로 그린다(몸 그물 칸 크기에 그림이 깨지지 않게). 표정 4장을 바꿔 낀다.
  const face = makeFace({ hl: b.L[headIdx], k5, F, PAL, spec, ctx, root, head: bones[B.head] });
  return {
    posScale: spec.posScale ?? 1,
    root,
    bones,
    B,
    P,
    mesh,
    hands,
    setHand,
    springs,
    chains,
    la,
    lf,
    verts: b.count?.[0],
    tris: b.count?.[1],
    builder: b,
    face,
  };
}
const v1 = new THREE.Vector3(),
  rw = new THREE.Vector3(),
  ld = new THREE.Vector3(),
  hc = new THREE.Vector3(),
  inv = new THREE.Matrix4(),
  nx = new THREE.Vector3(),
  d0 = new THREE.Vector3();
export function makeSprings(bones, B, chains, HR, HUP) {
  return (dt, reset) => {
    dt = Math.min(dt, 0.033);
    bones[B.head].getWorldPosition(hc);
    hc.y += HUP;
    for (const ch of chains) {
      ch.tails ??= ch.ids.map(() => ({ cur: new THREE.Vector3(), prev: new THREE.Vector3(), init: false }));
      ch.ids.forEach((id, i) => {
        const bn = bones[id],
          t = ch.tails[i],
          len = ch.dirs[i].length(),
          pm = bn.parent.matrixWorld;
        v1.copy(bn.position).applyMatrix4(pm);
        rw.copy(ch.dirs[i]).transformDirection(pm);
        if (!t.init || reset) {
          t.cur.copy(v1).addScaledVector(rw, len);
          t.prev.copy(t.cur);
          t.init = true;
        }
        nx.copy(t.cur)
          .addScaledVector(d0.copy(t.cur).sub(t.prev), 1 - ch.drag)
          .addScaledVector(rw, ch.stiff * dt);
        nx.y -= ch.grav * dt;
        nx.sub(v1).setLength(len).add(v1);
        if (nx.y < 0.04) nx.y = 0.04;
        d0.copy(nx).sub(hc);
        const R = HR;
        if (d0.length() < R) {
          nx.copy(hc).addScaledVector(d0.normalize(), R);
          nx.sub(v1).setLength(len).add(v1);
        } // 머리 속으로 파고들지 않게
        t.prev.copy(t.cur);
        t.cur.copy(nx);
        ld.copy(nx).sub(v1).transformDirection(inv.copy(pm).invert());
        bn.quaternion.setFromUnitVectors(d0.copy(ch.dirs[i]).normalize(), ld);
        bn.updateMatrix();
        bn.matrixWorld.multiplyMatrices(pm, bn.matrix);
      });
    }
  };
}
export function makeFace({ hl, k5, F, PAL, spec, ctx, root, head, A0 = 1.22, N0 = 0.035, N1 = 0.34, lift = 0.0045 }) {
  const NU = 44,
    NV = 36,
    pos = [],
    uv = [],
    ix = [],
    x = new THREE.Vector3();
  for (let j = 0; j <= NV; j++) {
    const n = N0 + ((N1 - N0) * j) / NV,
      f = hl.frame(n * k5);
    for (let i = 0; i <= NU; i++) {
      const a = -A0 + (2 * A0 * i) / NU,
        th = a + Math.PI / 2,
        r = hl.rad(f, th) + lift;
      x.copy(f.p)
        .addScaledVector(f.u, Math.cos(th) * r)
        .addScaledVector(f.v, Math.sin(th) * r);
      pos.push(x.x, x.y, x.z);
      uv.push(i / NU, j / NV);
    }
  }
  for (let j = 0; j < NV; j++)
    for (let i = 0; i < NU; i++) {
      const p = j * (NU + 1) + i;
      ix.push(p, p + 1, p + NU + 2, p, p + NU + 2, p + NU + 1);
    }
  const geo2 = new THREE.BufferGeometry();
  geo2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo2.setIndex(ix);
  geo2.computeVertexNormals();
  {
    const nr = geo2.attributes.normal,
      p2 = geo2.attributes.position;
    if (nr.getZ(((NV / 2) | 0) * (NU + 1) + NU / 2) < 0) {
      const id = geo2.index.array;
      for (let i = 0; i < id.length; i += 3) {
        const t = id[i + 1];
        id[i + 1] = id[i + 2];
        id[i + 2] = t;
      }
      geo2.computeVertexNormals();
    }
  }
  const W = 512,
    texs = [],
    paint = (mode) => {
      const cv = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(W, W);
      cv.width = cv.height = W;
      const cx = cv.getContext('2d'),
        im = cx.createImageData(W, W),
        d = im.data,
        SS = 3;
      for (let j = 0; j < W; j++)
        for (let i = 0; i < W; i++) {
          let R = 0,
            G2 = 0,
            B2 = 0,
            n = 0;
          for (let q = 0; q < SS; q++)
            for (let p = 0; p < SS; p++) {
              const a = -A0 + (2 * A0 * (i + (p + 0.5) / SS)) / W,
                s = N0 + ((N1 - N0) * (j + (q + 0.5) / SS)) / W;
              const hl2 = spec.hairLine(a);
              if (s > hl2 + (spec.plateCut || !OLDP ? -0.001 : 0.012)) continue;
              const c = s > hl2 - 0.004 ? spec.hairC(s, a, ctx) : faceC(s, a, F, PAL, mode);
              if (c !== null) {
                R += c >> 16;
                G2 += (c >> 8) & 255;
                B2 += c & 255;
                n++;
              }
            }
          const o = ((W - 1 - j) * W + i) * 4;
          if (n) {
            d[o] = R / n;
            d[o + 1] = G2 / n;
            d[o + 2] = B2 / n;
            d[o + 3] = (255 * n) / (SS * SS);
          }
        }
      cx.putImageData(im, 0, 0);
      const t = new THREE.CanvasTexture(cv);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    };
  texs[0] = paint(0);
  const mat = new THREE.MeshToonMaterial({
    map: texs[0],
    gradientMap: GRAD,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: OLDP ? -4 : -1,
    polygonOffsetUnits: OLDP ? -40 : -6,
  });
  mat.userData.outlineParameters = { visible: false };
  const m = new THREE.Mesh(geo2, mat);
  m.renderOrder = 2;
  root.add(m);
  root.updateMatrixWorld(true);
  head.attach(m);
  return {
    m,
    mat,
    set(mode) {
      if (this.mode === mode) return;
      this.mode = mode;
      mat.map = texs[mode] ??= paint(mode);
    },
    warm() {
      for (let k = 1; k < 4; k++) texs[k] ??= paint(k);
    },
    mode: 0,
  };
}
