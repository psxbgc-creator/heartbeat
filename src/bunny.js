// 루나(달토끼): 토끼 후드 옷을 입은 여자 캐릭터. 얼굴은 iq 2D SDF로 그린다(sdf2d.js).
import { sdCircle, sdEllipse, sdSegment, sdArc, sdHeart, cover } from './sdf2d.js';
import { mixC } from './girl.js';
import { cuteFace } from './cuteface.js';
const { abs, sin, cos, max, min, exp, PI } = Math;
const TAU = PI * 2,
  wrapA = (a) => ((((a + PI) % TAU) + TAU) % TAU) - PI,
  gauss = (x, c, w) => exp(-(((x - c) / w) ** 2));
const chainW = (pts, ids, headId) => {
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(...pts[i].map((v, c) => v - pts[i - 1][c])));
  return (s) => {
    let i = 0;
    while (i < len.length - 2 && s > len[i + 1]) i++;
    const t = min(1, max(0, (s - len[i]) / (len[i + 1] - len[i]))),
      a = i === 0 ? headId : ids[i - 1],
      b2 = ids[min(ids.length - 1, i)];
    return [
      [a, 1 - t],
      [b2, t],
    ];
  };
};
const PAL = {
  skin: 0xfde8dc,
  blush: 0xff9fb4,
  white: 0xffffff,
  lash: 0x2a1a22,
  pupil: 0x3a0a18,
  iris: 0xe8456a,
  irisD: 0x7a1030,
  irisL: 0xffb8c8,
  brow: 0x8a5a48,
  mouth: 0xc8506a,
  hair: 0xc89270,
  hairL: 0xf0c8a4,
  fur: 0xfffbf6,
  furD: 0xece2dc,
  pink: 0xffb6cb,
  pinkD: 0xf08aa8,
  sock: 0xffffff,
  sole: 0xf08aa8,
};
// 얼굴(미터 단위): x = 각 × RX, y = 높이 × RY
const RX = 0.13,
  RY = 0.68,
  EX = 0.054,
  EY = 0.112,
  ES = 1.2;
const face = cuteFace({ pal: PAL });
export { PAL as LUNA_PAL };
export const LUNA = {
  name: '루나',
  key: 'luna',
  hairSolo: false,
  ahoge: 0,
  armEase: 1.0,
  legEase: 0.96,
  body: { f_fit: 0.45, f_avg: 0.55 },
  pal: PAL,
  headH: 0.34,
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
    extra: face,
  },
  // 후드: 얼굴 둘레만 열리고 머리 위·옆·뒤를 덮는다. 열린 가장자리 안쪽에 앞머리가 보인다
  hairLine: (a) => {
    const f = abs(a);
    return 0.335 + 0.006 * sin(a * 30) * (f < 0.8) + (0.06 - 0.335) * min(1, max(0, (f - 0.78) / 0.3));
  },
  hairVol: (n, a) => {
    const f = abs(a),
      edge = n - LUNA.hairLine(a);
    return (
      0.034 +
      0.012 * min(1, f / 1.5) +
      0.01 * gauss(edge, 0.03, 0.02) * (f < 1.2 ? 1 : 0.6) +
      0.004 * max(0, sin(a * 13 + n * 40))
    );
  },
  hairC: (n, a, c) => {
    const f = abs(a),
      edge = n - LUNA.hairLine(a);
    if (f < 0.85 && edge < 0.03 && n < 0.43) return c.mixC(c.PAL.hair, c.PAL.hairL, 0.3 * (0.5 + 0.5 * sin(a * 25))); // 앞머리
    if (edge < 0.04 && f < 1.0) return c.mixC(c.PAL.pink, c.PAL.pinkD, 0.3 * (0.5 + 0.5 * sin(a * 30 + n * 60))); // 분홍 복슬 테두리
    return c.mixC(c.PAL.fur, c.PAL.furD, 0.4 * max(0, sin(a * 11 + n * 31)));
  },
  hairParts: (c) => {
    const { b, HB, HZ, HH, B } = c,
      EAR = c.ear ?? 'bunny',
      TAIL = c.tail ?? 'puff';
    if (EAR === 'bunny')
      for (const sg of [1, -1]) {
        // 토끼 귀: 후드 꼭대기에서 솟아(같은 거리 함수로 부드럽게 붙는다) 위로 길게, 끝은 살짝 바깥으로 접힌다
        const pts = [
          [sg * 0.06, HB + HH - 0.04, HZ - 0.02],
          [sg * 0.08, HB + HH + 0.06, HZ - 0.035],
          [sg * 0.1, HB + HH + 0.17, HZ - 0.045],
          [sg * 0.13, HB + HH + 0.26, HZ - 0.04],
          [sg * 0.165, HB + HH + 0.31, HZ - 0.025],
        ];
        const ids = c.addChain('ear' + (sg > 0 ? 'L' : 'R'), 'head', pts.slice(1), { stiff: 9, drag: 0.4, grav: 1.2 }),
          w = chainW(pts, ids, B.head);
        b.loft({
          pts,
          ref: [0, 0, 1],
          ds: 0.005,
          m: 18,
          round: 0.06,
          tile: [1024 + (sg > 0 ? 0 : 128), 1024, 128, 512],
          keys: [
            [0, 0.03, 0.03, 0.03, 2],
            [0.06, 0.034, 0.022, 0.022, 2.2],
            [0.16, 0.046, 0.02, 0.02, 2.4],
            [0.26, 0.04, 0.017, 0.017, 2.3],
            [0.33, 0.022, 0.012, 0.012, 2.1],
            [0.37, 0.004, 0.004, 0.004, 2],
          ],
          bump: (s, th) => -0.006 * max(0, sin(th)) * c.sstep(0.06, 0.12, s) * (1 - c.sstep(0.3, 0.35, s)), // 앞면 오목
          color: (s, p, th) =>
            sin(th) > 0.35 && s > 0.06 && s < 0.34
              ? c.mixC(c.PAL.pink, c.PAL.pinkD, 0.35 * gauss(cos(th), 0, 0.3))
              : c.mixC(c.PAL.fur, c.PAL.furD, 0.3 * max(0, sin(s * 60))),
          weight: w,
        });
      }
    c.extraEars?.(c);
    c.extraTail?.(c);
    if (TAIL === 'puff') {
      const y = c.waistY - 0.11,
        z = c.hz - (c.skirtLen === 0 ? 0.13 : 0.175); // 동그란 꼬리 솜뭉치(치마 뒤에 붙인다)
      b.loft({
        pts: [
          [0, y, z + 0.04],
          [0, y, z - 0.05],
        ],
        ref: [1, 0, 0],
        ds: 0.005,
        m: 16,
        solo: true,
        tile: [1920, 1024, 64, 64],
        keys: [
          [0, 0.004, 0.004, 0.004, 2],
          [0.02, 0.038, 0.038, 0.038, 2],
          [0.05, 0.042, 0.042, 0.042, 2],
          [0.08, 0.025, 0.025, 0.025, 2],
          [0.088, 0.004, 0.004, 0.004, 2],
        ],
        bump: (s, th) => 0.004 * max(0, sin(th * 7 + s * 90)),
        color: () => c.PAL.fur,
        weight: () => [[B.hips, 1]],
      });
    }
    if (c.skirtLen !== 0)
      c.skirtFn(c, {
        len: c.skirtLen ?? 0.2,
        w1: 0.18,
        d1: 0.14,
        w2: c.skirtW ?? 0.235,
        d2: (c.skirtW ?? 0.235) * 0.915,
        follow: 0.55,
        flat: 1,
        bump: (s, th) => 0.008 * max(0, sin(th * 14)) * c.sstep(0.02, 0.15, s),
        color: (s, a) =>
          s > (c.skirtLen ?? 0.2) - 0.01
            ? c.PAL.pinkD
            : s > (c.skirtLen ?? 0.2) - 0.03
              ? c.PAL.pink
              : c.mixC(c.PAL.fur, c.PAL.furD, 0.35 * max(0, sin(a * 14))),
      });
  },
  // 몸통: 흰 복슬 후드 원피스, 분홍 폼폼 단추 둘, 분홍 허리끈
  torsoC: (y, a, c) => {
    const P = c.PAL,
      f = abs(a);
    if (y > c.chinY - 0.03) return P.skin;
    if (y > c.shY + 0.06) return y > c.shY + 0.08 ? P.skin : P.pink; // 목둘레 분홍 단
    if (abs(y - c.waistY - 0.01) < 0.012) return f < 0.14 ? P.pinkD : P.pink; // 허리끈(가운데 매듭)
    for (const k of [0.07, 0.15]) if (Math.hypot(a / 0.16, (y - (c.waistY + k)) / 0.022) < 1) return P.pink; // 폼폼 단추
    return c.mixC(P.fur, P.furD, 0.18 * max(0, sin(a * 18)));
  },
  torsoBump: (y, a, c) => {
    let b = 0.006 + 0.002 * max(0, sin(a * 18));
    for (const k of [0.07, 0.15]) b += 0.012 * max(0, 1 - Math.hypot(a / 0.12, (y - (c.waistY + k)) / 0.016)) ** 0.5;
    return b * (y < c.shY + 0.06 ? 1 : 0);
  },
  shoulderC: (y, a, c) => LUNA.torsoC(min(y, c.shY + 0.03), a, c),
  // 소매: 복슬 소매 + 손목 분홍 복슬단(토끼 발 느낌)
  armC: (s, c) => {
    const P = c.PAL,
      E = c.la + c.lf;
    if (s > E - 0.01) return P.skin;
    if (s > E - 0.045) return P.pink;
    return c.mixC(P.fur, P.furD, 0.3 * max(0, sin(s * 70)));
  },
  armBump: (s, c) =>
    0.008 +
    0.016 *
      c.sstep(c.la + c.lf - 0.06, c.la + c.lf - 0.03, s) *
      (1 - c.sstep(c.la + c.lf - 0.012, c.la + c.lf - 0.004, s)),
  // 다리: 맨다리 + 흰 니삭스(분홍 리본 줄) + 분홍 둥근 신발
  legC: (s, th, c) => {
    const P = c.PAL,
      K = c.lt + c.ls * 0.05;
    if (s < K) return P.skin;
    if (s < K + 0.02) return P.pink;
    return P.sock;
  },
  legBump: (s, th, c) =>
    0.006 *
    c.sstep(c.lt + c.ls * 0.05 - 0.004, c.lt + c.ls * 0.05 + 0.004, s) *
    (1 - c.sstep(c.lt + c.ls * 0.05 + 0.02, c.lt + c.ls * 0.05 + 0.026, s)),
  shoe: { high: 0.025 },
  shoeC: (s, p, fl, c) => (p.y < 0.016 ? 0xffffff : c.PAL.pink),
};
