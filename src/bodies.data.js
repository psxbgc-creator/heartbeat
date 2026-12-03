// 미리 계산해 둔 몸(bake.js 결과)을 읽어 기하·그림으로 되돌린다.
import * as THREE from 'three';
const bytes = (s) => {
  const b = atob(s),
    u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
};
export async function unbake(key) {
  const d = await (await fetch(`${globalThis.HB_DATA ?? 'd/'}${key}.json`)).json(),
    n = d.n;
  const buf = await new Response(
    new Blob([bytes(d.data)]).stream().pipeThrough(new DecompressionStream('deflate')),
  ).arrayBuffer();
  let o = 0;
  const take = (T, len) => {
    const a = new T(buf.slice(o, o + len * T.BYTES_PER_ELEMENT));
    o += len * T.BYTES_PER_ELEMENT;
    return a;
  };
  const p = take(Int16Array, n * 3),
    nr = take(Int8Array, n * 3),
    uv = take(Uint16Array, n * 2),
    si = take(Uint8Array, n * 4),
    sw = take(Uint8Array, n * 4),
    ix = take(n < 65536 ? Uint16Array : Uint32Array, d.ni);
  const pos = new Float32Array(n * 3),
    nor = new Float32Array(n * 3),
    uvf = new Float32Array(n * 2),
    swf = new Float32Array(n * 4),
    si16 = new Uint16Array(si);
  for (let i = 0; i < n; i++) {
    for (let c = 0; c < 3; c++) {
      pos[i * 3 + c] = ((p[i * 3 + c] + 32768) / 65535) * d.sz[c] + d.mn[c];
      nor[i * 3 + c] = nr[i * 3 + c] / 127;
    }
    uvf[i * 2] = uv[i * 2] / 65535;
    uvf[i * 2 + 1] = uv[i * 2 + 1] / 65535;
    const s = sw[i * 4] + sw[i * 4 + 1] + sw[i * 4 + 2] + sw[i * 4 + 3] || 1;
    for (let c = 0; c < 4; c++) swf[i * 4 + c] = sw[i * 4 + c] / s;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvf, 2));
  geo.setAttribute('skinIndex', new THREE.BufferAttribute(si16, 4));
  geo.setAttribute('skinWeight', new THREE.BufferAttribute(swf, 4));
  geo.setIndex(new THREE.BufferAttribute(ix, 1));
  const blob = new Blob([bytes(d.tex.split(',')[1])], { type: 'image/png' });
  let bmp;
  try {
    bmp = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
  } catch (e) {
    bmp = await createImageBitmap(blob);
  }
  const tex = new THREE.Texture(bmp);
  tex.flipY = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  return { geo, tex, verts: d.verts, tris: d.tris };
}
