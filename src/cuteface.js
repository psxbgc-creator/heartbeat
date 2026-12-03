// 귀여운 얼굴 공장(iq 2D SDF). 루나 얼굴을 매개변수로 일반화: 눈 모양·눈동자·하이라이트·속눈썹·입을 골라 조합한다.
import { sdCircle, sdEllipse, sdSegment, sdArc, sdHeart, cover } from './sdf2d.js';
import { mixC } from './girl.js';
const { abs, sin, cos, max, min, atan2, hypot, PI } = Math;
const rot = (x, y, a) => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)];
const sdStar = (x, y, r, n = 4, k = 0.42) => {
  const a = atan2(y, x),
    d = hypot(x, y),
    m = cos(PI / n) / cos((((a % ((2 * PI) / n)) + (2 * PI) / n) % ((2 * PI) / n)) - PI / n);
  return d - r * (k + (1 - k) * abs(cos((a * n) / 2)) ** 6);
};
export const cuteFace = (o = {}) => {
  const P = o.pal,
    RX = 0.13,
    RY = 0.68,
    EX = o.ex ?? 0.054,
    EY = o.ey ?? 0.112,
    ES = o.es ?? 1.2,
    EW = o.ew ?? 0.031,
    EH = o.eh ?? 0.039;
  return (s, a, mode, c0) => {
    const x = a * RX,
      y = s * RY,
      X = abs(x),
      sg = x < 0 ? -1 : 1,
      PX = 0.0007;
    let c = c0 ?? P.skin;
    const put = (d, col, k = 1) => {
      const t = cover(d, PX) * k;
      if (t > 0) c = mixC(c, col, t);
    };
    // 볼
    if (o.blush !== 0) {
      const e = sdEllipse(X - 0.078, y - 0.074, 0.019, 0.011);
      if (e < 0.004) put(e, P.blush, (o.blush ?? 0.55) * min(1, -e / 0.008 + 0.5));
      if (o.hatch !== 0)
        for (const k of [-1, 0, 1])
          put(
            sdSegment(X, y, 0.07 + k * 0.008, 0.07, 0.075 + k * 0.008, 0.079) - 0.0009,
            mixC(P.blush, 0xff6a8a, 0.4),
            0.8,
          );
    }
    // 코
    if (o.nose === 'dot') put(sdEllipse(x, y - 0.073, 0.0022, 0.0016), mixC(P.skin, 0xa05060, 0.5));
    else if (o.nose !== 0)
      put(sdHeart(x / 0.0055, -(y - 0.072) / 0.0055 + 0.5) * 0.0055, P.noseC ?? P.pinkD ?? P.mouth);
    // 입
    const my = 0.058,
      mz = mode === 3 ? 1.5 : 1,
      M = o.mouth ?? 'w';
    if (mode === 2) put(sdSegment(X, y, 0, my - 0.002, 0.009, my + 0.002) - 0.001, P.mouth);
    else if (M === 'w') {
      put(abs(sdCircle(X - 0.0065, y - my, 0.0065 * mz)) - 0.0011, P.mouth, y - my < 0.0005 ? 1 : 0);
      if (o.nose !== 'dot') put(sdSegment(X, y, 0, 0.0715, 0, my + 0.0005) - 0.0009, P.mouth);
    } else if (M === 'smile') put(sdArc(x, -(y - my - 0.006), sin(0.9), cos(0.9), 0.009 * mz, 0.001), P.mouth);
    else if (M === 'o') put(sdEllipse(x, y - my + 0.002, 0.0045, 0.0055 * mz), P.mouth);
    else if (M === 'cat') {
      put(abs(sdCircle(X - 0.0065, y - my, 0.0065 * mz)) - 0.0011, P.mouth, y - my < 0.0005 ? 1 : 0);
      if (o.fang) put(sdSegment(X, y, 0.009, my - 0.002, 0.01, my - 0.007) - 0.0012, 0xffffff);
    }
    if (mode === 3) put(sdEllipse(X, y - my + 0.0035, 0.004, 0.0035), 0xd84a6a);
    // 눈: 기울기(tilt)와 처짐(droop)을 눈 좌표에 반영
    let [ex, ey] = [(X - EX) / ES, (y - EY) / ES];
    [ex, ey] = rot(ex, ey, -(o.tilt ?? 0));
    ey -= (o.droop ?? 0) * max(0, ex + EW * 0.3) * 1.0;
    put(
      sdArc(
        ex + 0.002,
        (y - EY) / ES - 0.07 + 0.03 - (o.browTilt ?? 0) * ex,
        sin(0.42),
        cos(0.42),
        0.03,
        o.browW ?? 0.0017,
      ),
      P.brow,
    );
    if (mode === 1) {
      put(sdArc(ex, -ey + 0.006 - 0.02, sin(1.1), cos(1.1), 0.026, 0.0024), P.lash);
      return c;
    }
    if (mode === 3) {
      put(sdArc(ex, ey + 0.004 - 0.02, sin(1.1), cos(1.1), 0.026, 0.0026), P.lash);
      return c;
    }
    if (mode === 2) {
      put(sdSegment(ex * sg, ey, -0.02, 0.014, 0.012, 0) - 0.0024, P.lash);
      put(sdSegment(ex * sg, ey, -0.02, -0.014, 0.012, 0) - 0.0024, P.lash);
      return c;
    }
    let E = sdEllipse(ex, ey, EW, EH);
    const lid = o.lid ? EH * (1 - 2 * o.lid) : 9;
    if (o.lid) E = max(E, ey - lid); // 졸린 눈: 위를 잘라낸다
    if (E < 0) {
      c = mixC(0xffffff, 0xe8dce4, max(0, ey / EH) * 0.6);
      const iy = ey + 0.004,
        IW = EW * (o.irisW ?? 0.8),
        IH = EH * (o.irisH ?? 0.8),
        I = sdEllipse(ex, iy, IW, IH);
      if (I < 0.001) {
        let ic = mixC(P.irisD, P.iris, min(1, max(0, 0.6 - iy / IH)));
        ic = mixC(ic, P.iris2 ?? P.irisL, max(0, min(1, (-iy - IH * 0.25) / (IH * 0.65))) * 0.9);
        put(I, ic);
        put(abs(I) - 0.0012, P.irisD, 0.8);
        const pu = o.pupil ?? 'oval';
        if (pu === 'oval') put(sdEllipse(ex, iy - 0.004, IW * 0.44, IH * 0.48), P.pupil);
        else if (pu === 'slit') put(sdEllipse(ex, iy - 0.002, IW * 0.18, IH * 0.62), P.pupil);
        else if (pu === 'heart') put(sdHeart(ex / (IW * 0.6), -(iy - 0.004) / (IW * 0.6) + 0.55) * IW * 0.6, P.pupil);
        else if (pu === 'star') put(sdStar(ex, iy - 0.003, IW * 0.55, 5, 0.45), P.pupil);
        if (o.ring) put(abs(sdCircle(ex, iy, IW * 0.72)) - 0.0007, mixC(P.iris, 0xffffff, 0.6), 0.8);
        if (o.sparkle)
          for (let k = 0; k < 6; k++) {
            const t = (k * PI) / 3 + 0.4;
            put(sdCircle(ex - cos(t) * IW * 0.62, iy - sin(t) * IH * 0.62, 0.0011), 0xffffff, 0.85);
          }
      }
      const H = o.hi ?? 'dots';
      if (H === 'dots' || H === 'big') {
        const k = H === 'big' ? 1.4 : 1;
        put(sdEllipse(ex + 0.009, ey - 0.013, 0.009 * k, 0.011 * k), 0xffffff);
        put(sdCircle(ex - 0.011, ey + 0.016, 0.0042), 0xffffff);
        put(sdCircle(ex + 0.012, ey + 0.01, 0.0022), 0xffffff, 0.9);
      } else if (H === 'star') {
        put(sdStar(ex + 0.009, ey - 0.012, 0.012, 4, 0.25), 0xffffff);
        put(sdCircle(ex - 0.011, ey + 0.016, 0.0036), 0xffffff);
      } else if (H === 'heart') {
        put(sdHeart((ex + 0.009) / 0.011, -(ey - 0.013) / 0.011 + 0.5) * 0.011, 0xffffff);
        put(sdCircle(ex - 0.011, ey + 0.016, 0.0036), 0xffffff);
      }
    }
    // 속눈썹
    const top = o.lid ? ey > lid - 0.004 : ey > -0.004;
    if (top)
      put(
        (o.lid ? max(abs(E), abs(ey - lid)) * 0 + abs(E) : abs(E)) -
          (o.lashW ?? 0.0028) -
          0.0022 * max(0, ex / EW) * (o.wing ?? 1) -
          0.0012 * max(0, ey / EH),
        P.lash,
      );
    for (let k = 0; k < (o.flicks ?? 2); k++)
      put(
        sdSegment(ex, ey, EW * 0.84 - k * 0.006, EH * 0.66 + k * 0.006, EW * 1.16 - k * 0.004, EH * 0.87 + k * 0.01) -
          0.0013 * (1 - k * 0.3),
        P.lash,
      );
    if (o.lower) {
      if (ey < 0 && abs(ex) < EW * 0.9) put(abs(E) - 0.0014, P.lash, min(1, -ey / (EH * 0.4)));
      for (const t of [-0.5, 0, 0.5])
        put(sdSegment(ex, ey, EW * t, -EH * 0.98, EW * t * 1.1, -EH * 1.22) - 0.0008, P.lash);
    } else if (ey < -EH * 0.5 && abs(ex) < EW * 0.7) put(abs(E) - 0.0007, mixC(P.lash, P.skin, 0.5));
    if (o.mole && sg > 0) put(sdCircle(X - EX - 0.016, y - EY + 0.03, 0.0016), mixC(P.skin, 0x5a3030, 0.6)); // 눈물점
    return c;
  };
};
