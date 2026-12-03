// Node에는 캔버스가 없어서, 얼굴 그림을 그리는 부분은 빈 캔버스로 흉내만 낸다(굽는 데이터에는 얼굴 그림이 들어가지 않는다).
const ctx = new Proxy(
  {},
  {
    get: (t, k) =>
      k === 'createImageData' || k === 'getImageData'
        ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h })
        : () => ({ width: 0 }),
    set: () => true,
  },
);
globalThis.OffscreenCanvas ??= class {
  constructor(w, h) {
    this.width = w;
    this.height = h;
  }
  getContext() {
    return ctx;
  }
};
export { buildGirl } from '../src/girl.js';
export { SPECS } from '../src/look.js';
