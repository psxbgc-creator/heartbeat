// 손(공용): 주먹 · 편 손 · 가리키기 세 가지를 미리 빚어 손뼈에 붙여 두고, 상황에 맞는 것만 보이게 한다.
// 남녀 구분 없는 중성 손. size로 덩치에 맞춘다(1 = 손 길이 약 18cm).
// 손 좌표: x 손끝 쪽, y 손등 쪽, z 엄지 쪽. 굽힘은 손바닥(-y) 쪽으로.
import * as THREE from 'three';
import { Builder, shade } from './loftkit.js';
const D2R = Math.PI / 180;
// 손가락별 [뿌리 z, 길이, 굵기], 검지 → 새끼
const FING = [
  [0.028, 0.074, 0.0092],
  [0.0095, 0.082, 0.0096],
  [-0.009, 0.076, 0.009],
  [-0.027, 0.06, 0.008],
];
// 자세: 손가락마다 세 마디 굽힘(도), 벌림(도). 엄지는 [벌림, 굽힘1, 굽힘2]
export const HAND_POSES = {
  fist: {
    f: [
      [80, 100, 62],
      [84, 102, 64],
      [86, 102, 64],
      [86, 100, 62],
    ],
    spread: 0,
    thumb: [18, 52, 58],
    tuck: 1,
  },
  open: {
    f: [
      [6, 8, 6],
      [4, 8, 6],
      [6, 9, 7],
      [10, 10, 8],
    ],
    spread: 5,
    thumb: [48, 8, 10],
    tuck: 0,
  },
  point: {
    f: [
      [2, 4, 3],
      [84, 102, 64],
      [86, 102, 64],
      [86, 100, 62],
    ],
    spread: 0,
    thumb: [16, 56, 60],
    tuck: 1,
  },
};
function handGeometry(pose, S, skin) {
  const b = new Builder(64, 0.011 * S),
    P = HAND_POSES[pose],
    col = () => skin,
    w = () => [[0, 1]],
    dark = shade(skin, 0.86);
  // 손바닥: 손목에서 손가락 뿌리까지. 손등은 볼록, 손바닥은 납작
  b.loft({
    pts: [
      [-0.012 * S, 0, 0],
      [0.098 * S, -0.002 * S, 0],
    ],
    ref: [0, 1, 0],
    ds: 0.005 * S,
    m: 20,
    round: 0.004,
    keys: [
      [0, 0.027, 0.02, 0.019, 2.4],
      [0.03, 0.037, 0.02, 0.017, 2.8],
      [0.075, 0.043, 0.017, 0.014, 3],
      [0.1, 0.042, 0.014, 0.012, 3],
      [0.11, 0.036, 0.01, 0.009, 2.6],
    ]
      .map((k) => k.map((v) => v * S))
      .map((k) => ((k[4] /= S), k)),
    color: (s, p) => (p.y < -0.004 * S ? dark : skin),
    weight: w,
  });
  // 손가락: 세 마디를 차례로 굽힌다
  FING.forEach(([z0, len, r], i) => {
    if (P.f[i][0] > 45) return; // 말아 쥔 손가락은 아래에서 한 덩어리로 빚는다
    const a = P.f[i],
      sp = (1.5 - i) * P.spread * D2R,
      seg = [0.46, 0.3, 0.24],
      pts = [[0.094, 0.001, z0]];
    let ang = 0,
      p = pts[0];
    for (let j = 0; j < 3; j++) {
      ang += a[j] * D2R;
      const l = len * seg[j],
        d = [Math.cos(ang) * Math.cos(sp), -Math.sin(ang), Math.cos(ang) * Math.sin(sp)];
      p = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l];
      pts.push(p);
    }
    b.loft({
      pts: pts.map((q) => q.map((v) => v * S)),
      ref: [0, 0, 1],
      ds: 0.004 * S,
      m: 10,
      round: 0.007 * S,
      keys: [
        [-0.006, r * 0.9, r, r, 2.2],
        [len * 0.25, r * 1.04, r, r, 2.2],
        [len * 0.7, r * 0.92, r * 0.9, r * 0.9, 2.2],
        [len * 0.95, r * 0.8, r * 0.76, r * 0.76, 2.1],
        [len * 1.02, r * 0.45, r * 0.42, r * 0.42, 2],
      ].map((k) => k.map((v, n) => (n === 4 ? v : v * S))),
      color: col,
      weight: w,
    });
  });
  // 말아 쥔 손가락: 마디마다 굽혀 빚으면 안쪽이 접혀 뒤집힌다. 손가락 뿌리 앞에 둥근 덩어리 하나를 두고 손가락 사이 골만 판다
  {
    const cur = FING.filter((_, i) => P.f[i][0] > 45);
    if (cur.length) {
      const z1 = cur[0][0] + 0.0105,
        z0 = cur[cur.length - 1][0] - 0.0095,
        edges = cur.slice(1).map((f, i) => (f[0] + cur[i][0]) / 2 - z0),
        L = z1 - z0;
      const groove = (s) => Math.max(0, ...edges.map((e) => Math.exp(-(((s / S - e) / 0.0022) ** 2))));
      b.loft({
        pts: [
          [0.083, -0.017, z0],
          [0.083, -0.017, z1],
        ].map((q) => q.map((v) => v * S)),
        ref: [0, 1, 0],
        ds: 0.0022 * S,
        m: 22,
        round: 0.002,
        keys: [
          [0, 0.016, 0.014, 0.02, 2.4],
          [0.006, 0.026, 0.022, 0.031, 2.8],
          [L * 0.5, 0.029, 0.024, 0.034, 2.9],
          [L - 0.006, 0.027, 0.023, 0.032, 2.8],
          [L, 0.016, 0.014, 0.02, 2.4],
        ].map((k) => k.map((v, n) => (n === 4 ? v : v * S))),
        bump: (s) => -0.0032 * S * groove(s),
        color: (s) => shade(skin, 1 - 0.22 * groove(s)),
        weight: w,
        tile: [0, 0, 32, 32],
      });
    }
  }
  // 엄지: 손바닥 옆에서 나와 앞(z)으로. 주먹·가리키기에서는 손가락 위로 접어 얹는다
  {
    const [ab, c1, c2] = P.thumb.map((v) => v * D2R),
      r = 0.0112,
      base = [0.022, -0.006, 0.03],
      pts = [base];
    let p = base;
    const dirs = P.tuck
      ? [
          [0.72, -0.25, 0.64],
          [0.86, -0.5, 0.05],
          [0.55, -0.55, -0.62],
        ]
      : [
          [Math.cos(ab), -0.12, Math.sin(ab)],
          [Math.cos(ab - c1 * 0.5), -0.1, Math.sin(ab - c1 * 0.5)],
          [Math.cos(ab - c1 * 0.5 - c2 * 0.5), -0.08, Math.sin(ab - c1 * 0.5 - c2 * 0.5)],
        ];
    [0.04, 0.034, 0.028].forEach((l, j) => {
      const d = dirs[j],
        n = Math.hypot(...d);
      p = [p[0] + (d[0] / n) * l, p[1] + (d[1] / n) * l, p[2] + (d[2] / n) * l];
      pts.push(p);
    });
    b.loft({
      pts: pts.map((q) => q.map((v) => v * S)),
      ref: [0, 1, 0],
      ds: 0.004 * S,
      m: 10,
      round: 0.008 * S,
      keys: [
        [-0.004, r * 1.2, r * 1.1, r * 1.1, 2.2],
        [0.035, r * 1.1, r, r, 2.2],
        [0.075, r * 0.95, r * 0.9, r * 0.9, 2.2],
        [0.098, r * 0.8, r * 0.74, r * 0.74, 2.1],
        [0.104, r * 0.45, r * 0.4, r * 0.4, 2],
      ].map((k) => k.map((v, n) => (n === 4 ? v : v * S))),
      color: col,
      weight: w,
    });
  }
  const g = b.geometry();
  g.deleteAttribute('skinIndex');
  g.deleteAttribute('skinWeight');
  return { g, tex: b.texture() };
}
const cache = {};
// 손뼈(bone)에 세 가지 손을 붙인다. H: 손목 위치, F: 팔꿈치 위치(손 방향을 정한다)
export function attachHands(bone, H, F, { skin = 0xd9a078, size = 1, front = [0, 0, 1] } = {}) {
  const X = new THREE.Vector3(H[0] - F[0], H[1] - F[1], H[2] - F[2]).normalize(),
    Z = new THREE.Vector3(...front).addScaledVector(X, -X.dot(new THREE.Vector3(...front))).normalize();
  const up = new THREE.Vector3().crossVectors(Z, X),
    Y = up.y < 0 ? up.negate() : up; // 손등은 늘 위(오른손은 거울상이 된다)
  const out = {},
    root = bone.parent;
  let top = bone;
  while (top.parent) top = top.parent;
  for (const pose of Object.keys(HAND_POSES)) {
    const key = pose + size + skin,
      h = (cache[key] ??= handGeometry(pose, size, skin));
    const m = new THREE.Mesh(h.g, new THREE.MeshStandardMaterial({ map: h.tex, roughness: 0.8 }));
    new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(H[0], H[1], H[2]).decompose(m.position, m.quaternion, m.scale);
    top.add(m);
    top.updateMatrixWorld(true);
    bone.attach(m);
    m.frustumCulled = false;
    out[pose] = m;
  }
  return out;
}
