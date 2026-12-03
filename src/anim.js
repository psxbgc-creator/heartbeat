// 자세·동작(전부 코드). 자세는 뼈마다 각도(도)로 적는다. 왼쪽·오른쪽은 같은 숫자가 거울상이 되게 부호를 맞춰 뒀다.
//  hips/spine/chest/neck/head: [앞으로 숙임, 왼쪽으로 돌림, 왼쪽으로 기울임]   pos: 엉덩이 이동 [x, y, z](m)
//  arm: [앞으로 들기, 옆으로 벌리기(0 = 몸에 붙임), 안쪽 비틀기, 가슴 쪽으로 모으기]   fore: [팔꿈치 굽힘, 손목 비틀기]   hand: [손목 꺾기]
//  leg: [앞으로 들기, 옆으로 벌리기, 발끝 바깥 돌리기]   shin: [무릎 굽힘]   foot: [발끝 내리기]
import * as THREE from 'three';
import { ARM_DIR } from './girl.js';
const D = Math.PI / 180,
  X = new THREE.Vector3(1, 0, 0),
  Y = new THREE.Vector3(0, 1, 0),
  Z = new THREE.Vector3(0, 0, 1),
  q = () => new THREE.Quaternion(),
  _a = q(),
  _b = q(),
  _c = q(),
  _d = q();
export const REST = {
  pos: [0, 0, 0],
  hips: [0, 0, 0],
  spine: [0, 0, 0],
  chest: [0, 0, 0],
  neck: [0, 0, 0],
  head: [0, 0, 0],
  clavL: [0, 0],
  clavR: [0, 0],
  armL: [0, 40, 0, 0],
  foreL: [0, 0],
  handL: [0],
  armR: [0, 40, 0, 0],
  foreR: [0, 0],
  handR: [0],
  legL: [0, 0, 0],
  shinL: [0],
  footL: [0],
  legR: [0, 0, 0],
  shinR: [0],
  footR: [0],
};
const KEYS = Object.keys(REST),
  EASE = {
    lin: (t) => t,
    smooth: (t) => t * t * (3 - 2 * t),
    in: (t) => t * t,
    out: (t) => 1 - (1 - t) ** 2,
    snap: (t) => 1 - (1 - t) ** 5,
  };
export function makePoser(g, base = {}) {
  const { bones, B, P } = g,
    BASE = { ...REST, ...base },
    cur = {},
    from = {};
  for (const k of KEYS) {
    cur[k] = BASE[k].slice();
    from[k] = BASE[k].slice();
  }
  const hip0 = bones[B.hips].position.clone(),
    full = (p) => {
      const o = {};
      for (const k of KEYS) o[k] = p[k] ?? BASE[k];
      o.hands = p.hands;
      o.air = p.air;
      return o;
    };
  const eul = (v) =>
    _a
      .setFromAxisAngle(Y, (v[1] ?? 0) * D)
      .multiply(_b.setFromAxisAngle(X, (v[0] ?? 0) * D))
      .multiply(_c.setFromAxisAngle(Z, (v[2] ?? 0) * D));
  const elbow = { L: new THREE.Vector3(0.766, 0.643, 0), R: new THREE.Vector3(0.766, -0.643, 0) },
    adir = { L: new THREE.Vector3(...ARM_DIR), R: new THREE.Vector3(-ARM_DIR[0], ARM_DIR[1], 0) };
  // 발바닥 두 점(발목 뼈 기준): 뒤꿈치, 발끝. 바닥 높이 = 발목 높이만큼 아래
  const PS = g.posScale ?? 1,
    SOLE = g.sole ?? [
      [0, -P.footL[1], -0.05 * PS],
      [0, -P.footL[1], 0.15 * PS],
    ],
    _s = new THREE.Vector3();
  const soleY = (sd, q) => {
    _s.set(q[0], q[1], q[2]).applyMatrix4(bones[B['foot' + sd]].matrixWorld);
    return g.root.worldToLocal(_s).y;
  };
  const rootSY = () => 1;
  const write = (p, air) => {
    const ps = g.posScale ?? 1;
    bones[B.hips].position.set(hip0.x + p.pos[0] * ps, hip0.y + p.pos[1] * ps, hip0.z + p.pos[2] * ps);
    for (const k of ['hips', 'spine', 'chest', 'neck', 'head']) bones[B[k]].quaternion.copy(eul(p[k]));
    for (const [sd, sg] of [
      ['L', 1],
      ['R', -1],
    ]) {
      const a = p['arm' + sd],
        f = p['fore' + sd],
        l = p['leg' + sd],
        c = p['clav' + sd];
      bones[B['clav' + sd]].quaternion
        .setFromAxisAngle(Z, sg * (c[0] ?? 0) * D)
        .multiply(_a.setFromAxisAngle(Y, -sg * (c[1] ?? 0) * D));
      bones[B['arm' + sd]].quaternion
        .setFromAxisAngle(Y, -sg * (a[3] ?? 0) * D)
        .multiply(_a.setFromAxisAngle(X, -a[0] * D))
        .multiply(_b.setFromAxisAngle(Z, sg * (a[1] - 40) * D))
        .multiply(_c.setFromAxisAngle(adir[sd], sg * (a[2] ?? 0) * D));
      bones[B['fore' + sd]].quaternion
        .setFromAxisAngle(elbow[sd], -f[0] * D)
        .multiply(_a.setFromAxisAngle(adir[sd], sg * (f[1] ?? 0) * D));
      bones[B['hand' + sd]].quaternion.setFromAxisAngle(elbow[sd], -(p['hand' + sd][0] ?? 0) * D);
      bones[B['leg' + sd]].quaternion
        .setFromAxisAngle(X, -l[0] * D)
        .multiply(_a.setFromAxisAngle(Z, sg * (l[1] ?? 0) * D))
        .multiply(_b.setFromAxisAngle(Y, sg * (l[2] ?? 0) * D));
      bones[B['shin' + sd]].quaternion.setFromAxisAngle(X, p['shin' + sd][0] * D);
      bones[B['foot' + sd]].quaternion.setFromAxisAngle(X, (p['foot' + sd][0] ?? 0) * D);
    }
    if (!air) {
      // 발 붙이기: 두 발의 발뒤꿈치·발끝 중 가장 낮은 점이 바닥에 닿게 엉덩이 높이를 맞춘다
      g.root.updateMatrixWorld(true);
      let lo = 1e9;
      for (const sd of ['L', 'R']) for (const q of SOLE) lo = Math.min(lo, soleY(sd, q));
      bones[B.hips].position.y -= lo / rootSY();
      g.root.updateMatrixWorld(true);
      // 다른 발이 바닥 가까이(7cm 안) 떠 있으면 발끝을 내려 바닥을 딛게 한다(뒤꿈치를 든 자세). 다리를 높이 든 동작은 건드리지 않는다
      for (const sd of ['L', 'R']) {
        if ((p['leg' + sd][0] ?? 0) > 45) continue;
        const fb = bones[B['foot' + sd]];
        let m = Math.min(soleY(sd, SOLE[0]), soleY(sd, SOLE[1]));
        if (m < 0.004 || m > 0.07) continue;
        let ang = p['foot' + sd][0] ?? 0;
        for (let i = 0; i < 16 && m > 0.003; i++) {
          ang += 3;
          fb.quaternion.setFromAxisAngle(X, ang * D);
          fb.updateMatrixWorld(true);
          m = soleY(sd, SOLE[1]);
          if (ang > 70) break;
        }
      }
    }
    g.root.updateMatrixWorld(true);
  };
  const lerpP = (o, a, b2, t) => {
    for (const k of KEYS) {
      const x = a[k],
        y = b2[k],
        r = o[k];
      for (let i = 0; i < r.length; i++) r[i] = (x[i] ?? 0) + ((y[i] ?? 0) - (x[i] ?? 0)) * t;
    }
  };
  const tmp = {};
  for (const k of KEYS) tmp[k] = BASE[k].slice();
  const st = { anim: null, t: 0, blend: 0, blendT: 0, air: false, hands: 'fist' };
  const sample = (A, t) => {
    const K = A.keys;
    if (A.loop) t = ((t % A.dur) + A.dur) % A.dur;
    else t = Math.min(t, A.dur);
    let i = 0;
    while (i < K.length - 2 && t >= K[i + 1][0]) i++;
    const k0 = K[i],
      k1 = K[Math.min(K.length - 1, i + 1)],
      u = k1[0] > k0[0] ? Math.min(1, Math.max(0, (t - k0[0]) / (k1[0] - k0[0]))) : 1,
      p0 = full(k0[1]),
      p1 = full(k1[1]);
    lerpP(tmp, p0, p1, EASE[k1[2] ?? 'smooth'](u));
    st.air = !!(u < 0.5 ? p0.air : p1.air);
    const h = u < 0.5 ? p0.hands : p1.hands;
    if (h) st.hands = h;
  };
  return {
    st,
    BASE,
    play(A, blend = 0.07, t0 = 0) {
      for (const k of KEYS) from[k] = cur[k].slice();
      for (const k of ['hips', 'spine', 'chest'])
        for (let i = 0; i < 3; i++) from[k][i] = ((((from[k][i] + 180) % 360) + 360) % 360) - 180;
      st.anim = A;
      st.t = t0;
      st.blend = blend;
      st.blendT = 0;
      st.hands = A.hands ?? 'fist';
    },
    update(dt) {
      if (!st.anim) return;
      st.t += dt;
      st.blendT += dt;
      sample(st.anim, st.t);
      const k = st.blend > 0 ? Math.min(1, st.blendT / st.blend) : 1;
      lerpP(cur, from, tmp, k * k * (3 - 2 * k));
      if (k >= 1) lerpP(cur, tmp, tmp, 1);
      write(cur, st.air);
      g.setHand('L', st.handL ?? st.hands);
      g.setHand('R', st.handR ?? st.hands);
    },
    done: () => st.anim && !st.anim.loop && st.t >= st.anim.dur,
  };
}
