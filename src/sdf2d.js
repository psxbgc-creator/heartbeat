// Inigo Quilez의 2D SDF 공식(iquilezles.org/articles/distfunctions2d, MIT)을 옮긴 것. 얼굴 그림을 "거리"로 그린다.
// 거리를 쓰면 선 굵기가 일정하고, 경계를 계산으로 부드럽게(안티에일리어싱) 만들 수 있다.
const { abs, sqrt, max, min, sign, cos, sin, hypot } = Math;
const clamp = (x, a, b) => min(b, max(a, x)),
  dot = (ax, ay, bx, by) => ax * bx + ay * by;
export const sdCircle = (x, y, r) => hypot(x, y) - r;
export const sdEllipse = (x, y, a, b) => {
  const k0 = hypot(x / a, y / b),
    k1 = hypot(x / (a * a), y / (b * b));
  return (k0 * (k0 - 1)) / k1;
}; // 근사(경계 근처는 정확)
export function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax,
    pay = py - ay,
    bax = bx - ax,
    bay = by - ay,
    h = clamp(dot(pax, pay, bax, bay) / dot(bax, bay, bax, bay), 0, 1);
  return hypot(pax - bax * h, pay - bay * h);
}
// 호: sc = 호 반각의 [sin, cos], ra = 반지름, rb = 두께(위가 열린 U자를 위로 뒤집은 모양: 원 위쪽 호)
export function sdArc(x, y, s, c, ra, rb) {
  x = abs(x);
  return (c * x > s * y ? hypot(x - s * ra, y - c * ra) : abs(hypot(x, y) - ra)) - rb;
}
// 렌즈(베시카): 두 원의 교집합. r 반지름, d 중심 간 반거리 → 눈·잎 모양
export function sdVesica(x, y, r, d) {
  x = abs(x);
  y = abs(y);
  const b = sqrt(r * r - d * d);
  return (y - b) * d > x * b ? hypot(x, y - b) : hypot(x + d, y) - r;
}
export function sdHeart(x, y) {
  x = abs(x);
  if (x + y > 1) return sqrt((x - 0.25) ** 2 + (y - 0.75) ** 2) - sqrt(2) / 4;
  const m = 0.5 * max(x + y, 0);
  return sqrt(min(x ** 2 + (y - 1) ** 2, (x - m) ** 2 + (y - m) ** 2)) * sign(x - y);
}
export function sdRoundBox(x, y, w, h, r) {
  const qx = abs(x) - w + r,
    qy = abs(y) - h + r;
  return min(max(qx, qy), 0) + hypot(max(qx, 0), max(qy, 0)) - r;
}
// 다각형 없이 만드는 달(초승달): d 두 원 거리, ra 큰 원, rb 빼는 원
export function sdMoon(x, y, d, ra, rb) {
  y = abs(y);
  const a = (ra * ra - rb * rb + d * d) / (2 * d),
    b = sqrt(max(ra * ra - a * a, 0));
  if (d * (x * b - y * a) > d * d * max(b - y, 0)) return hypot(x - a, y - b);
  return max(hypot(x, y) - ra, -(hypot(x - d, y) - rb));
}
// iq 다항 smooth-min (+ 섞임 비율): [값, 비율]
export function sminK(a, b, k) {
  const h = max(k - abs(a - b), 0) / k;
  const m = h * h * 0.25 * k;
  return a < b ? [a - m, h * 0.5] : [b - m, 1 - h * 0.5];
}
// 거리 → 덮는 비율(경계 1픽셀 폭으로 부드럽게)
export const cover = (d, px) => clamp(0.5 - d / px, 0, 1);
// iq 리매핑 함수(articles/functions)
export const gain = (x, k) => {
  const a = 0.5 * (2 * (x < 0.5 ? x : 1 - x)) ** k;
  return x < 0.5 ? a : 1 - a;
};
export const impulse = (k, x) => {
  const h = k * x;
  return h * Math.exp(1 - h);
};
export const parabola = (x, k) => (4 * x * (1 - x)) ** k;
