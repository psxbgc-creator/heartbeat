// 두 캐릭터의 생김새(색·눈·머리·옷). 둘 다 오리지널 성인 캐릭터.
// 린(RIN): 발차기 주력. 남색 높은 포니테일, 하늘색 눈, 빨간 트랙 재킷 + 검은 레깅스 + 흰 운동화.
// 마야(MAYA): 권투 주력. 꿀색 양갈래, 분홍 눈, 보라 민소매 상의 + 권투 트렁크 + 금색 글러브 + 권투화.
const TAU = Math.PI * 2,
  wrapA = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI,
  gauss = (x, c, w) => Math.exp(-(((x - c) / w) ** 2));
import { rinEyes } from './rin_eyes.js';
import { mixC } from './girl.js';
import { shade } from './loftkit.js';
// 사슬을 따라가는 로프트의 가중: 길이 s에서 이웃 두 뼈를 섞는다
const chainW = (pts, ids, headId) => {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(...pts[i].map((v, c) => v - pts[i - 1][c])));
  return (s) => {
    let i = 0;
    while (i < len.length - 2 && s > len[i + 1]) i++;
    const t = Math.min(1, Math.max(0, (s - len[i]) / (len[i + 1] - len[i]))),
      a = i === 0 ? headId : ids[i - 1],
      b2 = ids[Math.min(ids.length - 1, i)];
    return [
      [a, 1 - t],
      [b2, t],
    ];
  };
};
export const RIN = {
  name: '린',
  key: 'rin',
  armEase: 0.86,
  legEase: 0.94,
  pal: {
    skin: 0xf7d6c2,
    blush: 0xf2978d,
    white: 0xffffff,
    lash: 0x2a1416,
    pupil: 0x3a080c,
    iris: 0xc8262e,
    irisD: 0x5a0c16,
    irisL: 0xff7060,
    brow: 0x252c48,
    mouth: 0xc9505e,
    hair: 0x232a46,
    hairL: 0x44548c,
    jacket: 0xd92f3c,
    jacketD: 0xa61f2b,
    trim: 0xf5f2ec,
    black: 0x1d1e26,
    stripe: 0x35b8e0,
    ribbon: 0xe8414c,
    sole: 0x2a2c36,
  },
  headH: 0.34,
  eye: {
    noBrow: 1,
    ex: 0.43,
    ey: 0.175,
    ew: 0.33,
    eh: 0.074,
    tilt: 0.0,
    top: 1.0,
    browTilt: 0.3,
    mw: 0.05,
    smile: 0.012,
    eyeFn: () => undefined,
    extra: rinEyes(),
  }, // 눈은 사용자가 준 그림에서 잰 그대로(rin_eyes.js)
  hairLine: (a) => {
    const f = Math.abs(a),
      front = 0.318 - 0.03 * Math.abs(Math.sin(a * 8 + 0.4)) * (1 - 0.8 * (f > 0.6));
    return (
      front +
      (0.22 - front) * (f > 0.7 ? Math.min(1, (f - 0.7) / 0.5) : 0) +
      (0.04 - 0.22) * Math.min(1, Math.max(0, (f - 1.7) / 0.8)) -
      0.13 * gauss(f, 0.9, 0.1)
    );
  },
  hairVol: (n, a) => {
    const f = Math.abs(a);
    return (
      0.022 +
      0.012 * Math.min(1, Math.max(0, (f - 0.7) / 1.5)) +
      0.007 * Math.max(0, Math.sin(a * 7 + n * 8)) * (n > 0.32)
    );
  },
  hairC: (n, a, c) => {
    const g = 0.5 + 0.5 * Math.sin(a * 9 + n * 6);
    let col = c.mixC(c.PAL.hair, c.PAL.hairL, 0.35 * g);
    if (Math.abs(n - 0.4 + 0.012 * Math.sin(a * 11)) < 0.011 && Math.abs(a) < 2.2) col = c.mixC(col, 0x9fb4ff, 0.6);
    return col;
  }, // 윤기 띠
  hairParts: (c) => {
    const { b, HB, HZ, B, PAL } = c,
      pts = [
        [0, HB + 0.25, HZ - 0.09],
        [0, HB + 0.295, HZ - 0.17],
        [0, HB + 0.26, HZ - 0.26],
        [0, HB + 0.15, HZ - 0.31],
        [0, HB + 0.0, HZ - 0.32],
        [0, HB - 0.17, HZ - 0.3],
      ];
    const ids = c.addChain('pony', 'head', pts.slice(1), { stiff: 5, drag: 0.3, grav: 2.6 }),
      w = chainW(pts, ids, B.head);
    b.loft({
      pts,
      ref: [1, 0, 0],
      ds: 0.006,
      m: 18,
      round: 0.06,
      tile: [1024, 1024, 128, 512],
      keys: [
        [0, 0.03, 0.03, 0.03, 2],
        [0.07, 0.034, 0.034, 0.034, 2],
        [0.1, 0.027, 0.027, 0.027, 2],
        [0.19, 0.06, 0.046, 0.046, 2.1],
        [0.36, 0.058, 0.042, 0.042, 2.1],
        [0.52, 0.04, 0.03, 0.03, 2],
        [0.63, 0.007, 0.007, 0.007, 2],
      ],
      bump: (s, th) => 0.005 * Math.max(0, Math.sin(th * 5 + s * 12)) * (s > 0.14) + 0.009 * gauss(s, 0.1, 0.012),
      color: (s, p, th) =>
        Math.abs(s - 0.1) < 0.016
          ? PAL.ribbon
          : c.mixC(PAL.hair, PAL.hairL, 0.4 * (0.5 + 0.5 * Math.sin(th * 5 + s * 12))),
      weight: w,
    });
  },
  torsoC: (y, a, c) => {
    const P = c.PAL,
      f = Math.abs(a),
      HEM = c.waistY + 0.012,
      COL = c.shY + 0.052;
    if (y > c.chinY - 0.028) return P.skin;
    if (y > COL) return y > COL + 0.022 ? P.skin : P.trim; // 세운 깃
    if (y > HEM) {
      if (y > c.shY - 0.03 && f < (y - (c.shY - 0.03)) * 1.5)
        return f > (y - (c.shY - 0.03)) * 1.5 - 0.02 ? P.trim : P.black; // 지퍼를 조금 내린 V 안쪽은 검은 안감 옷
      if (f < 0.012) return P.jacketD;
      if (y < HEM + 0.022) return P.trim; // 지퍼 선, 밑단
      if (Math.abs(f - 1.25) < 0.05 && y < c.shY - 0.02) return P.jacketD;
      return P.jacket;
    }
    if (Math.abs(y - (c.waistY - 0.035)) < 0.006) return P.stripe; // 레깅스 허리선
    return Math.abs(f - Math.PI / 2) < 0.07 && y < c.waistY - 0.041 ? P.stripe : P.black;
  },
  torsoBump: (y, a, c) =>
    0.008 * c.sstep(c.waistY + 0.006, c.waistY + 0.018, y) * (1 - c.sstep(c.shY + 0.07, c.shY + 0.08, y)) +
    0.006 * gauss(y, c.shY + 0.062, 0.012),
  shoulderC: (y, a, c) => RIN.torsoC(Math.min(y, c.shY + 0.03), a, c),
  armC: (s, c) => {
    const P = c.PAL,
      CUFF = c.la + c.lf - 0.028;
    if (s > CUFF) return P.skin;
    if (s > CUFF - 0.022) return P.trim;
    return (s > 0.07 && s < 0.082) || (s > 0.094 && s < 0.106) ? P.trim : P.jacket;
  },
  armBump: (s, c) => 0.006 * (1 - c.sstep(c.la + c.lf - 0.03, c.la + c.lf - 0.024, s)),
  legC: (s, th, c) => {
    const P = c.PAL,
      L = c.lt + c.ls;
    if (s > L - 0.075) return s > L - 0.055 ? P.trim : P.jacket;
    if (s > c.lt + c.ls * 0.55) return P.skin;
    if (s > c.lt + c.ls * 0.55 - 0.012) return P.stripe;
    return Math.abs(wrapA(th)) < 0.16 ? P.stripe : P.black;
  },
  legBump: (s, th, c) => 0.006 * c.sstep(c.lt + c.ls - 0.08, c.lt + c.ls - 0.07, s),
  shoe: { high: 0.008 },
  shoeC: (s, p, fl, c) =>
    p.y < 0.016
      ? c.PAL.sole
      : p.y < 0.026
        ? c.PAL.trim
        : s > fl - 0.05
          ? c.PAL.trim
          : Math.abs(s - 0.07) < 0.012
            ? c.PAL.jacket
            : c.PAL.trim,
};
export const MAYA = {
  name: '마야',
  key: 'maya',
  glove: true,
  armEase: 0.92,
  legEase: 0.98,
  body: { f_fit: 0.85, f_avg: 0.15 },
  pal: {
    skin: 0xf3c9aa,
    blush: 0xf08f86,
    white: 0xffffff,
    lash: 0x2a1a14,
    pupil: 0x2a0e1c,
    iris: 0xe6558f,
    irisD: 0x7c1f4c,
    irisL: 0xffb9d6,
    brow: 0xb98a3c,
    mouth: 0xc4485a,
    hair: 0xf0bf5c,
    hairL: 0xffe9a8,
    top: 0x6b40ba,
    topD: 0x4a2a8a,
    gold: 0xf4b62e,
    trunks: 0x27243c,
    glove: 0xf39a28,
    gloveD: 0xc9701a,
    boot: 0xf5f2ec,
    sole: 0x2a2c36,
  },
  headH: 0.34,
  eye: {
    ex: 0.385,
    ey: 0.18,
    ew: 0.27,
    eh: 0.072,
    irisW: 0.8,
    tilt: -0.06,
    top: 0.92,
    browTilt: -0.15,
    mw: 0.058,
    smile: 0.02,
    fang: 1,
  },
  hairLine: (a) => {
    const f = Math.abs(a),
      front = 0.318 - 0.02 * Math.abs(Math.sin(a * 5)) - 0.03 * gauss(a, 0, 0.07) * 0;
    return (
      front +
      (0.2 - front) * Math.min(1, Math.max(0, (f - 0.72) / 0.4)) +
      (0.05 - 0.2) * Math.min(1, Math.max(0, (f - 1.7) / 0.8)) -
      0.09 * gauss(f, 0.88, 0.12)
    );
  },
  hairVol: (n, a) => {
    const f = Math.abs(a);
    return (
      0.026 +
      0.01 * Math.min(1, Math.max(0, (f - 0.7) / 1.5)) +
      0.006 * Math.max(0, Math.sin(a * 6 + n * 7)) * (n > 0.32)
    );
  },
  hairC: (n, a, c) => {
    const g = 0.5 + 0.5 * Math.sin(a * 8 + n * 5);
    let col = c.mixC(c.PAL.hair, c.PAL.hairL, 0.3 * g);
    if (Math.abs(n - 0.4 + 0.012 * Math.sin(a * 10)) < 0.012 && Math.abs(a) < 2.2) col = c.mixC(col, 0xffffff, 0.55);
    return col;
  },
  hairParts: (c) => {
    const { b, HB, HZ, B, PAL } = c;
    for (const sg of [1, -1]) {
      const pts = [
        [sg * 0.09, HB + 0.205, HZ - 0.06],
        [sg * 0.155, HB + 0.24, HZ - 0.095],
        [sg * 0.2, HB + 0.155, HZ - 0.13],
        [sg * 0.21, HB + 0.025, HZ - 0.14],
        [sg * 0.195, HB - 0.105, HZ - 0.125],
      ];
      const ids = c.addChain('tail' + (sg > 0 ? 'L' : 'R'), 'head', pts.slice(1), { stiff: 6, drag: 0.32, grav: 2.4 }),
        w = chainW(pts, ids, B.head);
      b.loft({
        pts,
        ref: [0, 0, 1],
        ds: 0.006,
        m: 16,
        round: 0.05,
        tile: [1024 + (sg > 0 ? 0 : 128), 1024, 128, 512],
        keys: [
          [0, 0.028, 0.028, 0.028, 2],
          [0.055, 0.03, 0.03, 0.03, 2],
          [0.078, 0.026, 0.026, 0.026, 2],
          [0.15, 0.05, 0.042, 0.042, 2.1],
          [0.28, 0.048, 0.04, 0.04, 2.1],
          [0.4, 0.03, 0.026, 0.026, 2],
          [0.47, 0.006, 0.006, 0.006, 2],
        ],
        bump: (s, th) => 0.004 * Math.max(0, Math.sin(th * 5 + s * 14)) * (s > 0.12) + 0.008 * gauss(s, 0.078, 0.01),
        color: (s, p, th) =>
          Math.abs(s - 0.078) < 0.014
            ? PAL.top
            : c.mixC(PAL.hair, PAL.hairL, 0.35 * (0.5 + 0.5 * Math.sin(th * 5 + s * 14))),
        weight: w,
      });
    }
  },
  torsoC: (y, a, c) => {
    const P = c.PAL,
      f = Math.abs(a),
      HEM = c.waistY - 0.018,
      NK = c.shY + 0.06;
    if (y > NK) return P.skin;
    if (y > NK - 0.014) return P.gold; // 목둘레 금색 단
    if (y > HEM) {
      if (y < HEM + 0.016) return P.gold;
      if (Math.abs(f - 1.3) < 0.045 && y < c.shY - 0.03) return P.topD;
      return f < 0.5 && Math.abs(y - (c.shY - 0.075) - 0.06 * (a + 0.0)) < 0.011 ? P.gold : P.top;
    } // 가슴을 가로지르는 금색 사선 한 줄
    if (y > HEM - 0.034) return Math.abs(a) < 0.1 ? P.trunks : P.gold; // 트렁크 허리 밴드
    return Math.abs(f - Math.PI / 2) < 0.1 ? P.gold : P.trunks;
  },
  torsoBump: (y, a, c) =>
    0.01 * (1 - c.sstep(c.waistY - 0.024, c.waistY - 0.014, y)) + 0.004 * gauss(y, c.waistY - 0.035, 0.016),
  shoulderC: (y, a, c) => MAYA.torsoC(Math.min(y, c.shY + 0.03), a, c),
  armC: (s, c) => c.PAL.skin,
  gloveC: (s, th, c) => (s < 0.05 ? c.PAL.boot : Math.abs(s - 0.058) < 0.007 ? c.PAL.gloveD : c.PAL.glove),
  legC: (s, th, c) => {
    const P = c.PAL,
      SH = 0.15,
      BOOT = c.lt + c.ls * 0.42,
      t = wrapA(th);
    if (s < SH) return s > SH - 0.014 ? P.gold : Math.abs(t) < 0.2 ? P.gold : P.trunks;
    if (s < BOOT) return P.skin;
    if (s < BOOT + 0.016) return P.gold;
    if (Math.abs(wrapA(th - Math.PI / 2)) < 0.3 && Math.floor((s - BOOT) / 0.012) % 2 === 0) return P.top;
    return P.boot;
  }, // 권투화 앞 끈
  legBump: (s, th, c) =>
    0.014 * (1 - c.sstep(0.142, 0.154, s)) * c.sstep(-0.04, 0.0, s) +
    0.006 * c.sstep(c.lt + c.ls * 0.42 - 0.006, c.lt + c.ls * 0.42 + 0.002, s),
  shoe: { high: 0.012 },
  shoeC: (s, p, fl, c) => (p.y < 0.016 ? c.PAL.sole : s > fl - 0.055 ? c.PAL.top : c.PAL.boot),
};

// 치마: 허리에서 내려오는 한 덩어리. 아래로 갈수록 그쪽 다리를 따라간다.
const SKIRT_A = !(typeof location !== 'undefined' && new URLSearchParams(location.search).get('plate') === '0');
const skirt = (c, o) => {
  const { b, B, hz, waistY } = c,
    top = waistY + 0.02,
    L = o.len;
  b.loft({
    pts: [
      [0, top, hz],
      [0, top - L, hz],
    ],
    ref: [0, 0, 1],
    ds: 0.008,
    m: 30,
    round: 0.02,
    solo: !!o.flat,
    /* 평평한 밑단은 따로 떠서 다리와 녹아 붙지 않게 */ tile: [1344, 1024, 512, 512],
    keys: [
      ...(SKIRT_A
        ? (() => {
            const w0 = (o.w0 ?? 0.125) * 0.82,
              d0 = (o.d0 ?? 0.1) * 0.82,
              r = (t) => [
                t * (L - 0.012),
                w0 + (o.w2 - w0) * t ** 0.85,
                d0 + (o.d2 - d0) * t ** 0.85,
                (d0 + (o.d2 - d0) * t ** 0.85) * (1 + 0.08 * Math.sin(Math.PI * t)),
                2,
              ];
            return [[0, w0 * 0.6, d0 * 0.6, d0 * 0.6, 2], [0.012, w0, d0, d0, 2], r(0.2), r(0.45), r(0.7)];
          })() /* A라인: 허리(몸통 안쪽)에서 밑단까지 고르게 퍼진다 */
        : [
            [0, o.w0 ?? 0.125, o.d0 ?? 0.1, o.d0 ?? 0.1, 2],
            [0.09, o.w1 ?? 0.175, o.d1 ?? 0.135, (o.d1 ?? 0.135) * 1.1, 2],
          ]),
      [L - 0.012, o.w2, o.d2, o.d2, 2],
      [L, o.w2 * 0.97, o.d2 * 0.97, o.d2 * 0.97, 2],
      ...(o.flat
        ? [
            [L + 0.01, o.w2 * 0.9, o.d2 * 0.9, o.d2 * 0.9, 2],
            [L + 0.016, o.w2 * 0.35, o.d2 * 0.35, o.d2 * 0.35, 2],
          ] /* 밑단을 평평하게 닫는다(아래로 뾰족하지 않게) */
        : [
            [L + 0.03, o.w2 * 0.72, o.d2 * 0.72, o.d2 * 0.72, 2],
            [L + 0.065, o.w2 * 0.3, o.d2 * 0.3, o.d2 * 0.3, 2],
          ]),
    ],
    bump: (s, th) => o.bump?.(s, th) ?? 0,
    color: (s, p) => o.color(s, Math.atan2(p.z - hz, p.x), p),
    weight: (s, p) => {
      const t = (o.follow ?? 0.6) * c.sstep(0.06, L, s) * c.sstep(0.0, 0.07, Math.abs(p.x));
      return [
        [B.hips, 1 - t],
        [B[p.x > 0 ? 'legL' : 'legR'], t],
      ];
    },
  });
  b.L[b.L.length - 1].prio = () => 0.06;
};
// 아리아(ARIA): 공주. 은보라 긴 머리 + 금 티아라, 분홍 드레스(부푼 소매, 무릎 치마), 긴 흰 장갑, 별 지팡이.
export const ARIA = {
  name: '아리아',
  key: 'aria',
  ahoge: 0,
  handSkin: 0xfffaf5,
  armEase: 0.86,
  legEase: 0.94,
  pal: {
    skin: 0xfbe0d2,
    blush: 0xf7a0aa,
    white: 0xffffff,
    lash: 0x3a2636,
    pupil: 0x2a1440,
    iris: 0xb06cf2,
    irisD: 0x4f2a9c,
    irisL: 0xf0d8ff,
    brow: 0xb8a8d8,
    mouth: 0xdc607c,
    hair: 0xcfc2f2,
    hairL: 0xffffff,
    dress: 0xff9cc4,
    dressD: 0xe86aa2,
    cream: 0xfffaf5,
    gold: 0xf6c445,
    gem: 0x5ad1ff,
    sole: 0xc9a030,
  },
  headH: 0.34,
  eye: { ex: 0.38, ey: 0.18, ew: 0.255, eh: 0.08, tilt: -0.1, top: 0.95, browTilt: -0.1, mw: 0.044, smile: 0.014 },
  hairLine: (a) => {
    const f = Math.abs(a),
      front = 0.345 - 0.075 * Math.min(1, f / 0.62) ** 1.5;
    return (
      front +
      (0.2 - front) * Math.min(1, Math.max(0, (f - 0.74) / 0.4)) +
      (0.05 - 0.2) * Math.min(1, Math.max(0, (f - 1.7) / 0.8)) -
      0.12 * gauss(f, 0.9, 0.11)
    );
  },
  hairVol: (n, a) => {
    const f = Math.abs(a);
    return (
      0.024 +
      0.012 * Math.min(1, Math.max(0, (f - 0.7) / 1.5)) +
      0.006 * Math.max(0, Math.sin(a * 6 + n * 9)) * (n > 0.3)
    );
  },
  hairC: (n, a, c) => {
    const g = 0.5 + 0.5 * Math.sin(a * 7 + n * 9);
    let col = c.mixC(c.PAL.hair, c.PAL.hairL, 0.4 * g);
    if (Math.abs(n - 0.41 + 0.01 * Math.sin(a * 9)) < 0.012 && Math.abs(a) < 2.2) col = c.mixC(col, 0xffffff, 0.75);
    return col;
  },
  hairParts: (c) => {
    const { b, HB, HZ, B, PAL, P, HH } = c;
    {
      const pts = [
        [0, HB + 0.21, HZ - 0.085],
        [0, HB + 0.1, HZ - 0.15],
        [0, HB - 0.05, HZ - 0.165],
        [0, HB - 0.2, HZ - 0.16],
        [0, HB - 0.36, HZ - 0.15],
        [0, HB - 0.5, HZ - 0.14],
      ]; // 허리까지 오는 물결 머리
      const ids = c.addChain('back', 'head', pts.slice(1), { stiff: 6, drag: 0.34, grav: 3 }),
        w = chainW(pts, ids, B.head);
      b.loft({
        pts,
        ref: [1, 0, 0],
        ds: 0.007,
        m: 22,
        round: 0.05,
        tile: [1024, 1024, 256, 512],
        keys: [
          [0, 0.04, 0.085, 0.085, 2.2],
          [0.12, 0.05, 0.125, 0.125, 2.3],
          [0.3, 0.05, 0.14, 0.14, 2.3],
          [0.5, 0.045, 0.13, 0.13, 2.3],
          [0.66, 0.035, 0.09, 0.09, 2.2],
          [0.73, 0.008, 0.02, 0.02, 2],
        ],
        bump: (s, th) => 0.006 * Math.max(0, Math.sin(th * 4 + s * 26)) * (s > 0.08),
        color: (s, p, th) => c.mixC(PAL.hair, PAL.hairL, 0.45 * (0.5 + 0.5 * Math.sin(th * 4 + s * 26))),
        weight: w,
      });
    }
    {
      const y = HB + HH - 0.03,
        z = HZ + 0.03; // 티아라: 금 띠 + 뾰족한 꼭지 셋(가운데 보석)
      b.loft({
        pts: [
          [-0.1, y - 0.035, z - 0.01],
          [-0.055, y + 0.012, z + 0.045],
          [0, y + 0.03, z + 0.062],
          [0.055, y + 0.012, z + 0.045],
          [0.1, y - 0.035, z - 0.01],
        ],
        ref: [0, 1, 0],
        ds: 0.004,
        m: 10,
        solo: true,
        tile: [1920, 1024, 64, 64],
        keys: [
          [0, 0.007, 0.009, 0.009, 2],
          [0.26, 0.007, 0.009, 0.009, 2],
        ],
        color: () => PAL.gold,
        weight: () => [[B.head, 1]],
      });
      for (const [x, h, r] of [
        [0, 0.07, 0.02],
        [-0.052, 0.045, 0.013],
        [0.052, 0.045, 0.013],
      ]) {
        const by = y + 0.03 - Math.abs(x) * 0.33,
          bz = z + 0.062 - Math.abs(x) * 0.32;
        b.loft({
          pts: [
            [x, by, bz],
            [x, by + h, bz + 0.004],
          ],
          ref: [1, 0, 0],
          ds: 0.004,
          m: 10,
          solo: true,
          tile: [1920, 1088 + (x > 0 ? 64 : x < 0 ? 128 : 0), 64, 64],
          keys: [
            [0, 0.006, r, r, 2],
            [h * 0.45, 0.008, r * 1.1, r * 1.1, 2],
            [h, 0.003, 0.003, 0.003, 2],
          ],
          color: (s) => (x === 0 && Math.abs(s - h * 0.42) < 0.014 ? PAL.gem : PAL.gold),
          weight: () => [[B.head, 1]],
        });
      }
    }
    skirt(c, {
      len: 0.44,
      w2: 0.3,
      d2: 0.27,
      follow: 0.5,
      flat: 1,
      bump: (s, th) => 0.012 * Math.max(0, Math.sin(th * 9)) * c.sstep(0.1, 0.4, s),
      color: (s, a) =>
        s > 0.443
          ? PAL.dressD
          : s > 0.41
            ? PAL.cream
            : s > 0.395
              ? PAL.gold
              : s < 0.03
                ? PAL.gold
                : Math.abs(Math.sin(a * 4.5)) < 0.16 + 0.5 * (1 - c.sstep(0, 0.3, s)) * 0
                  ? PAL.dressD
                  : PAL.dress,
    });
    {
      const H = P.handR,
        cx = H[0] - 0.03,
        cy = H[1] - 0.04; // 별 지팡이(오른손에 고정)
      b.loft({
        pts: [
          [cx, cy, H[2] - 0.11],
          [cx, cy, H[2] + 0.4],
        ],
        ref: [0, 1, 0],
        ds: 0.005,
        m: 12,
        solo: true,
        tile: [1856, 1024, 64, 256],
        keys: [
          [0, 0.004, 0.004, 0.004, 2],
          [0.012, 0.014, 0.014, 0.014, 2],
          [0.03, 0.009, 0.009, 0.009, 2],
          [0.4, 0.009, 0.009, 0.009, 2],
          [0.42, 0.02, 0.02, 0.02, 2],
          [0.44, 0.012, 0.012, 0.012, 2],
          [0.455, 0.04, 0.04, 0.04, 2],
          [0.5, 0.055, 0.055, 0.055, 2],
          [0.548, 0.02, 0.02, 0.02, 2],
          [0.58, 0.004, 0.004, 0.004, 2],
        ],
        color: (s) =>
          s > 0.445 ? (s > 0.465 && s < 0.54 ? PAL.gem : PAL.gold) : s > 0.4 || s < 0.03 ? PAL.gold : PAL.cream,
        weight: () => [[B.handR, 1]],
      });
    }
  },
  torsoC: (y, a, c) => {
    const P = c.PAL,
      f = Math.abs(a),
      NK = c.shY + 0.035;
    if (y > c.chinY - 0.028) return P.skin;
    if (y > NK + 0.012) return Math.abs(y - (c.shY + 0.085)) < 0.007 ? P.gold : P.skin;
    if (y > NK) return P.gold; // 목걸이, 네모 목선 금테
    if (y < c.waistY + 0.03) return y > c.waistY ? P.gold : P.dress;
    if (f < 0.34)
      return f > 0.31 ? P.gold : Math.abs((((y - c.waistY) / 0.03) % 1) - 0.5) < 0.12 && f < 0.16 ? P.gold : P.cream;
    return P.dress;
  }, // 가운데 흰 판 + 금 끈
  torsoBump: (y, a, c) => 0.004,
  shoulderC: (y, a, c) => c.PAL.cream,
  shoulderS: 0.035,
  armC: (s, c) => {
    const P = c.PAL;
    if (s < 0.105) return s > 0.092 ? P.gold : P.cream;
    if (s < c.la - 0.04) return P.skin;
    return s < c.la - 0.028 ? P.gold : P.cream;
  },
  armBump: (s, c) => 0.03 * Math.exp(-(((s - 0.045) / 0.045) ** 2)) + 0.003 * c.sstep(c.la - 0.045, c.la - 0.035, s),
  legC: (s, th, c) => 0xfff3ee,
  legBump: () => 0,
  shoe: { high: 0.004 },
  shoeC: (s, p, fl, c) => (p.y < 0.016 ? c.PAL.sole : s > fl - 0.05 ? c.PAL.gold : c.PAL.dress),
};
// 유메(YUME): 지뢰계(검정+분홍, 리본·프릴 + 초커). 검은 일자 앞머리와 가는 양갈래(끝은 분홍), 큰 리본, 분홍 블라우스 + 검은 멜빵 주름치마, 니삭스, 통굽 구두.
export const YUME = {
  name: '유메',
  key: 'yume',
  ahoge: 0,
  armEase: 0.9,
  legEase: 0.96,
  body: { f_fit: 0.5, f_avg: 0.5 },
  pal: {
    skin: 0xfde6dc,
    blush: 0xff8fa8,
    white: 0xffffff,
    lash: 0x16121a,
    pupil: 0x1a0a12,
    iris: 0xe0507e,
    irisD: 0x5c1232,
    irisL: 0xffc4d6,
    brow: 0x2a2230,
    mouth: 0xc8506a,
    hair: 0x1d1a24,
    hairL: 0x4b3d5c,
    pink: 0xffa9cb,
    pinkD: 0xf27aa8,
    black: 0x17151c,
    cream: 0xfff6f8,
    hot: 0xff3d8f,
    sole: 0x0e0d12,
  },
  headH: 0.34,
  eye: {
    ex: 0.385,
    ey: 0.178,
    ew: 0.262,
    eh: 0.08,
    tilt: -0.16,
    top: 0.9,
    browTilt: -0.3,
    mw: 0.036,
    smile: -0.006,
    shadow: 0xf58a9c,
  },
  hairLine: (a) => {
    const f = Math.abs(a),
      front = 0.292 + 0.004 * Math.sin(a * 40);
    return (
      front +
      (0.2 - front) * Math.min(1, Math.max(0, (f - 0.7) / 0.3)) +
      (0.05 - 0.2) * Math.min(1, Math.max(0, (f - 1.7) / 0.8)) -
      0.15 * gauss(f, 0.86, 0.1)
    );
  },
  hairVol: (n, a) => {
    const f = Math.abs(a);
    return 0.024 + 0.01 * Math.min(1, Math.max(0, (f - 0.7) / 1.5));
  },
  hairC: (n, a, c) => {
    let col = c.mixC(c.PAL.hair, c.PAL.hairL, 0.3 * (0.5 + 0.5 * Math.sin(a * 22)));
    if (Math.abs(n - 0.4) < 0.011 && Math.abs(a) < 2.2) col = c.mixC(col, 0xd8c8ff, 0.6);
    return col;
  },
  hairParts: (c) => {
    const { b, HB, HZ, B, PAL, HH } = c;
    for (const sg of [1, -1]) {
      const pts = [
        [sg * 0.1, HB + 0.15, HZ - 0.075],
        [sg * 0.165, HB + 0.13, HZ - 0.1],
        [sg * 0.19, HB + 0.02, HZ - 0.1],
        [sg * 0.195, HB - 0.14, HZ - 0.085],
        [sg * 0.19, HB - 0.3, HZ - 0.07],
      ];
      const ids = c.addChain('tail' + (sg > 0 ? 'L' : 'R'), 'head', pts.slice(1), { stiff: 5, drag: 0.3, grav: 3 }),
        w = chainW(pts, ids, B.head);
      b.loft({
        pts,
        ref: [0, 0, 1],
        ds: 0.006,
        m: 14,
        round: 0.05,
        tile: [1024 + (sg > 0 ? 0 : 128), 1024, 128, 512],
        keys: [
          [0, 0.024, 0.024, 0.024, 2],
          [0.05, 0.026, 0.026, 0.026, 2],
          [0.07, 0.05, 0.03, 0.03, 2],
          [0.09, 0.024, 0.024, 0.024, 2],
          [0.16, 0.034, 0.03, 0.03, 2.1],
          [0.36, 0.03, 0.026, 0.026, 2.1],
          [0.5, 0.02, 0.018, 0.018, 2],
          [0.56, 0.004, 0.004, 0.004, 2],
        ],
        color: (s, p, th) =>
          Math.abs(s - 0.07) < 0.02
            ? PAL.hot
            : s > 0.4
              ? c.mixC(PAL.hair, PAL.pink, c.sstep(0.38, 0.46, s))
              : c.mixC(PAL.hair, PAL.hairL, 0.3 * (0.5 + 0.5 * Math.sin(th * 5))),
        weight: w,
      });
    }
    {
      const y = HB + HH - 0.03,
        z = HZ - 0.01; // 머리 위 큰 리본
      b.loft({
        pts: [
          [-0.14, y + 0.045, z],
          [-0.07, y + 0.03, z],
          [0, y, z + 0.005],
          [0.07, y + 0.03, z],
          [0.14, y + 0.045, z],
        ],
        ref: [0, 0, 1],
        ds: 0.005,
        m: 14,
        solo: true,
        tile: [1856, 1024, 128, 128],
        keys: [
          [0, 0.05, 0.012, 0.012, 2.4],
          [0.06, 0.052, 0.016, 0.016, 2.4],
          [0.13, 0.016, 0.014, 0.014, 2],
          [0.15, 0.024, 0.022, 0.022, 2],
          [0.17, 0.016, 0.014, 0.014, 2],
          [0.24, 0.052, 0.016, 0.016, 2.4],
          [0.3, 0.05, 0.012, 0.012, 2.4],
        ],
        color: (s) => (Math.abs(s - 0.15) < 0.022 ? PAL.hot : PAL.black),
        weight: () => [[B.head, 1]],
      });
    }
    skirt(c, {
      len: 0.27,
      w2: 0.235,
      d2: 0.21,
      follow: 0.55,
      flat: 1,
      bump: (s, th) => 0.008 * Math.abs(Math.sin(th * 11)) * c.sstep(0.03, 0.2, s),
      color: (s, a) =>
        s > 0.273
          ? PAL.black
          : s > 0.255
            ? PAL.cream
            : s > 0.24
              ? PAL.pink
              : s < 0.035
                ? Math.abs(a - Math.PI / 2) < 0.12
                  ? PAL.hot
                  : PAL.black
                : Math.sin(a * 22) > 0.86
                  ? 0x2a2630
                  : PAL.black,
    });
  },
  torsoC: (y, a, c) => {
    const P = c.PAL,
      f = Math.abs(a),
      NK = c.shY + 0.05;
    if (y > c.chinY - 0.028) return P.skin;
    if (y > NK + 0.03) return Math.abs(y - (c.shY + 0.1)) < 0.011 ? (f < 0.12 ? P.hot : P.black) : P.skin; // 초커(가운데 하트색)
    if (y < c.waistY + 0.02) return P.black;
    if (y > NK - 0.05 - f * 0.05) return y > NK - 0.035 - f * 0.05 ? P.black : P.cream; // 큰 검은 깃 + 흰 단
    if (f < 0.1 && y > c.shY - 0.1)
      return Math.abs(y - (c.shY - 0.045)) < 0.03 - f * 0.12 ? P.black : f < 0.022 ? P.black : P.pink; // 리본 타이
    if (Math.abs(f - 0.42) < 0.045 && f < 2) return P.black; // 멜빵
    return Math.abs(Math.sin(a * 14)) < 0.08 ? P.pinkD : P.pink;
  },
  torsoBump: (y, a, c) =>
    0.007 * c.sstep(c.waistY + 0.015, c.waistY + 0.03, y) * (1 - c.sstep(c.shY + 0.075, c.shY + 0.085, y)),
  shoulderC: (y, a, c) => c.PAL.pink,
  armC: (s, c) => {
    const P = c.PAL,
      E = c.la + c.lf;
    if (s > E - 0.012) return P.cream;
    if (s > E - 0.03) return P.black;
    return P.pink;
  },
  armBump: (s, c) =>
    0.01 +
    0.022 * c.sstep(c.la * 0.6, c.la + c.lf - 0.02, s) * (1 - c.sstep(c.la + c.lf - 0.012, c.la + c.lf, s)) +
    0.012 * Math.exp(-(((s - 0.04) / 0.04) ** 2)),
  legC: (s, th, c) => {
    const P = c.PAL,
      SK = c.lt * 0.62;
    if (s < SK - 0.1) return P.skin;
    if (s < SK) return P.skin;
    if (s < SK + 0.05) return (s - SK > 0.012 && s - SK < 0.022) || (s - SK > 0.03 && s - SK < 0.04) ? P.pink : P.black;
    return P.black;
  }, // 분홍 두 줄 니삭스
  legBump: (s, th, c) => 0.004 * c.sstep(c.lt * 0.62 - 0.004, c.lt * 0.62 + 0.004, s),
  shoe: { high: 0.03 },
  shoeC: (s, p, fl, c) =>
    p.y < 0.03 ? (p.y > 0.02 ? c.PAL.hot : c.PAL.sole) : Math.abs(s - 0.09) < 0.012 ? c.PAL.pink : c.PAL.black,
};
export const SPECS = { rin: RIN, maya: MAYA, aria: ARIA, yume: YUME };
// 맥스(MAX): 근육질 레슬러. 빨간 복면(금 V 무늬, 흰 눈테), 맨 상체, 금 챔피언 벨트, 빨간 트렁크, 무릎 보호대, 레슬링 부츠.
import MT from './maleTable.json';
export const MAX = {
  name: '맥스',
  key: 'max',
  ahoge: 0,
  table: MT,
  body: { m_fit: 0.85, m_big: 0.15 },
  S: 1.02,
  LEG: 1.1,
  shW: 1.16,
  headH: 0.285,
  headW: 1.06,
  jaw: 0.42,
  neckW: 1.55,
  handSize: 1.18,
  headR: 0.16,
  crotchUp: 0.13,
  crotchCap: 0.45,
  thighOut: 0.04,
  legSpread: 0.05,
  armEase: 1.32,
  legEase: 1.04,
  torsoEase: (y) => {
    const t = Math.min(1, Math.max(0, (y - 0.98) / 0.36));
    return [0.84 + 0.48 * t * (2 - t), 0.94 + 0.16 * t];
  }, // 허리는 좁게, 가슴·어깨는 넓게(역삼각형)(역삼각형)
  pal: {
    skin: 0xe8b08a,
    blush: 0xe08a70,
    white: 0xffffff,
    lash: 0x1e1418,
    pupil: 0x140a06,
    iris: 0xd99a2b,
    irisD: 0x6a3a10,
    irisL: 0xffe0a0,
    brow: 0x2a1a14,
    mouth: 0x8a3a34,
    mask: 0xd8263a,
    maskD: 0x9c1426,
    gold: 0xffc63a,
    goldD: 0xc88a10,
    trunk: 0xd8263a,
    black: 0x1c1a22,
    sole: 0xf2f2f2,
  },
  eye: {
    male: 1,
    ex: 0.34,
    ey: 0.225,
    ew: 0.17,
    eh: 0.036,
    tilt: 0.34,
    top: 2.2,
    browTilt: 0,
    mw: 1e-5,
    smile: 0,
    noBlush: 1,
    noNose: 1,
    noBrow: 1,
    extra: (s, a, mode, c) => {
      const P = MAX.pal,
        f = Math.abs(a);
      if (s < 0.158 && f < 0.95) {
        // 드러난 턱: 수염 자국, 굵은 입
        const my = 0.108,
          mw = 0.2;
        if (mode === 3) {
          if (f < mw && s < my + 0.012 && s > my - 0.022 + 0.6 * (a / mw) ** 2 * 0.02)
            return Math.abs(s - my + 0.002) < 0.006 && f < mw * 0.85 ? 0xffffff : 0x5a1e1e;
        } // 크게 웃는 입(이)
        else if (mode === 2) {
          if (f < mw && Math.abs(s - my) < 0.009) return Math.abs(s - my) < 0.004 ? 0xffffff : 0x5a1e1e;
        } // 이 악문 입
        else if (f < mw && Math.abs(s - my - 0.01 * (a / mw) ** 2) < 0.0035) return 0x5a1e1e; // 다문 입(입꼬리 살짝 올림)
        if (Math.abs(s - my + 0.035) < 0.0025 && f < 0.07) return 0xb07a5a; // 턱 갈라짐
        return undefined;
      }
      return undefined;
    },
  },
  hairLine: () => 9,
  hairVol: () => 0,
  hairC: (n, a, c) => c.PAL.mask,
  headC: (n, a, c) => {
    const P = c.PAL,
      F = MAX.eye,
      f = Math.abs(a);
    for (const sg of [-1, 1]) {
      const e = Math.hypot((a - sg * F.ex) / (F.ew * 1.5), (n - F.ey - 0.004) / (F.eh * 1.9));
      if (e < 1) return e > 0.8 ? P.white : P.skin;
    } // 눈구멍 + 흰 테
    if (n < 0.158 && f < 0.95) {
      const t =
        Math.min(1, Math.max(0, (0.15 - n) / 0.05)) *
        Math.min(1, Math.max(0, (f - 0.06) / 0.14)) *
        (Math.abs(n - 0.108) < 0.016 && f < 0.24 ? 0.25 : 1);
      return mixC(P.skin, 0xa87458, 0.55 * t);
    } // 드러난 입·턱(수염 자국 그늘)
    if (n < 0.176 && f < 1.0) return P.gold; // 아래 금테
    if (f < 0.7 && Math.abs(n - (0.29 + f * 0.24)) < 0.022 && n < 0.47) return P.gold; // 이마 V 무늬
    if (f > 2.75 && Math.abs(((n * 40) % 1) - 0.5) < 0.18 && n < 0.42) return P.black; // 뒤 끈
    return Math.abs(f - 1.3) < 0.035 && n > 0.17 && n < 0.45 ? P.maskD : P.mask;
  },
  torsoC: (y, a, c) => {
    const P = c.PAL,
      f = Math.abs(a),
      W = c.waistY;
    if (y > W + 0.035) return P.skin;
    if (y > W - 0.04)
      return f < 0.32
        ? Math.hypot(a / 0.22, (y - W) / 0.033) < 0.55
          ? P.goldD
          : P.gold
        : Math.abs(y - W) < 0.03
          ? P.gold
          : P.goldD; // 챔피언 벨트(가운데 큰 판)
    return Math.abs(y - (W - 0.05)) < 0.008 ? P.gold : P.trunk;
  },
  torsoBump: (y, a, c) => {
    const f = Math.abs(a),
      C = c.chestY,
      W = c.waistY;
    let b = 0;
    b += 0.024 * gauss(f, 0.42, 0.28) * gauss(y, C - 0.06, 0.07) * Math.min(1, f / 0.12); // 가슴
    if (f < 0.32 && y > W + 0.06 && y < C - 0.14)
      b += 0.006 * Math.abs(Math.sin(((y - W) / 0.055) * Math.PI)) * Math.min(1, Math.abs(a) / 0.04); // 배 근육
    b += 0.012 * gauss(f, 1.5, 0.4) * gauss(y, C - 0.05, 0.12); // 옆구리 등근육
    if (y < W + 0.045 && y > W - 0.045) b += 0.01;
    return b;
  },
  shoulderC: (y, a, c) => c.PAL.skin,
  armC: (s, c) => {
    const P = c.PAL,
      E = c.la + c.lf;
    if (s > E - 0.065) return Math.abs(((s * 60) % 1) - 0.5) < 0.12 ? 0xdedede : P.white;
    if (s > 0.1 && s < 0.13) return P.gold;
    return P.skin;
  },
  shoulderS: 0.035, // 팔 띠는 어깨 이음매(몸통·팔 경계)에서 떨어진 곳에
  armBump: (s, c) =>
    0.024 * gauss(s, c.la * 0.5, c.la * 0.22) +
    0.02 * gauss(s, 0.02, 0.06) +
    0.014 * gauss(s, c.la + c.lf * 0.28, c.lf * 0.28) +
    (s > 0.1 && s < 0.13 ? 0.006 : 0) +
    (s > c.la + c.lf - 0.065 ? 0.004 : 0),
  legC: (s, th, c, p) => {
    const P = c.PAL,
      K = c.lt;
    if (p) {
      /* 레슬링 브리프(차렷 자세 기준 위치로 칠함): 가랑이는 깊게, 엉덩이 옆은 높게 파이고, 뒤는 엉덩이를 덮는다 */ const lx =
          Math.abs(c.P.legL[0]),
        u = Math.min(1, Math.abs(p.x) / (lx * 1.7)),
        bk = p.z < c.hz ? Math.min(1, (c.hz - p.z) / 0.08) : 0,
        hem = c.hipY - 0.27 + 0.25 * u ** 1.2 - 0.07 * bk * (1 - u);
      if (p.y > hem) return p.y < hem + 0.014 ? P.gold : P.trunk;
    }
    if (Math.abs(s - K) < 0.075) return Math.abs(s - K) > 0.06 ? P.mask : P.black;
    if (s > K + c.ls * 0.42)
      return Math.abs(Math.abs(wrapA(th)) - 1.57) < 0.18 && (s * 45) % 1 < 0.5 ? P.white : P.mask;
    return P.skin;
  },
  legBump: (s, th, c) => {
    const K = c.lt;
    return (
      (Math.abs(s - K) < 0.075 ? 0.018 * (1 - ((s - K) / 0.075) ** 4) : 0) +
      (s > K + c.ls * 0.42 ? 0.014 : 0) +
      (s < K * 0.24 ? 0.006 : 0) +
      0.014 * gauss(s, K * 0.45, K * 0.2)
    );
  },
  shoe: { high: 0.02 },
  shoeC: (s, p, fl, c) => (p.y < 0.022 ? c.PAL.sole : c.PAL.mask),
};
SPECS.max = MAX;
// 맥스 타이즈판: 팬츠 대신 허리부터 부츠까지 한 벌 타이즈(바깥쪽 금색 줄). 몸·얼굴·동작은 맥스와 같다
export const MAX_T = {
  ...MAX,
  name: '맥스',
  key: 'maxT',
  pal: { ...MAX.pal, mask: 0x2f62e0, maskD: 0x1c3a9a, boot: 0xd8263a, tights: 0x22306f, tightsD: 0x18214d }, // 파란 두건, 빨간 부츠
  shoeC: (s, p, fl, c) => (p.y < 0.022 ? c.PAL.sole : c.PAL.boot),
  torsoC: (y, a, c) => {
    const r = MAX.torsoC(y, a, c);
    return r === c.PAL.trunk ? c.PAL.tights : r;
  },
  legC: (s, th, c) => {
    const P = c.PAL,
      K = c.lt;
    if (Math.abs(s - K) < 0.075) return Math.abs(s - K) > 0.06 ? P.boot : P.black;
    if (s > K + c.ls * 0.42)
      return Math.abs(Math.abs(wrapA(th)) - 1.57) < 0.18 && (s * 45) % 1 < 0.5 ? P.white : P.boot;
    const o = Math.abs(wrapA(th - Math.PI));
    /* 바깥쪽 옆줄 */ return o < 0.13 ? P.gold : o < 0.19 ? P.boot : P.tights;
  },
};
SPECS.maxT = MAX_T;
// 유메 눈 시안(미리보기용). eye 표만 바꾸거나, 기본 눈 위에 덧그린다
const eUV = (s, a, F, sg) => {
  const u = ((a - sg * F.ex) / F.ew) * sg,
    v0 = (s - F.ey) / F.eh;
  return [u, v0 - F.tilt * u];
};
const heart = (x, y) => (x * x + y * y - 1) ** 3 - x * x * y ** 3 < 0;
const yumeV = (eye, extra) => {
  const F = { ...YUME.eye, ...eye };
  if (extra) F.extra = (s, a, mode, c) => extra(s, a, mode, c, F);
  return { ...YUME, eye: F };
};
const ROUND = { eh: 0.07, ew: 0.274, irisW: 0.84 }; // 지금 눈에서 세로만 줄이고 가로를 살짝 넓혀 덜 긴 타원
export const YUME_EYES = {
  A: yumeV({ tilt: -0.42, top: 1.05, eh: 0.082, irisW: 0.8, browTilt: -0.6 }), // 처진 눈(축 늘어진 눈꼬리)
  B: yumeV({}, (s, a, mode, c, F) => {
    if (mode) return;
    for (const sg of [-1, 1]) {
      const [u, v] = eUV(s, a, F, sg),
        x = (u / 0.7 + 0.05) / 0.36,
        y = ((v + 0.04) / 0.98 - 0.02) / 0.36 + 0.25;
      if (heart(x, y)) return heart(x * 1.35, (y - 0.08) * 1.35) ? 0xff5c9c : 0xffd0e2;
    }
  }), // 하트 눈동자
  C: yumeV({}, (s, a, mode, c, F) => {
    if (mode) return;
    for (const sg of [-1, 1]) {
      const [u, v] = eUV(s, a, F, sg),
        e = Math.hypot(u, v * (v > 0 ? F.top : 1.05));
      if (Math.abs(u) < 1.06 && Math.abs(v - 0.2 - 0.06 * (1 - u * u)) < 0.1) return 0x16121a;
      if (v > 0.2 && e < 1.25) return 0xfde6dc;
    }
  }), // 반쯤 감긴 멍한 눈
  D: yumeV({}, (s, a, mode, c, F) => {
    const sg = 1,
      [u, v] = eUV(s, a, F, sg),
      E = Math.hypot(u / 1.12, (v + 0.02) / 1.28) ** 1.0;
    if (E < 1) {
      if (heart((u - 0.05) / 0.26, (v + 0.02) / 0.26 + 0.25)) return 0xff7aa8;
      if (E > 0.86) return 0xffb6cc;
      return Math.abs(((((u * 3 + v * 3) % 1) + 1) % 1) - 0.5) < 0.04 ? 0xf3eef2 : 0xffffff;
    } // 하트 붙은 흰 안대
    if (u > 1.0 && u < 4.2 && Math.abs(v - (0.5 + (u - 1.0) * 0.25)) < 0.09) return 0xffffff;
  }), // 귀 쪽으로 가는 끈
  E: yumeV(ROUND), // 동그란 눈
  F: yumeV(ROUND, (s, a, mode, c, F) => {
    const sg = 1,
      [u, vt] = eUV(s, a, F, sg),
      v = vt + F.tilt * u /* 눈 기울기와 상관없이 똑바로 */,
      du = Math.abs(u - 0.02) - 1.12,
      dv = Math.abs(v + 0.02) - 1.36,
      rr = 0.36;
    const d = Math.hypot(Math.max(du + rr, 0), Math.max(dv + rr, 0)) + Math.min(Math.max(du + rr, dv + rr), 0) - rr; // 둥근 모서리 네모
    if (d < 0) {
      if (d > -0.13) return (((Math.atan2(v, u) * 9) % 1) + 1) % 1 < 0.55 ? 0xff9cbc : 0xffffff;
      if (heart((u - 0.02) / 0.3, (v + 0.02) / 0.34 + 0.25)) return 0xff7aa8;
      return 0xffffff;
    } // 흰 거즈 + 분홍 박음질
    if (u > 1.1 && u < 3.6 && Math.abs(v - (0.15 + (u - 1.1) * 0.35)) < 0.085) return 0x2a2230; // 귀 쪽 끈
    if (u < -0.95 && u > -4.2 && Math.abs(v - (0.7 + (-0.95 - u) * 0.9)) < 0.085) return 0x2a2230;
  }), // 이마를 가로지르는 끈
};
for (const k of Object.keys(YUME_EYES)) SPECS['yume' + k] = YUME_EYES[k];
YUME.eye = YUME_EYES.F.eye; // 확정: 덜 긴 타원 눈 + 한쪽 네모 안대(6번 시안)

// 모찌(MOCHI): 머리와 몸이 한 덩어리인 찹쌀떡 고양이. 크림색 몸 + 주황 줄무늬 모자·등·꼬리, 흰 입가·배·발, 분홍 코·귀속·발바닥.
import { buildBlob } from './blob.js';
export const MOCHI = {
  name: '모찌',
  key: 'mochi',
  build: buildBlob,
  cell: 0.011,
  headR: 0,
  ballH: 0.98,
  ballR: 0.47,
  pal: {
    skin: 0xfff0d4,
    blush: 0xffa0b0,
    white: 0xffffff,
    lash: 0x3a2a26,
    pupil: 0x1a1410,
    iris: 0x2fbf8f,
    irisD: 0x146a52,
    irisL: 0xc8ffe4,
    brow: 0x000000,
    mouth: 0x6a3a3a,
    cream: 0xfff0d4,
    orange: 0xffa850,
    stripe: 0xe87a30,
    pink: 0xffa8bc,
    whisk: 0x9a7a6a,
  },
  eye: {
    male: 1,
    ex: 0.26,
    ey: 0.3,
    ew: 0.155,
    eh: 0.042,
    tilt: 0,
    top: 0.85,
    browTilt: 0,
    mw: 1e-5,
    smile: 0,
    noNose: 1,
    noBrow: 1,
    extra: (s, a, mode, c) => {
      const P = MOCHI.pal,
        f = Math.abs(a);
      {
        const t = (s - 0.246) / 0.016;
        if (t > 0 && t < 1 && f < 0.045 * t + 0.004) return P.pink;
      } // 코(세모)
      if (f < 0.004 && s > 0.232 && s < 0.247) return P.mouth;
      if (mode === 3) {
        if (Math.hypot(a / 0.05, (s - 0.228) / 0.016) < 1 && s < 0.234)
          return Math.hypot(a / 0.03, (s - 0.218) / 0.006) < 1 ? 0xff8aa0 : 0x8a3a44;
      } else if (mode === 2) {
        if (f < 0.06 && Math.abs(s - 0.229 - 0.004 * Math.sin(a * 90)) < 0.0028) return P.mouth;
      } else
        for (const sg of [-1, 1]) {
          const d = Math.hypot((a - sg * 0.033) / 0.034, (s - 0.2365) / 0.011);
          if (Math.abs(d - 1) < 0.26 && s < 0.2365) return P.mouth;
        } // ω 입
      for (const k of [-1, 0, 1]) {
        const n = 0.238 + k * 0.011 + (f - 0.36) * k * 0.05;
        if (f > 0.36 && f < 0.66 && Math.abs(s - n) < 0.0024) return P.whisk;
      } // 수염
      return undefined;
    },
  },
  hairLine: () => 9,
  hairVol: () => 0,
  hairC: (n, a, c) => c.PAL.cream,
  furC: (n, a, c) => {
    const P = c.PAL,
      f = Math.abs(a);
    if (Math.hypot(a / 0.36, (n - 0.232) / 0.045) < 1) return P.white; // 입가
    if (f < 0.95 && n < 0.17 - 0.06 * (f / 0.95) ** 2) return P.white; // 배
    const cap = n > 0.4 - 0.05 * Math.min(1, f / 1.2) || f > 2.0 || (f > 1.3 && n > 0.3);
    if (!cap) return P.cream;
    if (f < 0.3 && n > 0.405 && n < 0.45 && [-0.15, 0, 0.15].some((x) => Math.abs(a - x) < 0.035)) return P.stripe; // 이마 줄무늬
    if (f > 2.0 && Math.abs(Math.sin(n * 55)) > 0.8 && n > 0.08) return P.stripe; // 등 줄무늬
    return P.orange;
  },
  earC: (s, c) => c.PAL.orange,
  armC: (s, c) => c.PAL.cream,
  legC: (c) => c.PAL.cream,
  tailC: (s, L, c) => (s > L - 0.08 ? c.PAL.white : Math.abs(Math.sin(s * 28)) > 0.75 ? c.PAL.stripe : c.PAL.orange),
};
SPECS.mochi = MOCHI;

import { LUNA as LUNA0 } from './bunny.js';
export const LUNA = { ...LUNA0, hairParts: (c) => LUNA0.hairParts(Object.assign(c, { skirtFn: skirt })) };
SPECS.luna = LUNA;

// 얼굴 SDF 속눈썹(비교용 스위치: ?sdf=0 이면 끈다)
for (const R of [MAYA, ARIA, YUME])
  R.eye.sdf = typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdf') === '0' ? 0 : 1;
if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('sdf') === '0')
  for (const R of [MAYA, ARIA, YUME]) delete R.eye.sdf;
// 머리카락 다듬기(iq 영역 반복): 각도를 칸으로 나눠 칸마다 둥근 다발(볼륨)·사이 홈(그늘)·앞머리 끝 뾰족하게·천사 고리 하이라이트
const HAIRUP = typeof location !== 'undefined' && new URLSearchParams(location.search).get('hair') === '0' ? 0 : 1;
function lockHair(R, o) {
  if (!HAIRUP) return;
  const L0 = R.hairLine,
    V0 = R.hairVol,
    C0 = R.hairC,
    w = o.w ?? 0.2,
    h = (i) => {
      const x = Math.sin(i * 127.1 + 311.7) * 43758.5;
      return x - Math.floor(x);
    };
  // 칸(다발): 정수리에서 아래로 갈수록 살짝 휘고(n), 칸마다 폭이 조금씩 다르다
  const cell = (a, n = 0.3) => {
    const q = (a + 0.18 * (0.42 - n) * Math.sign(a)) / w + (o.ph ?? 0.5),
      i0 = Math.floor(q),
      j = 0.25 * (h(i0) - 0.5),
      l = q - i0 - 0.5 - j;
    return [Math.max(-0.5, Math.min(0.5, l / (1 - 2 * Math.abs(j)))), i0];
  };
  const fade = (n) => 1 - Math.min(1, Math.max(0, (n - 0.4) / 0.07)); // 정수리 쪽은 결을 흐리게
  R.hairLine = (a) => {
    const f = Math.abs(a),
      [l, i] = cell(a, L0(a)),
      front = 1 - Math.min(1, Math.max(0, (f - (o.fw ?? 0.75)) / 0.25));
    return L0(a) - (o.tip ?? 0.035) * (0.7 + 0.6 * h(i + 7)) * front * (1 - Math.abs(2 * l)) ** 1.6;
  }; // 앞머리 다발 끝(길이가 조금씩 다르다)
}
lockHair(MAYA, { w: 0.3, tip: 0.032, depth: 0.004 });
lockHair(ARIA, { w: 0.28, tip: 0.028, depth: 0.004 });
lockHair(YUME, { w: 0.2, tip: 0.02, depth: 0.003 });

if (!(typeof location !== 'undefined' && new URLSearchParams(location.search).get('plate') === '0'))
  YUME.shoulderC = (y, a, c) => YUME.torsoC(y, a, c); // 어깨 뿌리도 몸통과 같은 색(검은 깃이 어깨까지): 톱니 경계 없앰
// 아리아 퍼프 소매: 소매 경계를 몸통 위에 위치로 그린다(몸통·팔 이음매에서 톱니가 생기지 않게). 팔 뿌리도 같은 규칙
if (!(typeof location !== 'undefined' && new URLSearchParams(location.search).get('plate') === '0')) {
  const T0 = ARIA.torsoC;
  ARIA.torsoC = (y, a, c) => {
    const f = Math.abs(a),
      d = Math.abs(f - Math.PI / 2);
    if (
      y > c.shY - 0.11 &&
      y < c.shY + 0.03 &&
      d < 0.5 - Math.max(0, y - c.shY) * 6 - Math.max(0, c.shY - 0.05 - y) * 4
    )
      return d > 0.43 - Math.max(0, y - c.shY) * 6 ? c.PAL.gold : c.PAL.cream;
    return T0(y, a, c);
  };
  ARIA.shoulderC = (y, a, c) => ARIA.torsoC(y, a, c);
  ARIA.shoulderS = 0.08;
}

// 린은 이미 허리·엉덩이 라인이 좋다(기준). 몸매 보정·이음매 블렌드는 린에 적용하지 않는다
Object.assign(RIN, { glute: 0, waistIn: 0, hipOut: 0, blendK: 0.03 });
// ───────── 눈 시안(루나 스타일, iq 2D SDF) ─────────
import { cuteFace } from './cuteface.js';
import { LUNA_PAL } from './bunny.js';
const EYE_SAMPLES = {
  e1: ['루나 기본', {}, {}],
  e2: ['반짝 별빛', { hi: 'star', sparkle: 1 }, { iris: 0x6a6cf0, irisD: 0x22206a, irisL: 0xc8d4ff }],
  e3: [
    '순둥 처진 눈',
    { tilt: 0, droop: 0.45, browTilt: -0.25, mouth: 'smile', flicks: 1 },
    { iris: 0xd08a3a, irisD: 0x5a3010, irisL: 0xffe0a8 },
  ],
  e4: [
    '고양이 눈',
    { tilt: 0.22, pupil: 'slit', mouth: 'cat', fang: 1, wing: 2 },
    { iris: 0x4ec47a, irisD: 0x14502c, irisL: 0xd0ffb0 },
  ],
  e5: [
    '인형 눈',
    { ew: 0.034, eh: 0.043, lower: 1, hi: 'big', flicks: 3 },
    { iris: 0x38b8c8, irisD: 0x0c4a5a, irisL: 0xc8fbff },
  ],
  e6: ['하트 눈', { hi: 'heart', pupil: 'heart' }, { iris: 0xff5c9a, irisD: 0x7a0a3a, irisL: 0xffc8e0 }],
  e7: [
    '보석 눈',
    { ring: 1, sparkle: 1, irisW: 0.86, irisH: 0.86 },
    { iris: 0x9a5cf0, irisD: 0x2a0c6a, iris2: 0x7cf0d0 },
  ],
  e8: [
    '졸린 반눈',
    { lid: 0.3, mouth: 'o', flicks: 1, browTilt: -0.15 },
    { iris: 0xa88ae8, irisD: 0x3a2a7a, irisL: 0xe8dcff },
  ],
  e9: ['별 눈동자', { pupil: 'star', hi: 'dots' }, { iris: 0xf0a020, irisD: 0x7a3a00, irisL: 0xfff0a0 }],
  e10: [
    '눈물점 언니',
    { tilt: 0.1, wing: 2.2, mole: 1, flicks: 3, mouth: 'smile', ew: 0.03, eh: 0.034 },
    { iris: 0xd84a6a, irisD: 0x5a0c22, irisL: 0xffb0c0 },
  ],
};
for (const [k, [n, o, p]] of Object.entries(EYE_SAMPLES)) {
  const pal = { ...LUNA_PAL, ...p };
  SPECS['eye_' + k] = { ...LUNA, key: 'eye_' + k, name: n, pal, eye: { ...LUNA.eye, extra: cuteFace({ pal, ...o }) } };
}
export { EYE_SAMPLES };
// ───────── 동물 옷 시리즈(루나 몸 + 귀·꼬리·색·눈) ─────────
import { ears as animalEars, tail as animalTail } from './animal.js';
const animal = (key, name, pal, ear, tl, eyeO, fit = {}) => {
  const P = { ...LUNA_PAL, ...pal };
  return {
    ...LUNA,
    ...fit.spec,
    key,
    name,
    pal: P,
    eye: { ...LUNA.eye, extra: cuteFace({ pal: P, ...eyeO }) },
    hairParts: (c) =>
      LUNA0.hairParts(
        Object.assign(c, {
          skirtLen: fit.skirtLen,
          skirtW: fit.skirtW,
          skirtFn: skirt,
          ear: ear ? 'none' : 'bunny',
          tail: tl === 'puff' ? 'puff' : 'none',
          extraEars: ear ? animalEars(ear) : undefined,
          extraTail: tl && tl !== 'puff' ? animalTail(tl) : undefined,
        }),
      ),
  };
};
const fur = (c, a, y) => c.mixC(c.PAL.fur, c.PAL.furD, 0.18 * Math.max(0, Math.sin(a * 18)));
// 코코: 크림 셔츠 + 갈색 멜빵 반바지
const COCO_FIT = {
  skirtLen: 0,
  spec: {
    torsoC: (y, a, c) => {
      const P = c.PAL,
        f = Math.abs(a),
        W = c.waistY;
      if (y > c.chinY - 0.03) return P.skin;
      if (y > c.shY + 0.06) return y > c.shY + 0.08 ? P.skin : P.pink;
      if (y < W + 0.02) {
        if (Math.abs(y - W - 0.01) < 0.008) return P.furD;
        return f < 0.42 && y > W - 0.06 && y < W - 0.012 && Math.abs(f - 0.22) < 0.12 ? P.furD : P.fur;
      } // 반바지 허리 + 주머니
      if (y < W + 0.16 && f < 0.5) {
        if (Math.hypot((f - 0.32) / 0.035, (y - W - 0.14) / 0.012) < 1) return P.pink;
        return Math.abs(y - W - 0.08) < 0.022 && f < 0.15 ? P.furD : P.fur;
      } // 가슴받이 + 단추
      if (Math.abs(f - 0.38) < 0.06 && y < c.shY + 0.03) return P.fur;
      if (Math.abs(f - 2.76) < 0.06 && y < c.shY + 0.03) return P.fur; // 멜빵 끈
      return Math.abs(Math.sin(y * 120)) < 0.25 ? 0xf6ead8 : P.shirt;
    },
    armC: (s, c) => {
      const P = c.PAL,
        E = c.la + c.lf;
      if (s > E - 0.01) return P.skin;
      if (s > E - 0.03) return P.pink;
      return P.shirt;
    },
    legC: (s, th, c) => {
      const P = c.PAL,
        K = c.lt * 0.42;
      if (s < K) return s > K - 0.016 ? P.furD : P.fur;
      const S2 = c.lt + c.ls * 0.25;
      if (s < S2) return P.skin;
      return Math.abs(Math.sin(s * 90)) < 0.3 ? P.pink : P.sock;
    }, // 반바지 + 줄무늬 양말
    legBump: (s, th, c) => 0.012 * (1 - c.sstep(c.lt * 0.42 - 0.01, c.lt * 0.42, s)),
    torsoBump: (y, a, c) => (y < c.waistY + 0.16 ? 0.008 : 0.003),
  },
};
// 미오: 발목까지 오는 긴 원피스 + 방울 목걸이 + 검은 스타킹
const MIO_FIT = {
  skirtLen: 0.5,
  skirtW: 0.27,
  spec: {
    torsoC: (y, a, c) => {
      const P = c.PAL,
        f = Math.abs(a);
      if (y > c.chinY - 0.03) return P.skin;
      if (y > c.shY + 0.06) return y > c.shY + 0.08 ? P.skin : P.pink;
      if (f < 0.6 && y > c.shY - 0.02 && y < c.shY + 0.06)
        return Math.hypot(a / 0.09, (y - c.shY - 0.005) / 0.016) < 1 ? 0xf2c030 : 0xffffff; // 흰 둥근 깃 + 금 방울
      if (Math.abs(y - c.waistY - 0.01) < 0.012) return P.pink;
      return fur(c, a, y);
    },
  },
};
// 피피: 긴 후드 티 + 조거 바지 + 운동화
const FIFI_FIT = {
  skirtLen: 0,
  spec: {
    torsoC: (y, a, c) => {
      const P = c.PAL,
        f = Math.abs(a),
        W = c.waistY;
      if (y > c.chinY - 0.03) return P.skin;
      if (y > c.shY + 0.06) return y > c.shY + 0.08 ? P.skin : P.pink;
      if (y < W - 0.075) return y > W - 0.1 ? P.pink : P.pants; // 후드 티 밑단 + 바지
      if (f < 0.55 && y > W - 0.06 && y < W + 0.05 && Math.abs(f) < 0.5 - (y - W + 0.06) * 0.8) return P.pink; // 캥거루 주머니
      if (f < 0.04 && y > c.shY - 0.04) return P.pink;
      return fur(c, a, y);
    },
    legC: (s, th, c) => {
      const P = c.PAL,
        L = c.lt + c.ls;
      if (s > L - 0.06) return P.pink;
      return Math.abs(Math.abs(th) - 1.57) < 0.08 ? P.fur : P.pants;
    }, // 조거 바지(옆 줄) + 발목 밴드
    legBump: (s, th, c) => 0.012 + 0.004 * c.sstep(c.lt + c.ls - 0.08, c.lt + c.ls - 0.06, s),
    torsoBump: (y, a, c) => 0.008,
    shoe: { high: 0.02 },
    shoeC: (s, p, fl, c) => (p.y < 0.016 ? 0xf06a3a : 0xffffff),
  },
};
SPECS.coco = animal(
  'coco',
  '코코(곰돌이)',
  {
    shirt: 0xfff4e0,
    fur: 0xa8724a,
    furD: 0x8a5a38,
    pink: 0xf2d2a8,
    pinkD: 0xd8a878,
    hair: 0x6a4028,
    hairL: 0x9a6a48,
    sock: 0xfff4e4,
    iris: 0x8a5a2a,
    irisD: 0x3a2010,
    irisL: 0xf0d0a0,
  },
  'bear',
  'puff',
  { ew: 0.034, eh: 0.043, lower: 1, hi: 'big', flicks: 3 },
  COCO_FIT,
);
SPECS.mio = animal(
  'mio',
  '미오(고양이)',
  {
    fur: 0x4a4458,
    furD: 0x3a3446,
    pink: 0xffb8cc,
    pinkD: 0xf08aa8,
    hair: 0x2a2632,
    hairL: 0x5a5468,
    sock: 0x2a2632,
    iris: 0xf0c030,
    irisD: 0x7a5000,
    irisL: 0xfff0a0,
    blush: 0xff9fb4,
  },
  'cat',
  'cat',
  { tilt: 0.22, pupil: 'slit', mouth: 'cat', fang: 1, wing: 2 },
  MIO_FIT,
);
SPECS.fifi = animal(
  'fifi',
  '피피(여우)',
  {
    fur: 0xf08a3a,
    furD: 0xd06a22,
    pink: 0xfff4e8,
    pinkD: 0xf0d8c0,
    hair: 0xd8783a,
    hairL: 0xffb070,
    sock: 0xfff4e8,
    white2: 0xfffaf2,
    pants: 0xfff0dc,
    iris: 0x2aa86a,
    irisD: 0x0c4a2a,
    irisL: 0xc8ffd8,
  },
  'fox',
  'fox',
  { hi: 'star', sparkle: 1, tilt: 0.12 },
  FIFI_FIT,
);
// ───────── 새 마스코트 시안(모찌와 다른 형태) ─────────
const wrapA2 = (a) => ((((a + Math.PI) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)) - Math.PI;
// 동글이 2종(둥근 몸 기반, 귀 없이 매끈한 공): 뽀용(별 요정), 삐약(병아리)
const roundSpec = (key, name, pal, o) => ({
  name,
  key,
  build: buildBlob,
  cell: 0.011,
  headR: 0,
  ballH: 0.9,
  ballR: 0.45,
  noEars: 1,
  noTail: 1,
  armY: 0.42,
  pal,
  ballKeys: [
    [0, 0.06, 0.06, 0.06, 2],
    [0.03, 0.27, 0.25, 0.25, 2],
    [0.1, 0.38, 0.36, 0.35, 2.05],
    [0.22, 0.44, 0.42, 0.41, 2.05],
    [0.38, 0.46, 0.43, 0.42, 2.05],
    [0.54, 0.44, 0.41, 0.4, 2.05],
    [0.7, 0.37, 0.34, 0.33, 2.02],
    [0.82, 0.25, 0.23, 0.23, 2],
    [0.88, 0.12, 0.11, 0.11, 2],
    [0.9, 0.02, 0.02, 0.02, 2],
  ],
  faceN: [0.12, 0.42],
  eye: {
    male: 1,
    ex: 0.24,
    ey: 0.27,
    ew: 0.13,
    eh: 0.06,
    tilt: 0,
    top: 0.8,
    browTilt: 0,
    mw: 1e-5,
    smile: 0,
    noNose: 1,
    noBrow: 1,
    irisW: 0.82,
    extra: o.face,
  },
  hairLine: () => 9,
  hairVol: () => 0,
  hairC: (n, a, c) => c.PAL.body,
  furC: o.furC,
  armC: (s, c) => c.PAL.body,
  legC: (c) => c.PAL.body,
  earC: () => 0,
  parts: o.parts,
});
const POYONG_PAL = {
  skin: 0xd8ccff,
  blush: 0xff9ec4,
  white: 0xffffff,
  lash: 0x2a2048,
  pupil: 0x1a1030,
  iris: 0x4a7aff,
  irisD: 0x1a2a8a,
  irisL: 0xc8e4ff,
  brow: 0,
  mouth: 0x5a2a4a,
  body: 0xd8ccff,
  bodyD: 0xb8a8f4,
  star: 0xffd84a,
  pink: 0xff9ec4,
};
SPECS.poyong = roundSpec('poyong', '뽀용(별 요정)', POYONG_PAL, {
  face: (s, a, mode) => {
    const f = Math.abs(a);
    if (mode === 3) {
      if (Math.hypot(a / 0.06, (s - 0.21) / 0.016) < 1 && s < 0.215)
        return Math.hypot(a / 0.035, (s - 0.2) / 0.006) < 1 ? 0xff8ab0 : 0x6a2a4a;
    } else if (Math.abs(s - 0.214 - 0.25 * a * a) < 0.003 && f < 0.05) return POYONG_PAL.mouth;
    return undefined;
  },
  furC: (n, a, c) => {
    const P = c.PAL,
      f = Math.abs(a);
    if (Math.hypot(a / 0.62, (n - 0.085) / 0.065) < 1) return c.mixC(P.body, 0xffffff, 0.55);
    return P.body;
  }, // 둥근 배
  parts: (c) => {
    const { b, B, PAL } = c;
    const pts = [
      [0, 0.95, -0.02],
      [0.02, 1.06, -0.03],
      [0.06, 1.14, -0.02],
    ]; // 더듬이 끝에 별
    b.loft({
      pts,
      ref: [0, 0, 1],
      ds: 0.004,
      m: 10,
      tile: [1920, 512, 64, 128],
      keys: [
        [0, 0.022, 0.022, 0.022, 2],
        [0.2, 0.012, 0.012, 0.012, 2],
      ],
      color: () => PAL.bodyD,
      weight: () => [[B.head, 1]],
    });
    for (let k = 0; k < 5; k++) {
      const t = (k * Math.PI * 2) / 5 - Math.PI / 2,
        cx = 0.06,
        cy = 1.17;
      b.loft({
        pts: [
          [cx, cy, -0.02],
          [cx + Math.cos(t) * 0.07, cy - Math.sin(t) * 0.07, -0.02],
        ],
        ref: [0, 0, 1],
        ds: 0.004,
        m: 10,
        solo: true,
        tile: [1856 - (k % 2) * 64, 576 + (k > 2 ? 64 : 0), 64, 64],
        keys: [
          [0, 0.034, 0.016, 0.016, 2],
          [0.07, 0.004, 0.004, 0.004, 2],
        ],
        color: () => PAL.star,
        weight: () => [[B.head, 1]],
      });
    }
    for (const sg of [1, -1])
      b.loft({
        pts: [
          [sg * 0.14, 0.5, -0.38],
          [sg * 0.34, 0.62, -0.42],
        ],
        ref: [0, 0, 1],
        ds: 0.005,
        m: 12,
        solo: true,
        tile: [1792, 512 + (sg > 0 ? 0 : 64), 64, 64],
        keys: [
          [0, 0.02, 0.02, 0.01, 2],
          [0.07, 0.08, 0.07, 0.01, 1.5],
          [0.2, 0.05, 0.05, 0.01, 1.4],
          [0.24, 0.004, 0.004, 0.004, 2],
        ],
        color: () => c.mixC(PAL.body, 0xffffff, 0.6),
        weight: () => [[B.chest, 1]],
      });
  },
}); // 작은 날개
const PIYAK_PAL = {
  skin: 0xffe46a,
  blush: 0xffa08a,
  white: 0xffffff,
  lash: 0x3a2a18,
  pupil: 0x1a1008,
  iris: 0x3a2a1a,
  irisD: 0x1a1008,
  irisL: 0x8a6a4a,
  brow: 0,
  mouth: 0xf08a2a,
  body: 0xffe46a,
  bodyD: 0xf4c838,
  beak: 0xff9a2a,
};
SPECS.piyak = roundSpec('piyak', '삐약(병아리)', PIYAK_PAL, {
  face: (s, a, mode) => {
    const f = Math.abs(a);
    const tri = (s - 0.205) / 0.026;
    if (mode !== 3 && tri > 0 && tri < 1 && f < 0.07 * (1 - tri) + 0.004) return s > 0.218 ? PIYAK_PAL.beak : 0xe07a1a; // 부리
    if (mode === 3 && Math.hypot(a / 0.07, (s - 0.2) / 0.025) < 1)
      return Math.abs(s - 0.2) < 0.004 ? 0xc05a10 : PIYAK_PAL.beak;
    return undefined;
  },
  furC: (n, a, c) => {
    const P = c.PAL,
      f = Math.abs(a);
    if (Math.hypot(a / 0.62, (n - 0.085) / 0.065) < 1) return c.mixC(P.body, 0xffffff, 0.45);
    return P.body;
  },
  parts: (c) => {
    const { b, B, PAL } = c;
    for (const [x, h, l] of [
      [-0.03, 0.1, -0.5],
      [0.02, 0.13, 0.1],
      [0.06, 0.09, 0.6],
    ])
      b.loft({
        pts: [
          [x, 0.96, -0.02],
          [x + l * 0.08, 0.96 + h, -0.04],
        ],
        ref: [0, 0, 1],
        ds: 0.004,
        m: 10,
        tile: [1920, 512, 64, 128],
        keys: [
          [0, 0.02, 0.016, 0.016, 2],
          [h * 0.6, 0.016, 0.012, 0.012, 2],
          [h, 0.003, 0.003, 0.003, 2],
        ],
        color: () => PAL.bodyD,
        weight: () => [[B.head, 1]],
      }); // 머리 깃털
    for (const sg of [1, -1])
      b.loft({
        pts: [
          [sg * 0.38, 0.52, -0.02],
          [sg * 0.56, 0.44, 0.02],
        ],
        ref: [0, 0, 1],
        ds: 0.005,
        m: 12,
        tile: [1792, 512 + (sg > 0 ? 0 : 64), 64, 64],
        keys: [
          [0, 0.07, 0.035, 0.035, 2],
          [0.09, 0.08, 0.035, 0.035, 1.6],
          [0.19, 0.006, 0.006, 0.006, 2],
        ],
        color: () => PAL.bodyD,
        weight: () => [[B['arm' + (sg > 0 ? 'L' : 'R')], 1]],
      });
  },
}); // 날개 손
// 몽실: 아기 양. 몽글몽글한 털 공 + 매끈한 얼굴, 늘어진 귀, 말린 뿔
const MONG_PAL = {
  skin: 0xfff2e2,
  blush: 0xffa8b8,
  white: 0xffffff,
  lash: 0x3a2a30,
  pupil: 0x1a1018,
  iris: 0x8a6ad8,
  irisD: 0x3a2a7a,
  irisL: 0xe0d4ff,
  brow: 0,
  mouth: 0x6a3a44,
  wool: 0xfffaf6,
  woolD: 0xeee4ee,
  face: 0xffe6d2,
  horn: 0xf2c890,
  hoof: 0x8a6a5a,
  pink: 0xffb6cc,
};
const mongFace = (n, a) => Math.hypot(a / 0.62, (n - 0.29) / 0.105);
SPECS.mong = {
  name: '몽실(아기 양)',
  key: 'mong',
  build: buildBlob,
  cell: 0.011,
  headR: 0,
  ballH: 0.96,
  ballR: 0.46,
  noEars: 1,
  noTail: 1,
  pal: MONG_PAL,
  ballBump: (s, th) => {
    const n = s / (0.96 / 0.5),
      a = wrapA2(th - Math.PI / 2),
      e = mongFace(n, a);
    if (e < 1.15) return 0;
    const t = Math.min(1, (e - 1.15) / 0.2);
    return t * (0.022 * (0.5 + 0.5 * Math.sin(th * 11) * Math.sin(s * 34)) + 0.008);
  },
  eye: {
    male: 1,
    ex: 0.24,
    ey: 0.3,
    ew: 0.15,
    eh: 0.045,
    tilt: 0,
    top: 0.85,
    browTilt: 0,
    mw: 1e-5,
    smile: 0,
    noNose: 1,
    noBrow: 1,
    extra: (s, a, mode) => {
      const f = Math.abs(a);
      if (Math.hypot(a / 0.035, (s - 0.25) / 0.008) < 1) return MONG_PAL.pink; // 코
      if (mode === 3) {
        if (Math.hypot(a / 0.05, (s - 0.233) / 0.014) < 1 && s < 0.238) return 0x8a3a44;
      } else
        for (const sg of [-1, 1]) {
          const d = Math.hypot((a - sg * 0.028) / 0.03, (s - 0.24) / 0.01);
          if (Math.abs(d - 1) < 0.28 && s < 0.24) return MONG_PAL.mouth;
        }
      return undefined;
    },
  },
  hairLine: () => 9,
  hairVol: () => 0,
  hairC: (n, a, c) => c.PAL.wool,
  furC: (n, a, c) => {
    const P = c.PAL,
      e = mongFace(n, a);
    if (e < 1.08) return P.face;
    return c.mixC(P.wool, P.woolD, 0.5 * Math.max(0, Math.sin(a * 11) * Math.sin(n * 70)));
  },
  armC: (s, c) => c.PAL.wool,
  legC: (c) => c.PAL.hoof,
  earC: () => 0,
  parts: (c) => {
    const { b, B, PAL } = c;
    for (const sg of [1, -1]) {
      b.loft({
        pts: [
          [sg * 0.33, 0.9, 0.0],
          [sg * 0.5, 0.82, 0.02],
        ],
        ref: [0, 0, 1],
        ds: 0.005,
        m: 14,
        solo: true,
        tile: [1920, 512 + (sg > 0 ? 0 : 64), 64, 64],
        keys: [
          [0, 0.03, 0.02, 0.02, 2],
          [0.06, 0.06, 0.025, 0.025, 2.2],
          [0.15, 0.045, 0.02, 0.02, 2],
          [0.2, 0.006, 0.006, 0.006, 2],
        ],
        color: (s, p, th) => (Math.sin(th) > 0.3 ? PAL.pink : PAL.face),
        weight: () => [[B.head, 1]],
      }); // 늘어진 귀
      const hp = [];
      for (let i = 0; i <= 8; i++) {
        const t = (i / 8) * 4.4;
        hp.push([
          sg * (0.2 + 0.05 * Math.sin(t) + t * 0.012),
          0.98 + 0.07 * Math.cos(t),
          -0.05 - 0.05 * Math.sin(t) * 0.6,
        ]);
      } // 말린 뿔
      b.loft({
        pts: hp,
        ref: [1, 0, 0],
        ds: 0.004,
        m: 12,
        solo: true,
        tile: [1856, 512 + (sg > 0 ? 0 : 64), 64, 64],
        keys: [
          [0, 0.03, 0.03, 0.03, 2],
          [0.25, 0.022, 0.022, 0.022, 2],
          [0.36, 0.006, 0.006, 0.006, 2],
        ],
        color: (s) => (Math.abs(((s * 50) % 1) - 0.5) < 0.12 ? 0xdca870 : PAL.horn),
        weight: () => [[B.head, 1]],
      });
    }
  },
};
// ───────── 린 스타일 눈 변형 ─────────
const RIN_EYE_SAMPLES = {
  r1: ['린 기본', {}],
  r2: ['눈썹 강조', { brow: 1.9, browArch: 8 }],
  r3: ['큰 눈동자', { iris: 1.18, pupil: 1.15, hl: 1.3, hl2: 1 }],
  r4: ['또렷 짙은 눈매', { lash: 1.5, brow: 1.5, browTilt: -14 }],
  r5: ['큰 눈동자 + 굵은 눈썹', { iris: 1.15, pupil: 1.1, hl: 1.3, hl2: 1, brow: 1.7, browArch: 6 }],
  r6: ['당찬 치켜 눈썹', { brow: 1.6, browTilt: 22, lash: 1.25 }],
  r7: ['속눈썹 3가닥', { lashes: 3 }],
  r8: ['속눈썹 풍성', { lashes: 5, lashLen: 1.15, lash: 1.2 }],
  r9: ['속눈썹 + 아래 속눈썹', { lashes: 4, lower: 1 }],
  r10: ['속눈썹 + 큰 눈동자', { lashes: 4, iris: 1.15, pupil: 1.1, hl: 1.3, hl2: 1 }],
};
for (const [k, [n, o]] of Object.entries(RIN_EYE_SAMPLES))
  SPECS['eye_' + k] = { ...RIN, key: 'eye_' + k, name: n, eye: { ...RIN.eye, extra: rinEyes(o) } };
// ═════════ 새 캐릭터 4명 ═════════
// 하루: 여우 치마 버전(눈은 린 스타일 + 속눈썹 3가닥)
const HARU_FIT = {
  skirtLen: 0.32,
  skirtW: 0.27,
  spec: {
    torsoC: (y, a, c) => {
      const P = c.PAL,
        f = Math.abs(a),
        W = c.waistY;
      if (y > c.chinY - 0.03) return P.skin;
      if (y > c.shY + 0.06) return y > c.shY + 0.08 ? P.skin : P.cream;
      if (Math.abs(y - W - 0.01) < 0.014) return f < 0.16 ? 0xd8243a : 0xb81c2e; // 빨간 허리끈(가운데 매듭)
      if (f < 0.5 && y > c.shY - 0.06 && y < c.shY + 0.06 && Math.abs(f - (c.shY + 0.06 - y) * 4) < 0.07)
        return P.cream; // 기모노식 겹깃
      return c.mixC(P.fur, P.furD, 0.18 * Math.max(0, Math.sin(a * 18)));
    },
    armC: (s, c) => {
      const P = c.PAL,
        E = c.la + c.lf;
      if (s > E - 0.01) return P.skin;
      if (s > E - 0.06) return s > E - 0.025 ? P.cream : P.fur;
      return P.fur;
    },
  },
};
SPECS.haru = (() => {
  const S = animal(
    'haru',
    '하루',
    {
      fur: 0xf07a2e,
      furD: 0xd85e1a,
      pink: 0xfff2e6,
      pinkD: 0xd8243a,
      cream: 0xfff2e6,
      hair: 0xd8783a,
      hairL: 0xffb070,
      sock: 0xfff4ea,
      white2: 0xfffaf2,
      iris: 0xd01c26,
      irisD: 0x7e0a12,
      irisL: 0xff9a8a,
    },
    'fox',
    'fox',
    {},
    HARU_FIT,
  );
  return {
    ...S,
    eye: { ...RIN.eye, extra: rinEyes({ lashes: 3 }) },
    shoe: { high: 0.03 },
    shoeC: (s, p, fl, c) => (p.y < 0.03 ? 0x6a3a22 : 0xd8243a),
  };
})(); // 게타 느낌 신발
// 나리: 야구 선수(방망이). 눈은 인형 눈
const NARI_PAL = {
  skin: 0xf6d2bc,
  blush: 0xff9fb0,
  white: 0xffffff,
  lash: 0x2a1820,
  pupil: 0x0e2a3a,
  iris: 0x2a9ad8,
  irisD: 0x0c3a6a,
  irisL: 0xb8ecff,
  brow: 0x5a3424,
  mouth: 0xd0506a,
  pinkD: 0xe0607a,
  hair: 0x6a3a22,
  hairL: 0xa86a44,
  cap: 0x1c2a5a,
  capL: 0x2c3e7a,
  jersey: 0xfbfbf8,
  stripe: 0x2c3e7a,
  red: 0xd8283a,
  sock: 0x1c2a5a,
  sole: 0x202020,
  bat: 0xd8b07a,
  batD: 0x8a5a2a,
  grip: 0x202428,
  ribbon: 0xd8283a,
};
const NARI_F = cuteFace({
  pal: NARI_PAL,
  ew: 0.034,
  eh: 0.043,
  lower: 1,
  hi: 'big',
  flicks: 3,
  mouth: 'smile',
  nose: 'dot',
});
SPECS.nari = {
  ...RIN,
  name: '나리',
  key: 'nari',
  ahoge: 0,
  pal: NARI_PAL,
  armEase: 0.96,
  legEase: 1.0,
  eye: {
    noBlush: 1,
    noNose: 1,
    noBrow: 1,
    ex: 3,
    ey: 0.9,
    ew: 0.001,
    eh: 0.001,
    mw: 1e-5,
    tilt: 0,
    top: 1,
    eyeFn: () => undefined,
    extra: NARI_F,
  },
  hairVol: (n, a) => RIN.hairVol(n, a) + (n > 0.34 ? 0.006 : 0),
  hairC: (n, a, c) => {
    const P = c.PAL,
      f = Math.abs(a),
      capL = 0.37 - 0.04 * Math.min(1, f / 1.4);
    if (n > capL) {
      if (f < 0.32 && n > capL + 0.02 && n < capL + 0.08) {
        const x = a / 0.06,
          y = (n - capL - 0.05) / 0.028;
        if (Math.abs(x) < 1 && Math.abs(y) < 1 && (Math.abs(x) > 0.6 || Math.abs(y) < 0.25)) return P.red;
      } // 모자 앞 로고(H)
      return Math.abs(n - capL) < 0.008 ? P.capL : c.mixC(P.cap, P.capL, 0.3 * Math.max(0, Math.sin(a * 6)));
    }
    return RIN.hairC(n, a, c);
  },
  hairParts: (c) => {
    RIN.hairParts(c);
    const { b, HB, HZ, B, PAL, P } = c;
    b.loft({
      pts: [
        [0, HB + 0.245, HZ + 0.07],
        [0, HB + 0.226, HZ + 0.2],
      ],
      ref: [1, 0, 0],
      ds: 0.005,
      m: 16,
      solo: true,
      tile: [0, 1024, 128, 128], // 모자 챙
      keys: [
        [0, 0.004, 0.11, 0.11, 2],
        [0.02, 0.006, 0.12, 0.12, 2.2],
        [0.1, 0.005, 0.105, 0.105, 2.4],
        [0.13, 0.002, 0.05, 0.05, 2],
      ],
      color: () => PAL.cap,
      weight: () => [[B.head, 1]],
    });
    {
      const H = P.handR,
        cx = H[0] - 0.02,
        cy = H[1] - 0.035; // 방망이(오른손)
      b.loft({
        pts: [
          [cx, cy, H[2] - 0.1],
          [cx, cy, H[2] + 0.66],
        ],
        ref: [0, 1, 0],
        ds: 0.006,
        m: 14,
        solo: true,
        tile: [128, 1024, 64, 512],
        keys: [
          [0, 0.004, 0.004, 0.004, 2],
          [0.008, 0.022, 0.022, 0.022, 2],
          [0.02, 0.014, 0.014, 0.014, 2],
          [0.2, 0.015, 0.015, 0.015, 2],
          [0.42, 0.028, 0.028, 0.028, 2],
          [0.7, 0.034, 0.034, 0.034, 2],
          [0.75, 0.03, 0.03, 0.03, 2],
          [0.76, 0.004, 0.004, 0.004, 2],
        ],
        color: (s) =>
          s < 0.2
            ? PAL.grip
            : Math.abs(s - 0.45) < 0.015
              ? PAL.batD
              : c.mixC(PAL.bat, PAL.batD, 0.2 * Math.max(0, Math.sin(s * 120))),
        weight: () => [[B.handR, 1]],
      });
    }
  },
  torsoC: (y, a, c) => {
    const P = c.PAL,
      f = Math.abs(a),
      W = c.waistY,
      NK = c.shY + 0.05;
    if (y > NK + 0.02) return P.skin;
    if (y > NK) return P.stripe; // 목둘레
    if (Math.abs(y - W + 0.02) < 0.016) return f < 0.06 ? 0xc0c0c0 : P.red; // 벨트
    if (y < W - 0.036) return Math.abs(Math.abs(a) - Math.PI / 2) < 0.05 ? P.stripe : P.jersey; // 바지
    if (f < 0.03) return P.stripe;
    if (f < 0.1 && Math.abs(((y * 30) % 1) - 0.5) < 0.12) return P.stripe; // 단추 여밈
    if (f > 2.4 && y > W + 0.1 && y < W + 0.28) {
      const u = (a > 0 ? Math.PI - a : -Math.PI - a) / 0.28,
        v = (y - W - 0.19) / 0.08;
      if (Math.abs(u + 0.5) < 0.42 && Math.abs(v) < 1 && (Math.abs(u + 0.5) > 0.28 || Math.abs(v) > 0.8)) return P.red;
      if (Math.abs(u - 0.5) < 0.1 && Math.abs(v) < 1) return P.red;
    } // 등번호 01
    if (f < 0.9 && y > W + 0.15 && y < W + 0.22 && a > 0.3) return Math.abs(Math.sin(a * 40)) > 0.4 ? P.red : P.jersey; // 가슴 글자
    return Math.abs(((((a * 7) % 1) + 1) % 1) - 0.5) < 0.06 ? c.mixC(P.jersey, P.stripe, 0.35) : P.jersey;
  }, // 세로 줄무늬
  torsoBump: (y, a, c) => 0.006,
  shoulderC: (y, a, c) => SPECS.nari.torsoC(Math.min(y, c.shY + 0.03), a, c),
  armC: (s, c) => {
    const P = c.PAL,
      E = c.la + c.lf;
    if (s > E - 0.012) return P.skin;
    if (s < 0.13) return s > 0.115 ? P.stripe : P.jersey;
    return s > E - 0.05 ? P.red : P.skin;
  }, // 반팔 + 손목 밴드
  armBump: (s, c) => 0.006 * (1 - c.sstep(0.12, 0.13, s)) + 0.004 * c.sstep(c.la + c.lf - 0.05, c.la + c.lf - 0.045, s),
  legC: (s, th, c) => {
    const P = c.PAL,
      K = c.lt + c.ls * 0.25;
    if (s < K) return Math.abs(Math.abs(th) - 1.57) < 0.06 ? P.stripe : P.jersey;
    return s < K + 0.02 ? P.red : P.sock;
  }, // 무릎 아래까지 바지 + 긴 양말
  legBump: (s, th, c) => 0.01 * (1 - c.sstep(c.lt + c.ls * 0.25 - 0.01, c.lt + c.ls * 0.25, s)),
  shoe: { high: 0.012 },
  shoeC: (s, p, fl, c) => (p.y < 0.016 ? c.PAL.sole : Math.abs(s - 0.07) < 0.012 ? c.PAL.red : c.PAL.cap),
};
// 소이: 배구 선수(배구공). 눈은 졸린 반눈
const SOI_PAL = {
  skin: 0xf4d0b8,
  blush: 0xff9fb0,
  white: 0xffffff,
  lash: 0x2a2030,
  pupil: 0x2a1a4a,
  iris: 0x9a7ae8,
  irisD: 0x3a2a7a,
  irisL: 0xe8dcff,
  brow: 0x3a2a2a,
  mouth: 0xc8506a,
  pinkD: 0xe0607a,
  hair: 0x2a2a3a,
  hairL: 0x5a5a7a,
  band: 0xff6a3a,
  jersey: 0x22b8c8,
  jerseyD: 0x168a98,
  white2: 0xffffff,
  shorts: 0x1c2240,
  pad: 0xf6f6f6,
  sock: 0xffffff,
  sole: 0xff6a3a,
  ribbon: 0xff6a3a,
};
SPECS.soi = {
  ...RIN,
  name: '소이',
  key: 'soi',
  ahoge: 0,
  pal: SOI_PAL,
  armEase: 0.92,
  legEase: 0.98,
  LEG: 1.1,
  eye: {
    noBlush: 1,
    noNose: 1,
    noBrow: 1,
    ex: 3,
    ey: 0.9,
    ew: 0.001,
    eh: 0.001,
    mw: 1e-5,
    tilt: 0,
    top: 1,
    eyeFn: () => undefined,
    extra: cuteFace({ pal: SOI_PAL, lid: 0.3, mouth: 'o', flicks: 1, browTilt: -0.15 }),
  },
  hairC: (n, a, c) => {
    const P = c.PAL;
    if (Math.abs(n - 0.4 - 0.01 * Math.cos(a)) < 0.014 && Math.abs(a) < 2.4) return P.band;
    return RIN.hairC(n, a, c);
  }, // 머리띠
  hairParts: (c) => {
    const { b, HB, HZ, B, PAL } = c,
      pts = [
        [0, HB + 0.16, HZ - 0.12],
        [0, HB + 0.12, HZ - 0.17],
        [0, HB + 0.04, HZ - 0.19],
        [0, HB - 0.04, HZ - 0.18],
      ]; // 짧은 묶음 머리
    const ids = c.addChain('pony', 'head', pts.slice(1), { stiff: 6, drag: 0.3, grav: 2.6 }),
      w = chainW(pts, ids, B.head);
    b.loft({
      pts,
      ref: [1, 0, 0],
      ds: 0.006,
      m: 16,
      round: 0.06,
      tile: [1024, 1024, 128, 512],
      keys: [
        [0, 0.026, 0.026, 0.026, 2],
        [0.04, 0.03, 0.03, 0.03, 2],
        [0.06, 0.024, 0.024, 0.024, 2],
        [0.12, 0.045, 0.036, 0.036, 2.1],
        [0.2, 0.03, 0.026, 0.026, 2],
        [0.23, 0.006, 0.006, 0.006, 2],
      ],
      color: (s, p, th) =>
        Math.abs(s - 0.05) < 0.014
          ? PAL.band
          : c.mixC(PAL.hair, PAL.hairL, 0.35 * (0.5 + 0.5 * Math.sin(th * 5 + s * 14))),
      weight: w,
    });
  },
  torsoC: (y, a, c) => {
    const P = c.PAL,
      f = Math.abs(a),
      W = c.waistY,
      NK = c.shY + 0.05;
    if (y > NK + 0.02) return P.skin;
    if (y > NK) return P.white2; // 브이넥 목
    if (y < W - 0.01) return y > W - 0.03 ? P.white2 : P.shorts; // 반바지
    if (f < 0.12 && y > NK - 0.06) return P.white2; // 작은 브이
    if (Math.abs(f - 1.45) < 0.16) return P.white2; // 옆 흰 패널
    if (f < 0.6 && y > W + 0.12 && y < W + 0.26) {
      const u = a / 0.18,
        v = (y - W - 0.19) / 0.06;
      if (
        Math.abs(u) < 1 &&
        Math.abs(v) < 1 &&
        (Math.abs(u) > 0.7 || Math.abs(v) > 0.75 || Math.abs(u - v * 0.1) < 0.2)
      )
        return P.white2;
    } // 가슴 번호
    if (f > 2.5 && y > W + 0.08 && y < W + 0.3) {
      const u = (a > 0 ? Math.PI - a : -Math.PI - a) / 0.28,
        v = (y - W - 0.19) / 0.09;
      if (Math.abs(u) < 0.7 && Math.abs(v) < 1 && (Math.abs(u) > 0.45 || Math.abs(v) > 0.8)) return P.white2;
    } // 등번호 0
    return c.mixC(P.jersey, P.jerseyD, 0.2 * Math.max(0, Math.sin(y * 60)));
  },
  torsoBump: (y, a, c) => 0.004 + 0.008 * (y < c.waistY - 0.01 ? 1 : 0),
  shoulderC: (y, a, c) => SPECS.soi.torsoC(Math.min(y, c.shY + 0.03), a, c),
  armC: (s, c) => {
    const P = c.PAL,
      E = c.la + c.lf;
    if (s < 0.1) return s > 0.088 ? P.white2 : P.jersey;
    return P.skin;
  },
  armBump: (s, c) => 0.006 * (1 - c.sstep(0.09, 0.1, s)),
  legC: (s, th, c) => {
    const P = c.PAL,
      K = c.lt,
      L = c.lt + c.ls;
    if (s < 0.1) return P.shorts;
    if (Math.abs(s - K) < 0.06) return P.pad;
    if (s > L - 0.14) return Math.abs(s - L + 0.12) < 0.012 ? P.band : P.sock;
    return P.skin;
  }, // 짧은 반바지 + 무릎 보호대 + 양말
  legBump: (s, th, c) =>
    0.012 * (1 - c.sstep(0.09, 0.1, s)) +
    (Math.abs(s - c.lt) < 0.06 ? 0.018 * (1 - ((s - c.lt) / 0.06) ** 4) : 0) +
    0.004 * c.sstep(c.lt + c.ls - 0.14, c.lt + c.ls - 0.13, s),
  shoe: { high: 0.02 },
  shoeC: (s, p, fl, c) => (p.y < 0.02 ? c.PAL.sole : Math.abs(s - 0.08) < 0.014 ? c.PAL.band : 0xffffff),
};
