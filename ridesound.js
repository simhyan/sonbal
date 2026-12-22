// 탈것 놀이의 현장 소리: 음악 없이 바람·숨·바퀴·날개 천·물·새. 속도와 자세에 따라 그때그때 바뀐다
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2, rnd = (a, b) => a + Math.random() * (b - a);
export function makeRideSound(ac, out) {
  const SR = ac.sampleRate, bus = ac.createGain(), press = ac.createDynamicsCompressor(); press.threshold.value = -9; press.ratio.value = 12; press.attack.value = 0.002; press.release.value = 0.2; bus.gain.value = 1.25; const half = ac.createGain(), soft = ac.createWaveShaper(); half.gain.value = 0.4; soft.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 2.5) * 0.96); bus.connect(press).connect(half).connect(soft).connect(out); // 아주 큰 소리도 찢어지지 않게 둥글린다
  const loop = (sec, f) => { // 이음매 없이 도는 양쪽 귀 소리
    const n = SR * sec | 0, x = SR * 0.2 | 0, b = ac.createBuffer(2, n, SR); for (let c = 0; c < 2; c++) { const g = f(c), t = new Float32Array(n + x); for (let i = 0; i < n + x; i++) t[i] = g(i); const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = i < x ? t[i] * Math.sqrt(i / x) + t[n + i] * Math.sqrt(1 - i / x) : t[i]; } return b;
  };
  const W = () => Math.random() * 2 - 1;
  const WHITE = loop(3, () => () => W() * 0.5), BROWN = loop(6, () => { let q = 0; return () => (q = q * 0.985 + W() * 0.06) * 1.6; });
  const GRIT = loop(2.5, () => { let e = 0; return () => { if (Math.random() < 0.006) e = Math.random() ** 2; e *= 0.985; return W() * (0.16 + e); }; }); // 바퀴 밑에서 자잘한 돌이 튀는 소리
  let on = null, cheer = null, cheerAt = 0;
  const voice = {}; let wowAt = -9; for (const k of ['wow', 'yay']) fetch(`./luge/${k}.m4a`).then(r => r.ok ? r.arrayBuffer() : null).then(b => b && ac.decodeAudioData(b)).then(b => { voice[k] = b; }).catch(() => {});
  fetch('./luge/cheer.m4a').then(r => r.ok ? r.arrayBuffer() : null).then(b => b && ac.decodeAudioData(b)).then(b => { cheer = b; }).catch(() => {});
  const layer = (buf, type, f, q = 0.7) => { const s = ac.createBufferSource(), p = ac.createBiquadFilter(), a = ac.createGain(); s.buffer = buf; s.loop = true; p.type = type; p.frequency.value = f; p.Q.value = q; a.gain.value = 0; s.connect(p).connect(a).connect(on.bed); s.start(ac.currentTime, Math.random() * buf.duration); on.src.push(s); return { s, p, a, set(v, hz, t = 0.12) { const n = ac.currentTime; a.gain.setTargetAtTime(v, n, t); if (hz) p.frequency.setTargetAtTime(hz, n, t); }, rate(r) { s.playbackRate.setTargetAtTime(r, ac.currentTime, 0.12); } }; };
  // 한 번 나는 소리: 걸러 낸 잡음. f0에서 f1로 높이가 바뀌고, 어느 귀에서 어느 귀로 지나간다
  function puff(v, len, f0, f1, { q = 0.8, at = 0, up = 0.2, pan = 0, to = pan, buf = WHITE, type = 'bandpass' } = {}) {
    const t = ac.currentTime + at, s = ac.createBufferSource(), p = ac.createBiquadFilter(), a = ac.createGain(), w = ac.createStereoPanner(); s.buffer = buf; s.loop = true; p.type = type; p.Q.value = q; p.frequency.setValueAtTime(f0, t); p.frequency.exponentialRampToValueAtTime(f1, t + len);
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + len * up); a.gain.exponentialRampToValueAtTime(0.0008, t + len); w.pan.setValueAtTime(pan, t); w.pan.linearRampToValueAtTime(to, t + len); s.connect(p).connect(a).connect(w).connect(bus); s.start(t, Math.random() * 2); s.stop(t + len + 0.02);
  }
  function tone(f0, f1, v, len, at = 0, type = 'sine', pan = 0) { const t = ac.currentTime + at, o = ac.createOscillator(), a = ac.createGain(), w = ac.createStereoPanner(); o.type = type; w.pan.value = pan; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(v, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0005, t + len); o.connect(a).connect(w).connect(bus); o.start(t); o.stop(t + len + 0.02); }
  const metal = (f, v, len, at = 0, pan = 0) => [1, 2.76, 5.4, 8.9].forEach((k, i) => tone(f * k * rnd(0.99, 1.01), f * k * 0.998, v / (i + 1), len / (1 + i * 0.6), at, 'sine', pan));
  // 숨: 들이쉴 때는 높고 얇게, 내쉴 때는 낮고 길게. 입안에서 울리는 두 자리를 겹친다
  const sip = (v, len, at = 0) => { puff(v * 0.5, len, 1250, 1900, { q: 2.2, at, up: 0.55 }); puff(v * 0.3, len, 2900, 3600, { q: 3, at, up: 0.6 }); };
  const blowOut = (v, len, at = 0) => { puff(v * 0.75, len, 900, 520, { q: 1.8, at, up: 0.18 }); puff(v * 0.35, len, 2100, 1500, { q: 2.5, at, up: 0.14 }); };
  const bird = v => { const p = rnd(-0.9, 0.9), f = rnd(2600, 4300), n = 2 + Math.random() * 4 | 0, gap = rnd(0.09, 0.17), dn = Math.random() < 0.5 ? 0.78 : 1.25; for (let i = 0; i < n; i++) tone(f * rnd(0.97, 1.03), f * dn, v * rnd(0.6, 1), 0.075, i * gap, 'sine', p); };
  // 높이 솟을 때 사람들의 탄성. 작은 도약은 가끔, 큰 도약(big)은 거의 매번
  const wow = (v = 1, big = false) => { const t = ac.currentTime, b = voice[big ? 'yay' : 'wow'] || voice.wow; if (!b || t - wowAt < (big ? 2.2 : 4)) return; wowAt = t; duck(1.2); const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = b; s.playbackRate.value = rnd(0.97, 1.08); a.gain.value = v * (big ? 1.5 : 1.3); s.connect(a).connect(bus); s.start(); };
  const duck = len => { if (!on) return; const t = ac.currentTime, p = on.bed.gain; p.setTargetAtTime(0.36, t, 0.07); p.setTargetAtTime(0.62, t + len, 0.14); }; // 숨 쉴 때는 바깥 소리가 살짝 물러난다
  function start(kind) {
    stop(); const bed = ac.createGain(); const cut = ac.createBiquadFilter(); cut.type = 'highpass'; cut.frequency.value = 75; bed.gain.value = 0; bed.connect(cut).connect(bus); bed.gain.setTargetAtTime(0.62, ac.currentTime, 0.25);
    on = { kind, bed, src: [], gust: 0, gt: 0, air: false, next: 0.4, out: false, hard: 0, beat: 0, bird: 1.5, crack: 4, post: 12, dist: 0, flap: 0 };
    on.roar = layer(BROWN, 'lowpass', 300); on.hiss = layer(WHITE, 'bandpass', 900, 0.6); on.howl = layer(WHITE, 'bandpass', 620, 9);
    if (kind === 'run') on.leaf = layer(GRIT, 'bandpass', 2400, 0.5); else if (kind === 'swing') { on.cloth = layer(GRIT, 'bandpass', 420, 0.9); on.city = layer(BROWN, 'bandpass', 190, 0.5); on.creak = 0.3; } else if (kind === 'glide') { on.cloth = layer(GRIT, 'bandpass', 330, 0.9); on.water = layer(WHITE, 'bandpass', 700, 0.5); } else { on.roll = layer(BROWN, 'bandpass', 240, 0.7); on.grit = layer(GRIT, 'bandpass', kind === 'skate' ? 1500 : 900, 0.5); on.scrape = layer(GRIT, 'bandpass', 2600, 1.4); }
  }
  function stop() { if (!on) return; const o = on; on = null; o.bed.gain.cancelScheduledValues(ac.currentTime); o.bed.gain.setTargetAtTime(0, ac.currentTime, 0.12); o.src.forEach(s => s.stop(ac.currentTime + 0.8)); }
  // 매 장면: v 초속(미터), hard 몸에 힘이 든 정도 0~1, turn 도는 정도 0~1, air 떠 있음, low 물·땅에 가까움 0~1, lake 물 위, rush 부스터, wait 출발 전, sky 나무가 없는 길
  function set(dt, { v = 0, hard = 0, turn = 0, air = false, low = 0, lake = false, rush = false, wait = false, sky = false, end = false, dark = false }) {
    if (!on) return; const o = on, jog = o.kind === 'run', k = clamp(v / (jog ? 38 : 24), 0, 1.25), fly = o.kind === 'glide', rope = o.kind === 'swing';
    if ((o.gt -= dt) < 0) { o.gt = rnd(0.35, 1.3); o.gust = rnd(-0.5, 0.55); } const gu = 1 + o.gust * (0.35 + k * 0.65); // 바람은 한결같지 않고 덩어리져서 온다
    o.roar.set((0.16 + k ** 1.5 * (fly ? 1.5 : 1.1)) * gu * (rush ? 1.3 : 1), 170 + k * 620 * gu, 0.22); o.hiss.set((0.02 + k ** 1.8 * 0.28) * gu * (rush ? 1.5 : 1), 700 + k * 1900 * gu, 0.22); o.howl.set(k ** 2.2 * 0.34 * Math.max(0, gu - 0.75), 380 + k * 520 * gu, 0.3);
    if (jog) o.leaf.set(0.03 + k * 0.14, 1900 + k * 1600, 0.3); // 달리기: 나뭇잎이 바람에 스친다. 발소리는 발을 디딜 때마다 따로 난다
    else if (rope) { // 옷자락이 펄럭이고, 멀리 도시가 웅웅거리고, 매달린 줄이 삐걱인다
      o.flap += dt * (9 + k * 9); o.cloth.set((0.05 + k * 0.28) * (0.5 + 0.5 * Math.sin(o.flap * 5.6) * Math.sin(o.flap * 1.7)), 380 + k * 300, 0.025); o.city.set(0.1, 190);
      if (turn > 0.5 && (o.creak -= dt) < 0) { o.creak = rnd(0.16, 0.34); const f = rnd(210, 330); tone(f, f * rnd(0.82, 1.2), 0.1, 0.09, 0, 'sawtooth'); puff(0.12, 0.09, 1500, 1100, { q: 3 }); }
    } else if (fly) { // 날개 천이 바람에 떨린다: 빠르게 돌수록 크게
      o.flap += dt * (7 + k * 8); const w = 0.5 + 0.5 * Math.sin(o.flap * TAU * 0.9) * Math.sin(o.flap * 1.7); o.cloth.set((0.1 + k * 0.22 + turn * 0.4) * w * (end ? 0.3 : 1), 260 + k * 200 + turn * 180, 0.025);
      o.water.set(lake ? 0.03 + low * 0.2 : 0, 520 + low * 900, 0.3);
    } else { const g = air || v < 0.3 ? 0 : 1, sk = o.kind === 'skate', t = g ? 0.05 : 0.02;
      o.roll.set(g * (0.16 + k * (sk ? 0.5 : 0.6)), (sk ? 190 : 110) + k * (sk ? 330 : 200), t); o.roll.rate(0.75 + k * 0.6); o.grit.set(g * (sk ? 0.08 + k * 0.3 : 0.04 + k * 0.14), (sk ? 800 : 480) + k * 1700, t); o.grit.rate(0.6 + k * 0.8);
      o.scrape.set(g * clamp(turn - 0.35, 0, 1) * k * (sk ? 1.5 : 1), 1900 + turn * 1300, 0.06);
      o.dist += v * dt; if (g && o.dist > o.crack) { o.crack = o.dist + (sk ? rnd(5, 13) : rnd(9, 20)); const gap = clamp((sk ? 0.6 : 1.1) / Math.max(v, 2), 0.02, 0.2), a = 0.22 + k * 0.34; for (const i of [0, 1]) { puff(a, 0.045, sk ? 620 : 300, 220, { at: i * gap, up: 0.05, buf: WHITE }); tone(sk ? 150 : 95, 60, a * 0.9, 0.06, i * gap); } } // 길 틈을 앞바퀴, 뒷바퀴가 차례로 넘는다
      if (o.dist > o.post) { o.post = o.dist + (sky ? 16 : rnd(7, 17)); if (k > 0.3) { const s = Math.random() < 0.5 ? -1 : 1, l = clamp(6 / v, 0.18, 0.5); puff(k * 0.42, l, 1900, 700, { pan: s * 0.35, to: s, up: 0.4 }); } } // 옆의 나무와 기둥이 휙휙 지나간다
    }
    if (!sky && !dark && (o.bird -= dt) < 0) { o.bird = rnd(1.8, 5) + k * 3; bird(0.05 * (1 - Math.min(k, 1) * 0.5)); }
    // 숨과 심장: 출발 전에는 조용히, 몸을 쓰면 거칠고 빠르게
    o.hard += ((wait ? 0.25 : end ? 0.8 : 0.2 + hard * 0.8) - o.hard) * (1 - Math.exp(-dt * 0.8)); const h = o.hard;
    if ((o.next -= dt) < 0 && !air) { const cyc = 3.1 - h * 1.75, a = (0.44 + h * 0.75) * (1 + k * 2.6); if (o.out = !o.out) { sip(a * 0.9, cyc * 0.38); duck(cyc * 0.3); o.next = cyc * 0.44; } else { blowOut(a, cyc * 0.5); duck(cyc * 0.38); o.next = cyc * 0.56; } }
    if (wait && (o.beat -= dt) < 0) { o.beat = 0.82; tone(62, 42, 0.55, 0.16); tone(54, 38, 0.38, 0.18, 0.2); }
  }
  const HIT = {
    coin(v) { metal(2050 * (1 + Math.min(v, 9) * 0.02), 0.09, 0.32); metal(2750, 0.05, 0.22, 0.045); },
    boost() { puff(0.8, 1.1, 260, 2600, { up: 0.3, pan: -0.4, to: 0.4 }); puff(0.7, 0.9, 500, 110, { up: 0.06, buf: BROWN, type: 'lowpass' }); tone(85, 38, 0.7, 0.4); sip(0.6, 0.35, 0.05); },
    under() { puff(0.75, 0.4, 2400, 420, { up: 0.35 }); tone(120, 60, 0.35, 0.18, 0.1); blowOut(0.7, 0.5, 0.2); },
    ring() { puff(0.65, 0.75, 420, 2400, { up: 0.35, pan: 0.4, to: -0.4 }); metal(1320, 0.05, 0.9); sip(0.4, 0.3, 0.1); },
    low() { puff(0.16, 0.3, 1300, 700, { pan: rnd(-0.8, 0.8) }); },
    catch() { puff(0.55, 0.2, 3200, 900, { up: 0.5 }); tone(230, 120, 0.6, 0.13, 0.12); puff(0.7, 0.07, 1800, 700, { at: 0.12, up: 0.05 }); }, // 줄이 날아가 착 붙는다
    both() { HIT.catch(); HIT.boost(); },
    fling(v = 0) { puff(1, 0.9, 350, 2000, { up: 0.4, pan: -0.3, to: 0.3 }); sip(1.2, 0.35); if (v >= 2) wow(0.8 + Math.min(v, 9) * 0.06, v >= 5); },
    up() { puff(0.9, 0.8, 320, 1900, { up: 0.5 }); wow(1); },
    dive() { puff(0.9, 1.6, 2800, 480, { up: 0.5 }); tone(1500, 500, 0.14, 1.5); sip(1.2, 0.4); wow(0.9); }, // 머리부터 떨어진다: 높은 데서 낮은 데로 휘파람처럼
    skim() { puff(1, 0.8, 420, 3000, { up: 0.35, pan: -0.5, to: 0.5 }); puff(0.7, 0.6, 2400, 700, { at: 0.08, up: 0.2, buf: GRIT }); [0.02, 0.2, 0.38].forEach((t, i) => puff(0.65, 0.3, 1300, 480, { at: t, pan: i % 2 ? 0.2 : -0.2, to: i % 2 ? 1 : -1, up: 0.35 })); }, // 길 위를 스친다: 차들이 휙휙 지나간다
    horn() { for (const at of [0, 0.3]) for (const f of [311, 392]) tone(f, f * 0.985, 0.17, 0.26, at, 'sawtooth', 0.3); }, // 버스가 빵빵
    whirl(v = 0) { puff(0.8, 0.35, 700, 2600, { up: 0.5, pan: -0.7, to: 0.7 }); [0, 4, 7, 12].forEach((n, i) => metal(1046 * 2 ** (n / 12), 0.05, 0.5, i * 0.05, i * 0.3 - 0.45)); if (v > 2) wow(1, true); },
    step(f) { const p = f ? 0.28 : -0.28; puff(0.55, 0.1, 1100, 320, { up: 0.04, buf: GRIT, pan: p }); tone(92, 48, 0.5, 0.07, 0, 'sine', p); }, // 흙길을 디디는 발
    hop() { tone(130, 70, 0.5, 0.09); puff(0.6, 0.45, 500, 1500, { up: 0.5 }); sip(1.1, 0.3); },
    over() { puff(0.6, 0.35, 1800, 600, { up: 0.3 }); metal(1568, 0.05, 0.5); },
    jump() { tone(130, 70, 0.5, 0.09); puff(0.8, 0.7, 500, 1500, { up: 0.5 }); sip(1.2, 0.32); wow(1.05); },
    land() { tone(105, 36, 0.95, 0.26); puff(0.75, 0.14, 420, 140, { up: 0.04, buf: GRIT }); tone(170, 70, 0.4, 0.08, 0.07); puff(0.4, 0.1, 900, 400, { at: 0.07, up: 0.05 }); blowOut(0.9, 0.35, 0.05); },
    bump(v) { if (on?.kind === 'run') { puff(0.9, 0.3, 500, 150, { up: 0.03, buf: BROWN, type: 'lowpass' }); puff(0.6, 0.18, 1400, 500, { up: 0.03, buf: GRIT }); } else if (on?.kind === 'swing') puff(0.9, 0.5, 500, 170, { up: 0.1, buf: BROWN, type: 'lowpass' }); else if (on?.kind === 'glide') { if (v) { puff(0.9, 0.7, 1900, 500, { up: 0.05 }); puff(0.5, 0.9, 3200, 1100, { at: 0.06, up: 0.12 }); } else puff(0.9, 0.35, 700, 240, { up: 0.04, buf: GRIT }); } else { if (v) metal(310, 0.3, 0.7); puff(0.7, 0.22, 1500, 420, { up: 0.03, buf: GRIT }); } tone(120, 42, 0.8, 0.2); blowOut(1, 0.22); sip(0.8, 0.28, 0.3); },
    pass() { const s = Math.random() < 0.5 ? -1 : 1; puff(0.75, 0.55, 1300, 480, { pan: s * 0.2, to: s, up: 0.35 }); },
    go() { tone(740, 735, 0.3, 0.55, 0, 'square'); tone(932, 926, 0.2, 0.55, 0, 'square'); puff(0.5, 0.8, 300, 1300, { up: 0.5 }); },
    goal() { if (on?.kind === 'glide' || on?.kind === 'swing') HIT.land(); if (cheer && ac.currentTime - cheerAt > 2) { cheerAt = ac.currentTime; const s = ac.createBufferSource(), a = ac.createGain(); s.buffer = cheer; a.gain.value = 0.9; s.connect(a).connect(bus); s.start(); } blowOut(1, 1.1, 0.3); }
  };
  return { start, stop, set, hit: (k, v) => HIT[k]?.(v), get kind() { return on?.kind; }, get hard() { return on?.hard; }, get cheer() { return !!cheer; } };
}
