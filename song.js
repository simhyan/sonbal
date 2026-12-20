// 동요풍 연주곡 세 곡과 표적 순서. 소리는 모두 여기서 합성한다(외부 음원 없음).
// 반짝반짝 작은 별(18세기 프랑스 가락), 징글벨(1857)은 저작권이 끝난 가락, 폴짝폴짝은 직접 만든 곡.
export const LEAD_IN = 3;
const hz = m => 440 * Math.pow(2, (m - 69) / 12);
const CH = { C: [48, [60, 64, 67]], F: [41, [60, 65, 69]], G: [43, [59, 62, 67]], D: [50, [57, 62, 66]], Em: [40, [59, 64, 67]], Am: [45, [60, 64, 69]] };
const q = (...n) => n.flatMap(m => [m, 0]); // 4분음표 네 개짜리 마디

const TW = [q(72, 72, 79, 79), q(81, 81, 79, 0), q(77, 77, 76, 76), q(74, 74, 72, 0), q(79, 79, 77, 77), q(76, 76, 74, 0), q(79, 79, 77, 77), q(76, 76, 74, 0), q(72, 72, 79, 79), q(81, 81, 79, 0), q(77, 77, 76, 76), q(74, 74, 72, 0)];
const TW2 = TW.map(b => b.map((m, i) => m || (i % 2 && b[i - 1] && i < 6 ? b[i - 1] + (i % 4 === 1 ? 12 : 0) : 0))); // 두 번째는 잘게
const TWC = ['C', 'F C', 'F C', 'G C', 'C F', 'C G', 'C F', 'C G', 'C', 'F C', 'F C', 'G C'];
const JV = [q(67, 76, 74, 72), [67, 0, 0, 0, 0, 0, 67, 67], q(67, 76, 74, 72), q(69, 0, 0, 0), q(69, 77, 76, 74), q(71, 0, 0, 0), q(79, 79, 77, 74), q(76, 0, 0, 0),
  q(67, 76, 74, 72), q(67, 0, 0, 0), q(67, 76, 74, 72), q(69, 0, 0, 69), q(69, 77, 76, 74), q(79, 79, 79, 79), q(81, 79, 77, 74), q(72, 0, 79, 0)];
const JC = [q(76, 76, 76, 0), q(76, 76, 76, 0), [76, 0, 79, 0, 72, 0, 0, 74], q(76, 0, 0, 0), [77, 0, 77, 0, 77, 0, 0, 77], [77, 0, 76, 0, 76, 0, 76, 76], q(76, 74, 74, 76), q(74, 0, 79, 0),
  q(76, 76, 76, 0), q(76, 76, 76, 0), [76, 0, 79, 0, 72, 0, 0, 74], q(76, 0, 0, 0), [77, 0, 77, 0, 77, 0, 0, 77], [77, 0, 76, 0, 76, 0, 76, 76], q(79, 79, 77, 74), q(72, 0, 0, 0)];
const PV = [q(67, 71, 74, 71), q(76, 74, 71, 0), q(72, 76, 79, 76), [74, 0, 0, 0, 74, 76, 74, 0], q(67, 71, 74, 71), q(76, 79, 76, 0), q(74, 72, 71, 69), q(67, 0, 67, 0)];
const PC = [[79, 79, 0, 79, 76, 0, 74, 0], q(71, 74, 79, 0), [76, 76, 0, 76, 74, 0, 72, 0], q(74, 0, 0, 0), [79, 79, 0, 79, 76, 0, 74, 0], q(71, 74, 76, 0), q(72, 76, 74, 78), q(79, 0, 79, 0)];
const PVC = ['G', 'Em', 'C', 'D', 'G', 'Em', 'D', 'G'], PCC = ['G', 'G', 'C', 'D', 'G', 'Em', 'C D', 'G'];

// 구간: [표적 종류, 가락, 화음, 악기, 신나는 정도]
const BC = ['C', 'C', 'C', 'C', 'F', 'C', 'D', 'G'], BC2 = ['C', 'C', 'C', 'C', 'F', 'C', 'G', 'C'];
export const SONGS = [ // 구간의 마지막 숫자는 음을 올리는 정도
  { id: 'pop', name: '폴짝폴짝', bpm: 138, color: '#ffb31a', parts: [['intro', null, ['G', 'D'], 'mar', 1, 0], ['a', PV, PVC, 'mar', 1, 0], ['b', PC, PCC, 'whis', 2, 0], ['a', PV, PVC, 'toy', 1, 0], ['b', PC, PCC, 'whis', 2, 2], ['end', null, ['G'], 'mar', 2, 2]] },
  { id: 'star', name: '작은 별', bpm: 132, color: '#3fa9ff', parts: [['intro', null, ['C', 'G'], 'toy', 1, 0], ['a', TW, TWC, 'toy', 1, 0], ['b', TW2, TWC, 'whis', 2, 0], ['b', TW2, TWC, 'whis', 2, 2], ['end', null, ['C'], 'toy', 2, 2]] },
  { id: 'bell', name: '징글벨', bpm: 144, color: '#ff5252', bells: true, parts: [['intro', null, ['C', 'G'], 'toy', 1, 0], ['a', JV, ['C', 'C', 'C', 'F', 'F', 'G', 'G', 'C', 'C', 'C', 'C', 'F', 'F', 'G', 'G', 'C'], 'mar', 1, 0], ['b', JC.slice(0, 8), BC, 'whis', 2, 0], ['b', JC.slice(8), BC2, 'whis', 2, 0], ['b', JC.slice(0, 8), BC, 'whis', 2, 2], ['b', JC.slice(8), BC2, 'whis', 2, 2], ['end', null, ['C'], 'toy', 2, 2]] },
];
for (const s of SONGS) {
  s.beat = 60 / s.bpm; s.bars = s.parts.reduce((a, p) => a + p[2].length, 0);
  s.len = LEAD_IN + (s.bars - 1) * 4 * s.beat + 2.6;
}

const cache = {};
export function renderSong(song) { return cache[song.id] ||= render(song); }
async function render(song) {
  // 소리 하나하나를 한 번에 다 걸면 아주 느려서, 한 마디씩 따로 만들어 더한 뒤 마지막에 울림과 크기를 다듬는다
  const rate = 44100, N = Math.ceil(song.len * rate), BAR = song.beat * 4;
  const dry = new AudioBuffer({ numberOfChannels: 2, length: N, sampleRate: rate }), wet = new AudioBuffer({ numberOfChannels: 2, length: N, sampleRate: rate });
  const add = async (at, sec, draw) => {
    const part = new OfflineAudioContext(4, Math.ceil(sec * rate), rate), merge = part.createChannelMerger(4); merge.connect(part.destination);
    const d = part.createGain(), w = part.createGain(); for (const [b, o] of [[d, 0], [w, 2]]) { b.channelCount = 2; b.channelCountMode = 'explicit'; const sp = part.createChannelSplitter(2); b.connect(sp); sp.connect(merge, 0, o); sp.connect(merge, 1, o + 1); }
    draw(part, d, w); const out = await part.startRendering(), o = Math.round(at * rate);
    [dry, dry, wet, wet].forEach((buf, c) => { const to = buf.getChannelData(c % 2), from = out.getChannelData(c), n = Math.min(from.length, N - o); for (let i = 0; i < n; i++) to[o + i] += from[i]; });
  };
  await add(LEAD_IN - BAR, BAR + 0.2, (c, d, w) => drawBar(c, d, w, song, null, 0));
  let bar = 0;
  for (const part of song.parts) for (let k = 0; k < part[2].length; k++, bar++) await add(LEAD_IN + bar * BAR, BAR + 1.6, (c, d, w) => drawBar(c, d, w, song, part, k));

  const ctx = new OfflineAudioContext(2, N, rate), comp = ctx.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.15;
  const master = ctx.createGain(); master.gain.value = 0.62; comp.connect(master).connect(ctx.destination);
  const ir = ctx.createBuffer(2, rate * 0.9, rate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 4); }
  const rev = ctx.createConvolver(); rev.buffer = ir; const rg = ctx.createGain(); rg.gain.value = 0.2; rev.connect(rg).connect(comp);
  for (const [b, to] of [[dry, comp], [wet, rev]]) { const n = ctx.createBufferSource(); n.buffer = b; n.connect(to); n.start(); }
  return ctx.startRendering();
}
// 한 마디(part가 없으면 "하나 둘 셋 넷")를 0초부터 그린다
function drawBar(ctx, comp, rev, song, part, k) {
  const rate = ctx.sampleRate, B = song.beat, BAR = B * 4, e = B / 2, t0 = 0;
  const noise = ctx.createBuffer(1, rate * 2, rate); { const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const duck = ctx.createGain(); duck.connect(comp);
  const bus = pan => { const p = ctx.createStereoPanner(); p.pan.value = pan; p.connect(duck); p.connect(rev); return p; };
  const mid = bus(0), left = bus(-0.35), right = bus(0.35);
  const tone = (t, f, peak, a, d, to, type = 'sine') => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    o.connect(g).connect(to); o.start(t); o.stop(t + a + d + 0.02); return o;
  };
  const nz = (t, peak, d, type, f, qv = 0.8, to = comp) => {
    const s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; fl.type = type; fl.frequency.value = f; fl.Q.value = qv;
    g.gain.setValueAtTime(peak, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(fl).connect(g).connect(to); s.start(t, Math.random()); s.stop(t + d + 0.02);
  };
  // 악기
  const mar = (t, m, v, to) => { const f = hz(m); tone(t, f, v, 0.002, 0.42, to); tone(t, f * 3.93, v * 0.28, 0.001, 0.09, to); nz(t, v * 0.16, 0.015, 'bandpass', 2400, 1, to); };
  const toy = (t, m, v, to) => { const f = hz(m); tone(t, f, v * 0.8, 0.002, 0.7, to, 'triangle'); tone(t, f * 2.01, v * 0.3, 0.002, 0.4, to); tone(t, f * 5.4, v * 0.1, 0.001, 0.12, to); };
  const whis = (t, m, v, len) => {
    const g = ctx.createGain(), f = hz(m); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.03); g.gain.setValueAtTime(v, t + len * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + len); g.connect(mid);
    const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 5.6; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.009, t + 0.22); lfo.connect(lg); lfo.start(t); lfo.stop(t + len);
    for (const [k, a, ty] of [[1, 0.75, 'triangle'], [2, 0.14, 'sine']]) { const o = ctx.createOscillator(), og = ctx.createGain(); o.type = ty; og.gain.value = a; o.frequency.setValueAtTime(f * k * 0.965, t); o.frequency.linearRampToValueAtTime(f * k, t + 0.035); lg.connect(o.frequency); o.connect(og).connect(g); o.start(t); o.stop(t + len + 0.02); }
    toy(t, m, v * 0.55, mid);
  };
  const kick = t => { const o = tone(t, 130, 1.15, 0.002, 0.27, comp); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(52, t + 0.08); };
  const clap = t => { for (const d of [0, 0.012, 0.024]) nz(t + d, 0.6, 0.05, 'bandpass', 1600, 1); nz(t + 0.03, 0.6, 0.13, 'bandpass', 1500, 0.9); };
  const bell = (t, v) => { for (const f of [5200, 6730, 8010]) tone(t, f, v * 0.05, 0.002, 0.12, right); nz(t, v * 0.1, 0.07, 'highpass', 7500); };
  const pump = t => { duck.gain.setValueAtTime(0.4, t); duck.gain.linearRampToValueAtTime(1, t + B * 0.55); };
  const saw = (t, ms, len, v, cut, to, det) => { // 여러 겹 겹친 신시사이저
    const f = ctx.createBiquadFilter(), g = ctx.createGain(); f.type = 'lowpass'; f.Q.value = 2; f.frequency.setValueAtTime(cut, t); f.frequency.exponentialRampToValueAtTime(cut * 0.35, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.005); g.gain.setValueAtTime(v, t + len * 0.7); g.gain.linearRampToValueAtTime(0.0001, t + len); f.connect(g).connect(to);
    for (const m of ms) for (const c of det) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = c; o.connect(f); o.start(t); o.stop(t + len + 0.01); }
  };
  const wood = (t, f) => tone(t, f, 0.24, 0.001, 0.07, left);

  if (!part) { for (let i = 0; i < 4; i++) { wood(i * B, i === 3 ? 1500 : 1000); nz(i * B, 0.2, 0.04, 'bandpass', 2000); } return; }
  const [kind, mel0, chords, inst, hot, up] = part, cs = chords[k].split(' ').map(n => [CH[n][0] + up, CH[n][1].map(m => m + up)]), last = k === chords.length - 1;
  const mel = mel0 && mel0.map(b => b.map(m => m && m + up));
    if (kind === 'end') { const c = cs[0]; kick(t0); clap(t0); nz(t0, 0.2, 1.2, 'highpass', 5500); tone(t0, hz(c[0]), 0.5, 0.004, 1, comp, 'triangle'); c[1].forEach((m, i) => { toy(t0 + i * 0.05, m + 12, 0.28, mid); toy(t0 + B, m + 12, 0.2, mid); }); return; }
    for (let i = 0; i < 4; i++) {
      const t = t0 + i * B, c = (cs.length > 1 && i > 1 ? cs[1] : cs[0]);
      kick(t); if (kind !== 'intro') pump(t); if (i % 2) clap(t);
      // 저음: 쿵 사이사이로 튕긴다
      if (hot === 2) { saw(t + e, [c[0]], e * 0.85, 0.34, 1500, duck, [-6, 6]); saw(t + e * 1.5, [c[0] + 12], e * 0.4, 0.22, 1300, duck, [0]); tone(t + e, hz(c[0]), 0.2, 0.004, e * 0.8, duck, 'triangle'); }
      else { tone(t, hz(c[0]), 0.4, 0.004, e * 0.8, comp, 'triangle'); saw(t + e, [c[0] + 12], e * 0.7, 0.24, 1000, duck, [-5, 5]); }
      // 화음
      if (hot === 2) { if (i !== 3) saw(t + (i === 1 ? e * 1.5 : i === 2 ? e : 0), c[1].concat(c[1][0] + 12), e * 1.1, 0.05, 5200, left, [-13, 0, 13]); for (const m of c[1]) mar(t + e, m + 12, 0.05, right); }
      else for (const m of c[1]) mar(t + e, m, 0.1, left);
      nz(t + e, hot === 2 ? 0.2 : 0.13, hot === 2 ? 0.13 : 0.06, 'highpass', 7600); for (const q4 of [0, 0.5, 1, 1.5]) nz(t + q4 * e, 0.05, 0.03, 'highpass', 9000);
      if (song.bells) { bell(t, 1); bell(t + e, 0.6); }
      if (hot) { if (i === 3) wood(t + e, 1250); if (i === 1) wood(t + e, 940); }
    }
    if (kind === 'intro') { const c = cs[0][1]; [0, 1, 2, 1, 0, 1, 2, 2].forEach((x, i) => (inst === 'toy' ? toy : mar)(t0 + i * e, c[x] + 12, 0.26, mid)); }
    if (mel) mel[k].forEach((m, i) => {
      if (!m) return; let n = 1; while (i + n < 8 && !mel[k][i + n]) n++;
      const t = t0 + i * e, len = Math.min(n, 4) * e * 0.92;
      if (inst === 'whis') { saw(t, [m], len, 0.11, 6000, mid, [-12, 0, 12]); whis(t, m, 0.2, len); } else if (inst === 'toy') toy(t, m, 0.42, mid); else { mar(t, m, 0.46, mid); toy(t, m, 0.12, right); }
    });
    if (last && kind !== 'end') for (let i = 0; i < 8; i++) nz(t0 + 2 * B + i * B / 4, 0.12 + i * 0.035, 0.08, 'bandpass', 1500 + i * 180); // 다음으로 몰아가는 북
    if (k === 0 && kind !== 'intro') nz(t0, 0.3, 1.1, 'highpass', 5000); // 챙
    if (hot === 2 && k % 4 === 3) [0, 1, 2, 3].forEach(i => tone(t0 + 3 * B + i * B / 4, [220, 196, 165, 131][i], 0.3, 0.002, 0.12, comp)); // 통통 북
}

// ── 표적 순서 ──  0 왼손 위, 1 오른손 위, 2 왼손 옆, 3 오른손 옆, 4 왼발, 5 오른발
const KEY = { a: [0], b: [1], c: [2], d: [3], l: [4], r: [5], A: [0, 1], C: [2, 3], X: [0, 3], Y: [1, 2], L: [3, 4], R: [2, 5], '.': [] };
const PAT = { // 한 마디 8칸. 7~8살 기준이라 쉬움은 한 마디에 한두 번
  easy: {
    intro: ['........', '........'],
    a: ['c.......', 'd.......', 'c...d...', 'C.......', 'a.......', 'b.......', 'a...b...', 'A.......'],
    b: ['c...d...', 'l.......', 'c...d...', 'r.......', 'a...b...', 'l.......', 'a...b...', 'r.......'],
    end: ['A.......'],
  },
  normal: {
    intro: ['........', 'c...d...'],
    a: ['c...d...', 'a...b...', 'c...d...', 'l...r...', 'a...b...', 'c...d...', 'C...A...', 'l...r...'],
    b: ['c.d.c...', 'l...b...', 'd.c.d...', 'r...a...', 'a.b.a...', 'l...C...', 'b.a.b...', 'r...A...'],
    end: ['A.......'],
  },
  hard: {
    intro: ['........', 'c.d.C...'],
    a: ['c.d.a.b.', 'c.d.l...', 'a.b.c.d.', 'a.b.r...', 'c.b.c.b.', 'd.a.l...', 'a.d.a.d.', 'b.c.r...'],
    b: ['A...c.d.', 'L...a.b.', 'C...d.c.', 'R...b.a.', 'X...Y...', 'l.b.a.b.', 'Y...X...', 'r.a.A...'],
    end: ['A.......'],
  },
};
const GAP = { easy: 0.8, normal: 0.4, hard: 0.2 }, SAME = { easy: 1.4, normal: 0.8, hard: 0.4 };
function thin(list, level) { // 너무 붙은 표적은 뺀다: 전체 간격과 같은 쪽 손발의 간격
  const last = {}; let prev = -9; const out = [], by = new Map(); for (const n of list) by.set(n.t, (by.get(n.t) || []).concat(n));
  for (const [t, ns] of by) { if (t - prev < GAP[level] - 0.02 || ns.some(n => t - (last[(n.lane > 3 ? 'f' : 'h') + n.lane % 2] ?? -9) < SAME[level] - 0.02)) continue; prev = t; for (const n of ns) { last[(n.lane > 3 ? 'f' : 'h') + n.lane % 2] = t; out.push(n); } }
  return out;
}
function bars(list, level) { // list: [구간 종류, 구간 안 순서, 칸 번호(0~8)를 시각으로 바꾸는 함수]
  const out = [];
  for (const [kind, k, at] of list) { const p = PAT[level][kind]; [...p[k % p.length]].forEach((c, i) => { const ls = KEY[c]; for (const lane of ls) out.push({ t: at(i), lane, pair: ls.length > 1 ? ls : null }); }); }
  return thin(out, level);
}
export function chart(song, level) {
  const list = []; let bar = 0;
  if (song.beats) { // 내 음악: 찾아낸 박자 네 개를 한 마디로 본다
    const b = song.beats; for (let i = song.down; i + 4 < b.length; i += 4, bar++) { const kind = song.loud(b[i], b[i + 4]); if (!kind) continue; const j = i; list.push([kind, bar, x => { const q = j + (x >> 1); return song.pre + (x % 2 ? (b[q] + b[q + 1]) / 2 : b[q]); }]); }
    return bars(list, level).filter(n => n.t > song.pre + 0.3 && n.t < song.len - 3);
  }
  for (const [kind, , chords] of song.parts) for (let k = 0; k < chords.length; k++, bar++) { const b0 = bar * 4; list.push([kind, k, x => LEAD_IN + (b0 + x / 2) * song.beat]); }
  return bars(list, level);
}
