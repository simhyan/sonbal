// 테니스와 족구(foot: 발로만 친다): 공이 오면 손을 휘둘러 넘긴다. 캐릭터는 저절로 공 쪽으로 뛰고, 팔은 내 팔을 그대로 따라 한다
// 자리: x 옆, z 앞뒤(0이 그물, 0번은 -Z, 1번은 +Z), h 높이(미터). 1번 사람의 화면에서는 x와 z를 뒤집어 본다
export const Z = 7.6, WIDE = 4.1;
const REACH = 3.3, BACK = 6.5, EYE = 2.57, FOC = 1.95, BOUNCE = 0.62, GOAL = 5, TAU = Math.PI * 2;
const JOINTS = [0, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
const IDLE = { 0: [0, -0.55], 11: [-0.36, 0], 12: [0.36, 0], 13: [-0.55, 0.45], 14: [0.55, 0.45], 15: [-0.3, 0.75], 16: [0.45, 0.7], 23: [-0.2, 1], 24: [0.2, 1], 25: [-0.27, 1.72], 26: [0.27, 1.72], 27: [-0.32, 2.45], 28: [0.32, 2.45] }; // 어깨 가운데가 0, 몸통 길이가 1
const SHIRT = [['#ff6b78', '#c42f45'], ['#4fc0ff', '#1c74b8']];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sgn = i => i ? -1 : 1;

export function makeTennis({ g, text, size, spark, hitSound, bounceSound, pointSound, store, view }) { // view(): 입체 화면(court3d.js). 없으면 평면으로 그린다
  let m = null, ex = [0.05, 0.05], KEY = ['swingExtra', 'swingExtra']; // ex: 공을 보고 휘두르기까지 늦는 만큼. 치면서 조금씩 맞춰진다
  const actor = (cpu, i) => ({ i, cpu, x: 0, goal: 0, vx: 0, hand: 16, side: 1, hint: -9, pose: copy(IDLE), want: copy(IDLE), T: 0, was: null, cool: 0, swing: -9, seen: 0 });
  const copy = o => Object.fromEntries(JOINTS.map(k => [k, [...o[k]]]));

  function start(n, level, foot = false) {
    m = { level, foot, a: [actor(false, 0), actor(n < 2, 1)], score: [0, 0], phase: 'ready', t: 0, server: 0, turn: 0, rally: 0, best: 0,  ball: null, over: false, won: -1, win: 0.5 }; KEY = foot ? ['kickExtra1', 'kickExtra2'] : ['swingExtra', 'swingExtra']; ex = KEY.map(k => +(store.get(k) || 0.05)); view?.()?.reset(foot);
  }
  const base = () => ({ easy: 2.5, normal: 2.05, hard: 1.65 })[m.level] * (m.foot ? 1.1 : 1);
  const windowNow = () => (({ easy: 0.5, normal: 0.4, hard: 0.3 })[m.level] + (m.foot ? 0.06 : 0)) * Math.max(0.6, 0.97 ** m.rally);

  // ── 공 ──
  function ballAt(s) {
    const b = m.ball; if (!b) return null;
    if (b.held) { const a = m.a[m.server], k = sgn(m.server); return { x: a.x + k * (a.hand === 16 ? 0.55 : -0.55), z: -k * (Z - 0.3), h: (m.foot ? 0.13 : 1) + Math.abs(Math.sin(s * 3.2)) * (m.foot ? 0.6 : 0.55) }; }
    const u = clamp((s - b.t0) / b.D, 0, 1.7), p = { x: b.x0 + (b.x1 - b.x0) * u, z: b.z0 + (b.z1 - b.z0) * u };
    if (b.set) { p.h = u < 1 ? b.h0 * (1 - u) + b.h1 * u + 4 * b.A * u * (1 - u) : u < 1.12 ? b.h1 * (1.12 - u) / 0.12 : 1.4 * (u - 1.12) * (1.7 - u); p.h = Math.max(0.14, p.h); return p; }
    if (u < BOUNCE) { const v = u / BOUNCE; p.h = b.h0 * (1 - v) + 4 * b.A * v * (1 - v); } else { const v = (u - BOUNCE) / (1 - BOUNCE); p.h = b.h1 * v + (m.foot ? 2.4 : 1.5) * v * (1 - v); }
    p.h = Math.max(0.08, p.h); return p;
  }
  const hs = a => a.hand === 16 ? 1 : -1; // 라켓이 화면 오른쪽 손이면 1
  function shoot(i, s, kind, dir, word = '') { // kind: strong 세게, normal, weak 살살. dir: 치는 사람이 볼 때 -1 왼쪽, 1 오른쪽, 0 가운데
    const p = ballAt(s), j = 1 - i, r = Math.random(), x1 = sgn(i) * (dir ? dir * (m.foot ? 1.7 + r * 1.4 : 1.2 + r * 1.5) : (r - 0.5) * 1.8), far = Math.abs(x1 - m.a[j].x) > 2.3;
    const D = Math.max(m.level === 'easy' ? 1.35 : 1.05, base() * 0.965 ** m.rally * { strong: 0.8, normal: 1, weak: 1.18 }[kind] * (far ? 0.93 : 1));
    m.ball = { from: i, to: j, t0: s, D, x0: p.x, z0: p.z, h0: p.h, x1, z1: sgn(i) * Z, h1: m.foot ? 0.42 + Math.random() * 0.15 : 0.95 + Math.random() * 0.25, A: { strong: 1.75, normal: 2.3, weak: 3.4 }[kind] + (m.foot ? 0.45 : 0), kind, bounced: false, miss: false };
    m.phase = 'rally'; m.rally++; m.best = Math.max(m.best, m.rally); m.a[i].goal = m.a[i].x * 0.4;
    const a = m.a[j], me = m.a[i]; me.hitS = s; me.hitAt = p; a.side = !m.foot && !a.cpu || Math.random() < (m.foot ? 0.7 : 0.6) ? 1 : -1; // 공이 라켓 든 손 쪽에 오게 선다
    a.goal = clamp(x1 - sgn(j) * hs(a) * a.side * (m.foot ? 0.28 : a.side > 0 ? 0.85 : 0.7), -REACH, REACH); if (m.foot) a.foot = hs(a) * a.side > 0 ? 28 : 27;
    if (a.cpu) m.ball.miss = Math.random() < { easy: 0.3, normal: 0.2, hard: 0.1 }[m.level] + (kind === 'strong' ? 0.13 : 0) + (far ? (m.foot ? 0.2 : 0.1) : 0) + m.rally * 0.012;
    hitSound(kind === 'strong'); spark(i, p, word, kind === 'strong' ? 14 : 6);
  }
  function point(i, s) { m.score[i]++; m.won = i; m.phase = 'point'; m.t = s; m.rally = 0; pointSound(m.a[i].cpu); }

  // ── 휘두르기 ── 손이 빠르게 움직이기 시작한 때를 친 때로 본다
  function pose(i, p, cap, sit, s) {
    if (!m) return; const a = m.a[i], cx = (p[11].x + p[12].x) / 2, cy = (p[11].y + p[12].y) / 2;
    const raw = sit ? Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y) / 0.72 : Math.hypot(cx - (p[23].x + p[24].x) / 2, cy - (p[23].y + p[24].y) / 2); if (raw < 0.03) return;
    a.T = a.T ? a.T + (raw - a.T) * 0.1 : raw; const at = k => [(p[k].x - cx) / a.T, (p[k].y - cy) / a.T]; a.seen = cap;
    for (const k of JOINTS) if (!(sit && k > 22) && p[k].v >= 0.2) a.want[k] = at(k).map(v => clamp(v, -3, 3));
    if (m.foot) return kick(i, a, p, cap, at, s);
    const now = { cap, 15: p[15].v >= 0.15 ? at(15) : null, 16: p[16].v >= 0.15 ? at(16) : null }, was = a.was;
    if (!was || cap - was.cap > 280) { a.was = now; return; } if (cap - was.cap < 12) return;
    const dt = (cap - was.cap) / 1000; let best = null; // 어느 손이든 빠른 쪽으로 친다
    // 발을 차면 몸이 흔들려 손도 같이 움직인다. 다리가 빠르게 움직인 때는 손이 그보다 훨씬 빨라야 휘두른 것으로 본다
    const hipX = (p[23].x + p[24].x) / 2, hipY = (p[23].y + p[24].y) / 2, legs = sit ? null : [25, 26, 27, 28].map(k => p[k].v >= 0.3 ? [(p[k].x - hipX) / a.T, (p[k].y - hipY) / a.T] : null); let leg = 0;
    if (legs && a.legs) legs.forEach((l, q) => { const o = a.legs[q]; if (l && o) leg = Math.max(leg, Math.hypot(l[0] - o[0], l[1] - o[1]) / dt * (q < 2 ? 1.5 : 1)); }); a.legs = legs;
    a.legV = Math.max(leg, (a.legV || 0) * Math.exp(-dt * 5));
    for (const k of [15, 16]) { if (!now[k]) { now[k] = was[k]; continue; } if (!was[k]) continue; const dx = (now[k][0] - was[k][0]) / dt, dy = (now[k][1] - was[k][1]) / dt, v = Math.hypot(dx, dy); if (v > 4.5 && (a.legV < 2.6 || v > a.legV * 1.7) && (!best || v > best.v)) best = { k, v, dx }; }
    a.was = now; if (best && s > a.cool) swing(i, best, s);
  }
  // ── 발로 차기 ── 한 발은 바닥에 있고 다른 발이 빠르게 올라갈 때만 찬 것으로 본다. 손은 아무리 흔들어도 치지 못한다
  function kick(i, a, p, cap, at, s) {
    const q = k => p[k].v >= 0.4 ? at(k) : null, keep = a.was && cap - (a.feet || 0) < 130 ? a.was : {}, n = { cap, 27: q(27), 28: q(28), 15: q(15), 16: q(16), y: Math.max(p[27].y, p[28].y) / a.T }, was = a.was;
    if (n[27] && n[28]) a.feet = cap; else for (const k of [27, 28]) n[k] ||= keep[k]; // 차는 발이 잠깐 안 보여도 이어 본다
    if (!was || cap - was.cap > 280) { a.was = n; a.log = []; a.floor = n.y; return; } if (cap - was.cap < 12) return; a.was = n;
    const dt = (cap - was.cap) / 1000; a.log = a.log.filter(o => cap - o.cap < 175); a.log.push(n); a.floor = Math.max(n.y, a.floor - dt * 0.5); // floor: 바닥에 있는 발의 높이
    if ([15, 16].some(k => n[k] && was[k] && Math.hypot(n[k][0] - was[k][0], n[k][1] - was[k][1]) / dt > 6)) a.wave = s; if (!n[27] || !n[28]) return;
    const low = n[27][1] < n[28][1] ? 28 : 27, k = 55 - low, high = o => o[low] && o[k] ? o[low][1] - o[k][1] : 0, lift = high(n), rise = lift - Math.min(...a.log.map(high)); if (lift < 0.16) a.up = false; // rise: 조금 전보다 얼마나 올라갔나
    if (a.up || lift < 0.25 || rise < 0.16 || a.floor - n.y > 0.2 || s < a.cool) { if (s - a.wave < 0.1 && lift < 0.16 && rise < 0.06) swing(i, { k: 0 }, s); return; }
    a.up = true; a.foot = k; swing(i, { k: a.hand, v: 1, dx: k === 28 ? 1 : -1 }, s); // 왼발로 차면 왼쪽, 오른발로 차면 오른쪽으로 간다
  }
  function swing(i, w, s) {
    const a = m.a[i], extra = ex[i], learn = v => { ex[i] = clamp(v, -0.15, 0.4); if (!m.foot) ex[1 - i] = ex[i]; store.set(KEY[i], ex[i].toFixed(3)); };
    const dir = Math.abs(w.dx) < w.v * 0.45 ? 0 : Math.sign(w.dx), mine = m.phase === 'serve' && m.server === i && m.now - m.t > 0.8, b = m.ball, due = m.phase === 'rally' && b.to === i;
    if (!w.k) { if (mine || due && s - extra - (b.t0 + b.D) > -windowNow()) a.hint = m.now; return; } // 족구에서 손을 휘두른 것
    a.cool = s + (m.foot ? 0.2 : 0.35); a.swing = s; if (!m.foot) a.hand = w.k;
    if (mine) { shoot(i, m.now, 'normal', dir); a.cool = s + 0.6; return; }
    if (!due) return;
    const e = s - extra - (b.t0 + b.D), W = windowNow(); if (e > W || e < -W - (m.foot ? 0.15 : 0)) { if (e > 0 && e < 1) learn(extra + e * 0.25); return; } // 늘 늦으면 다음 공부터 더 기다려 준다
    learn(extra + e * 0.12); if (m.foot && !b.set) { lob(i, m.now); return; }
    const kind = Math.abs(e) > W * 0.75 ? 'weak' : Math.abs(e) < W * (m.foot ? 0.45 : 0.35) || !m.foot && w.v > 11 ? 'strong' : 'normal';
    shoot(i, m.now, kind, dir, kind === 'strong' ? (m.foot ? '강슛!' : '딱!') : ''); a.cool = s + 0.6;
  }
  function lob(i, s) { // 족구: 첫 발은 머리 위로 톡 받아 올리고, 떨어질 때 한 번 더 찬다
    const p = ballAt(s), a = m.a[i], side = a.foot === 27 ? -1 : 1; a.hitS = s; a.hitAt = p; a.goal = clamp(a.x, -REACH, REACH);
    m.ball = { from: m.ball.from, to: i, set: true, t0: s, D: { easy: 1.5, normal: 1.3, hard: 1.12 }[m.level], x0: p.x, z0: p.z, h0: p.h, x1: a.goal + sgn(i) * side * 0.24, z1: -sgn(i) * Z, h1: 0.5, A: 1.55, kind: 'weak', bounced: true, miss: false };
    hitSound(false); spark(i, p, '', 4);
  }

  // ── 진행 ──
  function serve(s) { m.phase = 'serve'; m.t = s; m.server = m.turn++ % 2; m.rally = 0; m.ball = { held: true }; m.a.forEach(a => { a.goal = 0; }); }
  function update(s, dt, lead, lag) { // lag: 화면과 카메라가 늦는 만큼
    m.now = s; m.win = windowNow(); const b = m.ball;
    for (const a of m.a) { const to = clamp((a.goal - a.x) * 5, -4.8, 4.8); a.vx += (to - a.vx) * Math.min(1, dt * 10); a.x += a.vx * dt; if (a.cpu) cpuPose(a, s); const k = 1 - Math.exp(-dt * 22); for (const j of JOINTS) for (const q of [0, 1]) a.pose[j][q] += (a.want[j][q] - a.pose[j][q]) * k; }
    if (m.phase === 'ready') { if (s > lead) serve(s); }
    else if (m.phase === 'serve') { const a = m.a[m.server], t = s - m.t; if (a.cpu) { if (t > 1.5 && a.swing < m.t) a.swing = s; if (t > 1.7) shoot(m.server, s, 'normal', Math.random() < 0.5 ? -1 : 1); } else if (t > 7) shoot(m.server, s, 'weak', 0); }
    else if (m.phase === 'rally') {
      if (!b.bounced && s > b.t0 + b.D * BOUNCE) { b.bounced = true; bounceSound(); }
      const a = m.a[b.to], hit = b.t0 + b.D;
      if (a.cpu) { if (s > hit - 0.18 && a.swing < b.t0) a.swing = s + (b.miss ? 0.12 : 0); if (!b.miss && s >= hit) m.foot && !b.set && Math.random() < 0.5 ? lob(b.to, s) : shoot(b.to, s, m.foot && b.set || Math.random() < { easy: 0.05, normal: 0.2, hard: 0.4 }[m.level] ? 'strong' : 'normal', [-1, 0, 1][Math.random() * 3 | 0]); else if (b.miss && s > hit + 0.35) point(b.from, s); }
      else if (s > hit + windowNow() + ex[b.to] + lag + 0.12) b.set ? shoot(b.to, s, 'weak', 0) : point(b.from, s); // 받아 올린 공은 놓쳐도 살짝 넘어간다
    } else if (m.phase === 'point' && s - m.t > 1.9) { if (Math.max(...m.score) >= GOAL) m.over = true; else serve(s); }
  }
  function cpuPose(a, s) {
    const t = (s - a.swing) / 0.42, w = a.want; for (const k of JOINTS) w[k] = [...IDLE[k]]; const bob = Math.sin(s * 5) * 0.03; w[16][1] += bob; w[15][1] += bob;
    if (m.foot) { const k = a.foot || 28, o = k === 28 ? 1 : -1, u = t > 0 && t < 1.5 ? Math.sin(clamp(t / 1.5, 0, 1) * Math.PI) : 0; w[k] = [IDLE[k][0] + o * 0.12 * u, IDLE[k][1] - 1.15 * u]; w[k - 2] = [IDLE[k - 2][0] + o * 0.08 * u, IDLE[k - 2][1] - 0.45 * u]; return; }
    const o = a.side, A = o > 0 ? [1.2, 0.2] : [-0.75, 0.35], B = o > 0 ? [-0.55, -0.3] : [1.15, -0.35], due = m.phase === 'rally' && m.ball.to === a.i ? clamp(1 - (m.ball.t0 + m.ball.D - s - 0.2) / 0.6, 0, 1) : 0, mix = (p, q, k) => p.map((v, i) => v + (q[i] - v) * k), busy = t > 0 && t < 1.6;
    if (due && !busy) w[16] = mix(w[16], A, due); // 미리 뒤로 뺀다
    if (busy) w[16] = mix(A, B, clamp(t, 0, 1)); if (due || busy) w[14] = [(w[16][0] + 0.36) / 2 + 0.1, w[16][1] / 2 + 0.22];
  }

  // ── 그리기 ──
  let v = null; // 지금 그리는 사람의 화면
  const proj = (x, h, z) => { const k = sgn(v.i), d = Math.max(1.1, z * k + Z + BACK), f = FOC * v.H / d; return [v.cx + x * k * f * v.wide, v.H * 0.16 + (EYE - h) * f, f]; };
  const circ = (x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, TAU); };
  const poly = (c, pts) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fillStyle = c; g.fill(); };
  const stroke = (c, w, pts) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.lineWidth = w; g.strokeStyle = c; g.stroke(); };
  function setView(i) { const { H, w, cx, x0 } = size(i); v = { i, H, w, cx, x0, wide: Math.min(1, w / 2 / (H * 1.0)) }; }
  function court() {
    const { H, w, x0 } = v, hz = H * 0.16, flat = (x1, z1, x2, z2, c) => poly(c, [proj(x1, 0, z1), proj(x2, 0, z1), proj(x2, 0, z2), proj(x1, 0, z2)]), k = sgn(v.i);
    let q = g.createLinearGradient(0, 0, 0, hz * 1.6); q.addColorStop(0, '#1b2f5c'); q.addColorStop(1, '#4a6aa6'); g.fillStyle = q; g.fillRect(x0, 0, w, hz * 1.7);
    const r = H * 0.0105; for (let row = 0; row < 8; row++) for (let i = 0; i < w / (r * 2.7) + 1; i++) { const n = (i * 73 + row * 151 + i * row * 31) % 97; if (n < 12) continue; circ(x0 + (i + row % 2 / 2) * r * 2.7, hz * 0.34 + row * r * 1.75, r); g.fillStyle = ['#e8b48f', '#f3d1b3', '#c98d6a', '#ff8d98', '#8fd0ff', '#ffe08a', '#d7dcec'][n % 7]; g.globalAlpha = 0.35 + row * 0.06; g.fill(); } g.globalAlpha = 1; // 관중
    q = g.createLinearGradient(0, hz * 1.25, 0, H); q.addColorStop(0, '#2c7a58'); q.addColorStop(1, '#3f9c70'); g.fillStyle = q; g.fillRect(x0, hz * 1.72, w, H);
    g.fillStyle = '#16305f'; g.fillRect(x0, hz * 1.25, w, hz * 0.5); // 뒤쪽 벽
    const a = proj(0, 0, k * Z), b = proj(0, 0, -k * Z); q = g.createLinearGradient(0, a[1], 0, b[1]); q.addColorStop(0, '#2a68b4'); q.addColorStop(1, '#3f86d6'); flat(-WIDE, -Z, WIDE, Z, q);
    const L = 0.07, line = (x1, z1, x2, z2) => flat(x1, z1, x2, z2, '#f4f8ff'); for (const x of [-WIDE, WIDE]) line(x - L, -Z - L * 2, x + L, Z + L * 2); for (const x of [-WIDE * 0.76, WIDE * 0.76]) line(x - L * 0.7, -Z, x + L * 0.7, Z); for (const z of [-Z, Z]) line(-WIDE - L, z - L * 2, WIDE + L, z + L * 2); for (const z of [-4.3, 4.3]) line(-WIDE * 0.76, z - L * 1.6, WIDE * 0.76, z + L * 1.6); line(-L, -4.3, L, 4.3);
  }
  function net() {
    const N = WIDE + 0.45, [x1, y1] = proj(-N, 1, 0), [x2, y2] = proj(N, 0, 0), x = Math.min(x1, x2), w = Math.abs(x2 - x1), h = y2 - y1;
    g.fillStyle = 'rgba(12,24,52,.28)'; g.fillRect(x, y1, w, h); g.beginPath(); const s = v.H * 0.017; for (let i = s; i < w; i += s) { g.moveTo(x + i, y1); g.lineTo(x + i, y2); } for (let j = s; j < h; j += s) { g.moveTo(x, y1 + j); g.lineTo(x + w, y1 + j); } g.lineWidth = v.H * 0.002; g.strokeStyle = 'rgba(255,255,255,.4)'; g.stroke();
    g.fillStyle = '#fff'; g.fillRect(x, y1 - h * 0.05, w, h * 0.13); g.fillStyle = '#20345f'; for (const q of [x, x + w]) g.fillRect(q - h * 0.04, y1 - h * 0.1, h * 0.08, h * 1.13);
  }
  function person(a, s) { // 내 쪽은 뒷모습, 상대는 앞모습
    const mine = a.i === v.i, [x, gy, f] = proj(a.x, 0, -sgn(a.i) * Z), u = f * 0.45 * (mine ? 1 : 1.75), o = mine ? 1 : -1, [c1, c2] = SHIRT[a.i], P = copy(a.pose);
    const run = Math.abs(a.vx) > 0.6, ph = s * 13; if (run) for (const k of [0, 1]) { const q = Math.sin(ph + k * Math.PI); P[25 + k] = [P[23 + k][0] + q * 0.22, 1.66]; P[27 + k] = [P[23 + k][0] + q * 0.5, 2.45 - Math.max(0, Math.cos(ph + k * Math.PI)) * 0.4]; }
    const low = Math.max(P[27][1], P[28][1], 2.2), top = gy - (low + 0.08) * u, at = k => [x + P[k][0] * o * u, top + P[k][1] * u];
    g.fillStyle = 'rgba(8,20,40,.3)'; g.beginPath(); g.ellipse(x, gy, u * 0.75, u * 0.14, 0, 0, TAU); g.fill(); g.lineCap = g.lineJoin = 'round';
    const limb = (ids, c, w) => { const pts = ids.map(at); stroke('rgba(20,30,60,.55)', u * (w + 0.06), pts); stroke(c, u * w, pts); };
    const skin = '#f0bd97';
    for (const k of [0, 1]) { limb([23 + k, 25 + k, 27 + k], skin, 0.19); const [h, n] = [at(23 + k), at(25 + k)], mid = [h[0] + (n[0] - h[0]) * 0.6, h[1] + (n[1] - h[1]) * 0.6]; stroke('#fff', u * 0.3, [h, mid]); const t = at(27 + k); stroke('#fff', u * 0.17, [[t[0] - u * 0.05, t[1] + u * 0.02], [t[0] + u * 0.05, t[1] + u * 0.02]]); }
    const [A, B, C, D] = [at(11), at(12), at(24), at(23)], q = g.createLinearGradient(A[0], A[1], B[0], D[1]); q.addColorStop(0, c1); q.addColorStop(1, c2);
    g.beginPath(); [A, B, C, D].forEach(([a1, b1], i) => g[i ? 'lineTo' : 'moveTo'](a1, b1)); g.closePath(); g.lineWidth = u * 0.26; g.strokeStyle = 'rgba(20,30,60,.55)'; g.stroke(); g.lineWidth = u * 0.2; g.strokeStyle = g.fillStyle = q; g.stroke(); g.fill();
    if (mine) { g.fillStyle = '#fff'; g.font = `${Math.round(u * 0.55)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(a.i + 1, (A[0] + B[0]) / 2, top + u * 0.5); }
    const hd = at(0), hx = (A[0] + B[0]) / 2 + (hd[0] - (A[0] + B[0]) / 2) * 0.6, hy = top - u * 0.48, r = u * 0.3; stroke(skin, u * 0.2, [[(A[0] + B[0]) / 2, top], [hx, hy]]);
    circ(hx, hy, r * 1.08); g.fillStyle = 'rgba(20,30,60,.55)'; g.fill(); const hq = g.createRadialGradient(hx - r * 0.3, hy - r * 0.3, r * 0.1, hx, hy, r); hq.addColorStop(0, '#ffdcc0'); hq.addColorStop(1, '#e5a97f'); circ(hx, hy, r); g.fillStyle = mine ? '#4a3226' : hq; g.fill();
    g.beginPath(); g.arc(hx, hy - r * 0.08, r * 1.06, Math.PI, 0); g.closePath(); g.fillStyle = c1; g.fill(); if (mine) { g.fillStyle = skin; g.beginPath(); g.ellipse(hx, hy + r * 0.85, r * 0.5, r * 0.22, 0, 0, TAU); g.fill(); } else { stroke(c2, r * 0.22, [[hx - r * 0.75, hy - r * 0.08], [hx + r * 0.75, hy - r * 0.08]]); g.fillStyle = '#2b2430'; for (const e of [-1, 1]) { circ(hx + e * r * 0.36, hy + r * 0.28, r * 0.11); g.fill(); } g.beginPath(); g.arc(hx, hy + r * 0.42, r * 0.28, 0.2, Math.PI - 0.2); g.lineWidth = r * 0.1; g.strokeStyle = '#8c3d35'; g.stroke(); }
    for (const k of [0, 1]) {
      limb([11 + k, 13 + k, 15 + k], skin, 0.16); const [sh, el] = [at(11 + k), at(13 + k)]; stroke(c1, u * 0.23, [sh, [sh[0] + (el[0] - sh[0]) * 0.45, sh[1] + (el[1] - sh[1]) * 0.45]]);
      if (a.hand === 15 + k && !m.foot) { // 라켓은 팔뚝 방향으로
        const w = at(15 + k); let dx = w[0] - el[0], dy = w[1] - el[1], n = Math.hypot(dx, dy); if (n < u * 0.08) { dx = 0; dy = -1; n = 1; } dx /= n; dy /= n; const hc = [w[0] + dx * u * 0.78, w[1] + dy * u * 0.78], an = Math.atan2(dy, dx);
        stroke('#2a2f45', u * 0.1, [w, [w[0] + dx * u * 0.42, w[1] + dy * u * 0.42]]); g.save(); g.translate(...hc); g.rotate(an); g.beginPath(); g.ellipse(0, 0, u * 0.4, u * 0.3, 0, 0, TAU); g.fillStyle = 'rgba(255,255,255,.28)'; g.fill(); g.save(); g.clip(); g.beginPath(); for (let i = -4; i < 5; i++) { g.moveTo(i * u * 0.1, -u); g.lineTo(i * u * 0.1, u); g.moveTo(-u, i * u * 0.1); g.lineTo(u, i * u * 0.1); } g.lineWidth = u * 0.012; g.strokeStyle = '#fff'; g.stroke(); g.restore(); g.lineWidth = u * 0.075; g.strokeStyle = '#ffd23e'; g.beginPath(); g.ellipse(0, 0, u * 0.4, u * 0.3, 0, 0, TAU); g.stroke(); g.restore();
      }
      circ(...at(15 + k), u * 0.11); g.fillStyle = skin; g.fill();
    }
  }
  function ball(p, s) {
    const [x, y, f] = proj(p.x, p.h, p.z), r = f * (m.foot ? 0.17 : 0.125), b = m.ball;
    if (m.phase === 'rally') for (let i = 6; i > 0; i--) { const q = ballAt(s - i * 0.028); if (s - i * 0.028 < b.t0) continue; const [a, c, e] = proj(q.x, q.h, q.z); circ(a, c, e * 0.125 * (1 - i * 0.1)); g.fillStyle = `rgba(226,250,90,${0.26 - i * 0.035})`; g.fill(); }
    if (m.phase === 'rally' && b.to === v.i && Math.abs(s - b.t0 - b.D) < windowNow()) { circ(x, y, r * 1.5); g.lineWidth = r * 0.28; g.strokeStyle = '#fff'; g.stroke(); } // 지금 치면 된다는 표시
    const q = g.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r); q.addColorStop(0, m.foot ? '#fff' : '#fbffc9'); q.addColorStop(0.5, m.foot ? '#f1f3f5' : '#dcf53c'); q.addColorStop(1, m.foot ? '#9aa3ad' : '#9dbb14'); circ(x, y, r); g.fillStyle = q; g.fill(); g.save(); circ(x, y, r); g.clip(); circ(x + r * 1.05, y - r * 0.5, r * 0.95); g.lineWidth = r * 0.13; g.strokeStyle = 'rgba(255,255,255,.9)'; g.stroke(); g.restore();
  }
  function draw(i, s) {
    setView(i); const { H, cx, w } = v; if (!view?.()) flatDraw(i, s); const a = m.score[i], o = m.score[1 - i], me = m.a[i];
    const ph = H * 0.115, pw = H * 0.36, y = H * 0.035 + ph / 2, dot = (x, j) => { g.beginPath(); g.arc(x, y, H * 0.016, 0, TAU); g.fillStyle = m.a[j].cpu ? '#ff9f0a' : j ? '#ff5fb7' : '#2997ff'; g.fill(); }; // 중계 점수판
    g.beginPath(); g.roundRect(cx - pw / 2, y - ph / 2, pw, ph, ph / 2); g.fillStyle = 'rgba(14,17,22,.78)'; g.fill(); dot(cx - pw * 0.37, i); dot(cx + pw * 0.37, 1 - i);
    g.font = `800 ${Math.round(H * 0.082)}px "Pretendard Variable","Malgun Gothic",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.fillText(a, cx - pw * 0.15, y + H * 0.004); g.fillText(o, cx + pw * 0.15, y + H * 0.004); g.fillStyle = 'rgba(255,255,255,.5)'; g.fillText(':', cx, y - H * 0.003);
    if (s - me.hint < 1.1) text('발로 차요!', cx, H * 0.36, H * 0.095, '#fff', 'center', w * 0.9);
    else if (m.phase === 'serve' && m.server === i && s - m.t > 0.5) text(m.foot ? '발로 차서 서브!' : '손을 휘둘러 서브!', cx, H * 0.36, H * 0.085, '#fff', 'center', w * 0.9);
    else if (m.foot && me.seen - (me.feet || 0) > 900 && !me.cpu) text('발까지 보이게 조금 뒤로!', cx, H * 0.36, H * 0.085, '#fff', 'center', w * 0.9);
    if (m.phase === 'point') text(m.won === i ? (a >= GOAL ? '이겼어요!' : '1점!') : '아까워요!', cx, H * 0.38, H * (m.won === i ? 0.17 : 0.12), m.won === i ? '#ffd60a' : '#fff', 'center', w * 0.9);
  }
  function flatDraw(i, s) { // 입체 화면이 안 되는 기기
    const k = sgn(i), b = ballAt(s), d = b ? b.z * k + Z + BACK : 99; court();
    if (b) { const [x, y, f] = proj(b.x, 0, b.z); g.fillStyle = 'rgba(8,20,40,.35)'; g.beginPath(); g.ellipse(x, y, f * 0.15, f * 0.05, 0, 0, TAU); g.fill(); }
    person(m.a[1 - i], s); if (b && d > Z + BACK) ball(b, s); net(); const front = d <= BACK || m.phase === 'rally' && m.ball.to === i; // 오는 공은 내 캐릭터에 가리지 않게
    if (b && d <= Z + BACK && !front) ball(b, s); person(m.a[i], s); if (b && d <= Z + BACK && front) ball(b, s);
  }
  return {
    start, pose, update, draw, get m() { return m; }, get over() { return !!m?.over; }, get extra() { return ex[0]; },
    scene(s, W, H, real) { const c = m && view?.(); if (c) c.render(m, s, ballAt, m.a[1].cpu ? 1 : 2, W, H, real); return !!c; },
    where(i, p) { setView(i); const c = view?.(); if (!c) return proj(p.x, p.h, p.z); const [x, y, f] = c.where(i, p); return [v.x0 + (x + 1) / 2 * v.w, (1 - y) / 2 * v.H, f]; },
    due(i) { if (!m) return null; return m.phase === 'serve' && m.server === i ? m.t + 1.3 : m.phase === 'rally' && m.ball.to === i ? m.ball.t0 + m.ball.D : null; }, // 시험용: 칠 때
  };
}
