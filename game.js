import { SONGS, LEAD_IN, renderSong, chart } from './song.js?v=050';
import * as mine from './mymusic.js?v=050';
import { loadPose, openCamera, track } from './pose.js?v=050';

const $ = id => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d'), video = $('cam');
const Q = new URLSearchParams(location.search), SIM = Q.has('sim') ? +Q.get('sim') || 0 : null; // ?sim=0.2 : 카메라 없이 가짜 몸으로 시험
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;

// 표적 자리: 골반 가운데가 0, 몸통 길이가 1
const RED = '#ff5b6b', BLUE = '#37b6ff', YEL = '#ffd23e'; let R = 0.4, sit = false; // sit: 앉아서 손만
const LANES = [
  { x: -0.92, y: -1.72, c: RED }, { x: 0.92, y: -1.72, c: RED }, { x: -1.28, y: -0.85, c: BLUE }, { x: 1.28, y: -0.85, c: BLUE },
  { x: -1.0, y: 1.32, c: YEL, foot: true }, { x: 1.0, y: 1.32, c: YEL, foot: true },
];
const STAND = LANES.map(l => [l.x, l.y]), SIT = [[-1.6, -1.3], [1.6, -1.3], [-1.85, 0.75], [1.85, 0.75], [-9, 9], [9, 9]];
function layout() { // 앉아서 할 때는 몸 크기와 상관없이 화면의 정해진 자리를 친다
  R = sit ? 0.55 : 0.4; const k = sit ? Math.min(1, (W / 2 / U - 0.65) / 1.85) : 1;
  (sit ? SIT : STAND).forEach(([x, y], i) => { LANES[i].x = x * k; LANES[i].y = y; });
}
const PERFECT = 0.13, GOOD = 0.23, OK = 0.34, LEADS = { easy: 2.6, normal: 2.2, hard: 1.8 }; // 공이 화면 끝에서 표적까지 오는 시간(초)
const LEVELS = [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']];

let W = 0, H = 0, U = 0, CX = 0, CY = 0;
function resize() {
  const d = Math.min(devicePixelRatio || 1, 1600 / Math.max(innerWidth, innerHeight));
  W = cv.width = Math.round(innerWidth * d); H = cv.height = Math.round(innerHeight * d);
  U = Math.min(H * 0.205, W * 0.26); CX = W / 2; CY = H * 0.545; layout();
}
addEventListener('resize', resize); resize();

// ── 소리와 시간 ──
let ac, gain, src = null, startAt = 0;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const measured = () => store.get('beatOffset') !== null;
let offset = measured() ? +store.get('beatOffset') : 0.1; // 소리·화면·카메라가 늦는 만큼(초)
function acAt(perf) {
  const now = performance.now(); let base = ac.currentTime;
  const o = ac.getOutputTimestamp?.();
  if (o && o.performanceTime > 0) { const e = o.contextTime + (now - o.performanceTime) / 1000; if (Math.abs(e - base) < 0.5) base = e; }
  return base + (perf - now) / 1000;
}
const songAt = perf => acAt(perf) - startAt;
let heard = null, my = null, fam = null, famWait = false; // my: 내가 넣은 음악, fam: 담아 둔 가족 노래
const extra = () => song && (song === my || song === fam) ? song : my || fam;
async function preview(o) { // 고르는 동안 노래를 들려준다
  if (heard === o && src) return; heard = o;
  try { const b = o.buffer || await renderSong(o); if (heard !== o || !['home', 'stand', 'song', 'level'].includes(state)) return; playBuf(b, true, o); heard = o; } catch (e) { console.error(e); }
}
function playBuf(buf, loop, o) {
  stopBuf(); src = ac.createBufferSource(); src.buffer = buf; const a = ac.createGain(); a.gain.value = loop ? 0.55 : 1; src.connect(a).connect(gain);
  if (loop) { src.loop = true; if (!o.pre) src.loopStart = LEAD_IN; src.loopEnd = buf.duration; src.start(0, o.pre ? Math.min(40, buf.duration * 0.3) : LEAD_IN); return; }
  startAt = ac.currentTime + 0.15; src.start(startAt + (o?.pre || 0));
  if (o?.cut) { const t = startAt + o.pre + o.cut; a.gain.setValueAtTime(1, t - 3); a.gain.linearRampToValueAtTime(0, t); }
}
function stopBuf() { heard = null; if (src) { try { src.stop(); } catch {} src = null; } }
function ding(f, v = 0.12, when = 0) {
  if (!ac) return; const t = ac.currentTime + when, o = ac.createOscillator(), a = ac.createGain(); o.type = 'triangle'; o.frequency.value = f;
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(a).connect(gain); o.start(t); o.stop(t + 0.2);
}

// ── 몸 ──
const body = { on: false, full: false, x: 0, y: 0, T: 0.2, seen: 0, any: -9999, aspect: 16 / 9 };
let limbs = [], prev = null, inside = LANES.map(() => ({ in: false, s: -9, out: -9 }));
function onPose(p, cap, aspect) {
  body.aspect = aspect || body.aspect; const now = performance.now(); if (p) body.any = now; // 일부라도 사람이 보인 때
  if (sit) return sitPose(p, cap, now);
  if (!p || p[11].v < 0.4 || p[12].v < 0.4 || p[23].v < 0.3 || p[24].v < 0.3) { if (now - body.seen > 400) { body.on = body.full = false; limbs = []; prev = null; inside.forEach(i => i.in = false); } return; }
  const mid = (a, b, k = 0.5) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  const hip = mid(p[23], p[24]), sh = mid(p[11], p[12]), T = Math.hypot(hip.x - sh.x, hip.y - sh.y); if (T < 0.04) return;
  const dt = body.on ? Math.min(0.2, (now - body.seen) / 1000) : 9, k = 1 - Math.exp(-dt / 0.6), kT = 1 - Math.exp(-dt / 1.4);
  body.x += (hip.x - body.x) * k; body.y += (hip.y - body.y) * k; body.T += (T - body.T) * kT; body.on = true; body.seen = now;
  const feet = Math.min(p[27].v, p[28].v); body.full = feet > 0.5 && p[0].y > 0.01 && Math.max(p[27].y, p[28].y) < 0.99;
  const rel = (q, v) => ({ x: (q.x - body.x) / body.T, y: (q.y - body.y) / body.T, v });
  limbs = [
    rel(mid(p[15], mid(p[19], p[17]), 0.8), p[15].v), rel(mid(p[16], mid(p[20], p[18]), 0.8), p[16].v),
    rel(mid(p[27], p[31], 0.5), p[27].v), rel(mid(p[28], p[32], 0.5), p[28].v),
  ];
  hits(cap); prev = { l: limbs, cap };
}
function sitPose(p, cap, now) {
  if (!p) { if (now - body.seen > 600) { body.on = false; limbs = []; prev = null; inside.forEach(i => i.in = false); } return; }
  const a = body.aspect, s = Math.max(H, W / a); body.T = U / s; body.x = a / 2; body.y = (CY - (H - s) / 2) / s; body.on = body.full = true; body.seen = now;
  const hand = (w, i, k) => ({ x: ((p[w].x + p[i].x + p[k].x) / 3 - body.x) / body.T, y: ((p[w].y + p[i].y + p[k].y) / 3 - body.y) / body.T, v: p[w].v }), no = { x: 0, y: 50, v: 0 };
  limbs = [hand(15, 19, 17), hand(16, 20, 18), no, no]; hits(cap); prev = { l: limbs, cap };
}
function hits(cap) {
  LANES.forEach((L, i) => {
    const me = inside[i], set = L.foot ? [2, 3] : [0, 1]; let any = false, when = null;
    for (const j of set) {
      const b = limbs[j]; if (b.v < 0.35) continue;
      const a = prev && cap - prev.cap < 250 && prev.l[j].v >= 0.35 ? prev.l[j] : b;
      const d = Math.hypot(b.x - L.x, b.y - L.y); if (d < (me.in ? R * 1.22 : R)) any = true;
      if (!me.in) { // 두 장면 사이를 지나가며 친 것도 찾는다
        const dx = b.x - a.x, dy = b.y - a.y, A = dx * dx + dy * dy, fx = a.x - L.x, fy = a.y - L.y;
        if (A < 1e-6) { if (d < R) when = cap; continue; }
        const Bq = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - R * R, D = Bq * Bq - 4 * A * C;
        if (D >= 0) { const s = (-Bq - Math.sqrt(D)) / (2 * A); if (s >= 0 && s <= 1) when = prev.cap + (cap - prev.cap) * s; else if (C < 0) when = cap; }
      }
    }
    if (!me.in && when !== null) { me.s = when; strike(i, when); if (any) me.in = true; else me.out = cap; }
    else if (me.in && !any) { me.in = false; me.out = cap; }
  });
}

// ── 진행 ──
let state = 'home', stateT = 0, song = null, level = 'easy', notes = [], play = null, res = null, calib = null, menu = null, loading = '';
const fx = []; // 터지는 조각과 글자
function go(s) {
  state = s; stateT = performance.now(); menu = null;
  if (s === 'song') menu = SONGS.map((o, i) => ({ lane: i, text: o.name, color: o.color, f: () => { song = o; go('level'); } })).concat({ lane: 3, text: extra() ? extra().name : '내 음악 넣기', color: '#7be08a', f: tap => { if (extra()) { song = extra(); go('level'); } else if (tap) $('file').click(); else menu.forEach(m => { m.hold = 0; m.armed = false; }); } });
  if (s === 'level') menu = [0, 1, 3].map((lane, i) => ({ lane, text: LEVELS[i][1], color: YEL, f: () => { level = LEVELS[i][0]; startSong(); } })).concat({ lane: 2, text: '뒤로', color: '#ffffff', f: () => go('song') });
  if (s === 'result') menu = [{ lane: 2, text: '한 번 더', color: YEL, f: startSong }, { lane: 3, text: '다른 노래', color: '#ffffff', f: () => go('song') }];
  if (s === 'song') preview(song || SONGS[0]); if (s === 'level') preview(song);
  if (s === 'calib') startCalib();
  if (menu) menu.forEach(m => { m.hold = 0; m.armed = false; });
}
async function startSong() {
  go('wait'); loading = '노래를 준비하고 있어요';
  try {
    const buf = song.buffer || await renderSong(song); if (state !== 'wait') return;
    notes = chart(song, level).map(n => ({ ...n, done: null, best: null }));
    if (sit) { // 발 표적은 같은 쪽 손 표적으로 바꾼다
      const f = l => l > 3 ? l - 2 : l, got = new Set();
      notes = notes.map(n => ({ ...n, lane: f(n.lane), pair: n.pair && [...new Set(n.pair.map(f))] })).filter(n => { const k = n.t + '_' + n.lane; return !got.has(k) && got.add(k); });
      for (const n of notes) if (n.pair && n.pair.length < 2) n.pair = null;
    }
    play = { score: 0, combo: 0, max: 0, n: { perfect: 0, good: 0, ok: 0, miss: 0 }, errs: [] };
    inside.forEach(i => { i.s = i.out = -9; }); go('play'); playBuf(buf, false, song);
  } catch (e) { console.error(e); go('song'); }
}
const WORD = { perfect: ['최고!', 1000], good: ['좋아!', 700], ok: ['아슬아슬!', 400] };
function judge(n, kind, err) {
  n.done = kind; play.n[kind]++;
  const L = LANES[n.lane], x = CX + L.x * U, y = CY + L.y * U;
  if (kind === 'miss') { play.combo = 0; fx.push({ t: 0, life: 0.5, x, y, text: '', ring: '#8fa0c8' }); return; }
  play.combo++; play.max = Math.max(play.max, play.combo); play.score += WORD[kind][1] + Math.min(play.combo, 50) * 10;
  if (err !== null) play.errs.push(err);
  n.hitT = performance.now(); fx.push({ t: 0, life: 0.7, x, y, text: WORD[kind][0], ring: L.c });
  const c = kind === 'perfect' ? 16 : 8; for (let i = 0; i < c; i++) { const a = Math.random() * TAU, v = U * (1.2 + Math.random() * 2.2); fx.push({ t: 0, life: 0.45 + Math.random() * 0.3, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dot: i % 3 ? L.c : '#fff', r: U * (0.04 + Math.random() * 0.05) }); }
  if (offset < 0.16) ding(L.foot ? 520 : 1040, 0.07); // 소리가 많이 늦는 무선 화면에서는 치는 소리를 끈다
}
function strike(lane, cap) {
  if (state === 'calib') return calibHit(lane, cap);
  if (state !== 'play') return;
  const s = songAt(cap) - offset; let best = null;
  for (const n of notes) if (!n.done && n.lane === lane) { const d = Math.abs(s - n.t); if (d <= OK && (!best || d < Math.abs(s - best.t))) best = n; }
  if (!best) return; const e = s - best.t;
  if (Math.abs(e) <= GOOD) judge(best, Math.abs(e) <= PERFECT ? 'perfect' : 'good', e); else if (e > 0) judge(best, 'ok', e); else best.best = e;
}
function updatePlay() {
  const s = songAt(performance.now());
  for (const n of notes) if (!n.done && s > n.t + offset + OK + 0.25) {
    const me = inside[n.lane], a = songAt(me.s) - offset, b = me.in ? 1e9 : songAt(me.out) - offset;
    judge(n, n.best !== null || (me.s > 0 && a <= n.t && a > n.t - 0.9 && b >= n.t) ? 'ok' : 'miss', n.best);
  }
  if (s > song.len + Math.min(offset, 0.5)) finish();
}
function finish() {
  stopBuf(); const N = notes.length, p = play.n, acc = (p.perfect + p.good * 0.75 + p.ok * 0.45) / N;
  res = { ...play, acc, stars: acc >= 0.9 ? 5 : acc >= 0.75 ? 4 : acc >= 0.55 ? 3 : acc >= 0.3 ? 2 : 1 };
  // 한 판 내내 같은 쪽으로 치우쳤으면 보정을 절반만큼 따라간다
  if (play.errs.length >= 12) { const m = median(play.errs); if (Math.abs(m) > 0.03) setOffset(offset + m * (measured() ? 0.5 : 1)); }
  const key = `best_${song.id}_${level}${sit ? '_sit' : ''}`; res.record = play.score > +(store.get(key) || 0); if (res.record) store.set(key, play.score);
  go('result'); for (let i = 0; i < res.stars; i++) ding([523, 659, 784, 1047, 1319][i], 0.2, 0.25 + i * 0.22);
}
const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
function setOffset(v) { offset = clamp(v, -0.1, 0.9); store.set('beatOffset', offset.toFixed(3)); }

// 박자 맞추기: 1.2초마다 "딱" 소리에 양옆을 친다
const CP = 1.2, CN = 12, C0 = 2.5;
function startCalib() {
  const r = 44100, b = ac.createBuffer(1, r * (C0 + CN * CP + 1), r), d = b.getChannelData(0);
  for (let i = 0; i < CN; i++) { const o = Math.round((C0 + i * CP) * r); for (let k = 0; k < r * 0.12; k++) d[o + k] = Math.sin(k / r * TAU * (i < 3 ? 660 : 880)) * Math.exp(-k / r * 34) * 0.8; }
  calib = { hits: [], done: null }; playBuf(b);
}
function calibHit(lane, cap) {
  if (lane < 2 || lane > 3 || calib.done) return; const s = songAt(cap) - C0, i = Math.floor((s + 0.3) / CP); if (i < 3 || i >= CN || calib.hits.some(h => h.i === i)) return;
  calib.hits.push({ i, e: s - i * CP }); const L = LANES[lane]; fx.push({ t: 0, life: 0.5, x: CX + L.x * U, y: CY + L.y * U, text: '', ring: L.c });
}
function updateCalib() {
  if (calib.done) { if (performance.now() - calib.doneT > 2600) calib.done === 'ok' ? go('song') : go('calib'); return; }
  if (songAt(performance.now()) < C0 + CN * CP + 0.5) return;
  const es = calib.hits.map(h => h.e), m = es.length ? median(es) : 0, spread = es.length ? median(es.map(e => Math.abs(e - m))) : 9;
  calib.done = es.length >= 5 && spread < 0.13 ? 'ok' : 'again'; calib.doneT = performance.now(); if (calib.done === 'ok') setOffset(m);
}

// 손을 동그라미에 대고 있으면 골라진다
function updateMenu(dt) {
  const cur = menu; let chosen = null;
  for (const m of cur) {
    const L = LANES[m.lane], on = body.on && [0, 1].some(j => limbs[j] && limbs[j].v > 0.35 && Math.hypot(limbs[j].x - L.x, limbs[j].y - L.y) < R * 1.1);
    if (!on) { m.armed = true; m.hold = Math.max(0, m.hold - dt * 2); } else if (m.armed) { m.hold += dt / 1.2; if (state === 'song' && m.hold > 0.25) { const o = SONGS[m.lane] || extra(); if (o) preview(o); } if (m.hold >= 1) chosen = m; }
  }
  if (chosen) { ding(880, 0.2); chosen.f(); }
}

// ── 그리기 ──
const font = px => `${Math.round(px)}px Jua,"Malgun Gothic",sans-serif`;
function text(s, x, y, px, color = '#fff', align = 'center', maxW = W * 0.94) {
  g.font = font(px); const w = g.measureText(s).width; if (w > maxW) g.font = font(px * maxW / w);
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.2; g.strokeStyle = '#10224a'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
}
let view = null;
function drawCamera() {
  g.fillStyle = '#17305f'; g.fillRect(0, 0, W, H);
  const vw = video.videoWidth, vh = video.videoHeight, a = vw ? vw / vh : body.aspect, cover = Math.max(H, W / a);
  // 몸이 항상 같은 크기로 가운데 오도록 화면을 옮긴다
  const want = body.on ? { s: U / body.T, x: CX - body.x * U / body.T, y: CY - body.y * U / body.T } : { s: cover, x: (W - cover * a) / 2, y: (H - cover) / 2 };
  if (body.on || !view) view = want; else for (const k in want) view[k] += (want[k] - view[k]) * 0.05;
  if (vw) { g.save(); g.translate(view.x + view.s * a, view.y); g.scale(-1, 1); g.drawImage(video, 0, 0, view.s * a, view.s); g.restore(); }
  g.fillStyle = state === 'play' ? 'rgba(16,34,74,.42)' : 'rgba(16,34,74,.6)'; g.fillRect(0, 0, W, H);
}
// 그림을 한 번만 그려 두고 쓴다(반투명이어도 겹친 자리가 얼룩지지 않게)
const ICONS = {};
function icon(foot, x, y, s, flip, col) {
  const c = ICONS[foot + col] ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 256; drawIcon(c.getContext('2d'), foot, col); return c; })();
  g.save(); g.translate(x, y); g.scale(flip ? -s : s, s); g.drawImage(c, -0.5, -0.5, 1, 1); g.restore();
}
function drawIcon(g, foot, col) {
  g.save(); g.translate(128, 128); g.scale(256, 256); g.fillStyle = col; g.beginPath();
  if (foot) { g.ellipse(0, 0.06, 0.15, 0.27, 0.12, 0, TAU); for (const [a, b, r] of [[-0.13, -0.27, 0.06], [-0.03, -0.32, 0.055], [0.06, -0.31, 0.05], [0.14, -0.27, 0.045], [0.2, -0.2, 0.04]]) { g.moveTo(a + r, b); g.arc(a, b, r, 0, TAU); } }
  else { g.ellipse(0, 0.1, 0.17, 0.18, 0, 0, TAU); g.fill(); g.strokeStyle = col; g.lineWidth = 0.09; g.lineCap = 'round'; g.beginPath(); for (const [x1, y1, x2, y2] of [[-0.12, 0, -0.15, -0.24], [-0.04, -0.05, -0.05, -0.31], [0.04, -0.05, 0.05, -0.3], [0.12, 0, 0.14, -0.22], [0.13, 0.12, 0.27, -0.01]]) { g.moveTo(x1, y1); g.lineTo(x2, y2); } g.stroke(); g.restore(); return; }
  g.fill(); g.restore();
}
const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
function pad(i, lit) {
  const L = LANES[i], x = CX + L.x * U, y = CY + L.y * U, r = R * U;
  circ(x, y, r); g.fillStyle = 'rgba(16,34,74,.55)'; g.fill(); g.lineWidth = U * 0.045; g.strokeStyle = L.c; g.globalAlpha = lit ? 1 : 0.6; g.stroke();
  if (lit) { g.globalAlpha = 0.3; g.fillStyle = L.c; g.fill(); } g.globalAlpha = 0.65; icon(L.foot, x, y, U * 0.8, i % 2 === 0, '#fff'); g.globalAlpha = 1;
}
function drawLimbs() {
  limbs.forEach((l, j) => { if (l.v < 0.35 || (menu && j > 1)) return; const x = CX + l.x * U, y = CY + l.y * U; circ(x, y, U * 0.13); g.fillStyle = j < 2 ? '#fff' : YEL; g.globalAlpha = 0.9; g.fill(); circ(x, y, U * 0.2); g.lineWidth = U * 0.03; g.strokeStyle = '#fff'; g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1; });
}
// 공이 화면 옆 끝에서 길을 따라 미끄러져 와서, 박자에 딱 맞춰 동그라미 한가운데에 들어온다
function drawTracks() {
  LANES.forEach((L, i) => {
    if (sit && L.foot) return; const x = CX + L.x * U + (i % 2 ? 0.8 : -0.8) * R * U, y = CY + L.y * U, e = i % 2 ? W : 0, h = R * U * 0.62;
    g.globalAlpha = 0.2; g.fillStyle = L.c; g.fillRect(Math.min(x, e), y - h, Math.abs(e - x), h * 2); g.globalAlpha = 1;
  });
}
function drawNotes(s) {
  const lead = LEADS[level], br = R * U * 0.78;
  const show = notes.filter(n => !n.done && n.t - s < lead && n.t - s > -0.4).reverse();
  const at = n => { const L = LANES[n.lane], x = CX + L.x * U, e = n.lane % 2 ? W + br : -br; return [x + (e - x) * (n.t - s) / lead, CY + L.y * U]; };
  for (const n of show) if (n.pair && n.lane === n.pair[0]) { const o = show.find(m => m.t === n.t && m.lane === n.pair[1]); if (!o) continue; const [x1, y1] = at(n), [x2, y2] = at(o); g.globalAlpha = 0.45; g.lineWidth = U * 0.05; g.strokeStyle = '#fff'; g.setLineDash([U * 0.12, U * 0.12]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  for (const n of show) {
    const L = LANES[n.lane], [x, y] = at(n), dir = n.lane % 2 ? 1 : -1, d = Math.abs(n.t - s), X = CX + L.x * U;
    if (d < GOOD) { circ(X, y, R * U * 1.12); g.lineWidth = U * 0.09; g.strokeStyle = '#fff'; g.stroke(); } // 지금 치면 된다는 표시
    g.globalAlpha = s > n.t ? clamp(1 - (s - n.t) / 0.4, 0, 1) : 1;
    g.lineWidth = U * 0.05; g.strokeStyle = L.c; g.lineCap = 'round'; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x + dir * br * 1.15, y + k * br); g.lineTo(x + dir * br * (k ? 1.5 : 1.8), y + k * br); g.stroke(); }
    circ(x, y, br); g.fillStyle = L.c; g.fill(); g.lineWidth = U * 0.045; g.strokeStyle = '#fff'; g.stroke(); icon(L.foot, x, y, br * 2, n.lane % 2 === 0, '#10224a'); g.globalAlpha = 1;
  }
}
function drawFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { fx.splice(i, 1); continue; }
    if (f.dot) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += U * 5 * dt; g.globalAlpha = 1 - k * k; circ(f.x, f.y, f.r); g.fillStyle = f.dot; g.fill(); }
    else { const e = 1 - (1 - k) ** 3; g.globalAlpha = 1 - k; circ(f.x, f.y, R * U * (1 + e * 0.8)); g.lineWidth = U * 0.12 * (1 - k); g.strokeStyle = f.ring; g.stroke(); g.globalAlpha = Math.min(1, (1 - k) * 2.5); if (f.text) text(f.text, f.x, f.y - U * 0.25 * e, U * 0.36 * Math.min(1, 0.5 + k * 5)); }
    g.globalAlpha = 1;
  }
}
function star(x, y, r, col) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * 0.2; g.strokeStyle = g.fillStyle = col; g.fill(); g.stroke(); }
function drawMenu() {
  for (const m of menu) {
    const L = LANES[m.lane], x = CX + L.x * U, y = CY + L.y * U, r = R * U, out = L.x < 0 ? -1 : 1;
    circ(x, y, r); g.fillStyle = 'rgba(16,34,74,.7)'; g.fill(); g.lineWidth = U * 0.06; g.strokeStyle = m.color; g.stroke();
    if (m.hold > 0) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, m.hold)); g.closePath(); g.fillStyle = m.color; g.globalAlpha = 0.8; g.fill(); g.globalAlpha = 1; }
    icon(false, x, y, U * (sit ? 1.1 : 0.85), out < 0, '#fff');
    if (sit) text(m.text, x, y + r * 1.55, U * 0.42, m.color, 'center', W * 0.3); else text(m.text, x + out * r * 1.3, y, U * 0.42, m.color, out < 0 ? 'right' : 'left', W / 2 - Math.abs(L.x) * U - r * 1.5);
  }
}
let lastF = performance.now(), standOk = 0;
function frame(now) {
  requestAnimationFrame(frame); tick(now);
}
function tick(now) {
  const dt = Math.min(0.1, (now - lastF) / 1000); lastF = now; if (state === 'home') return;
  if (body.on && performance.now() - body.seen > 1200) { body.on = body.full = false; limbs = []; prev = null; inside.forEach(i => i.in = false); }
  drawCamera(); const top = H * 0.075;
  if (state === 'stand') {
    standOk = body.full ? standOk + dt : 0; const near = !body.on && performance.now() - body.any < 800; text(near ? '너무 가까워요! 뒤로 가 주세요' : !body.on ? '카메라 앞에 서 주세요' : !body.full ? '머리부터 발까지 보이게 뒤로 가세요' : '좋아요! 그대로 있어요', CX, top, H * 0.085, body.full ? YEL : '#fff');
    if (!body.full) text('앉아서 손만 하려면 여기를 누르세요', CX, H * 0.95, H * 0.06, YEL);
    LANES.forEach((_, i) => pad(i, false)); drawLimbs(); if (standOk > 1.5) { standOk = 0; ready(); }
  } else if (state === 'song' || state === 'level') {
    updateMenu(dt); if (menu) { text(state === 'song' ? '손을 대고 노래를 골라요' : song.name, CX, top, H * 0.085, YEL); drawMenu(); drawLimbs(); }
  } else if (state === 'wait') text(loading, CX, H / 2, H * 0.08);
  else if (state === 'calib') {
    updateCalib(); if (state === 'calib') {
      text(calib.done === 'ok' ? '다 맞췄어요!' : calib.done ? '다시 한 번 해 봐요' : '"딱" 소리에 맞춰 옆을 쳐요', CX, top, H * 0.09, YEL);
      const s = songAt(now) - C0, i = Math.floor(s / CP), ph = s - i * CP; [2, 3].forEach(l => pad(l, !calib.done && s > 0 && i < CN && ph < 0.15)); drawLimbs();
      if (!calib.done) { for (let k = 0; k < CN - 3; k++) { circ(CX + (k - (CN - 4) / 2) * H * 0.05, H * 0.93, H * 0.016); g.fillStyle = calib.hits.length > k ? YEL : 'rgba(255,255,255,.35)'; g.fill(); } }
    }
  } else if (state === 'play') {
    updatePlay(); if (state === 'play') {
      const s = songAt(performance.now()); drawTracks(); LANES.forEach((L, i) => { if (!sit || !L.foot) pad(i, inside[i].in); }); drawNotes(s); drawLimbs(); drawFx(dt);
      text(String(play.score), W * 0.02, H * 0.06, H * 0.075, '#fff', 'left', W * 0.25);
      if (s < LEAD_IN) text('공이 동그라미에 들어오면 쳐요!', CX, H * 0.94, H * 0.07);
      if (play.combo >= 3) text(`${play.combo} 연속`, CX, H * 0.06, H * 0.085, YEL, 'center', W * 0.3);
      g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(0, H - H * 0.014, W, H * 0.014); g.fillStyle = song.color; g.fillRect(0, H - H * 0.014, W * clamp(s / song.len, 0, 1), H * 0.014);
      const c = Math.ceil((LEAD_IN - s) / song.beat); if (c >= 1 && c <= 4) text(String(5 - c), CX, H * 0.42, H * 0.3, YEL);
      if (!body.on) text('몸이 안 보여요', CX, H * 0.5, H * 0.1);
      text('그만', W * 0.98, H * 0.06, H * 0.055, '#fff', 'right');
    }
  } else if (state === 'result') {
    updateMenu(dt); if (menu) {
      text(['', '잘 시작했어요!', '잘하고 있어요!', '멋져요!', '대단해요!', '완벽해요!'][res.stars], CX, top, H * 0.1, YEL);
      const t = (now - stateT) / 1000; for (let i = 0; i < 5; i++) { const k = i < res.stars ? clamp((t - 0.25 - i * 0.22) * 5, 0, 1) : 0, x = CX + (i - 2) * H * 0.145, y = H * 0.205; star(x, y, H * 0.052, 'rgba(120,140,190,.6)'); if (k) star(x, y, H * 0.058 * (1 + 0.35 * Math.sin(k * Math.PI)), YEL); }
      text(`${res.score}점`, CX, H * 0.84, H * 0.11); text(`${res.record ? '새 기록!  ' : ''}최고 ${res.n.perfect}  좋아 ${res.n.good}  아슬아슬 ${res.n.ok}  놓침 ${res.n.miss}`, CX, H * 0.94, H * 0.05, res.record ? YEL : '#fff');
      drawMenu(); drawLimbs();
    }
  }
  $('bar').hidden = state !== 'song';
  if (H > W) text('휴대폰을 가로로 돌려 주세요', CX, H * 0.2, W * 0.07, YEL);
}
requestAnimationFrame(frame);

// 손가락으로 눌러도 된다
cv.addEventListener('pointerdown', e => {
  const x = e.clientX / innerWidth * W, y = e.clientY / innerHeight * H;
  if (state === 'stand' && y > H * 0.88) { setSit(true); ready(); return; }
  if (state === 'play' && x > W * 0.85 && y < H * 0.12) { stopBuf(); go('song'); return; }
  if (menu) for (const m of menu) { const L = LANES[m.lane], px = CX + L.x * U, out = L.x < 0 ? -1 : 1; if (sit ? Math.hypot(x - px, (y - CY - L.y * U) * 0.7) < R * U * 1.3 : Math.abs(y - CY - L.y * U) < R * U && (x - px) * out > -R * U) { m.f(true); return; } }
});
$('cal').addEventListener('click', () => { if (state === 'song') go('calib'); });
$('add').addEventListener('click', () => $('file').click());
$('file').addEventListener('change', async () => {
  const f = $('file').files[0]; $('file').value = ''; if (!f) return;
  if (!$('list').hidden) { // 첫 목록에서 넣었을 때
    if (busy) return; busy = true; drawList(); say('박자를 찾고 있어요');
    try { my = await mine.makeSong(f, ac); mine.save(f).catch(() => {}); say(`${my.name} 넣었어요. 눌러서 시작해요.`); }
    catch (e) { console.error(e); say(e.name === 'TooShort' ? '15초보다 긴 음악을 넣어 주세요' : '이 파일은 읽지 못했어요. mp3 파일을 넣어 주세요'); }
    busy = false; drawList(); return;
  }
  stopBuf(); loading = '박자를 찾고 있어요'; go('wait'); $('bar').hidden = true;
  try { my = song = await mine.makeSong(f, ac); mine.save(f).catch(() => {}); go('level'); }
  catch (e) { console.error(e); loading = e.name === 'TooShort' ? '15초보다 긴 음악을 넣어 주세요' : '이 파일은 읽지 못했어요. mp3 파일을 넣어 주세요'; setTimeout(() => { if (state === 'wait') go('song'); }, 2600); }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play' || state === 'calib') { stopBuf(); go('song'); } } else { ac?.resume(); wake(); } });
async function wake() { try { await navigator.wakeLock?.request('screen'); } catch {} }

function setSit(v) { sit = v; layout(); body.on = body.full = false; limbs = []; prev = null; view = null; inside.forEach(i => { i.in = false; i.s = i.out = -9; }); }
// ── 첫 화면: 누르면 음악 목록, 노래를 누르면 카메라를 켜고 바로 시작 ──
let queued = false, busy = false; // queued: 목록에서 고른 노래가 기다리는 중
const say = t => { $('msg').textContent = t; };
const mode = { body: store.get('mode') || 'sit', level: store.get('level') || 'easy' };
function drawList() {
  $('songs').replaceChildren(...SONGS.concat(fam || (famWait ? { wait: true } : []), my || { add: true }).map(o => {
    const b = document.createElement('button'), n = document.createElement('b'); b.style.setProperty('--c', o === fam ? '#c59bff' : o.color || '#7be08a'); n.textContent = o.add ? '내 음악 넣기' : o.wait ? '노래 가져오는 중' : o.name; b.append(n); b.disabled = busy || !!o.wait;
    b.addEventListener('click', () => o.add ? $('file').click() : begin(o)); return b;
  }));
  $('more').hidden = !my; $('more').disabled = busy;
  for (const b of document.querySelectorAll('[data-k]')) { b.setAttribute('aria-pressed', mode[b.dataset.k] === b.dataset.v); b.disabled = busy; }
}
for (const b of document.querySelectorAll('[data-k]')) b.addEventListener('click', () => { mode[b.dataset.k] = b.dataset.v; store.set(b.dataset.k === 'body' ? 'mode' : 'level', b.dataset.v); drawList(); });
$('more').addEventListener('click', () => $('file').click());
let open = false;
mine.unlock().then(ok => { open = ok; if (!ok) { $('start').hidden = true; $('intro').textContent = '가족만 쓰는 게임이에요. 받은 가족 링크로 열어 주세요.'; } });
$('home').addEventListener('click', () => {
  if (!open) return;
  ac ||= new AudioContext({ latencyHint: 'interactive' }); if (!gain) { gain = ac.createGain(); gain.connect(ac.destination); } ac.resume();
  $('home').hidden = true; $('list').hidden = false; drawList(); $('songs').firstChild.focus({ preventScroll: true });
  const show = () => { if (!$('list').hidden) drawList(); else if (state === 'song') go('song'); };
  mine.load().then(f => f && mine.makeSong(f, ac)).then(m => { if (m && !my) { my = m; show(); } }).catch(() => {});
  famWait = true; mine.builtin().then(f => f && mine.makeSong(f, ac)).then(m => { if (m) { m.id = 'fam_' + m.name; fam = m; } }).catch(e => { console.error(e); say('가족 노래를 가져오지 못했어요. 인터넷을 확인하고 다시 열어 주세요.'); }).finally(() => { famWait = false; show(); });
  drawList();
});
async function begin(o) {
  if (busy) return; busy = true; song = o; level = mode.level; setSit(mode.body === 'sit'); drawList(); ac.resume(); preview(o);
  try {
    if (SIM === null) {
      const full = (async () => { try { await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); } catch {} })();
      await Promise.race([full, new Promise(r => setTimeout(r, 1000))]); // 답이 없는 브라우저에서도 멈추지 않게
      say('카메라를 켜고 있어요'); await openCamera(video);
      say('거의 다 됐어요. 처음에는 조금 걸려요.'); const lm = await loadPose(); track(video, lm, onPose);
    }
    wake(); await document.fonts.load('40px Jua', '가').catch(() => {}); $('list').hidden = true; resize();
    if (sit) startSong(); else { queued = true; go('stand'); }
    SONGS.forEach(s => renderSong(s).catch(() => {}));
  } catch (e) {
    console.error(e); stopBuf(); video.srcObject?.getTracks().forEach(t => t.stop());
    say({ NotAllowedError: '카메라가 막혀 있어요. 주소창 왼쪽 단추에서 카메라를 허용해 주세요.', NotFoundError: '카메라를 찾지 못했어요.', NotReadableError: '다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 눌러 주세요.', Insecure: '이 주소에서는 카메라를 쓸 수 없어요. https 주소로 열어 주세요.' }[e.name] || '몸 인식을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
  }
  busy = false; if (!$('list').hidden) drawList();
}
const ready = () => { if (queued) { queued = false; startSong(); } else go('song'); }; // 서서 하기: 온몸이 보이면 고른 노래를 시작

// 시험용 가짜 몸: 소리를 SIM초 늦게 듣고 움직인다
if (SIM !== null) {
  setInterval(() => { const n = performance.now(); if (n - lastF > 60) tick(n); }, 33); // 창이 가려져 있어도 시험이 돌게
  const REST = [[-0.45, 0.1], [0.45, 0.1], [-0.25, 1.62], [0.25, 1.62]], pos = REST.map(r => [...r]); window.simPick = null; window.simSkip = 0;
  setInterval(() => {
    const p = performance.now(), tgt = REST.map(r => [...r]);
    const swing = (lane, d) => { const j = LANES[lane].foot ? lane - 2 : lane % 2, k = d > -0.24 && d < 0.2 ? (d < 0.05 ? clamp((d + 0.24) / 0.24, 0, 1) : 1 - clamp((d - 0.05) / 0.15, 0, 1)) : 0; if (k) for (const a of [0, 1]) tgt[j][a] = REST[j][a] + ([LANES[lane].x, LANES[lane].y][a] - REST[j][a]) * k * 1.0; };
    if (state === 'play') { const s = songAt(p) - SIM; notes.forEach((n, i) => { if (Math.abs(s - n.t) < 0.3 && !(window.simSkip && i % window.simSkip === 0)) swing(n.lane, s - n.t - 0.08); }); }
    else if (state === 'calib') { const s = songAt(p) - SIM - C0, i = Math.round(s / CP); if (i >= 0) swing(2 + i % 2, s - i * CP - 0.08); }
    else if (menu && window.simPick !== null) tgt[window.simPick % 2] = [LANES[window.simPick].x, LANES[window.simPick].y];
    tgt.forEach((q, j) => { pos[j] = q; });
    const lm = Array.from({ length: 33 }, () => ({ x: 0.89, y: 0.3, v: 1 })), put = (i, x, y) => { lm[i] = sit ? { x: body.x + x * body.T, y: body.y + y * body.T, v: 1 } : { x: 0.89 + x * 0.2, y: 0.53 + y * 0.2, v: 1 }; };
    put(0, 0, -1.6); put(11, -0.35, -1); put(12, 0.35, -1); put(23, -0.2, 0); put(24, 0.2, 0);
    pos.forEach((q, j) => (j < 2 ? [15 + j, 17 + j, 19 + j] : [25 + j, 29 + j]).forEach(i => put(i, q[0], q[1]))); onPose(lm, p, 16 / 9);
  }, 33);
}
window.beat = { mine, get ac() { return ac; }, get song() { return song; }, get state() { return state; }, get play() { return play; }, get res() { return res; }, get offset() { return offset; }, get body() { return body; }, get limbs() { return limbs; }, get calib() { return calib; }, get notes() { return notes; }, get playing() { return !!src; }, get heard() { return heard?.id; }, go, onPose, SONGS, chart, renderSong };
