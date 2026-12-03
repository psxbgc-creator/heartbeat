// 몸 키트: MPFB2(CC0)에서 잰 단면표로 사람 몸을 로프트로 짓는다.
// 표는 관절 기준으로 정규화돼 있어 어떤 뼈대에도 얹을 수 있다(몸통: 엉덩이관절 0 ~ 목뿌리 1, 팔다리: 뼈 길이 0~1).
// 체형은 표 여러 개를 섞어 만든다: mixTable({ m_fit: 0.6, n_avg: 0.4 }) 처럼.
import { sstep } from './loftkit.js';
const interp = (rows, s, c) => {
  // rows: [s, ...] 정렬됨. c열을 s에서 선형 보간
  if (s <= rows[0][0]) return rows[0][c];
  const L = rows[rows.length - 1];
  if (s >= L[0]) return L[c];
  let i = 0;
  while (rows[i + 1][0] < s) i++;
  const a = rows[i],
    b = rows[i + 1],
    t = (s - a[0]) / (b[0] - a[0]);
  return a[c] + (b[c] - a[c]) * t;
};
const smooth = (rows, c, k = 2) =>
  rows.map((r, i) => {
    let s = 0,
      n = 0;
    for (let j = Math.max(0, i - k); j <= Math.min(rows.length - 1, i + k); j++) {
      s += rows[j][c];
      n++;
    }
    const o = r.slice();
    o[c] = s / n;
    return o;
  });
// 같은 s 격자로 다시 뽑아 섞는다. 몸통 폭·깊이는 키(H)로, 팔다리 굵기는 그대로(미터) 둔다 — 짓는 쪽에서 scale로 맞춘다
const GRID = {
  torso: [-0.3, 1.05, 0.025],
  upper: [0.3, 1.0, 0.04],
  fore: [0, 1, 0.04],
  thigh: [0.2, 1.0, 0.04],
  shin: [0, 1, 0.04],
};
export function mixTable(T, mix) {
  const out = { H: 0, crotch: 0, joints: {}, torso: [], upper: [], fore: [], thigh: [], shin: [] },
    tot = Object.values(mix).reduce((a, b) => a + b, 0);
  for (const [name, wt0] of Object.entries(mix)) {
    const B = T[name],
      wt = wt0 / tot,
      k = 1.7 / B.H;
    out.H += B.H * wt;
    out.crotch += B.crotch * wt;
    out.head ??= {};
    for (const [hn, v] of Object.entries(B.head)) out.head[hn] = (out.head[hn] ?? 0) + v * k * wt;
    for (const [jn, p] of Object.entries(B.joints)) {
      out.joints[jn] ??= [0, 0, 0];
      for (let c = 0; c < 3; c++) out.joints[jn][c] += p[c] * k * wt;
    } // 1.7m 키로 맞춰 섞는다
    for (const part of Object.keys(GRID)) {
      const rows = part === 'torso' ? B.torso.map((r) => [r[0], r[1], r[2], r[3], r[4], 0, r[5]]) : B[part].rows,
        [a, b, st] = GRID[part];
      let sm = smooth(rows, 4, 3);
      for (const c of [1, 2, 3, 6]) sm = smooth(sm, c, part === 'torso' ? 2 : 1); // 잰 값의 잡음을 고른다(남으면 단면마다 가로 줄이 진다)
      let i = 0;
      for (let s = part === 'torso' ? -0.3 : a; s <= b + 1e-6; s += st, i++) {
        const v = [s, ...[1, 2, 3, 4, 5, 6].map((c) => interp(sm, s, c) * (c === 4 ? 1 : k))];
        out[part][i] ??= [s, 0, 0, 0, 0, 0, 0];
        for (let c = 1; c < 7; c++) out[part][i][c] += v[c] * wt;
      }
    }
  }
  return out;
}
// 몸통은 축 길이 s 대신 높이 y를 넘긴다(옷 무늬·가중을 높이로 쓰기 쉽게)
const wrapY = (o, y0) => {
  const c = o.color('torso'),
    w = o.weight('torso'),
    bp = o.bump?.('torso');
  return {
    color: (s, p, th) => c(y0 + s, p, th),
    weight: (s, p) => w(y0 + s, p),
    bump: bp ? (s, th) => bp(y0 + s, th) : undefined,
  };
};
// 몸 짓기. b: loftkit Builder, J: 관절 위치(엉덩이·무릎·발목·어깨·팔꿈치·손목·목뿌리), o: { scale, color, weight, tiles, fat }
export function addBody(b, M, J, o) {
  const S = o.scale ?? 1,
    row = (r, s0 = 0, L = 1) => [s0 + r[0] * L, r[1] * S, r[2] * S, r[3] * S, r[4]];
  const y0 = J.hip[1],
    y1 = J.neck[1],
    hz = J.hip[2],
    ys = (t) => y0 + t * (y1 - y0);
  const cu = o.crotchUp ?? 0,
    c0 = M.crotch + 0.02 + cu,
    yTop = o.topY ?? 1e9,
    tor0 = M.torso.filter((r) => r[0] >= c0 && ys(r[0]) <= yTop),
    f = tor0[0]; /* 위는 턱 높이에서 끊는다(체형에 따라 목 관절이 턱보다 높다) */
  // 가랑이 아래는 두 다리가 맡는다. 몸통 밑면은 둥글게 오므려 다리 사이에 턱이 지지 않게 한다
  const cd = o.crotchCap ?? 1,
    tor = [
      [c0 - 0.075 * cd, f[1] * 0.35, f[2] * 0.3, f[3] * 0.3, 2, 0, f[6]],
      [c0 - 0.045 * cd, f[1] * 0.7, f[2] * 0.7, f[3] * 0.7, f[4], 0, f[6]],
      [c0 - 0.02 * cd, f[1] * 0.92, f[2] * 0.92, f[3] * 0.92, f[4], 0, f[6]],
      ...tor0,
    ];
  b.loft({
    pts: [
      [0, ys(tor[0][0]), hz],
      [0, ys(tor[tor.length - 1][0]), hz],
    ],
    ref: [0, 0, 1],
    ds: 0.01,
    m: 48,
    tile: o.tiles.torso,
    keys: tor.map((r) => {
      const te = o.ease?.torso ?? 1,
        tf = typeof te === 'function' ? te(ys(r[0])) : [te, te];
      const bk = o.back ? o.back(ys(r[0])) : 1,
        fr = o.front ? o.front(ys(r[0])) : 1;
      return [ys(r[0]) - ys(tor[0][0]), r[1] * S * tf[0], r[2] * S * tf[1] * fr, r[3] * S * tf[1] * bk, r[4]];
    }) /* back/front: 높이별 등·배 두께 배율(허리는 들어가고 엉덩이는 나오게) */,
    shift: (s) => [
      0,
      interp(
        tor.map((r) => [ys(r[0]) - ys(tor[0][0]), r[6] * S]),
        s,
        1,
      ),
    ],
    ...wrapY(o, ys(tor[0][0])),
  });
  for (const sd of [1, -1]) {
    const side = sd > 0 ? 'L' : 'R',
      mir = (p) => [p[0] * sd, p[1], p[2]];
    for (const [part1, part2, a, m, c, ds, n] of [
      ['upper', 'fore', J.shoulder, J.elbow, J.wrist, 0.009, 24],
      ['thigh', 'shin', J.hip2, J.knee, J.ankle, 0.011, 28],
    ]) {
      const A = mir(a),
        B = mir(m),
        C = mir(c),
        L1 = Math.hypot(B[0] - A[0], B[1] - A[1], B[2] - A[2]),
        L2 = Math.hypot(C[0] - B[0], C[1] - B[1], C[2] - B[2]);
      const rows = [
        ...M[part1].map((r) => [r[0] * L1, ...r.slice(1)]),
        ...M[part2].map((r) => [L1 + r[0] * L2, ...r.slice(1)]),
      ]
        .sort((p, q) => p[0] - q[0])
        .filter((r, i, arr) => i === 0 || r[0] - arr[i - 1][0] > 0.004);
      // 뿌리 쪽은 첫 단면을 몸통 안쪽으로 조금 연장한다(합칠 때 이어지게)
      // 옷 여유분: ease(배율)와 최소 굵기(min, 통이 곧게 떨어지는 바지·소매). 몸 표는 맨몸이라 옷은 여기서 넉넉하게 한다
      const ez = o.ease?.[part1] ?? 1,
        mn = (o.min?.[part1] ?? 0) * S,
        R = (v) => Math.max(v * S * ez, mn);
      const first = rows[0],
        keys = [
          [-0.03, R(first[1]) * 0.6, R(first[2]) * 0.6, R(first[3]) * 0.6, first[4]],
          /* 뿌리 연장은 짧고 가늘게: 길면 어깨 좁은 체형에서 가슴까지 닿아 팔을 따라 끌려간다 */ [
            first[0] * 0.5,
            R(first[1]),
            R(first[2]),
            R(first[3]),
            first[4],
          ],
          ...rows.map((r) => [r[0], R(r[1]), R(r[2]), R(r[3]), r[4]]),
        ];
      // 엉덩이·허벅지 바깥 라인 넓히기(flare): 허리 아래에서 바깥으로 벌어지게. 굵기를 늘린 만큼 중심을 바깥으로 옮겨 안쪽 라인은 그대로 둔다
      const FL = part1 === 'thigh' ? (o.hipFlare ?? 0) : 0,
        fw = (s) => (s <= 0.5 * L1 ? 1 : s >= 0.95 * L1 ? 0 : 1 - sstep(0.5 * L1, 0.95 * L1, s));
      if (FL)
        for (const k of keys) {
          const d = FL * fw(k[0]);
          k[1] += d * (o.flareW?.[0] ?? 1);
          k[2] += d * (o.flareW?.[1] ?? 1);
          k[3] += d * (o.flareW?.[2] ?? 1);
        }
      const GL = part1 === 'thigh' ? (o.glute ?? 0) : 0; // 엉덩이: 허벅지 윗단 뒤쪽을 둥글게 내민다(허리는 몸통 쪽에서 들인다)
      if (GL)
        for (const k of keys) {
          const t = Math.exp(-(((k[0] - 0.05 * L1) / (0.16 * L1)) ** 2));
          k[3] += GL * t;
        }
      b.loft({
        pts: [A, B, C],
        ref: [0, 0, 1],
        ds,
        m: n,
        tile: o.tiles[part1 + side],
        keys,
        round: 0.05,
        sep: part1 === 'thigh' && o.legSep !== false ? sd : 0,
        shift: (s) => [
          (interp(rows, s, 5) * S +
            (part1 === 'thigh'
              ? (o.thighOut ?? 0) * Math.max(0, 1 - Math.max(0, s) / 0.3) + FL * fw(s) * (o.flareShift ?? 1)
              : 0)) *
            sd,
          interp(rows, s, 6) * S,
        ],
        color: o.color(part1, sd),
        weight: o.weight(part1, sd, L1, L2),
        bump: o.bump?.(part1, sd) ?? undefined,
      });
    }
  }
}

// 뼈대를 표의 비율에 맞춘다. 동작은 회전이라 그대로 쓰고, 관절 자리와 뼈 길이만 바꾼다.
// 팔다리는 방향을 지키고 길이만 바꾼다(방향을 바꾸면 동작이 비틀린다). 엉덩이 높이가 바뀌면 동작의 엉덩이 이동도 같은 비율로 줄인다.
import * as THREE from 'three';
export function fitRig(rig, M, height = 1.75) {
  const S = height / 1.7,
    Jm = M.joints,
    T = (n) => Jm[n].map((v) => v * S),
    { bones, B, root } = rig;
  const W = (n) => bones[B[n]].getWorldPosition(new THREE.Vector3());
  const setWorld = (n, p) => {
    const bn = bones[B[n]];
    bn.parent.updateMatrixWorld(true);
    bn.position.copy(bn.parent.worldToLocal(new THREE.Vector3(...p)));
    root.updateMatrixWorld(true);
  };
  const setLen = (n, len) => {
    const bn = bones[B[n]];
    bn.position.setLength(len);
    root.updateMatrixWorld(true);
  };
  root.updateMatrixWorld(true);
  const old = { hipsY: W('Hips').y, upY: W('LeftUpLeg').y, headY: W('Head').y, hips: W('Hips') };
  const hip = T('upperleg01.L'),
    head = T('head'),
    sp = ['spine05', 'spine03', 'spine01', 'neck01', 'head'].map(T);
  const mapY = (y) => hip[1] + ((y - old.upY) / (old.headY - old.upY)) * (head[1] - hip[1]); // 옛 높이 -> 새 높이(엉덩이관절~머리관절을 맞춘다)
  const spineZ = (y) => {
    let i = 0;
    while (i < sp.length - 2 && sp[i + 1][1] < y) i++;
    const a = sp[i],
      b = sp[i + 1],
      t = Math.min(1, Math.max(0, (y - a[1]) / (b[1] - a[1])));
    return a[2] + (b[2] - a[2]) * t;
  };
  const newHipsY = mapY(old.hipsY);
  setWorld('Hips', [0, newHipsY, spineZ(newHipsY)]);
  // 고개가 꺾이는 축: 머리 관절은 턱보다 조금 위(귀 아래), 목 관절은 턱과 어깨선 사이. MPFB의 head 관절(두개골 가운데)을 쓰면 숙일 때 턱이 깃 속으로 파고든다
  const chinY = M.head.chin * S,
    shY = T('upperarm01.L')[1],
    hz = (y) => spineZ(Math.min(y, T('neck01')[1]));
  for (const n of ['Spine02', 'Spine01', 'Spine']) {
    const y = Math.min(mapY(W(n).y), shY - 0.02 * S);
    setWorld(n, [0, y, spineZ(y)]);
  }
  setWorld('neck', [0, (chinY + shY) / 2 - 0.01 * S, hz((chinY + shY) / 2)]);
  setWorld('Head', [0, chinY + 0.03 * S, hz(chinY) - 0.01 * S]);
  for (const [sd, sg] of [
    ['Left', 1],
    ['Right', -1],
  ]) {
    const mir = (p) => [p[0] * sg, p[1], p[2]];
    setWorld(sd + 'UpLeg', mir(hip));
    const th = Math.hypot(...T('lowerleg01.L').map((v, c) => v - hip[c])),
      sh = Math.hypot(...T('foot.L').map((v, c) => v - T('lowerleg01.L')[c]));
    setLen(sd + 'Leg', th);
    setLen(sd + 'Foot', sh);
    setWorld(sd + 'Shoulder', mir(T('clavicle.L')));
    setWorld(sd + 'Arm', mir(T('upperarm01.L')));
    const ua = Math.hypot(...T('lowerarm01.L').map((v, c) => v - T('upperarm01.L')[c])),
      fa = Math.hypot(...T('wrist.L').map((v, c) => v - T('lowerarm01.L')[c]));
    setLen(sd + 'ForeArm', ua);
    setLen(sd + 'Hand', fa);
  }
  // 동작의 엉덩이 이동: 다리 길이가 바뀐 비율로 줄인다(서 있는 높이가 맞게)
  const k = newHipsY / old.hipsY,
    hn = bones[B.Hips].name + '.position',
    nw = W('Hips'),
    off = [nw.x - old.hips.x * k, nw.y - old.hips.y * k, nw.z - old.hips.z * k];
  for (const c of Object.values(rig.clips))
    for (const t of c.tracks)
      if (t.name === hn) for (let i = 0; i < t.values.length; i++) t.values[i] = t.values[i] * k + off[i % 3];
  rig.repose();
  // 머리: 표의 턱·정수리·얼굴 앞면에 맞춘다. 머리 공장(sculptHead) 좌표에서 턱 y=0.0385, 눈높이 얼굴 앞면 z=0.0855, 턱~정수리 0.2165
  const hd = Object.fromEntries(Object.entries(M.head).map(([kk, v]) => [kk, v * S])),
    headScale = (hd.top - hd.chin) / 0.2165;
  const headAt = [0, hd.chin - 0.0385 * headScale, hd.front - 0.0855 * headScale];
  return { mapY, S, neck: T('neck01'), hip, shoulder: T('upperarm01.L'), headJ: head, headAt, headScale };
}
