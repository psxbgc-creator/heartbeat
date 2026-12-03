// 무대(밤 옥상): 하늘·달·도시·바닥을 전부 셰이더로 그린다. 그림 파일 없음.
import * as THREE from 'three';
const NOISE = `float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float n2(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x), mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x), f.y); }
float fbm(vec2 p){ return n2(p)*.55 + n2(p*2.1+3.7)*.3 + n2(p*4.3+9.1)*.15; }`;
export function makeStage(scene) {
  const U = {
    uT: { value: 0 },
    uCam: { value: 0 },
    uDim: { value: 1 },
    uP1: { value: new THREE.Vector3() },
    uP2: { value: new THREE.Vector3() },
    uC1: { value: new THREE.Color(0x38d8ff) },
    uC2: { value: new THREE.Color(0xff6a1e) },
    uFlash: { value: 0 },
    uTh: { value: 0 },
    uK1: { value: new THREE.Color(0xff3a5a) },
    uK2: { value: new THREE.Color(0xffc040) },
    uK3: { value: new THREE.Color(0x3a6aff) },
  };
  const sky = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 80),
    new THREE.ShaderMaterial({
      uniforms: U,
      depthWrite: false,
      vertexShader: `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xy; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uT, uCam, uDim, uFlash, uTh; uniform vec3 uK1, uK2, uK3; varying vec2 vW; ${NOISE}
    vec3 city(vec3 col, vec2 w, float k, float base, float var, float par, float id, vec3 body, float lit){ float x = (w.x + uCam * par) * k + id * 13.7, b = floor(x), fx = fract(x); float hh = base + h1(vec2(b, id)) * var + step(.8, h1(vec2(b, id + 3.))) * var * .5;
      float gap = step(.04, fx) * step(fx, .96), ins = step(w.y, hh) * gap; float ant = step(.9, h1(vec2(b, id + 5.))) * step(abs(fx - .5), .012) * step(w.y, hh + 1.2) * step(hh, w.y);
      vec2 wc = vec2(fx * 6., w.y * k * 2.6); float on = step(.52, h1(floor(wc) + vec2(b * 3.1, id * 7.))) * step(.25, fract(wc.x)) * step(.3, fract(wc.y)) * step(w.y, hh - .3);
      float fl = .75 + .25 * sin(uT * (1. + h1(floor(wc)) * 3.) + b); vec3 wcol = mix(vec3(1., .78, .4), vec3(.5, .9, 1.), step(.8, h1(floor(wc) + b)));
      vec3 c = body + on * wcol * lit * fl; c += ant * vec3(1., .2, .3) * (.5 + .5 * sin(uT * 3. + b)); return mix(col, c, max(ins, ant)); }
    vec3 sky0(vec2 w){ float y = (w.y + 4.) / 30.; vec3 col = mix(vec3(1., .5, .38), vec3(.62, .22, .5), smoothstep(.05, .3, y)); col = mix(col, vec3(.2, .1, .36), smoothstep(.22, .5, y)); col = mix(col, vec3(.03, .035, .13), smoothstep(.45, .95, y));
      vec2 sg = w * 1.3; float s = h1(floor(sg)); col += step(.975, s) * smoothstep(.42, 0., length(fract(sg) - .5)) * smoothstep(.35, .7, y) * (.55 + .45 * sin(uT * 2.5 + s * 60.)) * 1.2;
      vec2 mc = vec2(8.5 - uCam * .02, 13.5); float md = length(w - mc); col += vec3(1., .75, .7) * exp(-md * .16) * .45; float moon = smoothstep(3.25, 3.15, md); col = mix(col, vec3(1., .96, .88) * (.95 - .22 * fbm((w - mc) * .7 + 3.)), moon);
      float cl = smoothstep(.5, .85, fbm(vec2(w.x * .07 + uT * .012, w.y * .4 + 2.))) * smoothstep(.1, .3, y) * smoothstep(.62, .36, y); col = mix(col, vec3(1., .6, .62), cl * .4);
      col = city(col, w, .22, 6.5, 6., .05, 1., vec3(.22, .13, .34), .35); col = city(col, w, .34, 3.2, 5.5, .12, 2., vec3(.12, .08, .24), .7); col = city(col, w, .5, .2, 4.2, .22, 3., vec3(.05, .04, .13), 1.1);
      col += vec3(1., .45, .5) * smoothstep(3., -3., w.y) * .25; return col; }
    vec3 crowd(vec2 w, float y0, float y1, vec3 tint, float rowH){ float r = floor((w.y - y0) / rowH), fy = fract((w.y - y0) / rowH), x = (w.x + uCam * .08) * 1.9 + r * .37, c = floor(x), fx = fract(x) - .5;
      float hd = smoothstep(.36, .3, length(vec2(fx, (fy - .62) * 1.3))) + step(fy, .45) * smoothstep(.48, .4, abs(fx)); vec3 b = mix(vec3(.05, .04, .08), tint * .45, h1(vec2(c, r)) * .7);
      float fl = step(.985, h1(vec2(c, r) + floor(uT * 6.))) * smoothstep(.14, .05, length(vec2(fx, fy - .62))); vec3 col = mix(vec3(.02, .02, .04), b, clamp(hd, 0., 1.)); col += fl * vec3(1.) * 1.5; return w.y > y0 && w.y < y1 ? col : vec3(-1.); }
    vec3 skyArena(vec2 w){ vec3 col = mix(vec3(.02, .02, .05), uK1 * .25, smoothstep(14., 2., w.y));
      vec3 cr = crowd(w, -2., 6., uK1, .7); if (cr.x >= 0.) col = cr; col = mix(col, uK1 * .2, smoothstep(7., -2., w.y) * .25);
      if (abs(w.y - 6.4) < .32) { float s = fract(w.x * .15 - uT * .25); col = mix(uK2 * .35, uK2, step(.5, s)) * (.6 + .4 * step(.1, abs(fract(w.x * 1.2) - .5))); } // 전광판 띠
      for (int i = 0; i < 4; i++) { float fi = float(i), sx = -9. + fi * 6. + 2. * sin(uT * .4 + fi * 2.); vec2 d = w - vec2(sx, 18.); float a = abs(atan(d.x, -d.y) - .25 * sin(uT * .3 + fi)); col += uK3 * smoothstep(.16, 0., a) * smoothstep(22., 4., length(d)) * .22; }
      return col; }
    vec3 skyCastle(vec2 w){ float y = (w.y + 2.) / 26.; vec3 col = mix(vec3(1., .66, .72), vec3(.6, .42, .86), smoothstep(.0, .35, y)); col = mix(col, vec3(.13, .12, .38), smoothstep(.3, .85, y));
      vec2 sg = w * 1.4; float s = h1(floor(sg)); col += step(.97, s) * smoothstep(.4, 0., length(fract(sg) - .5)) * smoothstep(.3, .6, y) * (.6 + .4 * sin(uT * 3. + s * 50.));
      float hill = .6 + .4 * sin(w.x * .25 + 1.) + .25 * sin(w.x * .7); if (w.y < hill) col = mix(vec3(.36, .3, .58), vec3(.24, .2, .44), smoothstep(hill, hill - 3., w.y));
      vec2 c = vec2(w.x * .6 + uCam * .05, w.y * 1.9); w = vec2(w.x, c.y); float bx = abs(c.x); float body = step(bx, 2.6) * step(w.y, 6.2); float t1 = step(abs(bx - 2.7), .5) * step(w.y, 8.4); float t0 = step(bx, .7) * step(w.y, 10.);
      float cone = step(abs(bx - 2.7), .7 - (w.y - 8.4) * .45) * step(8.4, w.y) * step(w.y, 10.); float cone0 = step(bx, .9 - (w.y - 10.) * .45) * step(10., w.y) * step(w.y, 12.);
      float cas = max(max(body, t1), max(t0, max(cone, cone0))); vec3 cc = mix(vec3(.95, .82, .95), vec3(.7, .6, .9), smoothstep(2., 10., w.y));
      if (cas > .5) { col = cc; vec2 wc = vec2(c.x * 3., w.y * 1.2); float win = step(.6, fract(wc.x)) * step(.5, fract(wc.y)) * step(w.y, 9.5) * step(1.4, w.y); col = mix(col, vec3(1., .85, .45), win * .9); col = mix(col, vec3(1., .5, .7), (cone + cone0)); }
      return col; }
    vec3 skyNeon(vec2 w){ vec3 col = mix(vec3(.1, .03, .14), vec3(.02, .01, .05), smoothstep(0., 14., w.y)); float x = w.x + uCam * .15, b = floor(x * .5), fx = fract(x * .5);
      float hh = 6. + h1(vec2(b, 2.)) * 8.; if (w.y < hh) { col = mix(vec3(.05, .03, .09), vec3(.1, .05, .14), h1(vec2(b, 1.)));
        vec2 sc = vec2(fx * 6., w.y * 2.2); float id = h1(floor(sc) + b * 7.); if (id > .62 && w.y > 1.) { vec3 nc = id > .87 ? uK1 : id > .75 ? uK2 : uK3; float r = step(.15, fract(sc.x)) * step(fract(sc.x), .85) * step(.2, fract(sc.y)) * step(fract(sc.y), .8);
          float fl = step(.15, sin(uT * (3. + id * 9.) + b)) * .5 + .5; col = mix(col, nc * (1.3 * fl), r); col += nc * .18 * (1. - r) * fl; } }
      col += uK1 * exp(-abs(w.y - 1.) * .4) * .12; return col; }
    vec3 skyPark(vec2 w){ float y = (w.y + 2.) / 26.; vec3 col = mix(vec3(.75, .9, 1.), vec3(.36, .64, .98), smoothstep(.0, .7, y));
      float cl = smoothstep(.5, .75, fbm(vec2(w.x * .08 + uT * .01 + uCam * .01, w.y * .22))) * smoothstep(.15, .4, y); col = mix(col, vec3(1.), cl * .9);
      float h2 = 2.2 + 1.2 * sin(w.x * .18 + 2.) + .4 * sin(w.x * .5); if (w.y < h2) col = vec3(.5, .78, .44) * (.85 + .15 * n2(w * 2.));
      float x = w.x + uCam * .1, b = floor(x / 2.5), fx = fract(x / 2.5) - .5, th = 1.2 + h1(vec2(b, 3.)) * 1.5; float tr = smoothstep(.75, .7, length(vec2(fx * 2.5, (w.y - th - .7) * 1.1)));
      if (h1(vec2(b, 9.)) > .4) { if (tr > .5) col = mix(vec3(.38, .66, .32), vec3(1., .72, .82), step(.6, h1(vec2(b, 4.)))) * (.85 + .2 * n2(w * 5.)); else if (abs(fx * 2.5) < .1 && w.y < th) col = vec3(.5, .34, .22); }
      float h1v = .4 + .3 * sin(w.x * .3); if (w.y < h1v) col = vec3(.42, .72, .36); return col; }
    vec3 skyMoon(vec2 w){ float y = (w.y + 2.) / 26.; vec3 col = mix(vec3(.16, .24, .55), vec3(.03, .04, .16), smoothstep(.0, .8, y));
      vec2 sg = w * 1.6; float s = h1(floor(sg)); col += step(.965, s) * smoothstep(.4, 0., length(fract(sg) - .5)) * (.6 + .4 * sin(uT * 2. + s * 40.));
      vec2 mc = vec2(-3. - uCam * .02, 5.); float md = length(w - mc); col += vec3(.9, .9, 1.) * exp(-md * .2) * .5; if (md < 2.6) { float cr = fbm((w - mc) * .5); col = mix(vec3(1., .98, .9), vec3(.8, .8, .78), smoothstep(.45, .7, cr)); col *= .9 + .1 * smoothstep(2.6, 1.8, md); }
      float hl = .7 + .4 * sin(w.x * .2) + .2 * sin(w.x * .9 + 1.); if (w.y < hl) col = vec3(.05, .1, .2) + vec3(.1, .2, .3) * step(.97, h1(floor(w * 4.))); return col; }
    vec3 skyShrine(vec2 w){ float y = (w.y + 2.) / 26.; vec3 col = mix(vec3(1., .62, .3), vec3(.85, .3, .32), smoothstep(.05, .4, y)); col = mix(col, vec3(.3, .12, .3), smoothstep(.35, .9, y));
      vec2 sc = vec2(-6., 4.6); col += vec3(1., .8, .4) * exp(-length(w - sc) * .25) * .6; col = mix(col, vec3(1., .9, .6), smoothstep(1.6, 1.5, length(w - sc)));
      float m = 1.4 + .8 * sin(w.x * .3 + 2.); if (w.y < m) col = vec3(.35, .12, .14);
      float x = w.x + uCam * .12, b = floor(x / 6.), fx = fract(x / 6.) * 6. - 3.; float gate = step(abs(abs(fx) - 1.4), .14) * step(w.y, 5.) + step(abs(w.y - 4.6), .22) * step(abs(fx), 2.2) + step(abs(w.y - 3.9), .12) * step(abs(fx), 1.7);
      if (gate > .5) col = vec3(.85, .16, .12) * (.8 + .2 * step(4.4, w.y));
      float tx = w.x + uCam * .2 + 40., tb = floor(tx / 4.), tf = fract(tx / 4.) - .5, cy = 4.5 + h1(vec2(tb, 5.)) * 2.; float tree = fbm(w * 1.5) * .4 + smoothstep(1.8, 1.2, length(vec2(tf * 4., (w.y - cy) * .9)));
      if (tree > .75 && h1(vec2(tb, 6.)) > .3) col = mix(vec3(.9, .25, .12), vec3(1., .55, .2), n2(w * 3.)); return col; }
    vec3 skyGalaxy(vec2 w){ vec3 col = vec3(.02, .01, .05); float n = fbm(w * .12 + vec2(uT * .01, 0.)); col += mix(uK1, uK2, fbm(w * .2 + 5.)) * smoothstep(.45, .8, n) * .7;
      for (int k = 0; k < 2; k++) { vec2 sg = w * (1.2 + float(k)); float s = h1(floor(sg) + float(k) * 9.); col += step(.95, s) * smoothstep(.35, 0., length(fract(sg) - .5)) * (.5 + .5 * sin(uT * 3. + s * 60.)); }
      vec2 pc = vec2(6. - uCam * .03, 4.6); float pd = length(w - pc) * 1.6; if (pd < 2.4) col = mix(vec3(1., .7, .5), vec3(.9, .4, .5), (w.y - pc.y + 2.4) / 4.8) * (.7 + .3 * n2(w * 3.)); float ring = abs(length((w - pc) * vec2(1.6, 5.)) - 3.6);
      if (ring < .25 && (pd > 2.4 || w.y < pc.y)) col = mix(col, vec3(1., .85, .7), .8); vec2 p2 = vec2(-7. - uCam * .02, 3.2); if (length(w - p2) < .7) col = mix(vec3(.4, .7, 1.), vec3(.2, .4, .9), n2(w * 4.)); return col; }
    vec3 skyStadium(vec2 w){ vec3 col = mix(vec3(.08, .12, .3), vec3(.01, .02, .08), smoothstep(4., 16., w.y));
      for (int i = 0; i < 3; i++) { float fi = float(i); vec2 lc = vec2(-12. + fi * 12. - uCam * .1, 6.4); vec2 d = w - lc; col += vec3(1., .97, .85) * exp(-length(d) * .35) * .55; if (abs(d.x) < 1.1 && abs(d.y) < .35) col = vec3(1., 1., .9) * (.7 + .3 * step(.5, fract(d.x * 2.))); if (abs(d.x) < .08 && d.y < 0. && w.y > 4.8) col = vec3(.15); }
      vec3 cr = crowd(w, 1.4, 4.8, vec3(.4, .5, .9), .55); if (cr.x >= 0.) col = cr;
      if (w.y < 1.4 && w.y > -1.) { col = vec3(.12, .42, .22); if (abs(w.y - 1.3) < .08) col = vec3(1., .85, .2); float ad = step(.5, fract((w.x + uCam * .05) * .12)); col = mix(col, vec3(.1, .32, .18), ad * .3); }
      vec2 sb = vec2(w.x + uCam * .08, w.y) - vec2(0., 5.6); if (abs(sb.x) < 2.2 && abs(sb.y) < .7) { col = vec3(.04, .05, .06); vec2 g = fract(sb * 3.); col += uK2 * step(.6, h1(floor(sb * 3.) + floor(uT))) * step(.2, g.x) * step(.2, g.y) * .7; }
      return col; }
    vec3 skyGym(vec2 w){ vec3 col = mix(vec3(.88, .86, .8), vec3(.7, .7, .72), smoothstep(2., 10., w.y)); if (w.y < 1.2) { col = mix(vec3(.25, .4, .7), vec3(.2, .32, .6), step(.5, fract(w.y * 4.))); if (abs(w.y - 1.2) < .06) col = vec3(.95, .8, .2); }
      float x = w.x + uCam * .05; if (w.y > 4. && w.y < 5.8) { float f = fract(x * .18); if (abs(f - .5) < .32) col = mix(vec3(.75, .88, 1.), vec3(1.), (w.y - 4.) / 1.8) * (.95 + .05 * step(.5, fract(x * 2.))); }
      float bf = fract(x * .11 + .3); if (w.y > 2. && w.y < 3.4 && abs(bf - .5) < .1) col = mix(uK1, uK2, step(.5, fract(floor(x * .11 + .3) * .5))) * (.8 + .2 * step(3.1, w.y));
      if (w.y > 6.2) col = vec3(.55, .55, .6) * (.9 + .1 * step(.5, fract(x * .5))); for (int i = 0; i < 5; i++) { vec2 lc = vec2(-12. + float(i) * 6. - uCam * .05, 6.6); col += vec3(1., 1., .9) * exp(-length(w - lc) * 1.4) * .5; }
      return col; }
    void main(){ vec2 w = vW; vec3 col; if (uTh < .5) col = sky0(w); else if (uTh < 1.5) col = skyArena(w); else if (uTh < 2.5) col = skyCastle(w); else if (uTh < 3.5) col = skyNeon(w); else if (uTh < 4.5) col = skyPark(w);
      else if (uTh < 5.5) col = skyMoon(w); else if (uTh < 6.5) col = skyShrine(w); else if (uTh < 7.5) col = skyGalaxy(w); else if (uTh < 8.5) col = skyStadium(w); else col = skyGym(w);
      col = col * uDim + uFlash; gl_FragColor = vec4(col, 1.); }`,
    }),
  );
  sky.position.set(0, -4, -18);
  scene.add(sky);
  for (const sg of [-1, 1]) {
    const m = sky.material.clone();
    m.uniforms = U;
    m.vertexShader = `varying vec2 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = vec2(${sg > 0 ? '60. + (w.z + 18.)' : '-60. - (w.z + 18.)'}, w.y); gl_Position = projectionMatrix * viewMatrix * w; }`; // 옆벽(카메라가 돌 때 보이는 쪽)
    const w = new THREE.Mesh(new THREE.PlaneGeometry(120, 80), m);
    w.position.set(sg * 60, -4, 42);
    w.rotation.y = (-sg * Math.PI) / 2;
    scene.add(w);
  }
  const fg = new THREE.PlaneGeometry(9.2, 2.6);
  fg.rotateX(-Math.PI / 2); /* 떠 있는 섬의 윗면 */
  const floor = new THREE.Mesh(
    fg,
    new THREE.ShaderMaterial({
      uniforms: U,
      vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float uT, uDim, uFlash, uTh, uCam; uniform vec3 uP1, uP2, uC1, uC2, uK1, uK2, uK3; varying vec3 vW; ${NOISE}
    vec3 floor0(vec2 p){ vec3 col = mix(vec3(.085, .075, .18), vec3(.14, .11, .27), n2(p * 2.5) * .5 + n2(p * 11.) * .2);
      vec2 g = abs(fract(p * vec2(.5, .9) + vec2(floor(p.y * .9) * .5, 0.)) - .5); col += smoothstep(.47, .5, max(g.x, g.y)) * vec3(.2, .16, .42) * .6;
      float d = length(p - vec2(0., .4)); col += (smoothstep(.07, 0., abs(d - 2.5)) + smoothstep(.03, 0., abs(d - 2.2)) * .6 + smoothstep(.02, 0., abs(d - .9)) * .4) * vec3(.35, .5, 1.) * (.6 + .25 * sin(uT * 1.7));
      float ang = atan(p.y - .4, p.x); col += smoothstep(.6, 1., cos(ang * 4. + uT * .25)) * smoothstep(.9, 2.2, d) * smoothstep(2.2, 2.15, d) * vec3(.2, .3, .7) * .22;
      col += smoothstep(.1, 0., abs(p.y + 2.38)) * vec3(1., .25, .65) * 1.6; col += smoothstep(1.4, 0., abs(p.y + 2.4)) * vec3(1., .3, .55) * .13;
      col += vec3(1., .5, .45) * pow(smoothstep(7., -2.5, p.y), 3.) * .2;
      return col; }
    float lineAt(float v, float w){ return smoothstep(w, w * .4, abs(v)); }
    vec3 floorThemed(vec2 p){ vec3 col;
      if (uTh < 1.5) { col = mix(uK3 * .55, uK3 * .7, n2(p * 3.) * .5); col = mix(col, vec3(.95), lineAt(length(p - vec2(0., .4)) - 1.5, .05) * .6); if (p.y < -2.1 || abs(p.x) > 4.6) col = vec3(.08, .07, .1); if (abs(p.y + 2.1) < .06) col = vec3(.9); }
      else if (uTh < 2.5) { vec2 g = floor(p * vec2(.8, 1.4)); col = mix(vec3(.98, .9, .95), vec3(.86, .66, .86), mod(g.x + g.y, 2.)); col *= .9 + .1 * n2(p * 6.); col = mix(col, vec3(1., .8, .3), lineAt(p.y + 1.9, .06) + lineAt(p.y - 3.5, .06)); }
      else if (uTh < 3.5) { col = vec3(.05, .04, .08) + vec3(.03) * n2(p * 8.); float r = smoothstep(.0, -3., p.y) * .0 + .5; float ref = n2(vec2(p.x * 1.3 + uCam * .15, 0.) * 2.); col += mix(uK1, uK3, step(.5, fract(p.x * .25))) * smoothstep(.55, .8, ref) * .35 * smoothstep(6., -2., p.y);
        if (p.y > .2 && p.y < 1.4) col = mix(col, vec3(.85), step(.5, fract(p.x * 1.4)) * .7); }
      else if (uTh < 4.5) { col = vec3(.42, .72, .34) * (.85 + .25 * n2(p * 4.)); float path = smoothstep(1.5, 1.3, abs(p.y - .4)); col = mix(col, vec3(.86, .74, .55) * (.9 + .1 * n2(p * 9.)), path);
        float fl = step(.93, h1(floor(p * 5.))) * (1. - path); col = mix(col, mix(vec3(1., .8, .9), vec3(1., 1., .7), h1(floor(p * 5.) + 2.)), fl); }
      else if (uTh < 5.5) { col = vec3(.08, .16, .26) * (.8 + .3 * n2(p * 3.)); float fl = step(.95, h1(floor(p * 6.))); col += vec3(.8, .9, 1.) * fl * (.6 + .4 * sin(uT * 2. + h1(floor(p * 6.)) * 30.)); col += vec3(.6, .7, 1.) * .1; }
      else if (uTh < 6.5) { vec2 g = fract(p * vec2(.9, 1.3)) - .5; col = vec3(.55, .5, .48) * (.85 + .15 * n2(floor(p * vec2(.9, 1.3)) * 3.)); col *= smoothstep(.5, .46, max(abs(g.x), abs(g.y))) * .25 + .75;
        float lf = step(.9, h1(floor(p * 7.))); col = mix(col, mix(vec3(.9, .2, .1), vec3(1., .6, .15), h1(floor(p * 7.) + 4.)), lf); }
      else if (uTh < 7.5) { col = vec3(.04, .02, .1); vec2 sg = p * 3.; float s = h1(floor(sg)); col += step(.93, s) * smoothstep(.4, 0., length(fract(sg) - .5)) * (.5 + .5 * sin(uT * 4. + s * 50.)); vec2 g = abs(fract(p * .7) - .5); col += mix(uK1, uK2, .5) * smoothstep(.47, .5, max(g.x, g.y)) * .4; }
      else if (uTh < 8.5) { col = vec3(.72, .52, .34) * (.85 + .2 * n2(p * 5.)); float grass = step(3.2, p.y); col = mix(col, mix(vec3(.2, .55, .25), vec3(.25, .62, .3), step(.5, fract(p.x * .5))), grass);
        col = mix(col, vec3(.97), clamp(lineAt(p.y + 1.6, .04) + lineAt(abs(p.x) - p.y * .9 - 1.8, .05) * step(-1.6, p.y) * step(p.y, 3.2), 0., 1.)); float hp = max(abs(p.x) - .26, abs(p.y - .3) - .2); col = mix(col, vec3(.98), step(hp, 0.)); }
      else { col = mix(vec3(.82, .56, .32), vec3(.74, .48, .28), step(.5, fract(p.x * 2.2 + floor(p.y * 3.) * .37))); col *= .92 + .08 * n2(p * vec2(12., 2.)); col = mix(col, uK1, lineAt(abs(p.x) - 3.4, .05) + lineAt(p.y + 1.4, .05) + lineAt(p.x, .05) * step(p.y, 3.));
        col = mix(col, uK2 * .8, smoothstep(1.2, 1.1, length(p - vec2(0., .4))) * .35); col += vec3(1.) * pow(max(0., 1. - abs(p.x * .08 + uCam * .02) ), 8.) * .12; }
      return col; }
    void main(){ vec2 p = vW.xz; vec3 col = uTh < .5 ? floor0(p) : floorThemed(p); col += uC1 * exp(-dot(p - uP1.xz, p - uP1.xz) * 1.1) * .22 + uC2 * exp(-dot(p - uP2.xz, p - uP2.xz) * 1.1) * .22;
      col *= smoothstep(9., 3.5, p.y) * .7 + .3; col = col * uDim + uFlash * .6; gl_FragColor = vec4(col, 1.); }`,
    }),
  );
  scene.add(floor);
  // 난간 기둥과 등
  const G0 = new THREE.Group(),
    GR = new THREE.Group();
  scene.add(G0, GR);
  const pm = new THREE.MeshBasicMaterial({ color: 0x120e24 }),
    lm1 = new THREE.MeshBasicMaterial({ color: 0xff5fa8 }),
    lm2 = new THREE.MeshBasicMaterial({ color: 0x59e0ff }),
    gl = [];
  for (let i = -14; i <= 14; i++) {
    const x = i * 2.2,
      post = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.15, 0.1), pm);
    post.position.set(x, 0.575, -2.45);
    G0.add(post);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), i % 2 ? lm1 : lm2);
    lamp.position.set(x, 1.24, -2.45);
    G0.add(lamp);
    const glow = new THREE.Mesh(
      new THREE.PlaneGeometry(1.1, 1.1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: {
          uC: { value: new THREE.Color(i % 2 ? 0xff5fa8 : 0x59e0ff) },
          uDim: U.uDim,
          uT: U.uT,
          uS: { value: i * 1.7 },
        },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform vec3 uC; uniform float uDim, uT, uS; varying vec2 vUv; void main(){ float r = length(vUv - .5) * 2.; gl_FragColor = vec4(uC * exp(-r * r * 5.) * (.5 + .08 * sin(uT * 2. + uS)) * uDim, 1.); }`,
      }),
    );
    glow.position.set(x, 1.24, -2.44);
    G0.add(glow);
    gl.push(glow);
  }
  for (const y of [0.55, 1.05]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(70, 0.035, 0.035), pm);
    rail.position.set(0, y, -2.45);
    G0.add(rail);
  }
  // 링 로프(권투·레슬링 무대)
  const ropeM = new THREE.MeshBasicMaterial({ color: 0xffffff }),
    postM = new THREE.MeshBasicMaterial({ color: 0xc0c0c8 });
  const ropes = [];
  for (const y of [0.45, 0.85, 1.25]) {
    const r = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 9.6, 8), ropeM.clone());
    r.rotation.z = Math.PI / 2;
    r.position.set(0, y, -2.2);
    GR.add(r);
    ropes.push(r);
  }
  for (const x of [-4.8, 4.8]) {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.45, 10), postM);
    p.position.set(x, 0.72, -2.2);
    GR.add(p);
  }

  // 무대 분위기 입자: 테마마다 반딧불·꽃잎·낙엽·별가루·비·색종이·불티가 떠다닌다
  const PN = 260,
    pg = new THREE.BufferGeometry(),
    pr = new Float32Array(PN * 4);
  for (let i = 0; i < PN * 4; i++) pr[i] = Math.random();
  pg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PN * 3), 3));
  pg.setAttribute('aR', new THREE.BufferAttribute(pr, 4));
  const PU = {
    uT: U.uT,
    uCam: U.uCam,
    uDim: U.uDim,
    uKind: { value: 0 },
    uA: { value: new THREE.Color() },
    uB: { value: new THREE.Color() },
    uSize: { value: 1 },
    uSpd: { value: 1 },
    uPx: { value: 1 },
  };
  const parts = new THREE.Points(
    pg,
    new THREE.ShaderMaterial({
      uniforms: PU,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uT, uCam, uKind, uSize, uSpd, uPx; attribute vec4 aR; varying vec4 vR; varying float vRot;
      void main(){ vR = aR; float t = uT * uSpd; vec3 p = vec3((aR.x - .5) * 30. + uCam * .0, 0., -6. + aR.z * 7.5);
        float fall = uKind == 3. ? 9. : (uKind == 1. || uKind == 4. || uKind == 6.) ? .7 : -.25; /* 비는 빠르게, 꽃잎·낙엽·색종이는 천천히 떨어지고 나머지는 위로 */
        float y = fract(aR.y - t * fall * (.6 + .6 * aR.w) / 9.) * 9.; p.y = y; p.x += sin(t * (.6 + aR.w) + aR.y * 40.) * (uKind == 3. ? .05 : .55);
        vRot = t * (1. + aR.w * 3.) + aR.x * 20.; vec4 mv = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mv;
        gl_PointSize = uSize * uPx * (.55 + .9 * aR.w) * 150. / -mv.z; }`,
      fragmentShader: `uniform float uT, uKind, uDim; uniform vec3 uA, uB; varying vec4 vR; varying float vRot;
      void main(){ vec2 q = gl_PointCoord - .5; float c = cos(vRot), s = sin(vRot); vec2 r = mat2(c, -s, s, c) * q; vec3 col = mix(uA, uB, step(.5, vR.z)); float a;
        if (uKind == 1.) a = smoothstep(.5, .3, length(vec2(r.x * 1.9, r.y)) + abs(r.x) * .2);                       /* 꽃잎 */
        else if (uKind == 3.) a = smoothstep(.06, 0., abs(q.x)) * smoothstep(.5, .2, abs(q.y)) * .7;                  /* 빗줄기 */
        else if (uKind == 4.) { a = step(max(abs(r.x) * 1.6, abs(r.y)), .3); col = vec3(.5 + .5 * sin(vR.y * 30. + vec3(0., 2., 4.))); } /* 색종이 */
        else if (uKind == 6.) a = smoothstep(.45, .3, length(vec2(r.x * 1.5, r.y))) * (.6 + .4 * step(abs(r.x), .03)); /* 낙엽 */
        else if (uKind == 2.) { float tw = .5 + .5 * sin(uT * (2. + vR.w * 4.) + vR.x * 50.); a = (smoothstep(.5, 0., length(q)) * .4 + smoothstep(.07, 0., abs(q.x)) * smoothstep(.5, 0., abs(q.y)) + smoothstep(.07, 0., abs(q.y)) * smoothstep(.5, 0., abs(q.x))) * tw; } /* 반짝 별 */
        else a = exp(-dot(q, q) * 22.) * (.6 + .4 * sin(uT * (1.5 + vR.w * 3.) + vR.x * 30.));                       /* 반딧불·먼지·불티 */
        if (a < .01) discard; gl_FragColor = vec4(col * a * uDim, a * uDim); }`,
    }),
  );
  parts.frustumCulled = false;
  parts.renderOrder = 2;
  scene.add(parts);
  // 조명 기둥: 실내 무대(링·야구장·체육관)에서 위에서 내려오는 빛줄기
  const shafts = new THREE.Group();
  scene.add(shafts);
  const SU = { uT: U.uT, uDim: U.uDim, uC: { value: new THREE.Color(0xffffff) } };
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(2.2, 14),
      new THREE.ShaderMaterial({
        uniforms: { ...SU, uS: { value: i * 2.1 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform float uT, uDim, uS; uniform vec3 uC; varying vec2 vUv; void main(){ float w = mix(.12, .5, 1. - vUv.y); float a = smoothstep(w, 0., abs(vUv.x - .5)) * smoothstep(0., .12, vUv.y) * (.17 + .05 * sin(uT * .7 + uS)); gl_FragColor = vec4(uC * a * uDim, 0.); }`,
      }),
    );
    m.position.set((i - 1.5) * 5.5, 6.5, -5);
    m.rotation.z = (i - 1.5) * 0.18;
    shafts.add(m);
  }
  const AMB = {
    rooftop: [5, 0xff6ab0, 0x59e0ff, 1, 0.5],
    boxing: [5, 0xffd8a0, 0xffffff, 0.7, 0.3, 1],
    castle: [2, 0xfff0a0, 0xffb0e0, 1.1, 0.4],
    neon: [3, 0x5ae8ff, 0xff5ab0, 1, 1],
    park: [1, 0xffb8d8, 0xffffff, 1.1, 0.6],
    moon: [2, 0xbfe0ff, 0xffffff, 0.9, 0.3],
    shrine: [6, 0xff5a2a, 0xffa030, 1.2, 0.6],
    galaxy: [2, 0xc8a0ff, 0x80e0ff, 1, 0.4],
    stadium: [4, 0, 0, 1, 0.7, 1],
    gym: [5, 0xffe8c0, 0xffffff, 0.6, 0.25, 1],
    wrestle: [5, 0xffb040, 0xff6020, 0.8, 0.8, 1],
    wrestleB: [5, 0x6ab0ff, 0xc0e8ff, 0.8, 0.8, 1],
  };
  // 지평선 안개: 바닥과 뒷배경이 만나는 선을 부드럽게 이어 깊이감을 준다
  const HZ = { uC: { value: new THREE.Color() }, uA: { value: 0.3 }, uDim: U.uDim };
  const haze = new THREE.Mesh(
    new THREE.PlaneGeometry(120, 7),
    new THREE.ShaderMaterial({
      uniforms: HZ,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: `uniform vec3 uC; uniform float uA, uDim; varying vec2 vUv; void main(){ float a = exp(-pow((vUv.y - .3) * 4.2, 2.)) * uA; gl_FragColor = vec4(uC * uDim, a); }`,
    }),
  );
  haze.position.set(0, 1.0, -7.5);
  haze.renderOrder = 1;
  scene.add(haze);
  const HAZE = {
    rooftop: [0x7a3a8a, 0.35],
    boxing: [0x1a1030, 0.5],
    castle: [0xffd0f0, 0.45],
    neon: [0x5a1a6a, 0.45],
    park: [0xd8f0ff, 0.45],
    moon: [0x3a5a9a, 0.4],
    shrine: [0xffa060, 0.4],
    galaxy: [0x4a2a8a, 0.35],
    stadium: [0xfff0c0, 0.12],
    gym: [0xffffff, 0.2],
    wrestle: [0x2a1010, 0.5],
    wrestleB: [0x0a1a3a, 0.5],
  };
  const setAmb = (k) => {
    const hz = HAZE[k] ?? HAZE.rooftop;
    HZ.uC.value.set(hz[0]);
    HZ.uA.value = hz[1];
    const a = AMB[k] ?? AMB.rooftop;
    PU.uKind.value = a[0];
    PU.uA.value.set(a[1]);
    PU.uB.value.set(a[2]);
    PU.uSize.value = a[3];
    PU.uSpd.value = a[4];
    shafts.visible = !!a[5];
    PU.uKind.value === 5 && (PU.uKind.value = 0);
    parts.material.blending = [1, 4, 6].includes(a[0]) ? THREE.NormalBlending : THREE.AdditiveBlending;
    parts.material.needsUpdate = true;
    for (const m of shafts.children)
      m.material.uniforms.uC.value.set(k === 'wrestleB' ? 0x9ad0ff : k === 'wrestle' ? 0xffe0a0 : 0xffffff);
  };
  const setPx = (px) => {
    PU.uPx.value = px;
  };
  // 발밑 그림자
  const shadows = [0, 1, 2, 3].map(() => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: { uA: { value: 0.5 } },
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
        fragmentShader: `uniform float uA; varying vec2 vUv; void main(){ float r = length(vUv - .5) * 2.; gl_FragColor = vec4(0., 0., .03, smoothstep(1., .25, r) * uA); }`,
      }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.012;
    m.renderOrder = 1;
    scene.add(m);
    return m;
  });
  const THEMES = {
    rooftop: [0],
    boxing: [1, 0xff5a2a, 0xffc040, 0x2a4ab0, 0xd02a2a],
    castle: [2],
    neon: [3, 0xff3aa0, 0x40e0ff, 0xffe040],
    park: [4],
    moon: [5],
    shrine: [6],
    galaxy: [7, 0x8a4aff, 0xff5ab0],
    stadium: [8, 0xff4040, 0xffd040],
    gym: [9, 0x2a6aff, 0xff7a2a],
    wrestle: [1, 0xffb020, 0xffe080, 0xc8202a, 0xffd040],
    wrestleB: [1, 0x3a8aff, 0xa0e0ff, 0x1a3aa0, 0x5ab0ff],
  };
  const setTheme = (k) => {
    const t = THEMES[k] ?? THEMES.rooftop;
    U.uTh.value = t[0];
    if (t[1] !== undefined) U.uK1.value.set(t[1]);
    if (t[2] !== undefined) U.uK2.value.set(t[2]);
    if (t[3] !== undefined) U.uK3.value.set(t[3]);
    G0.visible = t[0] === 0;
    GR.visible = t[0] === 1;
    ropes.forEach((r) => r.material.color.set(t[4] ?? 0xffffff));
    setAmb(k);
  };
  return {
    U,
    shadows,
    setTheme: (k) => {
      setTheme(k);
      G0.visible = GR.visible = false;
    },
    setPx,
    floor,
    haze,
  };
}
