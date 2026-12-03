// 동물 옷 시리즈(루나와 같은 후드 원피스 몸). 귀·꼬리·색·눈만 바꾼다.
const { sin, cos, max, min, exp, abs } = Math;
const gauss = (x, c, w) => exp(-(((x - c) / w) ** 2));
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
// 귀: 머리 꼭대기 양옆에서 솟는 납작한 조각. kind: bear(둥근) / cat(뾰족) / fox(크고 뾰족)
export const ears = (kind) => (c) => {
  const { b, HB, HZ, HH, B, PAL } = c;
  for (const sg of [1, -1]) {
    const R =
      kind === 'bear'
        ? { x0: 0.105, y0: HH - 0.035, len: 0.075, w: 0.046, d: 0.018, lean: 0.55 }
        : kind === 'cat'
          ? { x0: 0.095, y0: HH - 0.03, len: 0.11, w: 0.05, d: 0.016, lean: 0.35 }
          : { x0: 0.1, y0: HH - 0.03, len: 0.15, w: 0.058, d: 0.017, lean: 0.4 };
    const dx = sin(R.lean),
      dy = cos(R.lean),
      A = [sg * R.x0, HB + R.y0, HZ - 0.02],
      Bp = [A[0] + sg * dx * R.len, A[1] + dy * R.len, A[2] - 0.01];
    const prof =
      kind === 'bear'
        ? [
            [0, 0.7],
            [0.25, 1],
            [0.6, 0.95],
            [0.85, 0.7],
            [1, 0.12],
          ]
        : [
            [0, 1],
            [0.35, 0.85],
            [0.7, 0.45],
            [0.92, 0.12],
            [1, 0.02],
          ];
    b.loft({
      pts: [A, Bp],
      ref: [0, 0, 1],
      ds: 0.004,
      m: 18,
      round: 0.06,
      solo: false,
      tile: [1024 + (sg > 0 ? 0 : 128), 1024, 128, 256],
      keys: prof.map(([t, k]) => [t * R.len, R.w * k, R.d * max(0.4, k), R.d * max(0.4, k), kind === 'bear' ? 2 : 2.2]),
      bump: (s, th) => -0.005 * max(0, sin(th)) * c.sstep(0.01, 0.03, s) * (1 - c.sstep(R.len * 0.75, R.len * 0.95, s)),
      color: (s, p, th) =>
        sin(th) > 0.3 && s > R.len * 0.12 && s < R.len * 0.85
          ? PAL.pink
          : c.mixC(PAL.fur, PAL.furD, 0.25 * max(0, sin(s * 90))),
      weight: () => [[B.head, 1]],
    });
  }
};
// 꼬리: kind: cat(가늘고 길게 위로 휜다) / fox(굵은 붓, 끝 흰색)
export const tail = (kind) => (c) => {
  const { b, B, PAL } = c,
    y = c.waistY - 0.1,
    z = c.hz - (c.skirtLen === 0 ? 0.08 : 0.13);
  const pts =
    kind === 'cat'
      ? [
          [0, y, z],
          [0, y - 0.05, z - 0.12],
          [0.02, y + 0.02, z - 0.24],
          [0.04, y + 0.14, z - 0.28],
          [0.05, y + 0.24, z - 0.24],
        ]
      : [
          [0, y, z],
          [0, y - 0.06, z - 0.12],
          [0.02, y - 0.06, z - 0.26],
          [0.05, y + 0.02, z - 0.36],
          [0.06, y + 0.1, z - 0.38],
        ];
  const ids = c.addChain('tail', 'hips', pts.slice(1), { stiff: 7, drag: 0.35, grav: 1.4 }),
    w = chainW(pts, ids, B.hips);
  const L = pts.reduce((t, p, i) => (i ? t + Math.hypot(...p.map((v, k) => v - pts[i - 1][k])) : 0), 0);
  const keys =
    kind === 'cat'
      ? [
          [0, 0.018, 0.018, 0.018, 2],
          [0.05, 0.02, 0.02, 0.02, 2],
          [L * 0.8, 0.018, 0.018, 0.018, 2],
          [L, 0.004, 0.004, 0.004, 2],
        ]
      : [
          [0, 0.02, 0.02, 0.02, 2],
          [0.06, 0.05, 0.05, 0.05, 2],
          [L * 0.5, 0.075, 0.072, 0.072, 2],
          [L * 0.85, 0.05, 0.05, 0.05, 2],
          [L, 0.006, 0.006, 0.006, 2],
        ];
  b.loft({
    pts,
    ref: [1, 0, 0],
    ds: 0.006,
    m: 16,
    round: 0.06,
    solo: true,
    tile: [1920, 1088, 64, 256],
    keys,
    bump: (s, th) => (kind === 'fox' ? 0.004 * max(0, sin(th * 6 + s * 60)) : 0),
    color: (s) =>
      kind === 'fox' && s > L * 0.72
        ? (PAL.white2 ?? 0xffffff)
        : kind === 'cat' && abs(sin(s * 40)) > 0.85
          ? PAL.furD
          : PAL.fur,
    weight: w,
  });
};
