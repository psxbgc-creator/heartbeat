// 일꾼(웹 워커): 화면을 멈추지 않고 몸을 코드로 계산해서 결과 배열만 돌려준다. 진행률도 알려준다.
import { buildGirl } from './girl.js';
import { SPECS } from './look.js';
self.onmessage = (e) => {
  const key = e.data.key,
    t0 = performance.now();
  let last = 0;
  const ph0 = [0, 0, 0, 0, 0];
  const onProg = (ph, f) => {
    const now = performance.now();
    if (!ph0[ph]) ph0[ph] = now - t0;
    if (now - last < 50) return;
    last = now;
    self.postMessage({ key, ph, f, ms: now - t0 });
  };
  const g = buildGirl({ ...SPECS[key], cell: SPECS[key].cell ?? 0.008, onProg }),
    A = g.mesh.geometry.attributes,
    idx = g.mesh.geometry.index.array,
    img = g.builder.img;
  const out = {
    key,
    done: true,
    ph0,
    ms: performance.now() - t0,
    pos: A.position.array,
    nor: A.normal.array,
    uv: A.uv.array,
    si: A.skinIndex.array,
    sw: A.skinWeight.array,
    idx,
    img,
    size: g.builder.size,
  };
  self.postMessage(out, [
    out.pos.buffer,
    out.nor.buffer,
    out.uv.buffer,
    out.si.buffer,
    out.sw.buffer,
    out.idx.buffer,
    out.img.buffer,
  ]);
};
