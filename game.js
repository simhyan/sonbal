import { LEAD_IN, chart } from './song.js?v=130';
import { longSide, onQuality, mountBar } from './gq.js?v=141';
import * as mine from './mymusic.js?v=130';
import { makeTennis, Z, WIDE } from './tennis.js?v=130';
import { makeLuge, HW } from './luge.js?v=130';
import { makeGlide } from './glide.js?v=130';
import { makeRideSound } from './ridesound.js?v=145';
import { makeSkate, HW as BW } from './skate.js?v=130';
import { makeSwing } from './swing.js?v=140';
import { makeRun } from './run.js?v=145';
import { makeGugu } from './gugu.js?v=143';
import { loadPose, openCamera, track, setCount } from './pose.js?v=130';
import { MORE } from './maps/list.js?v=130';

const $ = id => document.getElementById(id), cv = $('cv'), g = cv.getContext('2d'), video = $('cam');
const Q = new URLSearchParams(location.search), SIM = Q.has('sim') ? +Q.get('sim') || 0 : null; // ?sim=0.2 : 카메라 없이 가짜 몸으로 시험
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), TAU = Math.PI * 2;

// 표적 자리: 골반 가운데가 0, 몸통 길이가 1
const RED = '#ff453a', BLUE = '#2997ff', YEL = '#ffd60a', ACC = '#2997ff'; let R = 0.4, sit = false; // sit: 앉아서 손만
const LANES = [
  { x: -0.92, y: -1.72, c: RED }, { x: 0.92, y: -1.72, c: RED }, { x: -1.28, y: -0.85, c: BLUE }, { x: 1.28, y: -0.85, c: BLUE },
  { x: -1.0, y: 1.32, c: YEL, foot: true }, { x: 1.0, y: 1.32, c: YEL, foot: true },
];
const STAND = LANES.map(l => [l.x, l.y]), SIT = [[-1.6, -1.3], [1.6, -1.3], [-1.85, 0.75], [1.85, 0.75], [-9, 9], [9, 9]];
function layout() { // 앉아서 할 때는 몸 크기와 상관없이 화면의 정해진 자리를 친다
  R = sit ? 0.55 : 0.4; const k = sit ? Math.min(1, (PS[0].w / 2 / U - 0.65) / 1.85) : 1;
  (sit ? SIT : STAND).forEach(([x, y], i) => { LANES[i].x = x * k; LANES[i].y = y; });
}
let state = 'home', motion = false; // 동작 방식: 공 대신 그림을 보고 손 위로(빨강)·손 옆으로(파랑)·발 옆으로(노랑)
let bubble = false; // 방울 놀이: 위에서 떨어지는 방울을 몸 아무 데로나 터뜨린다
let board = false; // 스케이트보드. 썰매차처럼 luge도 함께 켜고, 손 대신 몸을 본다
let jog = false; // 달리기. 스케이트보드처럼 몸을 보므로 board도 함께 켠다
let swing = false; // 줄타기. 이것도 luge를 함께 켠다
let glide = false; // 패러글라이딩. 손 잡고 출발하는 방식이 썰매차와 같아서 luge도 함께 켠다
let tennis = false, foot = false, luge = false; // tennis: 입체 화면으로 하는 시합 모두. foot: 족구, luge: 썰매차
 const rallying = () => tennis && state === 'play';
const popping = () => bubble && state === 'play';
let wipe = false; // 쓱싹쓱싹: 김 서린 창문을 손발로 문질러 닦는다. 둘이면 누가 먼저 다 닦나 겨룬다
const wiping = () => wipe && state === 'play';
let gugu = false; // 구구단: 블록 줄을 쌓아 네모를 만들고, 모두 몇 개인지 손으로 고른다
const guguing = () => gugu && state === 'play';
const wide = () => popping() && !duo() && !sit; // 혼자 서서 방울: 화면이 따라가지 않아 방 끝에서 끝까지 걸어 다닌다
let PERFECT = 0.13, GOOD = 0.23, OK = 0.34; const LEADS = { easy: 2.6, normal: 2.2, hard: 1.8 }; // 공이 화면 끝에서 표적까지 오는 시간(초)
const LEVELS = [['easy', '쉬움'], ['normal', '보통'], ['hard', '어려움']];

// 사람마다 따로 갖는 것. 둘이 할 때는 화면을 반씩 나눠 쓴다. P는 지금 다루는 사람
const player = i => ({ i, x0: 0, w: 0, cx: 0, body: newBody(), lastX: 0, limbs: [], prev: null, view: null, inside: LANES.map(() => ({ in: false, s: -9, out: -9 })), notes: [], play: null, res: null });
const newBody = () => ({ on: false, full: false, x: 0, y: 0, T: 0.2, seen: -9999, any: -9999, aspect: 16 / 9 });
let PS = [player(0)], P = PS[0];
const each = f => { for (const p of PS) { P = p; f(p); } P = PS[0]; };
const duo = () => PS.length > 1;
let W = 0, H = 0, U = 0, CY = 0, ZM = 1, HWZ = 1; // ZM: 고른 카메라 배율, HWZ: 그 가운데 기기가 넓게 찍어 준 몫
const moving = () => motion && state === 'play';
function frameBody() { // 동작 방식은 아래쪽에 그림 띠가 있어서 몸을 조금 작게, 위로
  U = Math.min(H * (moving() ? 0.15 : guguing() ? 0.17 : popping() ? 0.18 : 0.205), PS[0].w * 0.26) * ZM; CY = H * (moving() ? 0.41 : guguing() ? 0.62 : popping() ? 0.57 : state === 'result' && !sit ? 0.715 : 0.545); layout();
}
let DROP = 1, slowT = 0, slowN = 0; // 4K가 버거운 기기에서 낮추는 몫
let CAP = 1600; // 화면 긴 쪽 점 수. 뒤 카메라가 1080으로 들어오면 그만큼 선명하게 1920
function resize() {
  const d = Math.max(.4, longSide() / Math.max(innerWidth, innerHeight)) * DROP; // 고른 화질만큼 그린다(긴 쪽 854 · 1280 · 1920 · 2560 · 3840점). 느리면 스스로 낮춘다(입체 놀이는 입체 화면이 따로 낮춤)
  W = cv.width = Math.round(innerWidth * d); H = cv.height = Math.round(innerHeight * d);
  PS.forEach((p, i) => { p.w = W / PS.length; p.x0 = i * p.w; p.cx = p.x0 + p.w / 2; });
  frameBody();
}
addEventListener('resize', resize); resize(); onQuality(() => { DROP = 1; resize(); }); mountBar(document.getElementById('gqBar'));

// ── 소리와 시간 ──
let ac, gain, src = null, startAt = 0;
const store = { get: k => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
const measured = () => store.get('beatOffset') !== null;
let base = measured() ? +store.get('beatOffset') : 0.1, offset = base; // 소리·화면·카메라가 늦는 만큼(초)
function acAt(perf) {
  const now = performance.now(); let base = ac.currentTime;
  const o = ac.getOutputTimestamp?.();
  if (o && o.performanceTime > 0) { const e = o.contextTime + (now - o.performanceTime) / 1000; if (Math.abs(e - base) < 0.5) base = e; }
  return base + (perf - now) / 1000;
}
const songAt = perf => acAt(perf) - startAt;
let heard = null, my = null, fam = [], famWait = false, page = 0; // my: 내가 넣은 음악, fam: 담아 둔 가족 노래들
const all = () => [...fam, ...(my ? [my] : [])];
// 랜덤으로 계속: 모든 노래가 한 번씩 나올 때까지 같은 노래는 다시 고르지 않는다. 결과를 잠깐 보여 주고 저절로 다음 곡
let shuffle = false, bag = [], upNext = null, waitT = 0;
function draw1() {
  bag = bag.filter(o => all().includes(o)); if (!bag.length) { bag = all(); for (let i = bag.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [bag[i], bag[j]] = [bag[j], bag[i]]; } if (bag.length > 1 && bag[bag.length - 1] === song) bag.reverse(); }
  return bag.pop();
}
function updateNext(dt) {
  if (!upNext || !PS.some(p => p.body.on)) return; waitT -= dt; // 아무도 안 보이면 기다린다
  if (waitT <= 0) { song = upNext; upNext = null; startSong(); }
}
const sound = o => o.fam ? mine.fetchSong(o, ac) : o.buffer;
async function preview(o) { // 고르는 동안 노래를 들려준다
  if (heard === o && src) return; heard = o;
  try { const b = await sound(o); if (heard !== o || !['home', 'stand', 'song', 'level'].includes(state)) return; playBuf(b, true, o); heard = o; } catch (e) { console.error(e); }
}
function playBuf(buf, loop, o, end = 0, quiet = false) { // quiet: 구구단처럼 문제에 집중할 때 작게, 끝날 때까지 되풀이 // end: 노래보다 먼저 끝낼 때, 그때 맞춰 조용해진다
  stopBuf(); src = ac.createBufferSource(); src.buffer = buf; const a = ac.createGain(); a.gain.value = loop ? 0.55 : 1; src.connect(a).connect(gain);
  if (loop) { src.loop = true; src.start(0, Math.min(40, buf.duration * 0.3)); return; }
  startAt = ac.currentTime + 0.15; src.start(startAt + (o?.pre || 0)); if (quiet) { a.gain.value = 0.28; src.loop = true; return; }
  if (end || o?.cut) { const t = end ? startAt + end : startAt + o.pre + o.cut; a.gain.setValueAtTime(1, t - 3); a.gain.linearRampToValueAtTime(0, t); }
}
function stopBuf() { heard = null; if (src) { try { src.stop(); } catch {} src = null; } }
function ding(f, v = 0.12, when = 0) {
  if (!ac) return; const t = ac.currentTime + when, o = ac.createOscillator(), a = ac.createGain(); o.type = 'triangle'; o.frequency.value = f;
  a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.18); o.connect(a).connect(gain); o.start(t); o.stop(t + 0.2);
}

// ── 몸 ──
// 두 사람을 왼쪽·오른쪽 자리에 나눠 준다. 한 사람만 보이면 방금 있던 곳에서 가까운 자리
const midX = p => (p[11].x + p[12].x) / 2;
function onPose(list, cap, aspect) {
  const a = aspect || PS[0].body.aspect, now = performance.now(), got = PS.map(() => null); list = list || [];
  if (!duo()) got[0] = list[0] || null;
  else {
    if (list.length > 1) { const [p, q] = list, T = Math.hypot(midX(p) - (p[23].x + p[24].x) / 2, (p[11].y + p[12].y - p[23].y - p[24].y) / 2); if (Math.hypot(midX(p) - midX(q), (p[11].y + p[12].y - q[11].y - q[12].y) / 2) < T * 0.4) list = [p]; } // 한 사람을 두 번 찾은 때
    if (list.length > 1) [got[0], got[1]] = [...list].sort((p, q) => midX(p) - midX(q));
    else if (list.length) { const x = midX(list[0]), far = PS.map((p, i) => Math.abs(x - (now - p.body.any < 1500 ? p.lastX : a * (0.25 + i * 0.5)))); got[far[0] <= far[1] ? 0 : 1] = list[0]; }
  }
  each(p => { const q = got[p.i]; if (q) p.lastX = midX(q); onBody(q, cap, a); });
}
function onBody(p, cap, aspect) {
  P.body.aspect = aspect; const now = performance.now(); if (p) P.body.any = now; // 일부라도 사람이 보인 때
  if (sit) return sitPose(p, cap, now);
  if (!p || p[11].v < 0.4 || p[12].v < 0.4 || p[23].v < 0.3 || p[24].v < 0.3) { if (now - P.body.seen > 400) { P.body.on = P.body.full = false; P.limbs = []; P.prev = null; P.inside.forEach(i => i.in = false); } return; }
  const mid = (a, b, k = 0.5) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
  const hip = mid(p[23], p[24]), sh = mid(p[11], p[12]), T = Math.hypot(hip.x - sh.x, hip.y - sh.y); if (T < 0.04) return;
  const dt = P.body.on ? Math.min(0.2, (now - P.body.seen) / 1000) : 9, k = 1 - Math.exp(-dt / (popping() ? 5 : 0.6)), // 방울 놀이에서는 걸어가면 화면에서도 옮겨 가게 천천히 따라간다
     kT = 1 - Math.exp(-dt / 1.4);
  if (wide()) sitAt(); else { P.body.x += (hip.x - P.body.x) * k; P.body.y += (hip.y - P.body.y) * k; P.body.T += (T - P.body.T) * kT; } P.body.on = true; P.body.seen = now;
  const feet = Math.min(p[27].v, p[28].v); P.body.full = feet > 0.5 && p[0].y > 0.01 && Math.max(p[27].y, p[28].y) < 0.99;
  const rel = (q, v) => ({ x: (q.x - P.body.x) / P.body.T, y: (q.y - P.body.y) / P.body.T, v });
  P.limbs = [
    rel(mid(p[15], mid(p[19], p[17]), 0.8), p[15].v), rel(mid(p[16], mid(p[20], p[18]), 0.8), p[16].v),
    rel(mid(p[27], p[31], 0.5), p[27].v), rel(mid(p[28], p[32], 0.5), p[28].v),
  ];
  rallying() ? DEEP().pose(P.i, p, cap, sit, songAt(cap) - offset) : guguing() ? guguPose(cap) : popping() ? pops(p, cap) : wiping() ? wipes(cap) : moving() ? moves(p, cap) : hits(cap); P.prev = { l: P.limbs, cap };
}
function sitAt() { const a = P.body.aspect, s = Math.max(H, W / a) * ZM / HWZ; P.body.T = U / s; P.body.x = (P.cx - (W - s * a) / 2) / s; P.body.y = (CY - (H - s) / 2) / s; } // 앉아서: 화면의 정해진 자리
const seenAt = (q, a) => q.v >= 0.5 && q.y > 0.01 && q.y < 0.985 && q.x > 0.01 && q.x < a - 0.01; // 손이 화면 안에 또렷이 보이는지
function sitPose(p, cap, now) {
  if (p && board) { const a = P.body.aspect, ok = [0, 11, 12].every(i => seenAt(p[i], a)); P.grip = { t: now, l: p[11], r: p[12], n: p[0], ok: [ok, ok], both: ok }; if (state === 'grip') RG().pose(P.i, p); }
  else if (p && luge) { const a = P.body.aspect, w = Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y) || 0.1, l = seenAt(p[15], a), r = seenAt(p[16], a), dx = p[16].x - p[15].x, dy = p[16].y - p[15].y; P.grip = { t: now, l: p[15], r: p[16], ok: [l, r], both: l && r && dx > w * 0.5 && Math.abs(dy) < dx }; }
  if (!p) { if (now - P.body.seen > 600) { P.body.on = false; P.limbs = []; P.prev = null; P.inside.forEach(i => i.in = false); } return; }
  sitAt(); P.body.on = P.body.full = true; P.body.seen = now;
  const hand = (w, i, k) => ({ x: ((p[w].x + p[i].x + p[k].x) / 3 - P.body.x) / P.body.T, y: ((p[w].y + p[i].y + p[k].y) / 3 - P.body.y) / P.body.T, v: p[w].v }), no = { x: 0, y: 50, v: 0 };
  P.limbs = [hand(15, 19, 17), hand(16, 20, 18), no, no]; rallying() ? DEEP().pose(P.i, p, cap, sit, songAt(cap) - offset) : guguing() ? guguPose(cap) : popping() ? pops(p, cap) : wiping() ? wipes(cap) : moving() ? moves(p, cap) : hits(cap); P.prev = { l: P.limbs, cap };
}
// 동작 알아보기: 손이 닿은 점이 아니라 팔다리의 방향을 본다. 자리 0·1 팔 들기, 2·3 손 옆으로, 4·5 발 옆으로(짝수가 화면 왼쪽)
function moves(p, cap) {
  const mx = (p[11].x + p[12].x - p[23].x - p[24].x) / 2, my = (p[11].y + p[12].y - p[23].y - p[24].y) / 2, T = Math.hypot(mx, my), sw = Math.max(Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y), T * 0.5); if (sw < 0.02) return;
  P.bones = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28].reduce((o, i) => { o[i] = { x: (p[i].x - P.body.x) / P.body.T, y: (p[i].y - P.body.y) / P.body.T, v: p[i].v }; return o; }, {});
  const set = (i, on) => { const me = P.inside[i]; if (on && !me.in) { me.in = true; me.s = cap; } else if (!on && me.in) { me.in = false; me.out = cap; } };
  for (const k of [0, 1]) {
    const S = p[11 + k], w = p[15 + k], up = P.inside[k].in, side = P.inside[2 + k].in, dx = (w.x - S.x) * (k ? 1 : -1) / sw, dy = (w.y - S.y) / sw;
    if (w.v >= 0.25) { set(k, dy < (up ? -0.5 : -0.8)); set(2 + k, side ? dx > 0.65 && Math.abs(dy) < 0.85 : dx > 0.95 && Math.abs(dy) < 0.6); }
    // 발은 자기 쪽 골반에서 옆으로 얼마나 나갔는지 본다. 양발을 같이 벌리고 선 것은 동작이 아니다
    const out = q => (p[27 + q].x - p[23 + q].x) * (q ? 1 : -1) / T, f = out(k), o = out(1 - k), leg = P.inside[4 + k].in; if (!sit && p[27 + k].v >= 0.25 && p[28 - k].v >= 0.25) set(4 + k, f > (leg ? 0.36 : 0.55) && f - o > (leg ? 0.03 : 0.15));
  }
  if (!src) return; const s = songAt(cap) - offset; let best = null, be = 0, kind = null;
  for (const n of P.notes) {
    if (n.done || s < n.t - GOOD || s > n.t + OK + 0.25 || !n.lanes.every(l => P.inside[l].in)) continue;
    const e = Math.max(...n.lanes.map(l => songAt(P.inside[l].s) - offset)) - n.t, a = Math.abs(e);
    const got = a <= PERFECT ? 'perfect' : a <= GOOD ? 'good' : e > 0 && e <= OK ? 'ok' : e < 0 && e > -1.2 && s >= n.t ? 'good' : null; // 마지막은 미리 하고 버틴 것
    if (got && (!best || a < Math.abs(be))) { best = n; be = e; kind = got; }
  }
  if (best) judge(best, kind, Math.abs(be) <= OK ? be : null);
}
function hits(cap) {
  LANES.forEach((L, i) => {
    const me = P.inside[i], set = L.foot ? [2, 3] : [0, 1]; let any = false, when = null;
    for (const j of set) {
      const b = P.limbs[j]; if (b.v < 0.35) continue;
      const a = P.prev && cap - P.prev.cap < 250 && P.prev.l[j].v >= 0.35 ? P.prev.l[j] : b;
      const d = Math.hypot(b.x - L.x, b.y - L.y); if (d < (me.in ? R * 1.22 : R)) any = true;
      if (!me.in) { // 두 장면 사이를 지나가며 친 것도 찾는다
        const dx = b.x - a.x, dy = b.y - a.y, A = dx * dx + dy * dy, fx = a.x - L.x, fy = a.y - L.y;
        if (A < 1e-6) { if (d < R) when = cap; continue; }
        const Bq = 2 * (fx * dx + fy * dy), C = fx * fx + fy * fy - R * R, D = Bq * Bq - 4 * A * C;
        if (D >= 0) { const s = (-Bq - Math.sqrt(D)) / (2 * A); if (s >= 0 && s <= 1) when = P.prev.cap + (cap - P.prev.cap) * s; else if (C < 0) when = cap; }
      }
    }
    if (!me.in && when !== null) { me.s = when; strike(i, when); if (any) me.in = true; else me.out = cap; }
    else if (me.in && !any) { me.in = false; me.out = cap; }
  });
}

// ── 방울 ── 드물고 빠르고 작은 방울일수록 점수가 높다. 둘이 할 때는 똑같은 방울이 똑같이 떨어진다
const KINDS = [
  { pt: 10, c: '#37b6ff', r: 0.43, v: 1, p: 0.44 }, { pt: 20, c: '#5fdc7a', r: 0.41, v: 1.1, p: 0.28 },
  { pt: 30, c: '#ff6fae', r: 0.4, v: 1.2, p: 0.18 }, { pt: 50, c: '#ffd23e', r: 0.39, v: 1.4, p: 0.1 },
];
function makeBubbles() {
  const gap = { easy: 0.8, normal: 0.6, hard: 0.42 }[level], half = song.bpm ? 30 / song.bpm : song.beat / 2, step = Math.max(1, Math.round(gap / half)) * half, out = [];
  const solo = !duo() && !sit, far = solo ? Math.min(W, Math.max(H, W / PS[0].body.aspect) * ZM / HWZ * PS[0].body.aspect) / 2 / U - 0.6 : Math.min(sit ? 1.8 : 1.95, PS[0].w / 2 / (Math.min(H * 0.18, PS[0].w * 0.26)) - 0.4); let side = 1, last = 0;
  for (let t = LEAD_IN + (song.beats?.[0] || 0); t < endAt - 1.2; t += step) {
    let q = Math.random(), k = 0; while (k < 3 && q > KINDS[k].p) q -= KINDS[k++].p;
    side = Math.random() < (solo ? 0.8 : 0.7) ? -side : side; let x = solo ? side * far * (0.3 + Math.random() * 0.7) : Math.random() < 0.1 ? (Math.random() - 0.5) * 1.2 : side * (1.05 + Math.random() * (far - 1.05)); // 가만히 서 있으면 잘 안 닿는 자리에 많이
    if (Math.abs(x - last) < (solo ? far * 0.5 : 0.5)) x = -x; last = x; out.push({ t, k, x, ph: Math.random() * TAU });
  }
  return out;
}
function bubbleAt(n, s) { // 몸 기준 자리. 화면 맨 위에서 맨 아래까지 내려온다
  const K = KINDS[n.k], a = s - n.t; return { x: n.x + Math.sin(a * 1.8 + n.ph) * 0.1, y: -CY / U - K.r + a * (H / U + K.r * 2) / { easy: 5.5, normal: 4.6, hard: 3.6 }[level] * K.v, r: K.r };
}
function pops(p, cap) {
  const rel = (i, r) => ({ x: (p[i].x - P.body.x) / P.body.T, y: (p[i].y - P.body.y) / P.body.T, v: p[i].v, r });
  const now = [...P.limbs.map((l, j) => ({ ...l, r: j < 2 ? 0.17 : 0.18 })), rel(0, 0.26), rel(13, 0.1), rel(14, 0.1)]; if (!sit) now.push(rel(25, 0.13), rel(26, 0.13));
  const was = P.touch && cap - P.touch.cap < 250 ? P.touch.l : null; P.touch = { l: now, cap }; if (!src) return;
  const s = songAt(cap);
  for (const n of P.notes) {
    if (n.done || s < n.t) continue; const b = bubbleAt(n, s);
    if (now.some((q, i) => { // 두 장면 사이를 지나가며 친 것도 찾는다
      if (!(q.v >= 0.35)) return false; const a = was && was[i].v >= 0.35 ? was[i] : q, dx = q.x - a.x, dy = q.y - a.y, A = dx * dx + dy * dy, f = A > 1e-6 ? clamp(((b.x - a.x) * dx + (b.y - a.y) * dy) / A, 0, 1) : 1;
      return Math.hypot(a.x + dx * f - b.x, a.y + dy * f - b.y) < b.r + q.r;
    })) burst(n, b);
  }
}
function burst(n, b) {
  const K = KINDS[n.k], x = P.cx + b.x * U, y = CY + b.y * U; n.done = 'pop'; P.play.score += K.pt; P.play.got[n.k]++;
  fx.push({ t: 0, life: 0.8, x, y, text: `+${K.pt}`, ring: K.c, big: 1 + n.k * 0.25 });
  for (let i = 0; i < 8 + n.k * 5; i++) { const a = Math.random() * TAU, v = U * (1 + Math.random() * (2 + n.k * 0.5)); fx.push({ t: 0, life: 0.4 + Math.random() * 0.35, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dot: i % 3 ? K.c : '#fff', r: U * (0.04 + Math.random() * 0.06) }); }
  const t = ac.currentTime, o = ac.createOscillator(), v = ac.createGain(), f = [520, 660, 830, 1100][n.k]; // 뽁 소리
  o.frequency.setValueAtTime(f * 0.6, t); o.frequency.exponentialRampToValueAtTime(f * 1.7, t + 0.07); v.gain.setValueAtTime(0.16, t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.11); o.connect(v).connect(gain); o.start(t); o.stop(t + 0.12);
  if (n.k === 3) ding(1568, 0.1, 0.08);
}
function bubblePath(g, k, r) {
  g.beginPath();
  if (k === 0) g.arc(0, 0, r, 0, TAU); else if (k === 1) g.roundRect(-r * 0.88, -r * 0.88, r * 1.76, r * 1.76, r * 0.36);
  else if (k === 2) { g.moveTo(0, r * 0.95); g.bezierCurveTo(-r * 1.5, -r * 0.05, -r * 0.95, -r * 1.2, 0, -r * 0.5); g.bezierCurveTo(r * 0.95, -r * 1.2, r * 1.5, -r * 0.05, 0, r * 0.95); }
  else { for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.62 : r * 1.12; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } } g.closePath();
}
const SOAP = [];
function soap(k) { // 비눗방울 그림은 한 번만 그려 둔다
  return SOAP[k] ||= (() => {
    const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'), r = 96, K = KINDS[k]; g.translate(128, 130); g.lineJoin = 'round';
    bubblePath(g, k, r); const f = g.createRadialGradient(-30, -36, 8, 0, 0, r * 1.15); f.addColorStop(0, '#ffffffcc'); f.addColorStop(0.3, K.c + 'b0'); f.addColorStop(1, K.c + 'f2'); g.fillStyle = f; g.fill();
    g.lineWidth = 9; g.strokeStyle = '#fff'; g.stroke(); g.save(); bubblePath(g, k, r); g.clip(); g.globalAlpha = 0.85; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(-r * 0.42, -r * 0.5, r * 0.2, r * 0.11, -0.7, 0, TAU); g.fill(); g.restore();
    g.font = font(92); g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 12; g.strokeStyle = '#fff'; g.fillStyle = '#14161c'; g.strokeText(K.pt, 0, 8); g.fillText(K.pt, 0, 8); return c;
  })();
}
function drawBubbles(s) {
  for (const n of P.notes) {
    if (n.done || s < n.t) continue; const b = bubbleAt(n, s), z = b.r * U * 256 / 96, a = s * 2.4 + n.ph, w = 1 + Math.sin(a * 1.7) * 0.04;
    g.save(); g.translate(P.cx + b.x * U, CY + b.y * U); g.rotate(Math.sin(a) * 0.12); g.scale(w, 2 - w); g.drawImage(soap(n.k), -z / 2, -z / 2, z, z); g.restore();
  }
}

// ── 쓱싹쓱싹 ── 창문은 칸으로 나눈 김(1이면 뿌옇고 0이면 맑다). 손발을 문지르며 지나간 칸만 닦인다
const FX = 40, FY = 34, GOAL = 0.95, BRUSH = 0.34, STR = { easy: 0.17, normal: 0.13, hard: 0.1 }; // 한 번 문질러서는 다 안 닦이고 여러 번 지나가야 한다
function pane() { // 창문 자리(몸 기준). 손발이 닿는 곳만 덮는다
  const hx = Math.min(1.7, P.w / 2 / U - 0.15), top = Math.max(-2.35, -CY / U + 0.12), bot = Math.min(sit ? 0.6 : 0.9, (H - CY) / U - 0.12);
  return { x: -hx, y: top, w: hx * 2, h: bot - top };
}
const newFog = () => ({ a: new Float32Array(FX * FY).fill(1), clear: 0, mark: 0, squeak: 0, doneT: 0 });
const cellAt = (w, i) => [w.x + (i % FX + 0.5) / FX * w.w, w.y + ((i / FX | 0) + 0.5) / FY * w.h];
function fogCount(F) {
  let n = 0; for (let i = 0; i < F.a.length; i++) if (F.a[i] < 0.25) n++; F.clear = n / F.a.length; P.play.score = Math.min(100, Math.floor(F.clear / GOAL * 100));
}
const GU = makeGugu({ ding, text: (...a) => text(...a) });
function guguPose(cap) { if (songAt(cap) >= LEAD_IN) GU.pose(P.i, P.limbs, performance.now() / 1000); }
function wipes(cap) {
  const F = P.fog, was = P.prev && cap - P.prev.cap < 250 ? P.prev.l : null; if (!F || !src || songAt(cap) < LEAD_IN || PS.some(p => p.fog?.doneT)) return;
  const w = pane(), k = STR[level], before = P.play.score; let got = 0, at = null;
  P.limbs.forEach((b, j) => {
    const a = was?.[j]; if (!(b.v >= 0.35) || !a || !(a.v >= 0.35)) return;
    const dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy); if (len < 0.02 || len > 1.6) return; // 가만히 대고 있으면 안 닦이고, 잘못 본 큰 점프는 버린다
    const r = j < 2 ? BRUSH : BRUSH * 0.85, f = k * Math.min(1, len / 0.25), A = len * len;
    const i0 = clamp(Math.floor((Math.min(a.x, b.x) - r - w.x) / w.w * FX), 0, FX - 1), i1 = clamp(Math.ceil((Math.max(a.x, b.x) + r - w.x) / w.w * FX), 0, FX - 1);
    const j0 = clamp(Math.floor((Math.min(a.y, b.y) - r - w.y) / w.h * FY), 0, FY - 1), j1 = clamp(Math.ceil((Math.max(a.y, b.y) + r - w.y) / w.h * FY), 0, FY - 1);
    for (let y = j0; y <= j1; y++) for (let x = i0; x <= i1; x++) {
      const i = y * FX + x; if (F.a[i] <= 0) continue; const [cx, cy] = cellAt(w, i), t = clamp(((cx - a.x) * dx + (cy - a.y) * dy) / A, 0, 1), d = Math.hypot(a.x + dx * t - cx, a.y + dy * t - cy); if (d >= r) continue;
      const m = Math.min(F.a[i], f * (1 - (d / r) ** 2 * 0.6)); F.a[i] -= m; got += m; at = b;
    }
  });
  if (!got) return; fogCount(F);
  const now = performance.now(); if (got > 0.6 && now - F.squeak > 120) { F.squeak = now; squeak(Math.min(1, got / 6)); const x = P.cx + at.x * U, y = CY + at.y * U; for (let i = 0; i < 2; i++) fx.push({ t: 0, life: 0.5 + Math.random() * 0.3, x: x + (Math.random() - 0.5) * U * 0.5, y, vx: (Math.random() - 0.5) * U, vy: -U * Math.random(), dot: 'rgba(220,240,255,.9)', r: U * (0.025 + Math.random() * 0.03) }); }
  const step = Math.floor(P.play.score / 25); if (step > F.mark && P.play.score < 100) { F.mark = step; fx.push({ t: 0, life: 0.9, x: P.cx, y: CY + (w.y + w.h * 0.3) * U, text: `${step * 25}%`, ring: 'rgba(0,0,0,0)', big: 1.2 }); ding(660 + step * 220, 0.14); }
  if (P.play.score >= 100 && before < 100) { F.doneT = songAt(cap) - LEAD_IN; [784, 988, 1175, 1568].forEach((f, i) => ding(f, 0.18, i * 0.09)); }
}
function regrow(dt) { const F = P.fog; if (!F || F.doneT) return; for (let i = 0; i < F.a.length; i++) if (F.a[i] < 1) F.a[i] = Math.min(1, F.a[i] + 0.012 * dt); fogCount(F); } // 어려움: 닦은 곳에 김이 천천히 다시 서린다
function squeak(v) { // 유리를 문지르는 뽀득 소리와 쓱 소리
  const t = ac.currentTime, o = ac.createOscillator(), a = ac.createGain(), f = 1300 + Math.random() * 900; o.frequency.setValueAtTime(f, t); o.frequency.linearRampToValueAtTime(f * (1.25 + Math.random() * 0.3), t + 0.07);
  a.gain.setValueAtTime(0.0001, t); a.gain.exponentialRampToValueAtTime(0.035 + 0.04 * v, t + 0.015); a.gain.exponentialRampToValueAtTime(0.0001, t + 0.09); o.connect(a).connect(gain); o.start(t); o.stop(t + 0.1);
  const b = squeak.b ||= (() => { const b = ac.createBuffer(1, ac.sampleRate * 0.12, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(i / d.length * Math.PI); return b; })();
  const s = ac.createBufferSource(), bp = ac.createBiquadFilter(), sv = ac.createGain(); s.buffer = b; bp.type = 'bandpass'; bp.frequency.value = 2600 + Math.random() * 1500; bp.Q.value = 1.2; sv.gain.value = 0.08 + 0.1 * v; s.connect(bp).connect(sv).connect(gain); s.start(t);
}
let fogTex = null; const fogTmp = Object.assign(document.createElement('canvas'), { width: 320, height: 272 });
function fogTexture() { // 김 서린 유리: 얼룩덜룩한 흰 김, 작은 물방울, 흘러내린 물줄기
  if (fogTex) return fogTex; const c = Object.assign(document.createElement('canvas'), { width: 320, height: 272 }), q = c.getContext('2d');
  q.fillStyle = 'rgba(222,229,237,.9)'; q.fillRect(0, 0, 320, 272);
  for (let i = 0; i < 240; i++) { const x = Math.random() * 320, y = Math.random() * 272, r = 6 + Math.random() * 30, v = Math.random() < 0.5 ? '255,255,255' : '186,198,212', e = q.createRadialGradient(x, y, 0, x, y, r); e.addColorStop(0, `rgba(${v},.3)`); e.addColorStop(1, `rgba(${v},0)`); q.fillStyle = e; q.fillRect(x - r, y - r, r * 2, r * 2); }
  for (let i = 0; i < 520; i++) { q.fillStyle = `rgba(255,255,255,${0.35 + Math.random() * 0.45})`; q.beginPath(); q.arc(Math.random() * 320, Math.random() * 272, 0.5 + Math.random() * 1.7, 0, TAU); q.fill(); }
  q.globalCompositeOperation = 'destination-out'; q.lineCap = 'round';
  for (let i = 0; i < 6; i++) { let x = 10 + Math.random() * 300, y = Math.random() * 150; q.lineWidth = 1 + Math.random() * 1.6; q.strokeStyle = 'rgba(0,0,0,.28)'; q.beginPath(); q.moveTo(x, y); while (y < 272) { y += 6 + Math.random() * 10; x += (Math.random() - 0.5) * 3; q.lineTo(x, y); } q.stroke(); q.fillStyle = 'rgba(0,0,0,.35)'; q.beginPath(); q.arc(x, Math.min(y, 270), q.lineWidth * 1.3, 0, TAU); q.fill(); }
  q.globalCompositeOperation = 'source-over'; return fogTex = c;
}
function drawFog(now) {
  const F = P.fog; if (!F) return; const w = pane(), x = P.cx + w.x * U, y = CY + w.y * U, ww = w.w * U, hh = w.h * U, rr = U * 0.12;
  const m = F.mask ||= Object.assign(document.createElement('canvas'), { width: FX, height: FY }), mq = m.getContext('2d'), img = F.img ||= mq.createImageData(FX, FY);
  for (let i = 0; i < FX * FY; i++) { const o = i * 4; img.data[o] = img.data[o + 1] = img.data[o + 2] = 255; img.data[o + 3] = clamp((F.a[i] - 0.15) / 0.85, 0, 1) * 255; } mq.putImageData(img, 0, 0);
  const q = fogTmp.getContext('2d'); q.globalCompositeOperation = 'copy'; q.drawImage(fogTexture(), 0, 0); q.globalCompositeOperation = 'destination-in'; q.imageSmoothingEnabled = true; q.drawImage(m, 0, 0, 320, 272); q.globalCompositeOperation = 'source-over';
  g.save(); g.beginPath(); g.roundRect(x, y, ww, hh, rr); g.clip(); g.drawImage(fogTmp, x, y, ww, hh); g.restore();
  g.beginPath(); g.roundRect(x, y, ww, hh, rr); g.lineWidth = U * 0.075; g.strokeStyle = F.doneT ? YEL : 'rgba(255,255,255,.88)'; g.stroke();
  const bw = ww * 0.6, bh = U * 0.07, bx = P.cx - bw / 2, by = y + hh + U * 0.2; if (by + bh < H * 0.955) { g.fillStyle = 'rgba(255,255,255,.25)'; g.beginPath(); g.roundRect(bx, by, bw, bh, bh / 2); g.fill(); g.fillStyle = F.doneT ? YEL : '#7fd3ff'; g.beginPath(); g.roundRect(bx, by, Math.max(bh, bw * P.play.score / 100), bh, bh / 2); g.fill(); } // 얼마나 닦았나
  if (!F.doneT) P.limbs.forEach((l, j) => { if (!(l.v >= 0.35) || j > 1) return; circ(P.cx + l.x * U, CY + l.y * U, BRUSH * U); g.lineWidth = U * 0.03; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke(); }); // 닦이는 넓이
  if (F.doneT) text('다 닦았어요!', P.cx, CY + (w.y + w.h / 2) * U, H * 0.1 * (1 + 0.06 * Math.sin(now / 90)), YEL);
}

// ── 테니스 ── 놀이는 tennis.js에 있고, 여기서는 소리와 화면만 이어 준다
function thud(f, v, len, noise) { // 공 치는 소리
  const t = ac.currentTime, o = ac.createOscillator(), a = ac.createGain(); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.45, t + len); a.gain.setValueAtTime(v, t); a.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(a).connect(gain); o.start(t); o.stop(t + len);
  if (!noise) return; const b = ac.createBuffer(1, ac.sampleRate * 0.05, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / d.length * 6) * noise; const s = ac.createBufferSource(); s.buffer = b; s.connect(gain); s.start(t);
}
let court = null, courtWait = null; const C3 = $('gl'); // 입체 화면. 처음 테니스를 고를 때 받아 온다
const loadCourt = () => courtWait ||= import('./court3d.js?v=146').then(k => k.makeCourt(C3, { Z, WIDE })).then(c => { court = c; }).catch(e => { console.error('입체 화면 안 됨', e); courtWait = null; });
// 탈것 놀이 네 가지의 입체 화면. 맵마다 빛과 땅이 달라서, 맵을 바꾸면 화면을 새로 만든다
const MAPS = { // 놀이마다 고를 수 있는 맵: [이름표, 이름, 파일]. 파일이 없으면 처음부터 있던 맵
  gugu: [2, 3, 4, 5, 6, 7, 8, 9].map(d => [String(d), d + '단']),
  luge: [['sky', '하늘길'], ['forest', '숲길']], skate: [['sea', '산길']], glide: [['alps', '알프스']], swing: [['dusk', '노을 도시']],
};
for (const [play, id, name, file] of MORE) MAPS[play].push([id, name, file]);
const RND = { pick: {}, used: {} }, reroll = p => { const l = MAPS[p]; let q; do q = l[Math.random() * l.length | 0][0]; while (l.length > 1 && q === RND.pick[p]); RND.pick[p] = q; RND.used[p] = false; };
const roll = p => { if (mode.maps[p] !== 'rand') return; if (!RND.pick[p] || RND.used[p]) reroll(p); RND.used[p] = true; }; // 랜덤이면 판마다 다른 맵
const mapOf = p => { if (mode.maps[p] === 'rand' && !RND.pick[p]) reroll(p); const k = mode.maps[p] === 'rand' ? RND.pick[p] : mode.maps[p]; return MAPS[p]?.find(q => q[0] === k) || MAPS[p]?.[0]; }, PLAYS = { luge: ['gl2', './luge3d.js?v=146', (k, c, K) => k.makeRide(c, { HW, K })], glide: ['gl3', './glide3d.js?v=130', (k, c, K) => k.makeSky(c, K)], skate: ['gl4', './luge3d.js?v=146', (k, c, K) => k.makeRide(c, { HW: BW, board: true, K })], run: ['gl6', './run3d.js?v=145', (k, c) => k.makeTrail(c)], swing: ['gl5', './swing3d.js?v=140', (k, c, K) => k.makeTown(c, K)] };
const V3D = { luge: {}, glide: {}, skate: {}, swing: {}, run: {} }, nowRide = () => swing ? 'swing' : glide ? 'glide' : jog ? 'run' : board ? 'skate' : 'luge';
function loadMap(p) {
  const o = V3D[p], [el, src, make] = PLAYS[p], q = mapOf(p) || [], id = q[2] ? q[0] : 'base'; if (o.id === id && o.wait) return o.wait;
  const old = o.view, dead = o.wait, n = o.n = (o.n || 0) + 1; o.id = id; o.view = null;
  return o.wait = (async () => {
    await dead; let c = $(el); if (o.used) { const e = c.cloneNode(false); (old || o.last)?.renderer.forceContextLoss(); (old || o.last)?.renderer.dispose(); o.last = null; e.hidden = true; c.replaceWith(e); c = e; } if (n !== o.n) return; o.used = true;
    c.addEventListener('webglcontextlost', () => { if ($(el) !== c || o.n !== n) return; o.view = o.wait = null; o.id = ''; if (luge && nowRide() === p && state === 'play') { stopBuf(); go('song'); } });
    const [k, mod] = await Promise.all([import(src), q[2] ? import(`./maps/${q[2]}.js?v=130`) : null]), v = await make(k, c, mod ? mod.MAPS[q[0]] : null); if (n === o.n) o.view = v; else o.last = v;
  })().catch(e => { console.error('입체 화면 안 됨', p, e); if (n === o.n) o.wait = null; });
}
const view3 = () => V3D[nowRide()].view;
const loadDeep = p => PLAYS[p] ? loadMap(p) : ['tennis', 'foot'].includes(p) ? loadCourt() : null;
C3.addEventListener('webglcontextlost', () => { court = null; courtWait = Promise.resolve(); }); // 잃어버리면 평면으로 이어서
const TN = makeTennis({ view: () => court,
  g, text, store, size: i => ({ H, w: PS[i].w, cx: PS[i].cx, x0: PS[i].x0 }),
  spark(i, p, word, n) { PS.forEach((_, q) => { const [x, y, f] = TN.where(q, p), near = q === i ? 1 : 0.4; if (word && q === i) fx.push({ t: 0, life: 0.7, x, y: y - H * 0.07, text: word, ring: foot ? 'rgba(0,0,0,0)' : '#ffffff', rr: H * 0.03, big: 1 }); for (let k = 0; k < (court ? 0 : n); k++) { const a = Math.random() * TAU, v = U * (1 + Math.random() * 2.4) * near; fx.push({ t: 0, life: 0.35 + Math.random() * 0.25, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dot: foot || k % 2 ? '#fff' : '#dcf53c', r: U * 0.06 * near }); } }); },
  hitSound: hard => foot ? (thud(hard ? 210 : 260, hard ? 0.6 : 0.36, hard ? 0.16 : 0.1, hard ? 0.4 : 0.14), hard && thud(85, 0.75, 0.22, 0)) : thud(hard ? 420 : 330, hard ? 0.45 : 0.3, 0.11, hard ? 0.3 : 0.15), bounceSound: () => thud(foot ? 120 : 190, 0.16, 0.08, 0),
  pointSound: cpu => (cpu ? [440, 370] : [660, 880, 1175]).forEach((f, i) => ding(f, 0.16, i * 0.1)),
});

// ── 썰매차 ── 규칙은 luge.js, 화면은 luge3d.js
// 썰매차·패러글라이딩·스케이트보드·줄타기는 음악 없이 현장 소리만 낸다(ridesound.js)
let rs = null; const CALM = { id: 'ride', name: '', beat: 0.75, len: 9999, color: '#0a84ff', get buffer() { return this.b ||= ac.createBuffer(1, ac.sampleRate, ac.sampleRate); } }; // 때를 재는 데 쓰는 빈 소리
const rideGo = () => { rs ||= makeRideSound(ac, gain); rs.start(nowRide()); };
function rideAir(dt) { // 둘이면 더 빠르고 더 힘쓰는 쪽에 맞춘다
  if (state === 'grip') { rs?.set(dt, { wait: true }); return; } const R = RG().m, A = PS.map(p => R.a[p.i]), run = A.filter(a => !a.done), L = run.length ? run : A, top = f => Math.max(...L.map(f)), s = R.now;
  rs?.set(dt, { v: top(a => a.v), hard: top(a => Math.max(Math.abs(a.steer), (a.tuck || 0) * 0.9, a.pace || 0, Math.abs(a.lift || 0) * 0.7)), turn: swing ? (L.some(a => a.mode === 'swing') ? 1 : 0) : top(a => Math.abs(a.steer)), air: !glide && !swing && L.every(a => a.air), low: glide ? top(a => clamp(1 - (a.alt - 1) / 9, 0, 1)) : 0, lake: glide && L.some(a => R.track.lake(a.s)), rush: L.some(a => s - a.boost < 1.3), wait: !R.go, end: !run.length, sky: swing || !glide && !board && mapOf('luge')[0] === 'sky', dark: !!view3()?.dark });
}
const rideHit = (k, v) => rs?.hit(k, v);
const LG = makeLuge({ view: () => V3D.luge.view, g, pill, text, size: i => ({ H, w: PS[i].w, cx: PS[i].cx, x0: PS[i].x0 }), sound: rideHit });
const GG = makeGlide({ view: () => V3D.glide.view, g, pill, text, size: i => ({ H, w: PS[i].w, cx: PS[i].cx, x0: PS[i].x0 }), sound: rideHit });
const SK = makeSkate({ view: () => V3D.skate.view, g, pill, text, size: i => ({ H, w: PS[i].w, cx: PS[i].cx, x0: PS[i].x0 }), sound: rideHit });
const SW = makeSwing({ view: () => V3D.swing.view, g, pill, text, hand: (x, y, s, left) => icon(false, x, y, s, left, '#fff'), size: i => ({ H, w: PS[i].w, cx: PS[i].cx, x0: PS[i].x0 }), sound: rideHit });
if (SIM !== null) { window.SWd = SW; window.GGd = GG; window.V3Dd = V3D; } // 시험할 때만: 줄타기 상태 보기
const RN = makeRun({ view: () => V3D.run.view, g, pill, text, size: i => ({ H, w: PS[i].w, cx: PS[i].cx, x0: PS[i].x0 }), sound: rideHit });
const RG = () => swing ? SW : glide ? GG : jog ? RN : board ? SK : LG, DEEP = () => luge ? RG() : TN; // 지금 하는 시합

// ── 진행 ──
let stateT = 0, song = null, level = 'easy', calib = null, menu = null, loading = '', record = false, both = 0;
const fx = []; // 터지는 조각과 글자
function go(s) {
  if (s === 'song' && luge) return toHome(); // 노래를 고르지 않는 놀이는 처음 목록으로
  const was = state; if (s !== 'play' && s !== 'grip') rs?.stop();
  state = s; stateT = performance.now(); menu = null; frameBody();
  if (s === 'song') shuffle = false; if (s !== 'result') upNext = null;
  if (s === 'song') { // 한 번에 세 곡씩, 네 번째 자리는 다음 노래들
    const list = all(), pages = Math.max(1, Math.ceil(list.length / 3)); if (was !== 'song' && song) page = Math.max(0, Math.floor(list.indexOf(song) / 3)); page %= pages;
    menu = list.slice(page * 3, page * 3 + 3).map((o, lane) => ({ lane, o, text: o.name, color: o.color, f: () => { song = o; go('level'); } }));
    menu.push(pages > 1 ? { lane: 3, text: '다음', color: '#ffffff', f: () => { page++; go('song'); } } : { lane: 3, text: '내 음악 넣기', color: '#7be08a', f: tap => tap ? $('file').click() : resetMenu() });
  }
  if (s === 'level') menu = [0, 1, 3].map((lane, i) => ({ lane, text: LEVELS[i][1], color: YEL, f: () => { level = LEVELS[i][0]; startSong(); } })).concat({ lane: 2, text: '뒤로', color: '#ffffff', f: () => go('song') });
  if (s === 'result') menu = [{ lane: 2, text: '한 번 더', color: ACC, f: startSong }, { lane: 3, text: luge ? '처음으로' : '다른 노래', color: '#ffffff', f: () => go('song') }];
  if (s === 'song' && was !== 'song') { const o = song || all()[0]; if (o) preview(o); } if (s === 'level') preview(song);
  if (s === 'calib') startCalib();
  if (menu) resetMenu();
}
const resetMenu = () => menu.forEach(m => { m.by = PS.map(() => ({ hold: 0, armed: false })); });
let endAt = 0; // 이 판이 끝나는 때. 긴 노래는 힘드니까 2분쯤에서, 마디가 끝나는 자리에 맞춰 줄이며 마친다
// 썰매차: 모두의 두 손이 카메라에 보여야 출발한다
let gripped = null; const holding = p => !!p.grip?.both && performance.now() - p.grip.t < 400;
function updateGrip(dt) { for (const p of PS) { const on = holding(p); if (on && !p.held) ding(880, 0.12); p.held = on ? (p.held || 0) + dt : 0; } if (PS.every(p => p.held > 0.8)) { const f = gripped; gripped = null; f?.(true); } }
const LONG = 120, stopAt = o => { if (o.len <= LONG + 15) return o.len; const bar = (o.bpm ? 60 / o.bpm : o.beat || 0.5) * 4, t0 = LEAD_IN + (o.beats?.[0] || 0); return t0 + Math.ceil((LONG - t0) / bar) * bar; };
async function startSong() {
  go('wait'); loading = luge ? '' : '노래를 준비하고 있어요';
  try {
    const buf = await sound(song); if (state !== 'wait') return;
    endAt = tennis ? song.len : stopAt(song); if (wipe) endAt = Math.min(endAt, LEAD_IN + (song.beats?.[0] || 0) + 100); // 쓱싹쓱싹은 100초 안에
    if (gugu) endAt = LEAD_IN + 900; // 구구단은 노래 길이와 상관없이 아홉 문제를 다 풀 때까지
    let notes = tennis || wipe || gugu ? [] : bubble ? makeBubbles() : chart(song, level).filter(n => n.t < endAt - 1.2);
    if (sit && !bubble) { // 발 표적은 같은 쪽 손 표적으로 바꾼다
      const f = l => l > 3 ? l - 2 : l, got = new Set();
      notes = notes.map(n => ({ ...n, lane: f(n.lane), pair: n.pair && [...new Set(n.pair.map(f))] })).filter(n => { const k = n.t + '_' + n.lane; return !got.has(k) && got.add(k); });
      for (const n of notes) if (n.pair && n.pair.length < 2) n.pair = null;
    }
    if (motion) { // 같은 때의 표적을 한 동작으로 묶고, 몸을 크게 움직일 틈을 둔다
      const by = new Map(), gap = { easy: 1.2, normal: 0.85, hard: 0.6 }[level]; let last = -9; for (const n of notes) by.set(n.t, (by.get(n.t) || []).concat(n.lane));
      notes = [...by].filter(([t]) => t - last > gap - 0.03 && (last = t)).map(([t, lanes]) => ({ t, lane: lanes[0], lanes, pair: null }));
    }
    each(() => { P.bones = null; P.inside.forEach(i => { i.in = false; }); P.notes = notes.map(n => ({ ...n, done: null, best: null })); P.play = { score: 0, combo: 0, max: 0, n: { perfect: 0, good: 0, ok: 0, miss: 0 }, errs: [], got: [0, 0, 0, 0] }; P.touch = null; P.fog = wipe ? newFog() : null; P.simH = null; P.inside.forEach(i => { i.s = i.out = -9; }); }); if (gugu) { roll('gugu'); GU.start(PS.length, level, +mapOf('gugu')[0], sit); } if (tennis) { loading = swing ? '도시를 준비하고 있어요' : glide ? '하늘을 준비하고 있어요' : jog ? '숲길을 준비하고 있어요' : board ? '산길을 준비하고 있어요' : luge ? '내리막길을 준비하고 있어요' : '코트를 준비하고 있어요'; roll(luge ? nowRide() : ''); await Promise.race([loadDeep(luge ? nowRide() : 'tennis'), new Promise(r => setTimeout(r, luge ? 40000 : 20000))]); if (state !== 'wait') return; if (luge && !view3()) { loading = '화면을 준비하지 못했어요'; setTimeout(() => { if (state === 'wait') go('song'); }, 2200); return; } swing ? SW.start(PS.length, level) : glide ? GG.start(PS.length, level) : jog ? RN.start(PS.length, level) : board ? SK.start(PS.length, level) : luge ? LG.start(PS.length, level, undefined, (mapOf('luge')[0] === 'sky' ? 'sky' : 'forest')) : TN.start(PS.length, level, foot); if (luge) { each(() => { P.grip = null; P.held = 0; P.mir = null; }); go('grip'); rideGo(); if (!await new Promise(r => { gripped = r; })) return; } } go('play'); playBuf(buf, false, song, endAt < song.len ? endAt : 0, gugu); if (tennis) src.loop = true; // 시합이 노래보다 길어지면 노래를 이어서
  } catch (e) { console.error(e); loading = '노래를 가져오지 못했어요'; setTimeout(() => { if (state === 'wait') go('song'); }, 2200); }
}
const WORD = { perfect: ['최고!', 1000], good: ['좋아!', 700], ok: ['아슬아슬!', 400] };
function judge(n, kind, err) {
  n.done = kind; P.play.n[kind]++;
  const L = LANES[n.lane], st = strip(), x = motion ? st.x : P.cx + L.x * U, y = motion ? st.y : CY + L.y * U, rr = motion ? st.s * 0.6 : 0;
  if (kind === 'miss') { P.play.combo = 0; fx.push({ t: 0, life: 0.5, x, y, text: '', ring: '#8fa0c8', rr }); return; }
  P.play.combo++; P.play.max = Math.max(P.play.max, P.play.combo); P.play.score += WORD[kind][1] + Math.min(P.play.combo, 50) * 10;
  if (err !== null) P.play.errs.push(err);
  n.hitT = performance.now(); fx.push({ t: 0, life: 0.7, x, y, text: WORD[kind][0], ring: L.c, rr });
  const c = kind === 'perfect' ? 16 : 8; for (let i = 0; i < c; i++) { const a = Math.random() * TAU, v = U * (1.2 + Math.random() * 2.2); fx.push({ t: 0, life: 0.45 + Math.random() * 0.3, x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dot: i % 3 ? L.c : '#fff', r: U * (0.04 + Math.random() * 0.05) }); }
  if (base < 0.16) ding(L.foot ? 520 : 1040, 0.07); // 소리가 많이 늦는 무선 화면에서는 치는 소리를 끈다
}
function strike(lane, cap) {
  if (state === 'calib') return calibHit(lane, cap);
  if (state !== 'play') return;
  const s = songAt(cap) - offset; let best = null;
  for (const n of P.notes) if (!n.done && n.lane === lane) { const d = Math.abs(s - n.t); if (d <= OK && (!best || d < Math.abs(s - best.t))) best = n; }
  if (!best) return; const e = s - best.t;
  if (Math.abs(e) <= GOOD) judge(best, Math.abs(e) <= PERFECT ? 'perfect' : 'good', e); else if (e > 0) judge(best, 'ok', e); else best.best = e;
}
function updatePlay() {
  const s = songAt(performance.now()); if (tennis) return;
  if (wipe) return;
  if (gugu) { if (s >= LEAD_IN) GU.tick(P.i, performance.now() / 1000); P.play.score = GU.m.a[P.i]?.score || 0; return; }
  if (bubble) { for (const n of P.notes) if (!n.done && s > n.t && bubbleAt(n, s).y > (H - CY) / U + 0.4) n.done = 'gone'; return; }
  for (const n of P.notes) if (!n.done && s > n.t + offset + OK + 0.25) {
    if (motion) { judge(n, 'miss', null); continue; }
    const me = P.inside[n.lane], a = songAt(me.s) - offset, b = me.in ? 1e9 : songAt(me.out) - offset;
    judge(n, n.best !== null || (me.s > 0 && a <= n.t && a > n.t - 0.9 && b >= n.t) ? 'ok' : 'miss', n.best);
  }
}
function finish() {
  stopBuf(); let total = 0; const errs = [];
  each(() => {
    if (jog) { const a = RN.m.a[P.i], of = RN.m.track.obs.length, k = a.clear / of; P.play.score = RN.score(a); P.res = { ...P.play, clear: a.clear, of, coin: a.coin, stars: k > 0.9 ? 5 : k > 0.75 ? 4 : k > 0.55 ? 3 : k > 0.3 ? 2 : 1 }; return; }
    if (swing) { const a = SW.m.a[P.i], far = Math.round(a.s - 6); P.play.score = far; P.res = { ...P.play, got: a.got, stars: a.got >= 18 ? 5 : a.got >= 14 ? 4 : a.got >= 9 ? 3 : a.got >= 4 ? 2 : 1 }; return; }
    if (glide) { const a = GG.m.a[P.i], k = a.rings / GG.m.track.rings.length; P.play.score = a.score; P.res = { ...P.play, rings: a.rings, of: GG.m.track.rings.length, stars: k > 0.85 ? 5 : k > 0.65 ? 4 : k > 0.42 ? 3 : k > 0.2 ? 2 : 1 }; return; }
    if (luge) { const r = RG().m.a[P.i].rank; P.play.score = r; P.res = { ...P.play, time: RG().m.a[P.i].done, stars: Math.max(1, 6 - r) }; return; }
    if (gugu) { const a = GU.m.a[P.i], k = a.first / 9; P.play.score = a.score; P.res = { ...P.play, right: a.right, first: a.first, dan: GU.m.dan, stars: k >= 0.9 ? 5 : k >= 0.7 ? 4 : k >= 0.45 ? 3 : a.right >= 3 ? 2 : 1 }; return; }
    if (wipe) { const t = P.fog.doneT; P.res = { ...P.play, time: t ? Math.round(t) : 0, stars: t ? (t < 30 ? 5 : t < 45 ? 4 : t < 70 ? 3 : 2) : P.play.score >= 90 ? 3 : P.play.score >= 60 ? 2 : 1 }; return; }
    if (tennis) { const a = TN.m.score[P.i], b = TN.m.score[1 - P.i]; P.play.score = a; P.res = { ...P.play, foe: b, stars: a > b ? (b > 3 ? 3 : b > 1 ? 4 : 5) : a >= 3 ? 2 : 1 }; return; }
    const p = P.play.n, acc = (p.perfect + p.good * 0.75 + p.ok * 0.45) / P.notes.length; total += P.play.score; errs.push(...P.play.errs);
    if (bubble) { const k = P.play.score / P.notes.reduce((a, n) => a + KINDS[n.k].pt, 0); P.res = { ...P.play, stars: k >= 0.65 ? 5 : k >= 0.5 ? 4 : k >= 0.35 ? 3 : k >= 0.18 ? 2 : 1 }; return; }
    P.res = { ...P.play, acc, stars: acc >= 0.9 ? 5 : acc >= 0.75 ? 4 : acc >= 0.55 ? 3 : acc >= 0.3 ? 2 : 1 };
  });
  // 한 판 내내 같은 쪽으로 치우쳤으면 보정을 절반만큼 따라간다
  if (errs.length >= 12) { const m = median(errs); if (Math.abs(m) > 0.03) { if (motion) { store.set('moveExtra', clamp(offset - base + m * (moveKnown() ? 0.5 : 1), -0.1, 0.45).toFixed(3)); syncOffset(); } else setOffset(offset + m * (measured() ? 0.5 : 1)); } }
  if (bubble) total = Math.max(...PS.map(p => p.res.score)); // 겨루기라서 기록은 한 사람 점수
  if (wipe) { // 먼저 다 닦은 사람, 아무도 못 닦았으면 더 많이 닦은 사람이 이긴다
    const key = p => p.res.time ? 1000 - p.res.time : p.res.score - 1000, hi = Math.max(...PS.map(key)), tie = duo() && PS.every(p => key(p) === hi); PS.forEach(p => { p.res.win = !tie && key(p) === hi; p.res.tie = tie; });
    const k = `best_wipe_${level}${sit ? '_sit' : ''}`, t = PS[0].res.time, old = +(store.get(k) || 0); record = !duo() && !!t && (!old || t < old); if (record) store.set(k, t);
  } else if (gugu) { record = false; both = PS.reduce((n, p) => n + p.res.score, 0); } else if (tennis) record = false; else {
  const key = `best_${song.id}_${level}${sit ? '_sit' : ''}${duo() ? '_duo' : ''}${motion ? '_move' : bubble ? '_bubble' : ''}`; record = total > +(store.get(key) || 0); if (record) store.set(key, total); both = total; }
  go('result'); if (shuffle) { upNext = luge ? CALM : draw1(); waitT = 7; Promise.resolve(sound(upNext)).catch(() => {}); }
  for (let i = 0; i < Math.max(...PS.map(p => p.res.stars)); i++) ding([523, 659, 784, 1047, 1319][i], 0.2, 0.25 + i * 0.22);
}
const median = a => { const b = [...a].sort((x, y) => x - y), m = b.length >> 1; return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2; };
function setOffset(v) { base = clamp(v, -0.1, 0.9); store.set('beatOffset', base.toFixed(3)); syncOffset(); }
const moveKnown = () => store.get('moveExtra') !== null;
function syncOffset() { offset = base + (motion ? (moveKnown() ? +store.get('moveExtra') : 0.12) : 0); }

// 박자 맞추기: 1.2초마다 "딱" 소리에 양옆을 친다
const CP = 1.2, CN = 12, C0 = 2.5;
function startCalib() {
  const r = 44100, b = ac.createBuffer(1, r * (C0 + CN * CP + 1), r), d = b.getChannelData(0);
  for (let i = 0; i < CN; i++) { const o = Math.round((C0 + i * CP) * r); for (let k = 0; k < r * 0.12; k++) d[o + k] = Math.sin(k / r * TAU * (i < 3 ? 660 : 880)) * Math.exp(-k / r * 34) * 0.8; }
  calib = { hits: [], done: null }; playBuf(b);
}
function calibHit(lane, cap) {
  if (lane < 2 || lane > 3 || calib.done) return; const s = songAt(cap) - C0, i = Math.floor((s + 0.3) / CP); if (i < 3 || i >= CN || calib.hits.some(h => h.i === i)) return;
  calib.hits.push({ i, e: s - i * CP }); const L = LANES[lane]; fx.push({ t: 0, life: 0.5, x: P.cx + L.x * U, y: CY + L.y * U, text: '', ring: L.c });
}
function updateCalib() {
  if (calib.done) { if (performance.now() - calib.doneT > 2600) calib.done === 'ok' ? go('song') : go('calib'); return; }
  if (songAt(performance.now()) < C0 + CN * CP + 0.5) return;
  const es = calib.hits.map(h => h.e), m = es.length ? median(es) : 0, spread = es.length ? median(es.map(e => Math.abs(e - m))) : 9;
  calib.done = es.length >= 5 && spread < 0.13 ? 'ok' : 'again'; calib.doneT = performance.now(); if (calib.done === 'ok') setOffset(m);
}

// 손을 동그라미에 대고 있으면 골라진다
function updateMenu(dt) {
  let chosen = null;
  for (const m of menu) {
    const L = LANES[m.lane], b = m.by[P.i], on = P.body.on && [0, 1].some(j => P.limbs[j] && P.limbs[j].v > 0.35 && Math.hypot(P.limbs[j].x - L.x, P.limbs[j].y - L.y) < R * 1.1);
    if (!on) { b.armed = true; b.hold = Math.max(0, b.hold - dt * 2); } else if (b.armed) { const was = b.hold; b.hold += dt / 1.2; if (state === 'song' && was <= 0.25 && b.hold > 0.25) { if (m.o) preview(m.o); } if (b.hold >= 1) chosen = m; }
  }
  if (chosen) { ding(880, 0.2); chosen.f(); }
}

// ── 그리기 ──
const font = (px, w = 800) => `${w} ${Math.round(px)}px "Pretendard Variable","Malgun Gothic",sans-serif`;
function pill(x, y, w, h, fill = 'rgba(14,17,22,.62)') { g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fillStyle = fill; g.fill(); g.lineWidth = H * 0.002; g.strokeStyle = 'rgba(255,255,255,.16)'; g.stroke(); }
function badge(s, x, y, px, color, align) { // 둥근 바탕 위의 글자. x는 바탕의 왼쪽(left)·가운데·오른쪽 끝
  g.font = font(px); const w = Math.max(g.measureText(s).width + px * 1.1, px * 2), l = align === 'left' ? x : align === 'right' ? x - w : x - w / 2; pill(l, y - px * 0.8, w, px * 1.6); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(s, l + w / 2, y + px * 0.04);
}
function text(s, x, y, px, color = '#fff', align = 'center', maxW = P.w * 0.94) {
  g.font = font(px); const w = g.measureText(s).width; if (w > maxW) g.font = font(px * maxW / w);
  g.textAlign = align; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.1; g.strokeStyle = 'rgba(10,13,18,.6)'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y);
}
// 두 손에 잡힌 핸들. ok: 손마다 보이는지, bar: 막대를 그릴지
function wheel(L, R, ok, r, alpha = 1, bar = true) {
  const d = Math.hypot(R[0] - L[0], R[1] - L[1]) || 1, e = [(R[0] - L[0]) / d, (R[1] - L[1]) / d]; g.save(); g.globalAlpha = alpha; g.lineCap = 'round';
  if (bar) { for (const [c, q] of [['#0e1116', r], ['#f4f6f8', r * 0.58]]) { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); g.moveTo(L[0] - e[0] * r * 1.5, L[1] - e[1] * r * 1.5); g.lineTo(R[0] + e[0] * r * 1.5, R[1] + e[1] * r * 1.5); g.stroke(); } circ((L[0] + R[0]) / 2, (L[1] + R[1]) / 2, r * 0.75); g.fillStyle = '#0e1116'; g.fill(); }
  [L, R].forEach((q, i) => { if (!ok[i] && alpha === 1) return; circ(q[0], q[1], r); g.fillStyle = ok[i] ? '#ff5a1f' : '#8e949c'; g.fill(); g.lineWidth = r * 0.2; g.strokeStyle = '#fff'; g.stroke(); icon(false, q[0], q[1], r * 1.7, i === 0, '#fff'); }); g.restore();
}
// 썰매차의 작은 거울: 내 진짜 손 위에 핸들을 그려서 잡고 있는 것을 보여 준다
function mirror() {
  const a = RG().m.a[P.i], b = a.body, n = RG().m.now, w = H * (duo() ? 0.3 : 0.4), h = w * 0.75, x = P.x0 + P.w - w - H * 0.035, y = H * (swing ? duo() ? 0.7 : 0.63 : 0.15), ok = a.hands.map(t => n - t < 0.6), all = ok[0] && ok[1]; if (!b || a.done) return;
  const v = P.mir ||= { x: b.x, y: b.y, w: b.w }; for (const k in v) v[k] += (b[k] - v[k]) * 0.12; const z = h * ZM / (v.w * (swing ? 3.8 : glide ? 3.4 : jog ? 5 : board ? 3.6 : 2.9)), mid = h * (swing ? 0.5 : glide ? 0.7 : 0.36), X = q => x + w / 2 + (q.x - v.x) * z, Y = q => y + mid + (q.y - v.y) * z, vw = video.videoWidth, vh = video.videoHeight;
  g.save(); g.beginPath(); g.roundRect(x, y, w, h, H * 0.035); g.fillStyle = '#20242c'; g.fill(); g.save(); g.clip(); if (vw) { g.translate(x + w / 2 - v.x * z + z * vw / vh, y + mid - v.y * z); g.scale(-1, 1); g.drawImage(video, 0, 0, z * vw / vh, z); g.setTransform(1, 0, 0, 1, 0, 0); }
  const L = [X(b.l), Y(b.l)], R = [X(b.r), Y(b.r)], d = Math.hypot(R[0] - L[0], R[1] - L[1]) || 1, e = [(R[0] - L[0]) / d, (R[1] - L[1]) / d], r = H * 0.026, M = [(L[0] + R[0]) / 2, (L[1] + R[1]) / 2]; g.lineCap = 'round';
  if (board) { if (all) { g.setLineDash([H * 0.012, H * 0.012]); g.lineWidth = H * 0.006; g.strokeStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.moveTo(x, Y(v)); g.lineTo(x + w, Y(v)); if (jog) for (const k of [-1, 1]) { const lx = X({ x: b.x + k * b.side * b.w }); g.moveTo(lx, y); g.lineTo(lx, y + h); } g.stroke(); g.setLineDash([]); torso([X(b.head), Y(b.head)], L, R, [X(b.hip), Y(b.hip)], r); } } // 점선은 똑바로 섰을 때의 어깨 높이
  else if (glide) cords([L, R], ok, y, r); else if (all && !swing) { const bar = (c, q, t) => { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); g.moveTo(L[0] - e[0] * t, L[1] - e[1] * t); g.lineTo(R[0] + e[0] * t, R[1] + e[1] * t); g.stroke(); }; bar('#0e1116', H * 0.026, r * 1.5); bar('#f4f6f8', H * 0.015, r * 1.5); circ(M[0], M[1], H * 0.02); g.fillStyle = '#0e1116'; g.fill(); }
  if (!board) [L, R].forEach((q, i) => { if (!ok[i]) return; circ(q[0], q[1], r); g.fillStyle = '#ff5a1f'; g.fill(); g.lineWidth = H * 0.006; g.strokeStyle = '#fff'; g.stroke(); icon(false, q[0], q[1], r * 1.7, i === 0, '#fff'); });
  g.restore(); g.beginPath(); g.roundRect(x, y, w, h, H * 0.035); g.lineWidth = H * 0.009; g.strokeStyle = all ? '#ff5a1f' : '#9aa0a8'; g.stroke(); g.restore();
}
function cords(hands, ok, top, r) { // 패러글라이딩: 손에서 날개로 올라가는 줄
  hands.forEach((q, i) => { if (!ok[i]) return; g.strokeStyle = '#fff'; g.lineWidth = r * 0.22; g.beginPath(); for (const k of [-1, 0, 1]) { g.moveTo(q[0], q[1]); g.lineTo(q[0] + k * r * 2 + (i ? 1 : -1) * r, Math.max(top, q[1] - r * 3)); } g.stroke(); });
}
function torso(n, l, r, hip, s) { // 카메라가 보고 있는 내 몸: 머리와 어깨, 허리
  const m = [(l[0] + r[0]) / 2, (l[1] + r[1]) / 2]; g.lineCap = g.lineJoin = 'round'; for (const [c, w] of [['#fff', 0.95], ['#ff5a1f', 0.6]]) { g.strokeStyle = c; g.lineWidth = s * w; g.beginPath(); g.moveTo(l[0], l[1]); g.lineTo(r[0], r[1]); g.moveTo(m[0], m[1]); if (hip) g.lineTo(hip[0], hip[1]); g.stroke(); } circ(n[0], n[1], s * 1.15); g.fillStyle = '#ff5a1f'; g.fill(); g.lineWidth = s * 0.2; g.strokeStyle = '#fff'; g.stroke();
}
function myHands(now) {
  if (board) return; // 게임 속 내 손에도 거울과 같은 주황 표시
  const a = RG().m.a[P.i]; if (a.done) return; const h = view3()?.hands(P.i, PS.length); if (!h) return;
  h.forEach((q, i) => { if (!q) return; const on = RG().m.now - a.hands[i] < 0.6, x = P.x0 + q[0] * P.w, y = q[1] * H, r = H * (on ? glide ? 0.034 : 0.062 : 0.062 + 0.012 * Math.sin(now / 90)); circ(x, y, r); g.lineWidth = H * 0.017; g.strokeStyle = on ? 'rgba(255,90,31,.35)' : 'rgba(255,255,255,.25)'; g.stroke(); g.lineWidth = H * 0.008; g.strokeStyle = on ? '#ff5a1f' : '#c9ced6'; g.stroke(); });
}
function drawCamera() {
  g.fillStyle = '#0e1116'; g.fillRect(P.x0, 0, P.w, H);
  const vw = video.videoWidth, vh = video.videoHeight, a = vw ? vw / vh : P.body.aspect, cover = Math.max(H, W / a) * ZM / HWZ;
  // 몸이 항상 같은 크기로 가운데 오도록 화면을 옮긴다
  const want = P.body.on ? { s: U / P.body.T, x: P.cx - P.body.x * U / P.body.T, y: CY - P.body.y * U / P.body.T } : { s: cover, x: (W - cover * a) / 2, y: (H - cover) / 2 };
  if (P.body.on || !P.view) P.view = want; else for (const k in want) P.view[k] += (want[k] - P.view[k]) * 0.05;
  if (vw && ZM < 1) { // 줄여서 빈 둘레는 같은 화면을 흐리게 깔아 채운다
    const c = drawCamera.c ||= Object.assign(document.createElement('canvas'), { width: 24, height: 14 }), q = c.getContext('2d'), z = Math.max(P.w, H * a); q.drawImage(video, 0, 0, 24, 14); g.save(); g.beginPath(); g.rect(P.x0, 0, P.w, H); g.clip(); g.translate(P.cx + z / 2, H / 2 - z / a / 2); g.scale(-1, 1); g.drawImage(c, 0, 0, z, z / a); g.restore(); g.fillStyle = 'rgba(12,14,20,.5)'; g.fillRect(P.x0, 0, P.w, H);
  }
  if (vw) { g.save(); g.translate(P.view.x + P.view.s * a, P.view.y); g.scale(-1, 1); g.drawImage(video, 0, 0, P.view.s * a, P.view.s); g.restore(); }
  g.fillStyle = state === 'play' ? (wipe ? 'rgba(12,14,20,.12)' : 'rgba(12,14,20,.42)') : 'rgba(12,14,20,.6)'; g.fillRect(P.x0, 0, P.w, H);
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
  const L = LANES[i], x = P.cx + L.x * U, y = CY + L.y * U, r = R * U;
  circ(x, y, r); g.fillStyle = 'rgba(12,14,20,.55)'; g.fill(); g.lineWidth = U * 0.045; g.strokeStyle = L.c; g.globalAlpha = lit ? 1 : 0.6; g.stroke();
  if (lit) { g.globalAlpha = 0.3; g.fillStyle = L.c; g.fill(); } g.globalAlpha = 0.65; icon(L.foot, x, y, U * 0.8, i % 2 === 0, '#fff'); g.globalAlpha = 1;
}
function drawLimbs() {
  P.limbs.forEach((l, j) => { if (l.v < 0.35 || (menu && j > 1)) return; const x = P.cx + l.x * U, y = CY + l.y * U; circ(x, y, U * 0.13); g.fillStyle = j < 2 ? '#fff' : YEL; g.globalAlpha = 0.9; g.fill(); circ(x, y, U * 0.2); g.lineWidth = U * 0.03; g.strokeStyle = '#fff'; g.globalAlpha = 0.5; g.stroke(); g.globalAlpha = 1; });
}
// 공이 화면 옆 끝에서 길을 따라 미끄러져 와서, 박자에 딱 맞춰 동그라미 한가운데에 들어온다
function drawTracks() {
  LANES.forEach((L, i) => {
    if (sit && L.foot) return; const x = P.cx + L.x * U + (i % 2 ? 0.8 : -0.8) * R * U, y = CY + L.y * U, e = P.x0 + (i % 2 ? P.w : 0), h = R * U * 0.62;
    g.globalAlpha = 0.2; g.fillStyle = L.c; g.fillRect(Math.min(x, e), y - h, Math.abs(e - x), h * 2); g.globalAlpha = 1;
  });
}
function drawNotes(s) {
  const lead = LEADS[level], br = R * U * 0.78;
  const show = P.notes.filter(n => !n.done && n.t - s < lead && n.t - s > -0.4).reverse();
  const at = n => { const L = LANES[n.lane], x = P.cx + L.x * U, e = P.x0 + (n.lane % 2 ? P.w + br : -br); return [x + (e - x) * (n.t - s) / lead, CY + L.y * U]; };
  for (const n of show) if (n.pair && n.lane === n.pair[0]) { const o = show.find(m => m.t === n.t && m.lane === n.pair[1]); if (!o) continue; const [x1, y1] = at(n), [x2, y2] = at(o); g.globalAlpha = 0.45; g.lineWidth = U * 0.05; g.strokeStyle = '#fff'; g.setLineDash([U * 0.12, U * 0.12]); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  for (const n of show) {
    const L = LANES[n.lane], [x, y] = at(n), dir = n.lane % 2 ? 1 : -1, d = Math.abs(n.t - s), X = P.cx + L.x * U;
    if (d < GOOD) { circ(X, y, R * U * 1.12); g.lineWidth = U * 0.09; g.strokeStyle = '#fff'; g.stroke(); } // 지금 치면 된다는 표시
    g.globalAlpha = s > n.t ? clamp(1 - (s - n.t) / 0.4, 0, 1) : 1;
    g.lineWidth = U * 0.05; g.strokeStyle = L.c; g.lineCap = 'round'; for (const k of [-0.5, 0, 0.5]) { g.beginPath(); g.moveTo(x + dir * br * 1.15, y + k * br); g.lineTo(x + dir * br * (k ? 1.5 : 1.8), y + k * br); g.stroke(); }
    circ(x, y, br); g.fillStyle = L.c; g.fill(); g.lineWidth = U * 0.045; g.strokeStyle = '#fff'; g.stroke(); icon(L.foot, x, y, br * 2, n.lane % 2 === 0, '#14161c'); g.globalAlpha = 1;
  }
}
// ── 동작 방식 그림 ── 오른쪽에서 왼쪽으로 미끄러져 와서 네모 안에 들어올 때 따라 한다
const strip = () => { const s = Math.min(H * 0.3, P.w * 0.3); return { s, x: P.x0 + P.w * 0.2, y: H * 0.8 }; };
function figure(x, y, s, lanes) {
  const has = l => lanes.includes(l), line = (col, w, ...pts) => { g.beginPath(); pts.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](x + a * s, y + b * s)); g.lineWidth = s * w; g.strokeStyle = col; g.stroke(); };
  g.lineCap = g.lineJoin = 'round'; line('#fff', 0.12, [0, -0.14], [0, 0.12]); circ(x, y - 0.29 * s, s * 0.095); g.fillStyle = '#fff'; g.fill();
  for (const k of [0, 1]) {
    const o = k ? 1 : -1, a = [o * 0.05, -0.14], h = [o * 0.04, 0.12];
    if (has(4 + k)) line(YEL, 0.11, h, [o * 0.34, 0.36]); else line('#fff', 0.075, h, [o * 0.07, 0.43]);
    if (has(k)) line(RED, 0.11, a, [o * 0.2, -0.24], [o * 0.22, -0.45]); else if (has(2 + k)) line(BLUE, 0.11, a, [o * 0.43, -0.14]); else line('#fff', 0.075, a, [o * 0.14, 0.1]);
  }
}
function drawStrip(s) {
  const { x, y, s: z } = strip(), lead = LEADS[level], box = (cx, k, fill, line, w) => { g.beginPath(); g.roundRect(cx - z * k / 2, y - z * k / 2, z * k, z * k, z * 0.14); if (fill) { g.fillStyle = fill; g.fill(); } if (line) { g.lineWidth = w; g.strokeStyle = line; g.stroke(); } };
  g.fillStyle = 'rgba(12,14,20,.78)'; g.fillRect(P.x0, y - z * 0.6, P.w, z * 1.2);
  const show = P.notes.filter(n => !n.done && n.t - s < lead && n.t - s > -0.5).reverse(), now = show.some(n => Math.abs(n.t - s) < GOOD);
  for (const n of show) { const cx = x + (P.x0 + P.w + z / 2 - x) * Math.max(-0.12, (n.t - s) / lead); g.globalAlpha = s > n.t ? clamp(1 - (s - n.t) / 0.5, 0, 1) : 1; box(cx, 0.96, '#2a2e37'); figure(cx, y, z * 0.95, n.lanes); g.globalAlpha = 1; }
  box(x, 1.08, null, now ? '#fff' : YEL, z * (now ? 0.07 : 0.045));
}
function drawBones() { // 알아본 팔다리를 몸 위에 그려 준다. 동작이 맞으면 색이 켜진다
  const b = P.bones; if (!b || !P.body.on) return; const at = i => [P.cx + b[i].x * U, CY + b[i].y * U];
  g.lineCap = g.lineJoin = 'round';
  for (const k of [0, 1]) for (const [ids, on, c] of [[[11, 13, 15], P.inside[k].in || P.inside[2 + k].in, P.inside[k].in ? RED : BLUE], [[23, 25, 27], P.inside[4 + k].in, YEL]]) {
    if (sit && ids[0] === 23 || b[ids[2] + k].v < 0.25) continue; g.beginPath(); ids.forEach((i, q) => g[q ? 'lineTo' : 'moveTo'](...at(i + k)));
    g.globalAlpha = on ? 0.95 : 0.4; g.lineWidth = H * (on ? 0.035 : 0.018); g.strokeStyle = on ? c : '#fff'; g.stroke(); g.globalAlpha = 1;
  }
}
function drawFx(dt) {
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i]; f.t += dt; const k = f.t / f.life; if (k >= 1) { fx.splice(i, 1); continue; }
    if (f.dot) { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += U * 5 * dt; g.globalAlpha = 1 - k * k; circ(f.x, f.y, f.r); g.fillStyle = f.dot; g.fill(); }
    else { const e = 1 - (1 - k) ** 3, big = f.big || 1; g.globalAlpha = 1 - k; circ(f.x, f.y, (f.rr || R * U) * (1 + e * (f.rr ? 0.25 : 0.8))); g.lineWidth = U * 0.12 * (1 - k); g.strokeStyle = f.ring; g.stroke(); g.globalAlpha = Math.min(1, (1 - k) * 2.5); if (f.text) text(f.text, f.x, f.y - (f.rr ? f.rr * 1.25 : 0) - U * 0.25 * e, (f.rr ? H * 0.1 : U * 0.36 * big) * Math.min(1, 0.5 + k * 5)); }
    g.globalAlpha = 1;
  }
}
function star(x, y, r, col) { g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.48 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.lineJoin = 'round'; g.lineWidth = r * 0.2; g.strokeStyle = g.fillStyle = col; g.fill(); g.stroke(); }
function drawMenu() {
  for (const m of menu) {
    const L = LANES[m.lane], x = P.cx + L.x * U, y = CY + L.y * U, r = R * U, out = L.x < 0 ? -1 : 1;
    circ(x, y, r); g.fillStyle = 'rgba(12,14,20,.7)'; g.fill(); g.lineWidth = U * 0.06; g.strokeStyle = m.color; g.stroke();
    const hold = m.by[P.i].hold; if (hold > 0) { g.beginPath(); g.moveTo(x, y); g.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, hold)); g.closePath(); g.fillStyle = m.color; g.globalAlpha = 0.8; g.fill(); g.globalAlpha = 1; }
    icon(false, x, y, U * (sit ? 1.1 : 0.85), out < 0, '#fff');
    if (duo()) text(m.text, x, y + r * 1.62, U * 0.36, m.color, 'center', U * 1.8); else if (sit) text(m.text, x, y + r * 1.55, U * 0.42, m.color, 'center', W * 0.3); else text(m.text, x + out * r * 1.3, y, U * 0.42, m.color, out < 0 ? 'right' : 'left', W / 2 - Math.abs(L.x) * U - r * 1.5);
  }
}
let lastF = performance.now(), standOk = 0;
function frame(now) {
  requestAnimationFrame(frame); tick(now);
}
function tick(now) {
  const dt = Math.min(0.1, (now - lastF) / 1000); lastF = now; if (state === 'home') return;
  if (state === 'play' && !luge && document.visibilityState === 'visible') { slowT += dt; slowN++; if (slowT > 3) { if (slowT / slowN > 0.036 && Math.max(W, H) * 0.8 >= CAP) { DROP *= 0.8; resize(); } slowT = slowN = 0; } } // 느리면 조금 흐리게
  each(() => { if (P.body.on && performance.now() - P.body.seen > 1200) { P.body.on = P.body.full = false; P.limbs = []; P.prev = null; P.inside.forEach(i => i.in = false); } });
  // 먼저 진행시키고(화면이 바뀔 수 있다), 그다음 사람마다 자기 칸에 그린다
  if (menu) each(() => { if (menu) updateMenu(dt); });
  if (state === 'stand') { standOk = PS.every(p => p.body.full) ? standOk + dt : 0; if (standOk > 1.5) { standOk = 0; ready(); } }
  if (state === 'result') updateNext(dt);
  if (state === 'calib') updateCalib();
  if (state === 'grip') updateGrip(dt);
  if (luge && (state === 'grip' || state === 'play')) rideAir(dt);
  if (state === 'play') { each(updatePlay); if (tennis) DEEP().update(songAt(performance.now()), dt, LEAD_IN, offset); if (wipe && level === 'hard') each(() => regrow(dt)); const done = wipe && PS.map(p => p.fog?.doneT).find(t => t); if (done ? songAt(performance.now()) - LEAD_IN > done + 1.2 : gugu && GU.over(performance.now() / 1000) ? true : tennis ? DEEP().over : songAt(performance.now()) > endAt + Math.min(offset, 0.5)) finish(); }
  const deep = rallying() && DEEP().scene(songAt(performance.now()), W, H, now / 1000), on3 = deep && !luge; if (C3.hidden === on3) C3.hidden = !on3; for (const p in PLAYS) { const on = !!deep && luge && nowRide() === p, e = $(PLAYS[p][0]); if (e.hidden === on) e.hidden = !on; } if (deep) g.clearRect(0, 0, W, H);
  each(() => { g.save(); g.beginPath(); g.rect(P.x0, 0, P.w, H); g.clip(); if (!rallying()) drawCamera(); drawPlayer(now); g.restore(); });
  if (duo()) { g.fillStyle = '#fff'; g.fillRect(W / 2 - H * 0.004, 0, H * 0.008, H); }
  drawOver(now, dt);
  $('bar').hidden = state !== 'song';
  if (H > W) text('휴대폰을 가로로 돌려 주세요', W / 2, H * 0.2, W * 0.07, YEL, 'center', W * 0.94);
}
const SUB = 'rgba(255,255,255,.78)';
function drawPlayer(now) { // 한 사람 칸
  const top = H * 0.075, x = P.cx;
  if (state === 'stand') {
    const b = P.body, near = !b.on && performance.now() - b.any < 800;
    text(near ? '너무 가까워요! 뒤로 가 주세요' : !b.on ? (duo() ? '여기에 한 명 서 주세요' : '카메라 앞에 서 주세요') : !b.full ? '머리부터 발까지 보이게 뒤로 가세요' : '좋아요! 그대로 있어요', x, top, H * 0.085, b.full ? YEL : '#fff');
    LANES.forEach((_, i) => pad(i, false)); drawLimbs();
  } else if (menu) {
    if (state === 'result' && P.res) {
      const r = P.res, t = (now - stateT) / 1000; const hi = Math.max(...PS.map(p => p.res.score)), tie = PS.every(p => p.res.score === hi);
      text((glide || swing || jog) && duo() ? (tie ? '비겼어요!' : r.score === hi ? '이겼어요!' : '잘했어요!') : luge && !glide && !swing && !jog ? (duo() ? (r.score === Math.min(...PS.map(p => p.res.score)) ? '이겼어요!' : '잘했어요!') : r.score === 1 ? '1등이에요!' : r.score < 4 ? '멋지게 달렸어요!' : '잘했어요!') : tennis && !glide && !swing && !jog ? (r.score === r.foe ? '비겼어요!' : r.score > r.foe ? '이겼어요!' : '잘했어요!') : bubble && duo() ? (tie ? '비겼어요!' : r.score === hi ? '이겼어요!' : '잘했어요!') : wipe && duo() ? (r.tie ? '비겼어요!' : r.win ? '이겼어요!' : '잘했어요!') : ['', '잘 시작했어요!', '잘하고 있어요!', '멋져요!', '대단해요!', '완벽해요!'][r.stars], x, H * 0.095, H * 0.085, '#fff');
      for (let i = 0; i < 5; i++) { const k = i < r.stars ? clamp((t - 0.25 - i * 0.22) * 5, 0, 1) : 0, sx = x + (i - 2) * H * 0.105, y = H * 0.205; star(sx, y, H * 0.034, 'rgba(255,255,255,.22)'); if (k) star(sx, y, H * 0.038 * (1 + 0.35 * Math.sin(k * Math.PI)), YEL); }
      if (swing) { text(`${r.score}m`, x, H * 0.335, H * 0.14, duo() && !tie && r.score === hi ? YEL : '#fff'); text(`빛줄을 ${r.got}번 잡았어요`, x, H * 0.44, H * 0.042, SUB); }
      else if (glide) { text(`${r.score}점`, x, H * 0.335, H * 0.14, duo() && !tie && r.score === hi ? YEL : '#fff'); text(`고리 ${r.of}개 중 ${r.rings}개를 통과했어요`, x, H * 0.44, H * 0.042, SUB); }
      else if (jog) { text(`${r.score}점`, x, H * 0.335, H * 0.14, duo() && !tie && r.score === hi ? YEL : '#fff'); text(`장애물 ${r.of}개 중 ${r.clear}개를 넘고 별 ${r.coin}개를 모았어요`, x, H * 0.44, H * 0.042, SUB); }
      else if (gugu) { text(`${r.right}문제`, x, H * 0.335, H * 0.14, duo() && !tie && r.score === hi ? YEL : '#fff'); text(`${r.dan}단 ${r.right >= 9 ? '아홉 문제를 다 풀었어요' : r.right + '문제를 맞혔어요'}. 한 번에 맞힌 문제 ${r.first}개`, x, H * 0.44, H * 0.042, SUB); }
      else if (wipe) { text(`${r.score}%`, x, H * 0.335, H * 0.14, r.win ? YEL : '#fff'); text(`${record ? '새 기록!  ' : ''}${r.time ? `${r.time}초 만에 다 닦았어요` : `창문을 ${r.score}% 닦았어요`}`, x, H * 0.44, H * 0.042, record ? YEL : SUB); }
      else if (luge) { text(`${r.score}등`, x, H * 0.335, H * 0.14, r.score === 1 ? YEL : '#fff'); if (r.time) text(`${Math.floor(r.time / 60) ? Math.floor(r.time / 60) + '분 ' : ''}${Math.round(r.time % 60)}초`, x, H * 0.44, H * 0.05, SUB); }
      else if (duo()) text(tennis ? `${r.score} : ${r.foe}` : `${r.score}점`, x, H * 0.335, H * 0.13, (bubble || tennis) && !tie && r.score === hi ? YEL : '#fff');
      else if (tennis) { text(`${r.score} : ${r.foe}`, x, H * 0.335, H * 0.14); text(`가장 길게 주고받기 ${TN.m.best}번`, x, H * 0.44, H * 0.042, SUB); }
      else if (bubble) { text(`${r.score}점`, x, H * 0.335, H * 0.14); text(`${record ? '새 기록!  ' : ''}방울 ${r.got.reduce((a, b) => a + b)}개를 터뜨렸어요`, x, H * 0.44, H * 0.042, record ? YEL : SUB); }
      else { text(`${r.score}점`, x, H * 0.335, H * 0.14); text(`${record ? '새 기록!  ' : ''}최고 ${r.n.perfect}  좋아 ${r.n.good}  아슬아슬 ${r.n.ok}  놓침 ${r.n.miss}`, x, H * 0.44, H * 0.042, record ? YEL : SUB); }
    } else text(state === 'song' ? '손을 대고 노래를 골라요' : song.name, x, top, H * 0.085, YEL);
    drawMenu(); drawLimbs();
  } else if (state === 'calib') {
    text(calib.done === 'ok' ? '다 맞췄어요!' : calib.done ? '다시 한 번 해 봐요' : '"딱" 소리에 맞춰 옆을 쳐요', x, top, H * 0.09, YEL);
    const s = songAt(now) - C0, i = Math.floor(s / CP), ph = s - i * CP; [2, 3].forEach(l => pad(l, !calib.done && s > 0 && i < CN && ph < 0.15)); drawLimbs();
  } else if (state === 'grip') {
    const q = P.grip, fresh = q && now - q.t < 400, on = fresh && q.both, wait = on && PS.some(p => !holding(p)), v = P.view;
    text(wait ? '좋아요! 친구를 기다려요' : on ? '좋아요! 출발할게요' : fresh ? (board ? '어깨까지 보이게 서 주세요' : swing ? '두 손을 보여 주세요' : glide ? '두 손을 들어 줄을 잡아요' : '두 손으로 핸들을 잡아요') : duo() ? '여기에 한 명 와 주세요' : board ? '카메라 앞에 서 주세요' : '카메라 앞에 앉아 주세요', x, H * 0.22, H * 0.08, on ? YEL : '#fff');
    if (board) { if (!on) { g.save(); g.globalAlpha = 0.45 + 0.2 * Math.sin(now / 250); torso([x, H * 0.48], [x - H * 0.11, H * 0.6], [x + H * 0.11, H * 0.6], [x, H * 0.82], H * 0.05); g.restore(); } if (fresh && v) { const at = k => [v.x + k.x * v.s, v.y + k.y * v.s]; torso(at(q.n), at(q.l), at(q.r), null, H * 0.045); } }
    else if (!on) wheel([x - H * 0.2, H * 0.6], [x + H * 0.2, H * 0.6], [false, false], H * 0.05, 0.45 + 0.2 * Math.sin(now / 250), !glide && !swing);
    if (fresh && v && glide) cords([[v.x + q.l.x * v.s, v.y + q.l.y * v.s], [v.x + q.r.x * v.s, v.y + q.r.y * v.s]], q.ok, 0, H * 0.055);
    if (fresh && v && !board) wheel([v.x + q.l.x * v.s, v.y + q.l.y * v.s], [v.x + q.r.x * v.s, v.y + q.r.y * v.s], q.ok, H * 0.055, 1, on && !glide && !swing);
  } else if (state === 'play') {
    if (tennis) { DEEP().draw(P.i, songAt(performance.now()), LEAD_IN); if (luge) { mirror(); myHands(now); } }
    else if (gugu) { GU.draw(g, P.i, { cx: P.cx, CY, U, x0: P.x0, w: P.w, H }, performance.now() / 1000); drawLimbs(); }
    else if (wipe) { drawFog(now); drawLimbs(); }
    else if (bubble) { drawBubbles(songAt(performance.now())); drawLimbs(); }
    else if (motion) { drawBones(); drawStrip(songAt(performance.now())); }
    else { drawTracks(); LANES.forEach((L, i) => { if (!sit || !L.foot) pad(i, P.inside[i].in); }); drawNotes(songAt(performance.now())); drawLimbs(); }
    const ahead = (bubble || wipe) && duo() && P.play.score > PS[1 - P.i].play.score; // 앞서는 사람 점수는 노란색
    if (!tennis) badge(wipe ? P.play.score + '%' : String(P.play.score), P.x0 + H * 0.035, H * 0.095, H * 0.085, ahead ? YEL : '#fff', 'left');
    if (P.play.combo >= 3) badge(`${P.play.combo} 연속`, x, H * 0.095, H * 0.07, YEL);
    if (!P.body.on && !luge) text(duo() ? '여기에 한 명 와 주세요' : '몸이 안 보여요', x, H * 0.5, H * 0.1);
  }
}
function drawOver(now, dt) { // 화면 전체에 한 번만
  const mid = W / 2, all = W * 0.94;
  if (state === 'result' && upNext) text(luge ? (PS.some(p => p.body.on) ? `곧 다시 출발해요  ${Math.ceil(waitT)}` : '카메라 앞에 오면 다시 출발해요') : PS.some(p => p.body.on) ? `다음 노래  ${upNext.name}  ${Math.ceil(waitT)}` : `카메라 앞에 서면 다음 노래  ${upNext.name}`, mid, H * (sit ? 0.53 : 0.8), H * 0.06, '#fff', 'center', all);
  if (state === 'stand') { if (standOk <= 0 && !foot) text('앉아서 손만 하려면 여기를 누르세요', mid, H * 0.95, H * 0.06, YEL, 'center', all); }
  else if (state === 'grip') badge('그만', W - H * 0.035, H * 0.075, H * 0.052, '#fff', 'right');
  else if (state === 'wait') text(loading, mid, H / 2, H * 0.08, '#fff', 'center', all);
  else if (state === 'result' && duo() && !luge) badge(wipe ? (PS[0].res.tie ? '똑같이 닦았어요' : `${Math.max(1, Math.abs(PS[0].res.score - PS[1].res.score))}% 차이`) : tennis ? `가장 길게 주고받기 ${TN.m.best}번` : `${record ? '새 기록!  ' : ''}${bubble ? (PS[0].res.score === PS[1].res.score ? '점수가 똑같아요' : `${Math.abs(PS[0].res.score - PS[1].res.score)}점 차이`) : `둘이 합쳐 ${both}점`}`, mid, H * 0.92, H * 0.052, '#fff');
  else if (state === 'calib') { if (!calib.done) for (let k = 0; k < CN - 3; k++) { circ(mid + (k - (CN - 4) / 2) * H * 0.05, H * 0.93, H * 0.016); g.fillStyle = calib.hits.length > k ? YEL : 'rgba(255,255,255,.35)'; g.fill(); } }
  else if (state === 'play') {
    const s = songAt(performance.now()); drawFx(dt);
    if (s < LEAD_IN && !luge) text(tennis ? (foot ? '톡 받고, 뻥 차요!' : '공이 오면 손을 휘둘러요!') : bubble ? '방울을 터뜨려요! 숫자가 점수예요' : gugu ? '블록 줄을 손으로 톡! 쌓아서 모두 몇 개인지 맞혀요' : wipe ? (duo() ? '손으로 쓱싹쓱싹! 창문을 먼저 다 닦아요' : '손으로 쓱싹쓱싹! 김 서린 창문을 닦아요') : motion ? '그림이 네모에 들어오면 따라 해요!' : '공이 동그라미에 들어오면 쳐요!', mid, H * (motion ? 0.17 : tennis ? 0.24 : bubble ? 0.8 : 0.94), H * 0.07, '#fff', 'center', all);
    if (!tennis) { const x = H * 0.035, w = W - x * 2, h = H * 0.011, y = H * 0.975; g.fillStyle = 'rgba(255,255,255,.22)'; g.beginPath(); g.roundRect(x, y, w, h, h / 2); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(x, y, Math.max(h, w * clamp(gugu ? Math.max(...PS.map(p => GU.prog(p.i))) : s / endAt, 0, 1)), h, h / 2); g.fill(); }
    const c = Math.ceil((LEAD_IN - s) / song.beat); if (c >= 1 && c <= 4) text(String(5 - c), mid, H * 0.42, H * 0.3, YEL);
    badge('그만', W - H * 0.035, H * 0.075, H * 0.052, '#fff', 'right');
  }
}
requestAnimationFrame(frame);

// 손가락으로 눌러도 된다
cv.addEventListener('pointerdown', e => {
  const x = e.clientX / innerWidth * W, y = e.clientY / innerHeight * H;
  if (state === 'stand' && !foot && y > H * 0.88) { setSit(true); ready(); return; }
  if ((state === 'play' || state === 'grip') && x > W * 0.85 && y < H * 0.12) { stopBuf(); go('song'); return; }
  if (menu) for (const P of PS) for (const m of menu) { if (duo() && (x < P.x0 || x > P.x0 + P.w)) continue; const L = LANES[m.lane], px = P.cx + L.x * U, out = L.x < 0 ? -1 : 1; if (sit ? Math.hypot(x - px, (y - CY - L.y * U) * 0.7) < R * U * 1.3 : Math.abs(y - CY - L.y * U) < R * U && (x - px) * out > -R * U) { m.f(true); return; } }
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
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (state === 'play' || state === 'grip' || state === 'calib') { stopBuf(); go('song'); } } else { ac?.resume(); wake(); } });
async function wake() { try { await navigator.wakeLock?.request('screen'); } catch {} }

function setSit(v, n = PS.length) { // 하는 방법과 사람 수를 정하고 처음 상태로
  sit = v; while (PS.length < n) PS.push(player(PS.length)); PS.length = n; P = PS[0]; standOk = 0; fx.length = 0; resize();
  each(() => { P.body.on = P.body.full = false; P.body.any = -9999; P.limbs = []; P.prev = null; P.view = null; P.inside.forEach(i => { i.in = false; i.s = i.out = -9; }); });
}
function toHome() { stopBuf(); shuffle = false; go('home'); $('bar').hidden = true; say(''); $('list').hidden = false; folder(false); drawList(); }
$('back').addEventListener('click', () => { if (state === 'song') toHome(); }); // 사람 수나 방법을 바꾸러 처음 목록으로
// ── 첫 화면: 누르면 음악 목록, 노래를 누르면 카메라를 켜고 바로 시작 ──
let finder = false, queued = false, busy = false; // queued: 목록에서 고른 노래가 기다리는 중
const say = t => { $('msg').textContent = t; };
const mode = { body: store.get('mode') || 'sit', level: store.get('level') || 'easy', n: store.get('players') || '1', play: store.get('play') || 'move', cam: store.get('cam') || 'front', zoom: store.get('zoom') || '1', maps: { luge: store.get('map') || 'sky', skate: store.get('map-skate'), glide: store.get('map-glide'), swing: store.get('map-swing'), gugu: store.get('map-gugu') || '2' } };
let opened = ''; // 지금 열린 카메라 설정
async function camera() {
  const want = mode.cam + mode.zoom; if (video.srcObject?.active && opened === want) return null;
  opened = ''; const r = await openCamera(video, { back: mode.cam === 'back', zoom: +mode.zoom }); opened = want; ZM = +mode.zoom; HWZ = r.got; CAP = mode.cam === 'back' && Math.min(video.videoWidth, video.videoHeight) >= 1000 ? 1920 : 1600; resize(); each(() => { P.view = null; P.body.on = false; }); return r;
}
const camSay = r => +mode.zoom === 1 ? `${mode.cam === 'back' ? '뒤' : '앞'} 카메라로 찍어요` : r.got < 0.97 ? `${mode.zoom}배로 더 넓게 찍어요` : `${mode.zoom}배로 작게 보여요. 이 카메라가 찍는 넓이는 그대로예요.`;
let openSongs = false; // 노래 폴더를 열었는지
function folder(v) { openSongs = v; $('songs').hidden = !v; $('pick').hidden = v; $('shut').hidden = !v; $('folder').setAttribute('aria-expanded', v); }
$('folder').addEventListener('click', () => { folder(true); $('songs').firstChild?.focus({ preventScroll: true }); }); $('shut').addEventListener('click', () => { folder(false); $('folder').focus({ preventScroll: true }); });
function drawList() {
  $('songs').replaceChildren(...fam.concat(famWait ? { wait: true } : [], my || [], { add: true }).map(o => {
    const b = document.createElement('button'), n = document.createElement('b'); b.style.setProperty('--c', o.color || '#30d158'); if (o.add) b.className = 'plus'; n.textContent = o.add ? (my ? '다른 음악 넣기' : '내 음악 넣기') : o.wait ? '노래 가져오는 중' : o.name; b.append(document.createElement('i'), n); b.disabled = busy || !!o.wait;
    b.addEventListener('click', () => { if (o.add) return $('file').click(); if (!busy) shuffle = false; begin(o); }); return b;
  }));
  const rides = RIDES.includes(mode.play); if (rides && openSongs) folder(false); $('folder').hidden = rides; $('rand').lastChild.textContent = rides ? '시작하기' : '랜덤으로 계속'; $('rand').classList.toggle('one', rides);
  $('rand').disabled = busy || !rides && !all().length; $('folder').disabled = $('shut').disabled = busy;
  const maps = MAPS[mode.play]; $('map').hidden = !maps; $('map').firstElementChild.textContent = mode.play === 'gugu' ? '단' : '맵'; if (maps) $('maps').replaceChildren(...[['rand', '랜덤']].concat(maps).map(([id, name]) => { const b = document.createElement('button'), r = mode.maps[mode.play] === 'rand'; b.textContent = name; b.disabled = busy; b.setAttribute('aria-pressed', id === 'rand' ? r : !r && mapOf(mode.play)[0] === id); b.addEventListener('click', () => { if (id === 'rand') { reroll(mode.play); RND.used[mode.play] = false; } mode.maps[mode.play] = id; store.set(mode.play === 'luge' ? 'map' : 'map-' + mode.play, id); drawList(); loadDeep(mode.play); }); return b; })); $('pose').hidden = ['foot', ...RIDES].includes(mode.play); // 족구는 서서만, 썰매차는 윗몸만 보이면 된다
  for (const b of document.querySelectorAll('[data-k]')) { b.setAttribute('aria-pressed', mode[b.dataset.k] === b.dataset.v); b.disabled = busy; if (b.dataset.k === 'play') b.hidden = groupOf(b.dataset.v) !== groupOf(mode.play); }
  for (const b of document.querySelectorAll('[data-g]')) { b.setAttribute('aria-pressed', b.dataset.g === groupOf(mode.play)); b.disabled = busy; }
}
// 놀이는 두 묶음: 노래를 들으며 하는 놀이와 탈것 놀이. 묶음을 바꾸면 그 묶음에서 마지막에 한 놀이로
const RIDES = ['luge', 'glide', 'skate', 'swing', 'run'], groupOf = p => RIDES.includes(p) ? 'ride' : 'song';
for (const b of document.querySelectorAll('[data-g]')) b.addEventListener('click', () => { const g = b.dataset.g; if (g === groupOf(mode.play)) return; store.set('play-' + groupOf(mode.play), mode.play); mode.play = store.get('play-' + g) || (g === 'ride' ? 'luge' : 'move'); store.set('play', mode.play); drawList(); loadDeep(mode.play); });
for (const b of document.querySelectorAll('[data-k]')) b.addEventListener('click', () => { if (b.dataset.k === 'play') store.set('play-' + groupOf(b.dataset.v), b.dataset.v); mode[b.dataset.k] = b.dataset.v; store.set({ body: 'mode', level: 'level', n: 'players', play: 'play', cam: 'cam', zoom: 'zoom' }[b.dataset.k], b.dataset.v); drawList(); loadDeep(mode.play); if (['cam', 'zoom'].includes(b.dataset.k)) tryCamera(); });
async function tryCamera() { // 누르면 바로 바꿔 보고 되는지 알려 준다
  if (busy || SIM !== null && !window.simCam) return; busy = true; drawList(); say('카메라를 바꾸고 있어요');
  try { const r = await camera(); const word = r ? camSay(r) : ''; say(word); setTimeout(() => { if ($('msg').textContent === word) say(''); }, 4500); } catch (e) { console.error(e); say(camError(e) || '카메라를 바꾸지 못했어요'); }
  busy = false; drawList();
}
const camError = e => ({ NotAllowedError: '카메라가 막혀 있어요. 주소창 왼쪽 단추에서 카메라를 허용해 주세요.', NotFoundError: '카메라를 찾지 못했어요.', NotReadableError: '다른 앱이 카메라를 쓰고 있어요. 그 앱을 닫고 다시 눌러 주세요.', Insecure: '이 주소에서는 카메라를 쓸 수 없어요. https 주소로 열어 주세요.' })[e.name];
$('rand').addEventListener('click', () => { const rides = $('rand').classList.contains('one'); if (busy || !rides && !all().length) return; shuffle = true; begin(rides ? CALM : draw1()); });
let open = false;
mine.unlock().then(ok => { open = ok; showPut(); if (!ok) { $('start').hidden = true; $('intro').textContent = '가족만 쓰는 게임이에요. 받은 가족 링크로 열어 주세요.'; } });
// 홈 화면 바로가기: 크롬이면 바로 추가하고, 다른 브라우저면 크롬으로 넘긴다
function showPut() {
  const b = $('put'), ua = navigator.userAgent, other = /Android/.test(ua) && /SamsungBrowser|NAVER|Whale|OPR|Firefox|EdgA/.test(ua), own = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches && !document.fullscreenElement;
  b.hidden = !open || own || !(window.askAdd || other); b.textContent = other ? '크롬으로 열기' : '홈 화면에 추가';
  b.onclick = async e => {
    e.stopPropagation(); if (other) { const k = location.hash.slice(1) || store.get('familyKey') || ''; location.href = `intent://${location.host}${location.pathname}#${k}#Intent;scheme=https;package=com.android.chrome;end`; return; }
    const q = window.askAdd; window.askAdd = null; b.hidden = true; await q?.prompt();
  };
}
addEventListener('canadd', showPut); addEventListener('appinstalled', () => { $('put').hidden = true; });
$('home').addEventListener('click', () => {
  if (!open) return;
  ac ||= new AudioContext({ latencyHint: 'interactive' }); if (!gain) { gain = ac.createGain(); gain.connect(ac.destination); } ac.resume();
  $('home').hidden = true; $('list').hidden = false; drawList(); loadDeep(mode.play); folder(false);
  const show = () => { if (!$('list').hidden) drawList(); else if (state === 'song') go('song'); };
  mine.load().then(f => f && mine.makeSong(f, ac)).then(m => { if (m && !my) { my = m; show(); } }).catch(() => {});
  famWait = true; mine.family().then(l => { fam = l; }).catch(e => { console.error(e); say('가족 노래를 가져오지 못했어요. 인터넷을 확인하고 다시 열어 주세요.'); }).finally(() => { famWait = false; show(); });
  drawList();
});
async function begin(o) {
  if (busy) return; busy = true; song = o; level = mode.level; motion = mode.play === 'move'; bubble = mode.play === 'bubble'; wipe = mode.play === 'wipe'; gugu = mode.play === 'gugu'; foot = mode.play === 'foot'; swing = mode.play === 'swing'; glide = mode.play === 'glide'; jog = mode.play === 'run'; board = jog || mode.play === 'skate'; luge = swing || glide || board || mode.play === 'luge'; tennis = foot || luge || mode.play === 'tennis'; [PERFECT, GOOD, OK] = motion ? [0.2, 0.35, 0.55] : [0.13, 0.23, 0.34]; syncOffset(); resize(); setSit(luge || mode.body === 'sit' && !foot, +mode.n); drawList(); ac.resume(); if (luge) stopBuf(); else preview(o);
  try {
    if (SIM === null) {
      const full = (async () => { try { await document.documentElement.requestFullscreen?.(); await screen.orientation?.lock?.('landscape'); } catch {} })();
      await Promise.race([full, new Promise(r => setTimeout(r, 1000))]); // 답이 없는 브라우저에서도 멈추지 않게
      if (!video.srcObject?.active || opened !== mode.cam + mode.zoom) { say('카메라를 켜고 있어요'); await camera(); }
      if (!finder) { say('거의 다 됐어요. 처음에는 조금 걸려요.'); await loadPose(PS.length); finder = true; track(video, onPose); } else await setCount(PS.length);
    }
    wake(); await Promise.race([document.fonts.load('800 40px "Pretendard Variable"', '0123456789점최고좋아딱강슛그만연속라켓은오른왼손').catch(() => {}), new Promise(r => setTimeout(r, 1500))]); $('list').hidden = true; resize();
    if (sit) startSong(); else { queued = true; go('stand'); }
  } catch (e) {
    console.error(e); stopBuf(); video.srcObject?.getTracks().forEach(t => t.stop());
    say(camError(e) || '몸 인식을 불러오지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요.');
  }
  busy = false; if (!$('list').hidden) drawList();
}
const ready = () => { if (queued) { queued = false; startSong(); } else go('song'); }; // 서서 하기: 온몸이 보이면 고른 노래를 시작

// 시험용 가짜 몸: 소리를 SIM초 늦게 듣고 움직인다
if (SIM !== null) {
  setInterval(() => { const n = performance.now(); if (n - lastF > 60) tick(n); }, 33); // 창이 가려져 있어도 시험이 돌게
  const REST = [[-0.45, 0.1], [0.45, 0.1], [-0.25, 1.62], [0.25, 1.62]]; window.simPick = null; window.simSkip = [0, 0]; window.simGone = -1; // simGone: 안 보이는 사람
  const aim = l => moving() ? [[-0.6, -2], [0.6, -2], [-1.4, -1], [1.4, -1], [-(window.simLeg || 1.2), 1.4], [window.simLeg || 1.2, 1.4]][l] : [LANES[l].x, LANES[l].y];
  setInterval(() => {
    const now = performance.now(), list = [];
    each(me => {
      if (me.i === window.simGone) return; const tgt = REST.map(r => [...r]), skip = window.simSkip[me.i];
      const reach = (lane, d) => { const j = LANES[lane].foot ? lane - 2 : lane % 2, k = d > -0.24 && d < 0.2 ? (d < 0.05 ? clamp((d + 0.24) / 0.24, 0, 1) : 1 - clamp((d - 0.05) / 0.15, 0, 1)) : 0; if (k) for (const a of [0, 1]) tgt[j][a] = REST[j][a] + (aim(lane)[a] - REST[j][a]) * k; };
      if (state === 'grip' && me.i !== window.simIdle) { tgt[0] = [-0.55, -0.5]; tgt[1] = [0.55, -0.5]; } else if (state === 'grip') tgt[0] = [-0.55, 9]; else if (rallying() && swing) { me.simQ = (me.simQ || []).concat([[now, skip === 1 ? [{ x: -0.8, y: 1.1 }, { x: 0.8, y: 1.1 }] : SW.ideal(me.i)]]).filter(q => now - q[0] < 2000); const q = (me.simQ.filter(q => now - q[0] >= SIM * 1000 + 350).pop() || me.simQ[0])[1]; [0, 1].forEach(k => { tgt[k] = [q[k].x * 0.7, -1 + q[k].y * 0.7]; });
      } else if (rallying() && glide) { const w0 = skip === 1 ? 0 : GG.ideal(me.i), u0 = skip === 1 ? 0 : GG.idealUp(me.i); me.simQ = (me.simQ || []).concat([[now, w0, u0]]).filter(q => now - q[0] < 1200); const q = me.simQ.filter(q => now - q[0] >= SIM * 1000).pop() || [0, 0, 0], y = -1 - 0.7 * (0.5 + Math.sign(q[2]) * (0.14 + 0.75 * Math.abs(q[2]))), e = 0.35 * Math.sign(q[1]) * (0.12 + 0.85 * Math.abs(q[1])); tgt[0] = [-0.6, y - e]; tgt[1] = [0.6, y + e];
      } else if (rallying() && board) { // 몸은 아래에서 움직인다
      } else if (rallying() && luge) { // 두 손으로 핸들을 돌린다
        me.simQ = (me.simQ || []).concat([[now, skip === 1 ? 0 : LG.ideal(me.i)]]).filter(q => now - q[0] < 1200); const q = me.simQ.filter(q => now - q[0] >= SIM * 1000).pop()?.[1] || 0, an = Math.sign(q) * (Math.abs(q) * 0.62 + 0.06) + (Math.random() - 0.5) * (window.simShake || 0); for (const [j, e] of [[0, -1], [1, 1]]) tgt[j] = [e * 0.55 * Math.cos(an), -0.5 + e * 0.55 * Math.sin(an)];
      } else if (rallying() && foot && window.simHand === undefined) { // 발을 들어 찬다
        const t = TN.due(me.i), d = t === null || skip === 1 ? 9 : songAt(now) - SIM - t - (window.simLate || 0), k = TN.m.a[me.i].foot === 27 ? 0 : 1; if (d > -0.15 && d < 0.5) { const u = Math.sin(clamp((d + 0.15) / 0.6, 0, 1) * Math.PI); tgt[2 + k] = [REST[2 + k][0] + (k ? 0.25 : -0.25) * u, REST[2 + k][1] - 0.95 * u]; }
      } else if (rallying()) { // 천천히 뒤로 뺐다가 빠르게 휘두른다
        const t = TN.due(me.i), d = t === null || skip === 1 ? 9 : songAt(now) - SIM - t - (window.simLate || 0), ma = TN.m.a[me.i], hh = ma.hand === 16 ? 1 : -1, o = window.simDir || -hh * (TN.m.phase === 'serve' ? 1 : ma.side), hk = window.simHand ?? (hh > 0 ? 1 : 0), A = [-o * 1.2, -0.6], B = [o * 0.8, -0.8], mix = (a, b, k) => [0, 1].map(q => a[q] + (b[q] - a[q]) * k);
        if (d > -0.7 && d <= -0.05) tgt[hk] = mix(REST[hk], A, clamp((d + 0.7) / 0.6, 0, 1)); else if (d > -0.05 && d < 0.6) { me.simS = now; tgt[hk] = mix(A, B, clamp((d + 0.05) / 0.2, 0, 1)); } else if (now - me.simS < 700) tgt[hk] = mix(B, REST[hk], (now - me.simS) / 700);
      } else if (wiping() && me.fog && skip !== 1) { // 가장 가까운 뿌연 칸으로 손을 옮기며 좌우로 문지른다
        const w = pane(), F = me.fog, H0 = me.simH ||= [[-0.8, -1.2], [0.8, -1.2]]; me.simW = (me.simW || 0) + 0.033;
        H0.forEach((h, j) => {
          if (h.goal == null || F.a[h.goal] < 0.25) { let best = null, bd = 1e9; for (const side of [true, false]) { for (let i = 0; i < FX * FY; i++) { if (F.a[i] < 0.25) continue; const [cx, cy] = cellAt(w, i); if (side && (cx < 0) !== (j === 0)) continue; const d = Math.hypot(cx - h[0], cy - h[1]); if (d < bd) { bd = d; best = i; } } if (best !== null) break; } h.goal = best; }
          if (h.goal !== null) { const [cx, cy] = cellAt(w, h.goal); h[0] += clamp(cx - h[0], -0.1, 0.1); h[1] += clamp(cy - h[1], -0.1, 0.1); }
          tgt[j] = [h[0] + Math.sin(me.simW * 18 + j) * 0.2, h[1] + Math.cos(me.simW * 11 + j) * 0.06];
        });
      } else if (popping()) { const s = songAt(now - SIM * 1000); if (wide()) { const lo = me.notes.filter(n => !n.done && s > n.t - 1).sort((a, b) => bubbleAt(b, s).y - bubbleAt(a, s).y)[0]; me.simX = (me.simX || 0) + clamp((lo ? bubbleAt(lo, s).x : 0) - (me.simX || 0), -0.25, 0.25); tgt.forEach(q => { q[0] += me.simX; }); } if (skip !== 1) for (const n of me.notes) if (!n.done && s > n.t) { const b = bubbleAt(n, s), j = b.x < (me.simX || 0) ? 0 : 1; if (b.y > -1.9 && b.y < 0.4 && (!wide() || Math.abs(b.x - me.simX) < 1.6)) tgt[j] = [b.x, b.y]; } }
      else if (guguing()) { const q = GU.ideal(me.i, now / 1000, window.simWrong); if (q) tgt[q.hand] = [q.x, q.y]; }
      else if (state === 'play') { const s = songAt(now) - SIM; me.notes.forEach((n, i) => { if (Math.abs(s - n.t) < 0.3 && !(skip && i % skip === 0)) (n.lanes || [n.lane]).forEach(l => reach(l, s - n.t - 0.08)); }); }
      else if (state === 'calib') { const s = songAt(now) - SIM - C0, i = Math.round(s / CP); if (i >= 0) reach(2 + i % 2, s - i * CP - 0.08); }
      else if (menu && window.simPick !== null && me.i === PS.length - 1) tgt[window.simPick % 2] = [LANES[window.simPick].x, LANES[window.simPick].y];
      const jq = jog && rallying() && skip !== 1 ? RN.ideal(me.i, SIM) : null, bq = board && !jog && rallying() ? ((me.simQ = (me.simQ || []).concat([[now, skip === 1 ? 0 : SK.ideal(me.i), skip === 1 ? 0 : SK.idealLow(me.i)]]).filter(q => now - q[0] < 1200)).filter(q => now - q[0] >= SIM * 1000).pop() || [0, 0, 0]) : null;
      if (sit) sitAt(); const at = 0.89 + (duo() ? me.i * 0.88 - 0.44 : 0), lm = Array.from({ length: 33 }, () => ({ x: at, y: 0.3, v: 1 }));
      const ox = wide() ? me.simX || 0 : 0, put = (i, x, y) => { lm[i] = sit || wide() ? { x: me.body.x + x * me.body.T, y: me.body.y + y * me.body.T, v: 1 } : { x: at + x * 0.2, y: 0.53 + y * 0.2, v: 1 }; };
      put(0, ox, -1.6); put(11, ox - 0.35, -1); put(12, ox + 0.35, -1); put(23, ox - 0.2, 0); put(24, ox + 0.2, 0); tgt.forEach((q, j) => { const s = [[ox - 0.35, -1], [ox + 0.35, -1], [ox - 0.2, 0], [ox + 0.2, 0]][j]; put(j < 2 ? 13 + j : 23 + j, (q[0] + s[0]) / 2, (q[1] + s[1]) / 2); });
      tgt.forEach((q, j) => (j < 2 ? [15 + j, 17 + j, 19 + j] : [25 + j, 29 + j]).forEach(i => put(i, q[0], q[1]))); if (bq) { const lo = bq[2] > 0.02 ? (0.15 + bq[2] * 0.75) * 0.78 : 0, th = Math.sign(bq[1]) * (Math.abs(bq[1]) * 0.34 + 0.05) / 1.15, c = Math.cos(th), q = Math.sin(th), T = 1 - lo * 0.3, dy = lo * 0.7, pt = (x, y) => [x * c + y * q, dy - y * c + x * q]; put(0, ...pt(0, T + 0.6)); put(11, ...pt(-0.35, T)); put(12, ...pt(0.35, T)); put(23, -0.2, dy); put(24, 0.2, dy); } else if (board && state === 'grip' && me.i === window.simIdle) put(0, 0, -9);
      if (jq) { const J = me.simJ ||= { x: 0, hop: -9 }; J.x += clamp(jq.lane * 0.72 - J.x, -0.1, 0.1); if (jq.hop && now - J.hop > 700) J.hop = now; const ht = (now - J.hop) / 450, dy = jq.low ? 0.55 : ht < 1 ? -Math.sin(ht * Math.PI) * 0.5 : 0, sw = Math.sin(now / 1000 * (window.simRun ?? 9)) * (window.simRun === 0 ? 0 : 1), X = J.x; // 달리기: 옆으로 옮기고, 뛰고, 숙이고, 팔다리를 번갈아 흔든다
        put(0, X, dy - 1.6); put(11, X - 0.35, dy - 1); put(12, X + 0.35, dy - 1); put(23, X - 0.2, dy); put(24, X + 0.2, dy); put(13, X - 0.42, dy - 0.6); put(14, X + 0.42, dy - 0.6); put(15, X - 0.45, dy - 0.3 + sw * 0.25); put(16, X + 0.45, dy - 0.3 - sw * 0.25); put(25, X - 0.2, 0.8 - Math.max(0, sw) * 0.3); put(26, X + 0.2, 0.8 - Math.max(0, -sw) * 0.3); put(27, X - 0.2, 1.6 - Math.max(0, sw) * 0.4); put(28, X + 0.2, 1.6 - Math.max(0, -sw) * 0.4); }
      list.unshift(lm); // 일부러 순서를 뒤집어 준다
    });
    onPose(list, now, 16 / 9);
  }, 33);
}
window.beat = { mine, openCamera, get court() { return court; }, tick, get players() { return PS; }, get ac() { return ac; }, get song() { return song; }, get state() { return state; }, get play() { return PS[0].play; }, get res() { return PS[0].res; }, get offset() { return offset; }, get body() { return PS[0].body; }, get limbs() { return PS[0].limbs; }, get calib() { return calib; }, get notes() { return PS[0].notes; }, get playing() { return !!src; }, TN, LG, GG, SK, RN, get rs() { return rs; }, get deck() { return deck; }, SW, get town() { return town; }, get air() { return air; }, get ride() { return ride; }, get bubble() { return bubble; }, bubbleAt, get now() { return songAt(performance.now()); }, get next() { return upNext?.name; }, get shuffle() { return shuffle; }, get end() { return endAt; }, get heard() { return heard?.id; }, go, onPose, chart };
