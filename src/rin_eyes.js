// 린 눈: 사용자가 준 머리 그림(정면)에서 픽셀로 잰 눈을 그대로 옮겼다. 좌표는 그 그림의 픽셀(가로 1312 × 세로 1199).
// 얼굴 판 좌표(a: 정면에서 잰 각, s: 턱 0 ~ 정수리 0.5)를 그림 좌표로 바꿔 그 자리의 색을 돌려준다.
const C = {
  lash: 0x3a1f1c,
  white: 0xfbf6f6,
  whiteD: 0xd9cfcf,
  iris: 0xd01c26,
  irisD: 0xa8121c,
  irisDD: 0x7e0a12,
  pupil: 0x6a0810,
  moon: 0xf55b5b,
  moonD: 0xd8242c,
};
const lerpL = (tab, x) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 0; i < tab.length - 1; i++)
    if (x <= tab[i + 1][0]) {
      const t = (x - tab[i][0]) / (tab[i + 1][0] - tab[i][0]);
      return tab[i][1] + (tab[i + 1][1] - tab[i][1]) * t;
    }
  return tab[tab.length - 1][1];
};
const lerpT = (tab, x) => {
  const n = tab.length;
  if (x <= tab[0][0]) return tab[0][1];
  if (x >= tab[n - 1][0]) return tab[n - 1][1];
  let i = 0;
  while (i < n - 2 && x > tab[i + 1][0]) i++;
  const p0 = tab[Math.max(0, i - 1)][1],
    p1 = tab[i][1],
    p2 = tab[i + 1][1],
    p3 = tab[Math.min(n - 1, i + 2)][1],
    t = (x - tab[i][0]) / (tab[i + 1][0] - tab[i][0]);
  return (
    0.5 * (2 * p1 + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t + (-p0 + 3 * p1 - 3 * p2 + p3) * t * t * t)
  );
};
const pc = (pts) => pts.map(([x, y]) => [x + 360, y + 640]);
const inE = (x, y, [cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1;
const inPoly = (x, y, pts) => {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i],
      [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
};
const E = {
  L: {
    top: pc([
      [18, 168],
      [40, 158],
      [70, 150],
      [110, 140],
      [150, 136],
      [190, 140],
      [220, 152],
      [245, 172],
      [258, 212],
      [263, 232],
    ]),
    bot: pc([
      [18, 192],
      [45, 187],
      [75, 181],
      [110, 172],
      [150, 168],
      [190, 170],
      [220, 181],
      [240, 200],
      [252, 224],
      [263, 234],
    ]),
    scl: pc([
      [75, 178],
      [68, 230],
      [84, 280],
      [115, 316],
      [160, 334],
      [205, 331],
      [236, 305],
      [249, 262],
      [255, 215],
      [240, 190],
      [150, 165],
      [90, 172],
    ]),
    sc: [527, 898, 90, 78],
    ir: [543, 893, 62, 79],
    hl: [560, 849, 15],
    crease: pc([
      [112, 68],
      [150, 80],
      [186, 94],
    ]),
  },
  R: {
    top: pc([
      [406, 232],
      [411, 200],
      [425, 175],
      [450, 155],
      [490, 140],
      [530, 135],
      [570, 138],
      [605, 148],
      [625, 160],
      [640, 176],
    ]),
    bot: pc([
      [410, 236],
      [420, 206],
      [440, 186],
      [470, 173],
      [510, 166],
      [550, 168],
      [585, 176],
      [612, 189],
      [640, 192],
    ]),
    scl: pc([
      [420, 215],
      [428, 270],
      [455, 312],
      [496, 331],
      [545, 326],
      [580, 297],
      [595, 252],
      [590, 200],
      [570, 172],
      [500, 162],
      [440, 180],
    ]),
    sc: [862, 898, 88, 78],
    ir: [845, 892, 60, 79],
    hl: [836, 843, 15],
    crease: pc([
      [474, 94],
      [514, 80],
      [556, 66],
    ]),
  },
};
const segD = (px, py, ax, ay, bx, by) => {
  const vx = bx - ax,
    vy = by - ay,
    t = Math.max(0, Math.min(1, ((px - ax) * vx + (py - ay) * vy) / (vx * vx + vy * vy)));
  return Math.hypot(px - ax - vx * t, py - ay - vy * t);
};
// 속눈썹 가닥: 위 눈선에서 바깥·위로 뻗는다(바깥쪽일수록 길고 굵다). 아래 속눈썹은 짧게 몇 가닥
function lashStrands(e, x, y, o) {
  const n = o.lashes;
  if (!n) return false;
  const x0 = e.top[0][0],
    x1 = e.top[e.top.length - 1][0],
    outL = e === E.L,
    L = o.lashLen ?? 1;
  for (let i = 0; i < n; i++) {
    const t = 0.45 + (0.55 * i) / Math.max(1, n - 1),
      u = outL ? 1 - t : t,
      bx = x0 + (x1 - x0) * u,
      by = lerpT(e.top, bx) + 4,
      sgn = outL ? -1 : 1,
      len = (34 + 52 * t) * L,
      ang = 0.35 + 0.85 * t;
    const tx = bx + sgn * Math.sin(ang) * len,
      ty = by - Math.cos(ang) * len,
      w = 8.5 * (0.75 + 0.5 * t);
    const d = segD(x, y, bx, by, tx, ty),
      k = Math.hypot(x - bx, y - by) / len;
    if (d < w * (1 - 0.75 * Math.min(1, k))) return true;
  }
  if (o.lower) {
    const bot = e.bot;
    for (const t of [0.2, 0.5, 0.8]) {
      const sc = e.sc,
        bx = sc[0] + (outL ? -1 : 1) * sc[2] * (0.1 + 0.6 * t),
        by = sc[1] + sc[3] * 0.92 * Math.sqrt(Math.max(0, 1 - ((bx - sc[0]) / sc[2]) ** 2)),
        sgn = outL ? -1 : 1;
      if (segD(x, y, bx, by - 4, bx + sgn * 10 * t, by + 22 * t + 8) < 4.5) return true;
    }
  }
  return false;
}
function eyeColor(e, x, y, o = {}) {
  const x0 = e.top[0][0],
    x1 = e.top[e.top.length - 1][0];
  if (lashStrands(e, x, y, o)) return C.lash;
  if (x < x0 || x > x1) return undefined;
  const t = lerpT(e.top, x),
    b0 = lerpT(e.bot, x),
    u = (x - x0) / (x1 - x0),
    taper = Math.min(1, Math.min(u, 1 - u) / 0.12),
    b = t + (b0 - t) * (0.35 + 0.65 * taper) * (o.lash ?? 1);
  if (y >= t && y <= b) return C.lash;
  const K = o.iris ?? 1,
    SC = o.iris ? [e.sc[0], e.sc[1], e.sc[2] * (1 + (K - 1) * 0.5), e.sc[3] * (1 + (K - 1) * 0.6)] : e.sc,
    IR = [e.ir[0], e.ir[1] + (K - 1) * 20, e.ir[2] * K, e.ir[3] * K],
    HL = [e.hl[0], e.hl[1], e.hl[2] * (o.hl ?? 1)];
  if (y > b && inE(x, y, SC)) {
    const [cx, cy, rx, ry] = IR;
    if (inE(x, y, IR)) {
      if (Math.hypot(x - HL[0], y - HL[1] + (K - 1) * 10) < HL[2]) return C.white;
      if (o.hl2 && Math.hypot(x - cx + rx * 0.35 * (e === E.L ? -1 : 1), y - cy - ry * 0.45) < 9) return C.white;
      if (inE(x, y, [cx, cy + ry * 0.46, rx * 0.64, ry * 0.4]))
        return inE(x, y, [cx, cy + ry * 0.3, rx * 0.32, ry * 0.24]) ? C.moonD : C.moon;
      if (inE(x, y, [cx, cy - ry * 0.12, rx * 0.46 * (o.pupil ?? 1), ry * 0.42 * (o.pupil ?? 1)])) return C.pupil;
      const v = (y - cy) / ry;
      return v < -0.45 ? C.irisDD : v < -0.05 ? C.irisD : C.iris;
    }
    return y < b + 10 ? C.whiteD : C.white;
  }
  return undefined;
}
// 감은 눈(깜빡·웃음·아픔): 같은 눈 자리에 선만
function closedColor(e, x, y, mode) {
  const x0 = e.top[0][0],
    x1 = e.top[e.top.length - 1][0];
  if (x < x0 || x > x1) return undefined;
  const u = (x - (x0 + x1) / 2) / ((x1 - x0) / 2),
    cy = (e.ir[1] + lerpT(e.bot, x)) / 2;
  const yc =
    mode === 3
      ? cy + 30 - 55 * (1 - u * u)
      : mode === 2
        ? cy + (e === E.L ? 1 : -1) * 45 * u * Math.sign(u) * 0 + 50 * Math.abs(u) - 20
        : cy + 25 + 20 * (1 - u * u);
  return Math.abs(y - yc) < 9 ? C.lash : undefined;
}
// MX: 그림 좌표 한 픽셀이 얼굴 판의 각으로 얼마인지, MS: 높이(s)로 얼마인지. MID: 두 눈 사이, EYC: 눈 높이(그림 y=880)를 s로
export const rinEyes =
  ({ MX = 0.00265, MS = 0.00052, EYC = 0.168, flip = 1, ...o } = {}) =>
  (s, a, mode) => {
    const x = 694 + (flip * a) / MX,
      y = 880 - (s - EYC) / MS;
    for (const k of ['L', 'R']) {
      const e = E[k];
      const c = mode ? closedColor(e, x, y, mode) : eyeColor(e, x, y, o);
      if (c !== undefined) return c;
      if (!mode) {
        const cx = e.ir[0] + (k === 'L' ? -10 : 10),
          u = (x - cx) / 105;
        if (Math.abs(u) < 1) {
          const yc =
              e.ir[1] -
              190 +
              (o.browY ?? 0) +
              28 * u * u -
              (o.browArch ?? 0) * (1 - u * u) +
              (o.browTilt ?? 0) * u * (k === 'L' ? 1 : -1),
            w = (7 * (1 - u * u) + 1.5) * (o.brow ?? 1);
          if (Math.abs(y - yc) < w) return o.browC ?? 0x4a2a24;
        }
      } /* 둥근 눈썹 */
    }
    return undefined;
  };
