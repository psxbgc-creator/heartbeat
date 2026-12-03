// 굽기: 캐릭터 몸(꼭짓점·뼈 가중치·피부 그림)을 Node에서 미리 계산해 data/<이름>.json 으로 저장한다.
// 게임 코드와 같은 함수를 그대로 돌린 결과라, 브라우저가 계산한 것과 같다. 웹판(npm run site)이 이 파일을 쓴다.
//   node tools/bake.mjs            → 전부
//   node tools/bake.mjs rin maya   → 일부만
import * as esbuild from 'esbuild';
import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const tmp = path.join(root, 'tools/.bake.mjs');
await esbuild.build({
  entryPoints: [path.join(root, 'tools/bake-entry.js')],
  bundle: true,
  platform: 'node',
  format: 'esm',
  outfile: tmp,
  loader: { '.json': 'json' },
  logLevel: 'warning',
});
const { buildGirl, SPECS } = await import(tmp);
fs.rmSync(tmp);
// PNG 인코더(무압축 필터 0 + zlib). 피부 그림 한 장을 data URL로 넣는다.
const crcT = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (b) => {
  let c = 0xffffffff;
  for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (t, d) => {
  const l = Buffer.alloc(4);
  l.writeUInt32BE(d.length);
  const td = Buffer.concat([Buffer.from(t), d]);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc(td));
  return Buffer.concat([l, td, c]);
};
function png(rgba, w, h) {
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * w * 4, w * 4).copy(raw, y * (w * 4 + 1) + 1);
  }
  const ih = Buffer.alloc(13);
  ih.writeUInt32BE(w, 0);
  ih.writeUInt32BE(h, 4);
  ih[8] = 8;
  ih[9] = 6;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', ih),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
const CAST = ['rin', 'maya', 'aria', 'yume', 'mochi', 'luna', 'haru', 'nari', 'soi', 'poyong', 'max', 'maxT']; // 게임에 나오는 12명(look.js의 나머지는 눈·옷 시안)
const only = process.argv.slice(2).length ? process.argv.slice(2) : CAST,
  out = path.join(root, 'data');
fs.mkdirSync(out, { recursive: true });
for (const [k, spec] of Object.entries(SPECS).filter(([k]) => only.includes(k))) {
  const t0 = Date.now(),
    g = buildGirl({ ...spec, cell: spec.cell ?? 0.008 }),
    geo = g.mesh.geometry,
    A = geo.attributes,
    n = A.position.count,
    idx = geo.index.array,
    ni = idx.length;
  geo.computeBoundingBox();
  const bb = geo.boundingBox,
    mn = bb.min.toArray(),
    sz = bb.max.clone().sub(bb.min).toArray();
  // 정밀도를 줄여 담는다: 위치 16비트, 법선 8비트, UV 16비트, 뼈 번호·가중치 8비트
  const pos = new Int16Array(n * 3),
    nor = new Int8Array(n * 3),
    uv = new Uint16Array(n * 2),
    si = new Uint8Array(n * 4),
    sw = new Uint8Array(n * 4),
    ix = n < 65536 ? new Uint16Array(ni) : new Uint32Array(ni);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      pos[i * 3 + c] = Math.round(((A.position.array[i * 3 + c] - mn[c]) / sz[c]) * 65535) - 32768;
      nor[i * 3 + c] = Math.round(A.normal.array[i * 3 + c] * 127);
    }
    uv[i * 2] = Math.round(A.uv.array[i * 2] * 65535);
    uv[i * 2 + 1] = Math.round(A.uv.array[i * 2 + 1] * 65535);
    for (let c = 0; c < 4; c++) {
      si[i * 4 + c] = A.skinIndex.array[i * 4 + c];
      sw[i * 4 + c] = Math.round(A.skinWeight.array[i * 4 + c] * 255);
    }
  }
  ix.set(idx);
  const all = Buffer.concat([pos, nor, uv, si, sw, ix].map((a) => Buffer.from(a.buffer)));
  const S = g.builder.size,
    img = new Uint8ClampedArray(g.builder.img);
  for (let i = 3; i < img.length; i += 4) img[i] = 255;
  const d = {
    n,
    ni,
    mn,
    sz,
    data: zlib.deflateSync(all, { level: 9 }).toString('base64'),
    tex: 'data:image/png;base64,' + png(img, S, S).toString('base64'),
    verts: g.verts,
    tris: g.tris,
  };
  fs.writeFileSync(path.join(out, k + '.json'), JSON.stringify(d));
  console.log(k, n, 'verts', ((Date.now() - t0) / 1000).toFixed(1) + 's');
}
