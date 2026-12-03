// 코드 계산판: 미리 구운 몸 대신 일꾼(웹 워커)이 코드로 몸을 계산한다. 화면은 안 멈추고 로딩바가 실제 진행률을 보여준다.
import * as THREE from 'three';
import { buildGirl } from './girl.js';
import { SPECS } from './look.js';
const NAME = {
  rin: '린',
  maya: '마야',
  aria: '아리아',
  yume: '유메',
  max: '맥스',
  mochi: '모찌',
  maxT: '맥스 T',
  luna: '루나',
  haru: '하루',
  nari: '나리',
  soi: '소이',
  poyong: '뽀용',
};
const W = [0.04, 0.18, 0.2, 0.58],
  CUM = [0, 0.04, 0.22, 0.42]; // 단계별 시간 비중(겉면 훑기, 칸 나누기, 꼭짓점, 그림 칠하기)
const jobs = {},
  cache = {};
const src = document.getElementById('wsrc')?.textContent,
  url = src && typeof Worker !== 'undefined' ? URL.createObjectURL(new Blob([src], { type: 'text/javascript' })) : null;
let batch = []; // 함께 기다리는 묶음 전체의 평균으로 막대를 채운다(하나 끝났다고 줄어들지 않게)
function show() {
  const act = batch.filter((j) => !j.done);
  if (!act.length) {
    if (batch.length) {
      const bar = document.getElementById('ldb');
      if (bar) bar.style.width = '100%';
      batch = [];
    }
    return;
  }
  const ld = document.getElementById('ld'),
    bar = document.getElementById('ldb');
  const avg = batch.reduce((s, j) => s + j.p, 0) / batch.length;
  if (bar) {
    bar.style.transition = 'width .15s linear';
    bar.style.width = Math.max(3, avg * 100).toFixed(1) + '%';
  }
  if (ld)
    ld.childNodes[0].nodeValue =
      '몸을 코드로 계산하는 중 · ' + act.map((j) => `${NAME[j.key]} ${Math.floor(j.p * 100)}%`).join(' · ');
}
function viaWorker(key) {
  return new Promise((res, rej) => {
    const w = new Worker(url),
      j = (jobs[key] = { key, p: 0, done: false });
    if (!batch.some((x) => !x.done)) batch = [];
    batch.push(j);
    show();
    w.onmessage = (e) => {
      const d = e.data;
      if (!d.done) {
        j.p = Math.min(0.99, CUM[d.ph] + W[d.ph] * d.f);
        show();
        return;
      }
      j.p = 1;
      j.done = true;
      w.terminate();
      (window.__buildMs ??= {})[key] = Math.round(d.ms);
      (window.__ph ??= {})[key] = d.ph0.map(Math.round);
      show();
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(d.pos, 3));
      geo.setAttribute('normal', new THREE.BufferAttribute(d.nor, 3));
      geo.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2));
      geo.setAttribute('skinIndex', new THREE.BufferAttribute(d.si, 4));
      geo.setAttribute('skinWeight', new THREE.BufferAttribute(d.sw, 4));
      geo.setIndex(new THREE.BufferAttribute(d.idx, 1));
      const tex = new THREE.DataTexture(new Uint8Array(d.img.buffer), d.size, d.size, THREE.RGBAFormat);
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearFilter;
      tex.generateMipmaps = false;
      tex.needsUpdate = true;
      res({ geo, tex });
    };
    w.onerror = (e) => {
      w.terminate();
      delete jobs[key];
      rej(e);
    };
    w.postMessage({ key });
  });
}
async function onMain(key) {
  const ld = document.getElementById('ld');
  if (ld) ld.childNodes[0].nodeValue = `${NAME[key]} 몸을 코드로 계산하는 중…`;
  await new Promise((r) => setTimeout(r, 30));
  const t0 = performance.now(),
    g = buildGirl({ ...SPECS[key], cell: SPECS[key].cell ?? 0.008 });
  (window.__buildMs ??= {})[key] = Math.round(performance.now() - t0);
  return { geo: g.mesh.geometry, tex: g.mesh.material.map };
}
export function unbake(key) {
  return (cache[key] ??= url ? viaWorker(key).catch(() => onMain(key)) : onMain(key));
}
unbake('rin');
unbake('maya'); // 처음 화면에 필요한 둘은 바로 함께 시작한다
