// 로프트 키트: 뼈를 따라가는 축 + 구간별 단면(폭·깊이·모서리)으로 몸을 짓는다. SDF 격자를 거치지 않아 윤곽이 또렷하다.
import * as THREE from 'three';
const V = (a) => new THREE.Vector3(...a);
// 색을 어둡게/밝게(주름 골, 그늘)
export const shade = (h, k) =>
  (Math.min(255, (h >> 16) * k) << 16) | (Math.min(255, ((h >> 8) & 255) * k) << 8) | Math.min(255, (h & 255) * k);
export const sstep = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
// 키 [s, ...값] 을 캣멀롬으로 잇는다(단면이 꺾이지 않게)
export function curve(keys) {
  return (s) => {
    let i = 0;
    while (i < keys.length - 2 && s > keys[i + 1][0]) i++;
    const k0 = keys[Math.max(0, i - 1)],
      k1 = keys[i],
      k2 = keys[i + 1],
      k3 = keys[Math.min(keys.length - 1, i + 2)];
    const t = Math.min(1, Math.max(0, (s - k1[0]) / (k2[0] - k1[0]))),
      out = [];
    for (let c = 1; c < k1.length; c++) {
      const m1 = ((k2[c] - k0[c]) / (k2[0] - k0[0] || 1)) * (k2[0] - k1[0]),
        m2 = ((k3[c] - k1[c]) / (k3[0] - k1[0] || 1)) * (k2[0] - k1[0]);
      const t2 = t * t,
        t3 = t2 * t;
      let v = (2 * t3 - 3 * t2 + 1) * k1[c] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * k2[c] + (t3 - t2) * m2;
      const lo = Math.min(k1[c], k2[c]),
        hi = Math.max(k1[c], k2[c]);
      out.push(Math.min(hi, Math.max(lo, v))); // 넘침 방지
    }
    return out;
  };
}
// 관절 가중 규칙(Meshy 리그 측정): 관절에서 자식 쪽으로 c만큼 지난 곳이 반반, 앞뒤 h 폭으로 부드럽게 넘어간다
export const jointBlend = (s, at, c, h) => sstep(at + c - h, at + c + h, s);
const smin = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};
// 부품(로프트)을 따로 지어 맞대면 "붙인 티"가 난다. 그래서 모든 부품을 하나의 거리 함수로 부드럽게 합치고(K),
// 각 로프트의 꼭짓점을 그 합친 표면까지 밀어낸다. 격자를 안 거치니 윤곽은 또렷하고, 이음매는 한 장의 옷처럼 이어진다.
export class Builder {
  constructor(size = 1024, K = 0.045) {
    this.L = [];
    this.size = size;
    this.K = K;
    this.img = new Uint8ClampedArray(size * size * 4);
  }
  // pts: 축 꺾은선, keys: [s, w, df, db, p] (s는 pts[0]부터 잰 길이, 음수면 뒤로 연장), ref: 단면의 v(깊이) 방향 기준
  loft(o) {
    const { pts, keys, ref = [0, 0, 1], round = 0.05, shift } = o;
    o.tile ??= [0, 0, 16, 16];
    const P = pts.map(V),
      R = V(ref),
      cv = curve(keys),
      s0 = keys[0][0],
      s1 = keys[keys.length - 1][0];
    const len = [0];
    for (let i = 1; i < P.length; i++) len.push(len[i - 1] + P[i].distanceTo(P[i - 1]));
    const dir = (i) =>
        P[Math.min(P.length - 1, i + 1)]
          .clone()
          .sub(P[Math.min(P.length - 2, i)])
          .normalize(),
      D = P.slice(0, -1).map((_, i) => dir(i));
    const frame = (s) => {
      // 축 위의 점과 단면 틀(관절 앞뒤 round 안에서는 방향을 섞어 고리가 접히지 않게)
      let i = 0;
      while (i < P.length - 2 && s > len[i + 1]) i++;
      const p = P[i].clone().addScaledVector(D[i], s - len[i]),
        t = D[i].clone();
      if (i > 0 && s - len[i] < round) t.lerp(D[i - 1], 0.5 * (1 - (s - len[i]) / round));
      if (i < P.length - 2 && len[i + 1] - s < round) t.lerp(D[i + 1], 0.5 * (1 - (len[i + 1] - s) / round));
      t.normalize();
      const v = R.clone().addScaledVector(t, -R.dot(t)).normalize(),
        u = new THREE.Vector3().crossVectors(t, v).normalize();
      if (shift) {
        const sh = shift(s);
        p.addScaledVector(u, sh[0]).addScaledVector(v, sh[1]);
      }
      return { p, t, u, v, k: cv(s) };
    };
    const rad = (f, th) => {
      const [w, df, db, pw] = f.k,
        cu = Math.cos(th),
        sv = Math.sin(th),
        d = sv > 0 ? df : (db ?? df),
        e = pw ?? 2;
      return Math.pow(Math.pow(Math.abs(cu) / w, e) + Math.pow(Math.abs(sv) / d, e), -1 / e);
    };
    const q = new THREE.Vector3();
    const sdf = (x) => {
      // 이 로프트까지의 거리(근사)와 축 길이 s
      let best = 1e9,
        s = s0;
      for (let i = 0; i < D.length; i++) {
        const lo = i === 0 ? s0 : 0,
          hi = i === D.length - 1 ? s1 - len[i] : len[i + 1] - len[i];
        const t = Math.min(hi, Math.max(lo, q.copy(x).sub(P[i]).dot(D[i]))),
          d2 = q.copy(P[i]).addScaledVector(D[i], t).distanceToSquared(x);
        if (d2 < best) {
          best = d2;
          s = len[i] + t;
        }
      }
      const f = frame(s),
        [w, df, db, pw] = f.k;
      q.copy(x).sub(f.p);
      const a = q.dot(f.u),
        b = q.dot(f.v),
        c = s <= s0 + 1e-6 || s >= s1 - 1e-6 ? q.dot(f.t) : 0,
        d = b > 0 ? df : (db ?? df),
        e = pw ?? 2;
      const g = (Math.pow(Math.pow(Math.abs(a) / w, e) + Math.pow(Math.abs(b) / d, e), 1 / e) - 1) * Math.min(w, d);
      return [c ? Math.hypot(Math.max(g, 0), c) + Math.min(g, 0) : g, s, Math.atan2(b, a)];
    };
    const sdfb = o.bump
      ? (x) => {
          const r = sdf(x);
          r[0] -= o.bump(r[1], r[2] < 0 ? r[2] + Math.PI * 2 : r[2]);
          return r;
        }
      : sdf; // 요철(bump)까지 넣은 거리
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9]; // 대략의 범위(먼 부품은 계산을 건너뛴다)
    for (let i = 0; i <= 16; i++) {
      const f = frame(s0 + ((s1 - s0) * i) / 16),
        r = Math.max(f.k[0], f.k[1], f.k[2] ?? 0) + 0.06;
      ['x', 'y', 'z'].forEach((c, j) => {
        lo[j] = Math.min(lo[j], f.p[c] - r);
        hi[j] = Math.max(hi[j], f.p[c] + r);
      });
    }
    this.L.push({ ...o, frame, rad, sdf, sdfb, s0, s1, lo, hi });
  }
  field(x) {
    let d = 1e9,
      dA = 1e9,
      dB = 1e9;
    const K = this.K;
    for (const l of this.L)
      if (!l.solo) {
        const v = l.sdf(x)[0];
        if (l.sep > 0) dA = smin(dA, v, K);
        else if (l.sep < 0) dB = smin(dB, v, K);
        else d = smin(d, v, K);
      }
    return dA < 1e8 || dB < 1e8 ? Math.min(smin(d, dA, K), smin(d, dB, K)) : d;
  }
  // 살갗 한 장: 모든 부품을 합친 거리 함수의 표면을 격자에서 한 장의 그물로 뽑는다(표면 그물).
  // 로프트끼리 겹쳐 두면 엉덩이·겨드랑이처럼 부품이 만나는 곳이 움직일 때 벌어진다. 무릎이 안 벌어지는 것은 한 장으로 이어져 있어서다 -> 몸 전체를 한 장으로 만든다.
  // 색은 여전히 로프트별 그림에서 가져온다(삼각형마다 가장 가까운 로프트의 길이·각도로 그림 좌표를 정한다).
  skinInto(A, h) {
    const Ls = this.L.filter((l) => !l.solo),
      K = this.K,
      S = this.size,
      x = new THREE.Vector3(),
      g = new THREE.Vector3();
    const bd = (l, px, py, pz) =>
      Math.hypot(
        Math.max(l.lo[0] - px, 0, px - l.hi[0]),
        Math.max(l.lo[1] - py, 0, py - l.hi[1]),
        Math.max(l.lo[2] - pz, 0, pz - l.hi[2]),
      );
    const F = (px, py, pz) => {
      let d = 1e9,
        dA = 1e9,
        dB = 1e9,
        mb = 1e9;
      for (const l of Ls) {
        const b = bd(l, px, py, pz);
        if (b > K) {
          if (b < mb) mb = b;
          continue;
        }
        const v = l.sdfb(x.set(px, py, pz))[0];
        if (l.sep > 0) dA = smin(dA, v, K);
        else if (l.sep < 0) dB = smin(dB, v, K);
        else d = smin(d, v, K);
      }
      if (dA < 1e8 || dB < 1e8) d = Math.min(smin(d, dA, K), smin(d, dB, K));
      return d > 1e8 ? mb : d;
    }; /* sep: 좌우 다리끼리는 부드럽게 붙이지 않는다(가랑이가 늘어져 보이지 않게). 몸통과는 부드럽게 붙인다 */ // 범위 밖 부품은 건너뛴다(범위에 여유가 있어 합치는 폭 K 안에서는 값이 달라지지 않는다)
    const lo = [1e9, 1e9, 1e9],
      hi = [-1e9, -1e9, -1e9];
    for (const l of Ls)
      for (let j = 0; j < 3; j++) {
        lo[j] = Math.min(lo[j], l.lo[j]);
        hi[j] = Math.max(hi[j], l.hi[j]);
      }
    const B = 4,
      n = [0, 1, 2].map((j) => Math.ceil((hi[j] - lo[j]) / h / B) * B + 1),
      [nx, ny, nz] = n,
      V = new Float32Array(nx * ny * nz).fill(NaN),
      id = (i, j, k) => (k * ny + j) * nx + i;
    const val = (i, j, k) => {
      const q = id(i, j, k);
      if (V[q] !== V[q]) V[q] = F(lo[0] + i * h, lo[1] + j * h, lo[2] + k * h);
      return V[q];
    };
    // 성긴 격자로 먼저 훑어 표면에서 먼 덩어리는 통째로 건너뛴다
    const far = B * h * 1.75 + 0.012;
    for (let k = 0; k < nz - 1; k += B)
      for (let j = 0; j < ny - 1; j += B)
        for (let i = 0; i < nx - 1; i += B) {
          if (i === 0 && j === 0) this.prog?.(0, k / nz);
          let mn = 1e9,
            mx = -1e9;
          for (let c = 0; c < 8; c++) {
            const v = val(i + (c & 1) * B, j + ((c >> 1) & 1) * B, k + (c >> 2) * B);
            mn = Math.min(mn, v);
            mx = Math.max(mx, v);
          }
          if (mn > far || mx < -far) {
            for (let c = 0; c <= B; c++)
              for (let b = 0; b <= B; b++)
                for (let a = 0; a <= B; a++) {
                  const q = id(i + a, j + b, k + c);
                  if (V[q] !== V[q]) V[q] = mn > 0 ? 1 : -1;
                }
          }
        }
    const vid = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1),
      cid = (i, j, k) => (k * (ny - 1) + j) * (nx - 1) + i,
      P = [];
    for (let k = 0; k < nz - 1; k++)
      for (let j = 0; j < ny - 1; j++)
        for (let i = 0; i < nx - 1; i++) {
          if (i === 0 && j === 0) this.prog?.(1, k / nz);
          const c = [];
          let neg = 0;
          for (let q = 0; q < 8; q++) {
            c[q] = val(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2));
            if (c[q] < 0) neg++;
          }
          if (neg === 0 || neg === 8) continue;
          let sx = 0,
            sy = 0,
            sz = 0,
            m = 0;
          for (let a = 0; a < 8; a++)
            for (const d of [1, 2, 4]) {
              const b = a | d;
              if (b === a) continue;
              if (c[a] < 0 === c[b] < 0) continue;
              const t = c[a] / (c[a] - c[b]);
              sx += (a & 1) + (d === 1 ? t : 0);
              sy += ((a >> 1) & 1) + (d === 2 ? t : 0);
              sz += (a >> 2) + (d === 4 ? t : 0);
              m++;
            }
          vid[cid(i, j, k)] = P.length / 3;
          P.push(lo[0] + (i + sx / m) * h, lo[1] + (j + sy / m) * h, lo[2] + (k + sz / m) * h);
        }
    const nv = P.length / 3,
      Nn = new Float32Array(nv * 3),
      own = new Int8Array(nv),
      SI = new Uint16Array(nv * 4),
      SW = new Float32Array(nv * 4),
      par = new Map(),
      KW = 0.06,
      acc = new Map(),
      e = 0.002;
    for (let v = 0; v < nv; v++) {
      if ((v & 511) === 0) this.prog?.(2, v / nv);
      let px = P[v * 3],
        py = P[v * 3 + 1],
        pz = P[v * 3 + 2];
      for (let it = 0; it < 2; it++) {
        // 표면에 바짝 붙이고 법선을 구한다
        const f0 = F(px, py, pz);
        g.set(
          F(px + e, py, pz) - F(px - e, py, pz),
          F(px, py + e, pz) - F(px, py - e, pz),
          F(px, py, pz + e) - F(px, py, pz - e),
        ).multiplyScalar(0.5 / e);
        const gl = g.lengthSq() || 1,
          st = Math.max(-h * 0.4, Math.min(h * 0.4, f0 / gl));
        /* 한 번에 조금만 옮긴다(얇은 끝·턱에서 면이 뒤집히지 않게) */ px -= g.x * st;
        py -= g.y * st;
        pz -= g.z * st;
      }
      g.normalize();
      if (py < 0 && py > -0.012) py = 0;
      /* 바닥 아래로 살짝 내려간 신발 바닥은 바닥에 맞춘다 */ P[v * 3] = px;
      P[v * 3 + 1] = py;
      P[v * 3 + 2] = pz;
      Nn[v * 3] = g.x;
      Nn[v * 3 + 1] = g.y;
      Nn[v * 3 + 2] = g.z;
      acc.clear();
      let best = 1e9;
      Ls.forEach((l, li) => {
        if (bd(l, px, py, pz) > KW) return;
        const r = l.sdfb(x.set(px, py, pz));
        par.set(v * 16 + li, [r[1], r[2]]);
        const pr = l.prio ? l.prio(x.set(px, py, pz)) : 0;
        if (r[0] - pr < best) {
          best = r[0] - pr;
          own[v] = li;
        } /* prio: 겹치는 자리에서 이 부품이 그림 주인이 되는 여유(그림이 위치만으로 정해지는 부품에 준다) */
        const bw = Math.max(0, 1 - Math.max(r[0], 0) / KW) ** 2;
        if (bw < 1e-3) return;
        x.set(px, py, pz);
        for (const [bi, w] of l.weight(r[1], x)) acc.set(bi, (acc.get(bi) || 0) + w * bw);
      });
      const ws = [...acc]
          .filter((a) => a[1] > 0.001)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 4),
        tot = ws.reduce((a, b) => a + b[1], 0);
      for (let j = 0; j < 4; j++) {
        SI[v * 4 + j] = ws[j] ? ws[j][0] : 0;
        SW[v * 4 + j] = ws[j] ? ws[j][1] / tot : 0;
      }
    }
    // 삼각형마다 한 로프트의 그림을 쓴다. 꼭짓점은 (원래 꼭짓점, 로프트, 각도 감김)별로 나눠 낸다
    const out = new Map(),
      G = 0.4,
      TWO = Math.PI * 2;
    const emit = (v, li, th, s) => {
      const l = Ls[li],
        [tx, ty, tw, th_] = l.tile,
        wrap = Math.round((th - (((th % TWO) + TWO) % TWO)) / TWO),
        key = (v * 16 + li) * 5 + wrap + 2;
      let o = out.get(key);
      if (o === undefined) {
        o = A.pos.length / 3;
        out.set(key, o);
        A.pos.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
        A.nrm.push(Nn[v * 3], Nn[v * 3 + 1], Nn[v * 3 + 2], 1);
        const u = Math.min(1, Math.max(0, (th + G) / (TWO + 2 * G))),
          w = Math.min(1, Math.max(0, (s - l.s0) / (l.s1 - l.s0)));
        A.uv.push((tx + 0.5 + u * (tw - 1)) / S, (ty + 0.5 + w * (th_ - 1)) / S);
        for (let j = 0; j < 4; j++) {
          A.si.push(SI[v * 4 + j]);
          A.sw.push(SW[v * 4 + j]);
        }
      }
      return o;
    };
    const tri0 = (a, b, c) => {
      const li = own[a] === own[b] || own[a] === own[c] ? own[a] : own[b] === own[c] ? own[b] : own[a],
        l = Ls[li],
        ps = [a, b, c].map((v) => {
          let p = par.get(v * 16 + li);
          if (!p) {
            const r = l.sdfb(x.set(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]));
            p = [r[1], r[2]];
            par.set(v * 16 + li, p);
          }
          return p;
        });
      const t0 = ((ps[0][1] % TWO) + TWO) % TWO,
        ths = ps.map((p) => {
          let t = ((p[1] % TWO) + TWO) % TWO;
          if (t - t0 > Math.PI) t -= TWO;
          else if (t0 - t > Math.PI) t += TWO;
          return t;
        });
      const ax = P[a * 3],
        ay = P[a * 3 + 1],
        az = P[a * 3 + 2],
        e1 = [P[b * 3] - ax, P[b * 3 + 1] - ay, P[b * 3 + 2] - az],
        e2 = [P[c * 3] - ax, P[c * 3 + 1] - ay, P[c * 3 + 2] - az];
      const fn = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]],
        ar = Math.hypot(...fn);
      const el = (p, q) => Math.hypot(P[p * 3] - P[q * 3], P[p * 3 + 1] - P[q * 3 + 1], P[p * 3 + 2] - P[q * 3 + 2]);
      if (ar < 3e-8 || Math.min(el(a, b), el(b, c), el(c, a)) < 1e-4) return; // 넓이 0(찌그러진) 삼각형은 버린다
      let o = [emit(a, li, ths[0], ps[0][0]), emit(b, li, ths[1], ps[1][0]), emit(c, li, ths[2], ps[2][0])];
      const U = (i) => [A.uv[o[i] * 2], A.uv[o[i] * 2 + 1]],
        [u0, u1, u2] = [U(0), U(1), U(2)];
      if (Math.abs((u1[0] - u0[0]) * (u2[1] - u0[1]) - (u2[0] - u0[0]) * (u1[1] - u0[1])) < 2e-9) {
        // 그림 넓이 0: 같은 칸 안에서 살짝 벌린 새 꼭짓점 셋
        const J = [
          [-0.3, -0.3],
          [0.3, -0.3],
          [0, 0.3],
        ];
        o = o.map((oi, q) => {
          const n2 = A.pos.length / 3;
          A.pos.push(A.pos[oi * 3], A.pos[oi * 3 + 1], A.pos[oi * 3 + 2]);
          A.nrm.push(A.nrm[oi * 4], A.nrm[oi * 4 + 1], A.nrm[oi * 4 + 2], A.nrm[oi * 4 + 3]);
          A.uv.push(A.uv[oi * 2] + J[q][0] / S, A.uv[oi * 2 + 1] + J[q][1] / S);
          for (let j = 0; j < 4; j++) {
            A.si.push(A.si[oi * 4 + j]);
            A.sw.push(A.sw[oi * 4 + j]);
          }
          return n2;
        });
      }
      A.idx.push(o[0], o[1], o[2]);
    };
    const pend = [],
      tri = (a, b, c) => pend.push(a, b, c);
    const quad = (a, b, c, d, flip) => {
      if (a < 0 || b < 0 || c < 0 || d < 0) return;
      if (flip) {
        tri(a, c, b);
        tri(a, d, c);
      } else {
        tri(a, b, c);
        tri(a, c, d);
      }
    };
    for (let k = 1; k < nz - 1; k++)
      for (let j = 1; j < ny - 1; j++)
        for (let i = 1; i < nx - 1; i++) {
          const v0 = V[id(i, j, k)] < 0;
          if (v0 !== V[id(i + 1, j, k)] < 0)
            quad(vid[cid(i, j - 1, k - 1)], vid[cid(i, j, k - 1)], vid[cid(i, j, k)], vid[cid(i, j - 1, k)], !v0);
          if (v0 !== V[id(i, j + 1, k)] < 0)
            quad(vid[cid(i - 1, j, k - 1)], vid[cid(i - 1, j, k)], vid[cid(i, j, k)], vid[cid(i, j, k - 1)], !v0);
          if (v0 !== V[id(i, j, k + 1)] < 0)
            quad(vid[cid(i - 1, j - 1, k)], vid[cid(i, j - 1, k)], vid[cid(i, j, k)], vid[cid(i - 1, j, k)], !v0);
        }
    if (this.ownSmooth !== 0) {
      // 그림 주인 다듬기: 두 부품이 맞닿아 거리가 거의 같은 띠에서는 꼭짓점마다 주인이 번갈아 톱니가 생긴다.
      // 이웃 꼭짓점 다수결로 몇 번 다듬어 경계를 매끈한 선으로 만든다(iq smooth-min의 섞임 비율로 경계를 정하는 것과 같은 효과)
      const nb = Array.from({ length: nv }, () => []);
      for (let t = 0; t < pend.length; t += 3) {
        const q = [pend[t], pend[t + 1], pend[t + 2]];
        for (let u = 0; u < 3; u++) {
          nb[q[u]].push(q[(u + 1) % 3], q[(u + 2) % 3]);
        }
      }
      const cnt = new Map();
      for (let it = 0; it < 4; it++) {
        const nw = own.slice();
        for (let v = 0; v < nv; v++) {
          const L2 = nb[v];
          if (L2.length < 4) continue;
          cnt.clear();
          for (const q of L2) cnt.set(own[q], (cnt.get(own[q]) || 0) + 1);
          let bo = own[v],
            bc = cnt.get(bo) || 0;
          for (const [o2, c2] of cnt)
            if (c2 > bc) {
              bo = o2;
              bc = c2;
            }
          if (bo !== own[v] && bc > L2.length * 0.6) nw[v] = bo;
        }
        own.set(nw);
      }
    }
    {
      // 같은 방향 모서리를 두 면이 쓰면(얇은 끝에서 표면이 겹친 칸) 뒤에 온 면은 뺀다 -> 면 감김이 늘 맞는다
      const used = new Set(),
        K2 = (p, q) => p * 4194304 + q;
      for (let t = 0; t < pend.length; t += 3) {
        const a = pend[t],
          b = pend[t + 1],
          c = pend[t + 2],
          ks = [K2(a, b), K2(b, c), K2(c, a)];
        if (ks.some((k) => used.has(k))) continue;
        ks.forEach((k) => used.add(k));
        tri0(a, b, c);
      }
    }
    // 그림: 각도 양끝에 여유(G)를 둬서 감기는 자리의 삼각형도 제 그림 안에서 이어지게 한다
    // aa: 그림 가장자리 다듬기. 칸 네 귀퉁이 색이 다르면 4x4로 나눠 칠해 평균낸다(눈·입처럼 선이 또렷한 곳만 비용이 든다)
    const AT = Ls.reduce((t, l) => t + l.tile[2] * l.tile[3], 0);
    let AD = 0,
      prevA = 0;
    for (const l of Ls) {
      AD += prevA;
      prevA = l.tile[2] * l.tile[3];
      const [tx, ty, tw, th_] = l.tile,
        ds = (l.s1 - l.s0) / (th_ - 1),
        dt = (TWO + 2 * G) / (tw - 1),
        cs = new Map();
      const col = (s, th) => {
        const f = cs.get(s) ?? cs.set(s, l.frame(s)).get(s),
          r = l.rad(f, th);
        return l.color(
          s,
          x
            .copy(f.p)
            .addScaledVector(f.u, Math.cos(th) * r)
            .addScaledVector(f.v, Math.sin(th) * r),
          ((th % TWO) + TWO) % TWO,
        );
      };
      for (let j = 0; j < th_; j++) {
        this.prog?.(3, (AD + j * tw) / AT);
        const s = l.s0 + ds * j;
        cs.clear();
        for (let i = 0; i < tw; i++) {
          const th = i * dt - G,
            o = ((ty + j) * S + tx + i) * 4;
          let c = col(s, th),
            R = c >> 16,
            Gc = (c >> 8) & 255,
            Bc = c & 255;
          if (l.aa) {
            const k4 = [
              col(s - ds / 2, th - dt / 2),
              col(s - ds / 2, th + dt / 2),
              col(s + ds / 2, th - dt / 2),
              col(s + ds / 2, th + dt / 2),
            ];
            if (k4.some((q) => q !== c)) {
              R = Gc = Bc = 0;
              for (let a = 0; a < 4; a++)
                for (let bq = 0; bq < 4; bq++) {
                  const q = col(s + ds * ((a + 0.5) / 4 - 0.5), th + dt * ((bq + 0.5) / 4 - 0.5));
                  R += q >> 16;
                  Gc += (q >> 8) & 255;
                  Bc += q & 255;
                }
              R /= 16;
              Gc /= 16;
              Bc /= 16;
            }
          }
          this.img[o] = R;
          this.img[o + 1] = Gc;
          this.img[o + 2] = Bc;
          this.img[o + 3] = 255;
        }
      }
    }
  }
  geometry({ skin = 0 } = {}) {
    const pos = [],
      uv = [],
      si = [],
      sw = [],
      idx = [],
      nrm = [],
      S = this.size,
      x = new THREE.Vector3(),
      g = new THREE.Vector3();
    if (skin) this.skinInto({ pos, uv, si, sw, idx, nrm }, skin);
    const KW = 0.06,
      PUSH = this.push ?? 0.075,
      acc = new Map();
    for (const l of this.L) {
      if (skin && !l.solo) continue;
      const { ds = 0.012, m = 28, color, weight, tile, bump, s0, s1 } = l,
        n = Math.max(2, Math.round((s1 - s0) / ds)) + 1,
        M = m + 1,
        base = pos.length / 3,
        [tx, ty, tw, th_] = tile;
      // 색은 정점이 아니라 그림(타일)에 칠한다 -> 경계가 계단지지 않는다
      for (let j = 0; j < th_; j++) {
        const s = s0 + ((s1 - s0) * j) / (th_ - 1),
          f = l.frame(s);
        for (let i = 0; i < tw; i++) {
          const th = (i / (tw - 1)) * Math.PI * 2,
            r = l.rad(f, th),
            o = ((ty + j) * S + tx + i) * 4,
            h = color(
              s,
              x
                .copy(f.p)
                .addScaledVector(f.u, Math.cos(th) * r)
                .addScaledVector(f.v, Math.sin(th) * r),
              th,
            );
          this.img[o] = h >> 16;
          this.img[o + 1] = (h >> 8) & 255;
          this.img[o + 2] = h & 255;
          this.img[o + 3] = 255;
        }
      }
      const buried = new Uint8Array(n * M),
        owned = new Uint8Array(n * M);
      for (let k = 0; k < n; k++) {
        const s = s0 + ((s1 - s0) * k) / (n - 1),
          f = l.frame(s);
        for (let qi = 0; qi < M; qi++) {
          const th = (qi / m) * Math.PI * 2,
            cu = Math.cos(th),
            sv = Math.sin(th),
            r0 = l.rad(f, th),
            at = (r) =>
              x
                .copy(f.p)
                .addScaledVector(f.u, cu * r)
                .addScaledVector(f.v, sv * r);
          let r = r0,
            near = 0,
            soft = 0;
          if (!l.solo) {
            // 합친 표면까지 바깥으로 민다
            let a = Math.max(0, r0 - 0.004),
              b = a,
              hit = false;
            for (let i = 0; i < 34; i++) {
              b = a + 0.004;
              if (this.field(at(b)) > 0) {
                hit = true;
                break;
              }
              a = b;
            }
            if (hit) {
              for (let i = 0; i < 9; i++) {
                const c = (a + b) / 2;
                this.field(at(c)) > 0 ? (b = c) : (a = c);
              }
              near = Math.max(0, (a + b) / 2 - r0);
            } else {
              near = 1;
              buried[k * M + qi] = 1;
            }
            // 조금 묻힌 곳은 합친 표면까지 밀고, 깊이 묻힌 곳은 제 표면에 둔다. 그 사이는 서서히 줄인다
            // (딱 끊으면 다리를 벌리거나 팔을 들 때 그 경계가 삼각 조각으로 드러난다)
            const keep = 1 - sstep(PUSH * 0.45, PUSH, near);
            if (keep < 0.999) soft = 1;
            near = Math.min(near, PUSH) * keep;
            r = r0 + near;
          }
          at(r);
          const px = x.x,
            py = x.y,
            pz = x.z;
          // 법선: 합친 표면의 기울기(부품 경계에서도 음영이 이어진다)
          if (!l.solo) {
            const e = 0.003,
              fx = (dx, dy, dz) => this.field(x.set(px + dx, py + dy, pz + dz));
            g.set(fx(e, 0, 0) - fx(-e, 0, 0), fx(0, e, 0) - fx(0, -e, 0), fx(0, 0, e) - fx(0, 0, -e)).normalize();
          } else g.set(0, 0, 0);
          const bp = bump ? bump(s, th) : 0;
          x.set(px, py, pz);
          if (bp) x.addScaledVector(f.u, cu * bp).addScaledVector(f.v, sv * bp);
          pos.push(x.x, x.y, x.z);
          nrm.push(g.x, g.y, g.z, l.solo || soft ? 0 : near > 0.002 || !bump ? 1 : 0);
          uv.push((tx + 0.5 + (qi / m) * (tw - 1)) / S, (ty + 0.5 + (k / (n - 1)) * (th_ - 1)) / S);
          // 가중: 위치만으로 정한다. 가까운 부품들의 규칙을 거리로 섞어 경계 양쪽이 같은 값을 갖게 한다(움직여도 안 벌어진다)
          acc.clear();
          x.set(px, py, pz);
          let dOther = 1e9;
          const dOwn = l.solo ? 0 : l.sdf(x)[0];
          for (const o of l.solo ? [l] : this.L) {
            if (o.solo && o !== l) continue;
            const [d, so] = o === l ? [0, s] : o.sdf(x),
              bw = o === l ? 1 : Math.max(0, 1 - Math.max(d, 0) / KW) ** 2;
            if (o !== l) dOther = Math.min(dOther, d);
            if (bw < 1e-3) continue;
            for (const [bi, w] of o.weight(so, x)) acc.set(bi, (acc.get(bi) || 0) + w * bw);
          }
          owned[k * M + qi] = dOwn <= dOther + 0.012 ? 1 : 0; // 이 자리의 주인(가장 가까운 부품)만 면을 낸다 -> 겹쳐서 얼룩지지 않는다
          const ws = [...acc]
              .filter((a) => a[1] > 0.001)
              .sort((a, b) => b[1] - a[1])
              .slice(0, 4),
            tot = ws.reduce((a, b) => a + b[1], 0);
          for (let j = 0; j < 4; j++) {
            si.push(ws[j] ? ws[j][0] : 0);
            sw.push(ws[j] ? ws[j][1] / tot : 0);
          }
        }
      }
      for (let k = 0; k < n - 1; k++)
        for (let qi = 0; qi < m; qi++) {
          const a = base + k * M + qi,
            b = a + 1,
            i0 = k * M + qi;
          /* 파묻힌 칸도 빼지 않는다: 부품 하나하나가 닫힌 통이면 합쳐도 구멍이 날 수 없다(빼기 시작하면 근사 오차로 뚫린다) */ idx.push(
            a,
            a + M,
            b,
            b,
            a + M,
            b + M,
          );
        }
      for (const [k, end] of [
        [0, 0],
        [n - 1, 1],
      ]) {
        // 끝 막기
        const ci = pos.length / 3,
          r0 = base + k * M;
        let cx = 0,
          cy = 0,
          cz = 0;
        for (let qi = 0; qi < m; qi++) {
          cx += pos[(r0 + qi) * 3];
          cy += pos[(r0 + qi) * 3 + 1];
          cz += pos[(r0 + qi) * 3 + 2];
        }
        pos.push(cx / m, cy / m, cz / m);
        uv.push((tx + 0.5 + 0.5 * (tw - 1)) / S, uv[r0 * 2 + 1] + (end ? -0.5 : 0.5) / S);
        nrm.push(0, 0, 0, 0); /* 그림 좌표는 반 칸 안쪽(넓이 0 방지) */
        for (let j = 0; j < 4; j++) {
          si.push(si[r0 * 4 + j]);
          sw.push(sw[r0 * 4 + j]);
        }
        for (let qi = 0; qi < m; qi++) {
          const a = r0 + qi,
            b = a + 1;
          end ? idx.push(ci, b, a) : idx.push(ci, a, b);
        }
      }
    }
    {
      // 그림 넓이가 거의 0인 삼각형(한 줄로 늘어선 그림 좌표)은 그 면만 따로 꼭짓점을 내 같은 칸 안에서 살짝 벌린다(색은 같고, 굽기·접선 계산이 깨지지 않게)
      const J = [
          [-0.3, -0.3],
          [0.3, -0.3],
          [0, 0.3],
        ],
        S = this.size;
      for (let t = 0; t < idx.length; t += 3) {
        const [i0, i1, i2] = [idx[t], idx[t + 1], idx[t + 2]];
        const ar =
          Math.abs(
            (uv[i1 * 2] - uv[i0 * 2]) * (uv[i2 * 2 + 1] - uv[i0 * 2 + 1]) -
              (uv[i2 * 2] - uv[i0 * 2]) * (uv[i1 * 2 + 1] - uv[i0 * 2 + 1]),
          ) *
          S *
          S;
        const ed =
          Math.max(
            Math.hypot(uv[i1 * 2] - uv[i0 * 2], uv[i1 * 2 + 1] - uv[i0 * 2 + 1]),
            Math.hypot(uv[i2 * 2] - uv[i0 * 2], uv[i2 * 2 + 1] - uv[i0 * 2 + 1]),
            Math.hypot(uv[i2 * 2] - uv[i1 * 2], uv[i2 * 2 + 1] - uv[i1 * 2 + 1]),
          ) * S;
        if (ar > 0.05 && ar / ed > 0.15) continue; // 넓이가 0이거나 거의 한 줄(높이 0.15칸 미만, 저장하며 반올림하면 0이 된다)
        const cu = (uv[i0 * 2] + uv[i1 * 2] + uv[i2 * 2]) / 3,
          cv = (uv[i0 * 2 + 1] + uv[i1 * 2 + 1] + uv[i2 * 2 + 1]) / 3; // 가운데 칸에 작은 삼각형으로
        for (let q = 0; q < 3; q++) {
          const oi = idx[t + q],
            n2 = pos.length / 3;
          pos.push(pos[oi * 3], pos[oi * 3 + 1], pos[oi * 3 + 2]);
          nrm.push(nrm[oi * 4], nrm[oi * 4 + 1], nrm[oi * 4 + 2], nrm[oi * 4 + 3]);
          uv.push(cu + J[q][0] / S, cv + J[q][1] / S);
          for (let j = 0; j < 4; j++) {
            si.push(si[oi * 4 + j]);
            sw.push(sw[oi * 4 + j]);
          }
          idx[t + q] = n2;
        }
      }
    }
    {
      // 아무 면도 쓰지 않는 꼭짓점은 뺀다
      const nv = pos.length / 3,
        map = new Int32Array(nv).fill(-1);
      let k = 0;
      for (const i of idx) if (map[i] < 0) map[i] = k++;
      if (k < nv) {
        const P2 = new Array(k * 3),
          U2 = new Array(k * 2),
          I2 = new Array(k * 4),
          W2 = new Array(k * 4),
          N2 = new Array(k * 4);
        for (let v = 0; v < nv; v++) {
          const t = map[v];
          if (t < 0) continue;
          for (let j = 0; j < 3; j++) P2[t * 3 + j] = pos[v * 3 + j];
          U2[t * 2] = uv[v * 2];
          U2[t * 2 + 1] = uv[v * 2 + 1];
          for (let j = 0; j < 4; j++) {
            I2[t * 4 + j] = si[v * 4 + j];
            W2[t * 4 + j] = sw[v * 4 + j];
            N2[t * 4 + j] = nrm[v * 4 + j];
          }
        }
        for (let i = 0; i < idx.length; i++) idx[i] = map[idx[i]];
        for (const [D, S2] of [
          [pos, P2],
          [uv, U2],
          [si, I2],
          [sw, W2],
          [nrm, N2],
        ]) {
          D.length = S2.length;
          for (let i = 0; i < S2.length; i++) D[i] = S2[i];
        }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    geo.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    const N = geo.attributes.normal; // 주름(bump)이 있는 곳은 면 법선, 이음매 근처는 합친 표면의 법선
    for (let i = 0; i < N.count; i++) if (nrm[i * 4 + 3]) N.setXYZ(i, nrm[i * 4], nrm[i * 4 + 1], nrm[i * 4 + 2]);
    this.count = [pos.length / 3, idx.length / 3];
    return geo;
  }
  texture() {
    const t = new THREE.DataTexture(this.img, this.size, this.size, THREE.RGBAFormat);
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearFilter;
    t.generateMipmaps = false;
    t.needsUpdate = true;
    return t;
  }
}
const dec = (s, T) => {
  const b = atob(s),
    u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return new T(u.buffer);
};
// clav: 쇄골(Shoulder) 회전을 이만큼만 남긴다. 갑옷 캐릭터용 동작은 쇄골을 20~70도 돌려서 맨몸에서는 어깨가 처지거나 솟는다. 줄인 만큼은 위팔에 넘겨 팔 방향은 그대로 둔다
export function makeRig(D, { clav = 0.35 } = {}) {
  const bones = D.bones.map((b) => {
    const o = new THREE.Bone();
    o.name = b.n;
    o.position.fromArray(b.t);
    o.quaternion.fromArray(b.q);
    return o;
  });
  D.bones.forEach((b, i) => {
    if (b.p >= 0) bones[b.p].add(bones[i]);
  });
  const root = new THREE.Group();
  root.add(bones[0]);
  root.updateMatrixWorld(true);
  const J = {},
    B = {};
  bones.forEach((b, i) => {
    J[b.name] = b.getWorldPosition(new THREE.Vector3()).toArray();
    B[b.name] = i;
  });
  const clips = {};
  for (const a of D.anims) {
    const Q = dec(a.q, Int16Array),
      HT = dec(a.ht, Float32Array),
      times = Array.from({ length: a.n }, (_, i) => i / a.fps),
      tr = [],
      nb = bones.length;
    const F = new Float32Array(Q.length);
    for (let i = 0; i < Q.length; i++) F[i] = Q[i] / 32767;
    const qa = new THREE.Quaternion(),
      qb = new THREE.Quaternion(),
      qr = new THREE.Quaternion();
    for (const sd of ['Left', 'Right']) {
      const ci = B[sd + 'Shoulder'],
        ai = B[sd + 'Arm'];
      qr.fromArray(D.bones[ci].q);
      for (let f = 0; f < a.n; f++) {
        const co = (f * nb + ci) * 4,
          ao = (f * nb + ai) * 4;
        qa.fromArray(F, co).normalize();
        qb.copy(qr).slerp(qa, clav);
        const rem = qb.clone().invert().multiply(qa);
        qb.toArray(F, co);
        rem.multiply(qa.fromArray(F, ao).normalize()).toArray(F, ao);
      }
    }
    bones.forEach((b, bi) => {
      const v = new Float32Array(a.n * 4);
      for (let f = 0; f < a.n; f++) for (let c = 0; c < 4; c++) v[f * 4 + c] = F[(f * nb + bi) * 4 + c];
      tr.push(new THREE.QuaternionKeyframeTrack(b.name + '.quaternion', times, v));
    });
    tr.push(new THREE.VectorKeyframeTrack(bones[0].name + '.position', times, HT));
    clips[a.name] = new THREE.AnimationClip(a.name, -1, tr);
  }
  // 한 동작의 팔만 다른 동작의 한 순간 자세로 바꾼 새 동작(예: 점프 + 대기 자세의 팔)
  const armClip = (name, base, from, at = 0) => {
    const A = clips[base],
      Fm = clips[from],
      isArm = (n) => /Shoulder|Arm|Hand/.test(n),
      tr = A.tracks.map((t) => {
        const bn = t.name.split('.')[0];
        if (!isArm(bn)) return t.clone();
        const src = Fm.tracks.find((x) => x.name === t.name),
          i = Math.min(src.times.length - 1, Math.round(at * 24)),
          v = Array.from(src.values.slice(i * 4, i * 4 + 4));
        return new THREE.QuaternionKeyframeTrack(t.name, [0, A.duration], [...v, ...v]);
      });
    return (clips[name] = new THREE.AnimationClip(name, -1, tr));
  };
  const repose = () => {
    root.updateMatrixWorld(true);
    bones.forEach((b) => {
      J[b.name] = b.getWorldPosition(new THREE.Vector3()).toArray();
    });
  };
  return { root, bones, J, B, clips, repose, armClip };
}
