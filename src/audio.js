// 소리 전부 합성(파일 없음). 타격음은 첫머리가 세고 꼬리가 짧게.
let ac = null,
  out = null,
  nz = null,
  bgm = null,
  muted = false;
export const audio = {
  start() {
    if (ac) {
      ac.resume?.();
      return;
    }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      return;
    }
    const cp = ac.createDynamicsCompressor();
    cp.threshold.value = -14;
    cp.ratio.value = 5;
    out = ac.createGain();
    out.gain.value = 0.9;
    out.connect(cp);
    cp.connect(ac.destination);
    const b = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate),
      d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    nz = b;
  },
  mute(m) {
    muted = m;
    if (out) out.gain.value = m ? 0 : 0.9;
  },
  get muted() {
    return muted;
  },
};
const env = (g, t, a, d, v) => {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(v, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
};
function tone(type, f0, f1, dur, vol, t = ac.currentTime, dst = out) {
  const o = ac.createOscillator(),
    g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  env(g, t, 0.004, dur, vol);
  o.connect(g);
  g.connect(dst);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function noise(ft, f0, f1, dur, vol, q = 1, t = ac.currentTime, dst = out) {
  const s = ac.createBufferSource(),
    f = ac.createBiquadFilter(),
    g = ac.createGain();
  s.buffer = nz;
  s.loop = true;
  f.type = ft;
  f.Q.value = q;
  f.frequency.setValueAtTime(f0, t);
  f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  env(g, t, 0.003, dur, vol);
  s.connect(f);
  f.connect(g);
  g.connect(dst);
  s.start(t, Math.random());
  s.stop(t + dur + 0.05);
}
const ok = () => ac && ac.state === 'running';
export const sfx = {
  hit(lv) {
    if (!ok()) return;
    const p = [0.5, 0.7, 0.95, 1.1][lv];
    tone('sine', 190 - lv * 20, 42, 0.1 + lv * 0.035, p);
    noise('bandpass', 2400 - lv * 300, 500, 0.05 + lv * 0.02, p * 0.9, 0.8);
    if (lv >= 2) {
      tone('square', 95, 38, 0.13, 0.4);
      noise('lowpass', 900, 120, 0.22, 0.55);
    }
    if (lv >= 3) tone('sine', 70, 26, 0.5, 0.9);
  },
  swing(lv) {
    if (!ok()) return;
    noise('bandpass', 500 + (2 - Math.min(2, lv)) * 300, 2600 - lv * 300, 0.09 + lv * 0.03, 0.2 + lv * 0.05, 1.6);
  },
  guard() {
    if (!ok()) return;
    tone('triangle', 1250, 900, 0.07, 0.3);
    tone('square', 1900, 1500, 0.05, 0.12);
    noise('highpass', 3500, 2500, 0.05, 0.3);
    tone('sine', 150, 70, 0.07, 0.4);
  },
  jump() {
    if (!ok()) return;
    noise('bandpass', 400, 1400, 0.12, 0.14, 1.2);
  },
  land() {
    if (!ok()) return;
    tone('sine', 110, 50, 0.08, 0.35);
    noise('lowpass', 600, 150, 0.08, 0.25);
  },
  slash() {
    if (!ok()) return;
    noise('highpass', 2500, 7500, 0.09, 0.4);
    tone('sawtooth', 1800, 500, 0.07, 0.1);
  },
  bolt() {
    if (!ok()) return;
    const t = ac.currentTime;
    noise('highpass', 1200, 500, 0.5, 1);
    tone('sawtooth', 2200, 60, 0.35, 0.4);
    tone('sine', 80, 24, 0.8, 1.1);
    for (let i = 0; i < 5; i++) noise('bandpass', 3000, 900, 0.04, 0.5, 2, t + 0.05 + i * 0.045);
  },
  fire() {
    if (!ok()) return;
    noise('lowpass', 500, 140, 0.45, 0.6);
    tone('sine', 90, 45, 0.35, 0.4);
  },
  boom() {
    if (!ok()) return;
    tone('sine', 130, 22, 0.9, 1.2);
    noise('lowpass', 1400, 80, 0.8, 1);
    noise('bandpass', 2500, 300, 0.15, 0.7);
  },
  wind() {
    if (!ok()) return;
    noise('bandpass', 700, 2200, 0.3, 0.3, 2.5);
    noise('bandpass', 1500, 500, 0.4, 0.2, 3);
  },
  charge() {
    if (!ok()) return;
    const t = ac.currentTime;
    tone('sawtooth', 110, 880, 0.6, 0.22);
    tone('square', 220, 1760, 0.6, 0.08);
    noise('bandpass', 300, 3000, 0.6, 0.3, 3);
    tone('sine', 1760, 1760, 0.25, 0.25, t + 0.6);
    tone('sine', 2640, 2640, 0.3, 0.18, t + 0.62);
  },
  ko() {
    if (!ok()) return;
    tone('sine', 160, 20, 1.4, 1.3);
    noise('lowpass', 2000, 60, 1.2, 0.9);
    tone('square', 60, 30, 0.4, 0.5);
  },
  ui() {
    if (!ok()) return;
    tone('square', 880, 1320, 0.06, 0.15);
  },
  bell() {
    if (!ok()) return;
    const t = ac.currentTime;
    for (const [f, v] of [
      [660, 0.3],
      [990, 0.2],
      [1320, 0.12],
      [1980, 0.06],
    ])
      tone('sine', f, f * 0.995, 0.9, v, t);
    noise('highpass', 5000, 3000, 0.03, 0.3);
  },
  meow() {
    if (!ok()) return;
    const t = ac.currentTime,
      o = ac.createOscillator(),
      g = ac.createGain(),
      f = ac.createBiquadFilter();
    o.type = 'sawtooth';
    f.type = 'bandpass';
    f.Q.value = 3;
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(1800, t + 0.12);
    f.frequency.linearRampToValueAtTime(700, t + 0.35);
    o.frequency.setValueAtTime(520, t);
    o.frequency.linearRampToValueAtTime(760, t + 0.1);
    o.frequency.linearRampToValueAtTime(480, t + 0.35);
    env(g, t, 0.02, 0.35, 0.35);
    o.connect(f);
    f.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.42);
  },
  pop() {
    if (!ok()) return;
    tone('sine', 900, 1800, 0.05, 0.3);
    noise('highpass', 4000, 6000, 0.03, 0.2);
  },
  boing() {
    if (!ok()) return;
    const t = ac.currentTime,
      o = ac.createOscillator(),
      g = ac.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(520, t + 0.12);
    o.frequency.exponentialRampToValueAtTime(260, t + 0.3);
    env(g, t, 0.01, 0.3, 0.4);
    o.connect(g);
    g.connect(out);
    o.start(t);
    o.stop(t + 0.35);
  },
  thud() {
    if (!ok()) return;
    tone('sine', 90, 30, 0.5, 1.2);
    noise('lowpass', 700, 60, 0.45, 1);
    tone('square', 60, 35, 0.2, 0.4);
  },
  chop() {
    if (!ok()) return;
    noise('bandpass', 3200, 1200, 0.06, 0.9, 1.2);
    tone('triangle', 400, 180, 0.06, 0.4);
  },
  roar() {
    if (!ok()) return;
    const t = ac.currentTime;
    noise('bandpass', 260, 420, 0.7, 0.6, 2);
    tone('sawtooth', 95, 75, 0.7, 0.25);
    tone('sawtooth', 142, 110, 0.7, 0.15);
  },
  sparkle() {
    if (!ok()) return;
    const t = ac.currentTime;
    [1568, 2093, 2637, 3136].forEach((f, i) => tone('sine', f, f, 0.12, 0.16, t + i * 0.035));
  },
  holy() {
    if (!ok()) return;
    const t = ac.currentTime;
    for (const f of [523, 784, 1047, 1568]) tone('triangle', f, f * 1.005, 0.9, 0.2, t);
    tone('sine', 110, 28, 0.9, 1.1);
    noise('highpass', 3000, 9000, 0.5, 0.5);
    noise('lowpass', 1200, 90, 0.7, 0.8);
  },
  glitch() {
    if (!ok()) return;
    const t = ac.currentTime;
    for (let i = 0; i < 6; i++)
      tone('square', 200 + Math.random() * 2400, 100 + Math.random() * 2000, 0.03, 0.16, t + i * 0.022);
    noise('highpass', 6000, 2000, 0.12, 0.25);
  },
  heart() {
    if (!ok()) return;
    tone('sine', 520, 1040, 0.09, 0.3);
    tone('triangle', 780, 1560, 0.12, 0.16);
  },
  step() {
    if (!ok()) return;
    noise('lowpass', 500, 200, 0.04, 0.12);
  },
};
// 배경 음악: 16분음표 단위로 미리 예약해 가는 짧은 반복(북·베이스·아르페지오)
export const music = {
  on: false,
  step: 0,
  next: 0,
  timer: 0,
  g: null,
  play() {
    if (!ac || this.on) return;
    this.on = true;
    this.g = ac.createGain();
    this.g.gain.value = 0.16;
    this.g.connect(out);
    this.step = 0;
    this.next = ac.currentTime + 0.1;
    this.timer = setInterval(() => this.tick(), 60);
  },
  stop() {
    if (!this.on) return;
    this.on = false;
    clearInterval(this.timer);
    const g = this.g;
    g.gain.setTargetAtTime(0, ac.currentTime, 0.15);
    setTimeout(() => g.disconnect(), 800);
  },
  tick() {
    if (!ok()) return;
    const sp = 60 / 152 / 4;
    while (this.next < ac.currentTime + 0.18) {
      const s = this.step % 16,
        bar = Math.floor(this.step / 16) % 8,
        t = this.next,
        g = this.g;
      const root = [57, 57, 53, 55, 57, 57, 60, 55][bar],
        hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
      if (s % 4 === 0 || (s === 10 && bar % 2)) {
        tone('sine', 150, 40, 0.16, 1.2, t, g);
      }
      if (s === 4 || s === 12) {
        noise('bandpass', 1800, 900, 0.13, 0.8, 0.7, t, g);
        tone('triangle', 220, 150, 0.08, 0.4, t, g);
      }
      if (s % 2 === 0) noise('highpass', 8000, 7000, s % 4 === 2 ? 0.06 : 0.025, s % 4 === 2 ? 0.28 : 0.16, 1, t, g);
      if ([0, 3, 6, 8, 11, 14].includes(s)) {
        const o = ac.createOscillator(),
          f = ac.createBiquadFilter(),
          gg = ac.createGain();
        o.type = 'sawtooth';
        o.frequency.value = hz(root - 24 + (s === 11 ? 12 : 0));
        f.type = 'lowpass';
        f.frequency.setValueAtTime(900, t);
        f.frequency.exponentialRampToValueAtTime(180, t + 0.16);
        env(gg, t, 0.005, 0.17, 0.9);
        o.connect(f);
        f.connect(gg);
        gg.connect(g);
        o.start(t);
        o.stop(t + 0.25);
      }
      const arp = [0, 7, 12, 15, 12, 7, 19, 15, 0, 7, 12, 15, 22, 19, 15, 12][s];
      if (bar >= 2 || s % 2 === 0) tone('square', hz(root + arp), hz(root + arp), 0.09, 0.2, t, g);
      if (bar >= 4 && s % 8 === 0)
        tone('triangle', hz(root + 24 + [0, 3, 7, 10][((bar + s / 8) % 4) | 0]), hz(root + 24), 0.4, 0.3, t, g);
      this.next += sp;
      this.step++;
    }
  },
};
