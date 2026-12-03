// 동글이 공장: 머리와 몸이 한 덩어리인 둥근 동물(고양이 찹쌀떡 '모찌'). 뼈 이름은 사람과 같게 둬서 자세 코드(anim.js)를 그대로 쓴다.
// 공 하나 + 귀 둘 + 짧은 팔다리 + 꼬리 사슬을 한 장 살갗으로 합친다. 얼굴은 사람과 같은 얼굴 판(makeFace)을 공 앞면에 얹는다.
import * as THREE from 'three';
import { Builder, sstep, shade } from './loftkit.js';
import { BONES, ARM_DIR, mixC, toon, makeFace, makeSprings } from './girl.js';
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
const TAU = Math.PI * 2,
  wrapA = (a) => ((((a + Math.PI) % TAU) + TAU) % TAU) - Math.PI;
export function buildBlob(spec) {
  const PAL = spec.pal,
    Y0 = 0.1,
    BH = spec.ballH ?? 0.98,
    R = spec.ballR ?? 0.47,
    la = 0.1,
    lf = 0.07;
  const P = { hips: [0, 0.34, 0], spine: [0, 0.46, 0], chest: [0, 0.58, 0], neck: [0, 0.7, 0], head: [0, 0.76, 0] },
    AY = spec.armY ?? 0.5,
    AX = spec.armX ?? R - 0.06;
  for (const [sd, sg] of [
    ['L', 1],
    ['R', -1],
  ]) {
    P['clav' + sd] = [sg * 0.06, 0.6, 0];
    P['arm' + sd] = [sg * AX, AY, 0.02];
    P['fore' + sd] = P['arm' + sd].map((v, c) => v + ARM_DIR[c] * la * (c ? 1 : sg));
    P['hand' + sd] = P['fore' + sd].map((v, c) => v + ARM_DIR[c] * lf * (c ? 1 : sg));
    P['leg' + sd] = [sg * 0.17, 0.27, 0.02];
    P['shin' + sd] = [sg * 0.18, 0.17, 0.03];
    P['foot' + sd] = [sg * 0.19, 0.075, 0.02];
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
  const b = new Builder(2048, 0.035);
  b.prog = spec.onProg;
  const k5 = BH / 0.5,
    F = spec.eye,
    ctx = { P, B, PAL, b, la, lf, sstep, shade, mixC, k5 };
  // ── 공(머리+몸): 아래가 살짝 넓은 찹쌀떡 모양
  const ballIdx = b.L.length,
    wB = (y) => {
      const h = sstep(0.36, 0.52, y),
        c = sstep(0.5, 0.64, y),
        t = sstep(0.62, 0.8, y);
      return [
        [B.hips, 1 - h],
        [B.spine, h * (1 - c)],
        [B.chest, c * (1 - t)],
        [B.head, t],
      ];
    };
  b.loft({
    pts: [
      [0, Y0, 0],
      [0, Y0 + BH, 0],
    ],
    ref: [0, 0, 1],
    ds: 0.008,
    m: 72,
    tile: [0, 0, 1024, 1024],
    aa: 1,
    bump: spec.ballBump,
    keys: spec.ballKeys ?? [
      [0, 0.06, 0.06, 0.06, 2],
      [0.03, 0.27, 0.25, 0.25, 2],
      [0.1, 0.4, 0.36, 0.36, 2.1],
      [0.22, R, 0.41, 0.41, 2.15],
      [0.4, R + 0.005, 0.42, 0.41, 2.15],
      [0.58, R - 0.02, 0.4, 0.39, 2.1],
      [0.74, 0.39, 0.33, 0.33, 2.05],
      [0.86, 0.28, 0.24, 0.24, 2],
      [0.94, 0.15, 0.13, 0.13, 2],
      [BH, 0.02, 0.02, 0.02, 2],
    ],
    color: (s, p, th) => spec.furC(s / k5, wrapA(th - Math.PI / 2), ctx),
    weight: (s, p) => wB(p.y),
  });
  // ── 귀: 세모 고깔(안쪽 분홍)
  if (!spec.noEars)
    for (const sg of [1, -1]) {
      const base = [sg * 0.25, Y0 + BH * 0.83, -0.02],
        tip = [sg * 0.36, Y0 + BH + 0.13, -0.04];
      b.loft({
        pts: [base, tip],
        ref: [0, 0, 1],
        ds: 0.006,
        m: 16,
        tile: [1024 + (sg > 0 ? 0 : 128), 0, 128, 128],
        keys: [
          [0, 0.12, 0.05, 0.05, 1.6],
          [0.08, 0.1, 0.04, 0.04, 1.5],
          [0.17, 0.05, 0.025, 0.025, 1.4],
          [0.23, 0.008, 0.008, 0.008, 2],
        ],
        color: (s, p, th) =>
          Math.sin(th) > 0.2 && s > 0.03 && s < 0.18 && Math.abs(Math.cos(th)) < 0.75 - s * 2.5
            ? PAL.pink
            : spec.earC(s, ctx),
        weight: () => [[B.head, 1]],
      });
    }
  // ── 팔(짧은 앞발), 다리(짧은 뒷발)
  for (const [sd, sg] of [
    ['L', 1],
    ['R', -1],
  ]) {
    const A = P['arm' + sd],
      H = P['hand' + sd],
      E = [H[0] + ARM_DIR[0] * sg * 0.045, H[1] + ARM_DIR[1] * 0.045, H[2]];
    b.loft({
      pts: [A.map((v, c) => v - [sg * 0.03, -0.02, 0][c]), P['fore' + sd], E],
      ref: [0, 0, 1],
      ds: 0.006,
      m: 18,
      round: 0.04,
      tile: [1280 + (sg > 0 ? 0 : 128), 0, 128, 256],
      keys: [
        [0, 0.06, 0.06, 0.06, 2],
        [0.04, 0.07, 0.068, 0.068, 2],
        [0.12, 0.075, 0.07, 0.07, 2],
        [0.2, 0.08, 0.075, 0.075, 2.1],
        [0.235, 0.05, 0.05, 0.05, 2],
        [0.255, 0.01, 0.01, 0.01, 2],
      ],
      color: (s) => (s > 0.15 ? PAL.white : spec.armC(s, ctx)),
      weight: (s) => {
        const e = sstep(la * 0.6, la * 1.1, s),
          w = sstep(la + lf * 0.5, la + lf, s),
          q = sstep(0, 0.04, s);
        return [
          [B['clav' + sd], 1 - q],
          [B['arm' + sd], q * (1 - e)],
          [B['fore' + sd], e * (1 - w)],
          [B['hand' + sd], w],
        ];
      },
    });
    const L = P['leg' + sd],
      K = P['shin' + sd],
      Ft = P['foot' + sd];
    b.loft({
      pts: [L, K, Ft],
      ref: [0, 0, 1],
      ds: 0.006,
      m: 16,
      round: 0.03,
      tile: [1536 + (sg > 0 ? 0 : 128), 0, 128, 256],
      keys: [
        [0, 0.08, 0.08, 0.08, 2],
        [0.1, 0.075, 0.075, 0.075, 2],
        [0.205, 0.07, 0.07, 0.07, 2],
      ],
      color: () => spec.legC(ctx),
      weight: (s) => {
        const k = sstep(0.06, 0.12, s),
          a = sstep(0.17, 0.2, s);
        return [
          [B['leg' + sd], 1 - k],
          [B['shin' + sd], k * (1 - a)],
          [B['foot' + sd], a],
        ];
      },
    });
    const heel = [Ft[0], 0.07, Ft[2] - 0.06],
      toe = [Ft[0] + sg * 0.01, 0.06, Ft[2] + 0.13];
    b.loft({
      pts: [heel, toe],
      ref: [0, 1, 0],
      ds: 0.006,
      m: 18,
      tile: [1024 + (sg > 0 ? 0 : 256), 512, 256, 256],
      keys: [
        [0, 0.04, 0.04, 0.04, 2],
        [0.03, 0.075, 0.068, 0.06, 2.2],
        [0.12, 0.085, 0.07, 0.06, 2.3],
        [0.17, 0.07, 0.055, 0.05, 2.2],
        [0.2, 0.02, 0.02, 0.02, 2],
      ],
      color: (s, p) => (p.y < 0.025 ? PAL.pink : PAL.white),
      weight: () => [[B['foot' + sd], 1]],
    });
  }
  // ── 꼬리: 엉덩이 뒤에서 위로 말려 올라가는 사슬(스프링 뼈)
  if (!spec.noTail) {
    const pts = spec.tailPts ?? [
      [0, 0.3, -0.36],
      [0, 0.32, -0.5],
      [0, 0.42, -0.6],
      [0, 0.58, -0.64],
      [0, 0.72, -0.6],
      [0, 0.8, -0.52],
    ];
    const ids = addChain('tail', 'hips', pts.slice(1), { stiff: 9, drag: 0.3, grav: 1.2 }),
      len = [0];
    for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(...pts[i].map((v, c) => v - pts[i - 1][c])));
    const all = [B.hips, ...ids];
    b.loft({
      pts,
      ref: [1, 0, 0],
      ds: 0.006,
      m: 14,
      round: 0.04,
      tile: [1792, 0, 128, 512],
      keys: [
        [0, 0.07, 0.07, 0.07, 2],
        [0.1, 0.065, 0.065, 0.065, 2],
        [0.4, 0.06, 0.06, 0.06, 2],
        [len[len.length - 1] - 0.03, 0.055, 0.055, 0.055, 2],
        [len[len.length - 1], 0.01, 0.01, 0.01, 2],
      ],
      color: (s) => spec.tailC(s, len[len.length - 1], ctx),
      weight: (s) => {
        let i = 0;
        while (i < len.length - 2 && s > len[i + 1]) i++;
        const t = Math.min(1, Math.max(0, (s - len[i]) / (len[i + 1] - len[i])));
        return [
          [all[Math.min(i, all.length - 1)], 1 - t],
          [all[Math.min(i + 1, all.length - 1)], t],
        ];
      },
    });
  }
  spec.parts?.(ctx);
  const geo = spec.baked ? spec.baked.geo : b.geometry({ skin: spec.cell ?? 0.008 }),
    tex = spec.baked ? spec.baked.tex : b.texture(),
    mesh = new THREE.SkinnedMesh(geo, toon(tex));
  root.add(mesh);
  root.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones));
  mesh.frustumCulled = false;
  const springs = makeSprings(bones, B, chains, 0, 0.0);
  const face = makeFace({
    hl: b.L[ballIdx],
    k5,
    F,
    PAL,
    spec,
    ctx,
    root,
    head: bones[B.head],
    A0: spec.faceA ?? 1.15,
    N0: spec.faceN?.[0] ?? 0.15,
    N1: spec.faceN?.[1] ?? 0.4,
    lift: 0.006,
  });
  {
    // 얼굴 판도 공과 같은 가중으로 묶는다(몸을 굽혀도 얼굴이 떨어지지 않게)
    const m = face.m,
      gq = m.geometry,
      n = gq.attributes.position.count,
      si = new Uint16Array(n * 4),
      sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const w = wB(gq.attributes.position.getY(i))
        .filter((q) => q[1] > 1e-4)
        .slice(0, 4);
      w.forEach(([bi, wt], j) => {
        si[i * 4 + j] = bi;
        sw[i * 4 + j] = wt;
      });
    }
    gq.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4));
    gq.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
    m.parent.remove(m);
    const sm = new THREE.SkinnedMesh(gq, face.mat);
    sm.renderOrder = 2;
    sm.frustumCulled = false;
    root.add(sm);
    root.updateMatrixWorld(true);
    sm.bind(mesh.skeleton, new THREE.Matrix4());
    face.m = sm;
  }
  return {
    root,
    bones,
    B,
    P,
    mesh,
    hands: {},
    setHand: () => {},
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
