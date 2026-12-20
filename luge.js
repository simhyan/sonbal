// 썰매차(루지): 두 손으로 핸들을 잡은 것처럼 들고 돌리면 차가 그쪽으로 간다. 숲길을 내려가며 앞차를 앞지른다
// 길은 1미터마다 자리·방향·굽은 정도를 미리 정해 둔다. d: 길 가운데에서 오른쪽으로 얼마나
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
export const HW = 3.3, NAMES = 5; // 길 반쪽 너비
const SPEED = { easy: 14.4, normal: 17.4, hard: 20.4 }, DRIFT = { easy: 0.217, normal: 0.3, hard: 0.367 }, SECS = 108;

// 하늘길: 큰 고리를 두 번 돌고 한 번 크게 꺾는다. 길이 겹치는 곳은 위아래로 충분히 떨어져야 한다
function skyway(R, N, LEN, k) {
  let i = 40, hd = 0; const bend = (ang, q) => { const n = Math.round(Math.abs(ang) / q + 15); for (let j = 0; j < n && i + j < N; j++) k[i + j] = Math.sign(ang) * q * Math.min(1, (j + 0.5) / 15, (n - j - 0.5) / 15); i += n; };
  const wind = end => { while (i < end) { const n = 34 + R() * 34 | 0, big = 0.4 + R() * 0.6; let dir = R() < 0.5 ? -1 : 1; if (Math.abs(hd + dir * big) > 0.9) dir = -dir; const a = Math.min(big, n * 0.017); for (let j = 0; j < n; j++) k[i + j] = dir * a / n * 2 * Math.sin((j + 0.5) / n * Math.PI) ** 2; hd += dir * a; i += n + (6 + R() * 18 | 0); } };
  const d = R() < 0.5 ? -1 : 1; wind(LEN * 0.13); bend(d * Math.PI * 2, 0.027); i += 12; wind(i + LEN * 0.08); bend(d * 2.7, 0.026); i += 8; bend(-d * 2.7, 0.026); i += 12; wind(LEN * 0.66); bend(-d * Math.PI * 2, 0.027); i += 12; wind(LEN - 50);
}
const clear = (x, y, z, N) => { for (let a = 0; a < N; a += 5) for (let b = a + 60; b < N; b += 5) if ((x[a] - x[b]) ** 2 + (z[a] - z[b]) ** 2 < 180 && Math.abs(y[a] - y[b]) < 8) return false; return true; };
export function makeTrack(seed, LEN, map = 'forest', tries = 0) {
  let r = seed; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, N = LEN + 320, k = new Float32Array(N), sl = new Float32Array(N), x = new Float32Array(N), y = new Float32Array(N), z = new Float32Array(N), h = new Float32Array(N);
  const sky = map === 'sky'; let i = 45, hd = 0; if (sky) skyway(R, N, LEN, k); else while (i < LEN - 45) { // 곧은 길과 굽은 길을 번갈아
    const n = 34 + R() * 40 | 0, big = 0.45 + R() * 0.75; let dir = R() < 0.5 ? -1 : 1; if (Math.abs(hd + dir * big) > 1.05) dir = -dir; const a = Math.min(big, n * 0.0185);
    for (let j = 0; j < n && i + j < N; j++) k[i + j] = dir * a / n * 2 * Math.sin((j + 0.5) / n * Math.PI) ** 2; hd += dir * a; i += n + (6 + R() * 22 | 0);
  }
  const p1 = R() * 9, p2 = R() * 9; for (let q = 0; q < N; q++) sl[q] = q > LEN + 25 ? -0.02 : -0.14 - 0.05 * Math.sin(q / 37 + p1) - 0.03 * Math.sin(q / 13.5 + p2);
  for (let q = 1; q < N; q++) { h[q] = h[q - 1] + k[q]; const a = (h[q] + h[q - 1]) / 2; x[q] = x[q - 1] + Math.sin(a); z[q] = z[q - 1] - Math.cos(a); y[q] = y[q - 1] + sl[q] * (sky ? 0.62 : 1); }
  if (sky && tries < 30 && !clear(x, y, z, N)) return makeTrack((seed * 31 + 7) % 2147483000 + 1, LEN, map, tries + 1);
  const at = (A, s) => { const c = clamp(s, 0, N - 1.001), q = c | 0; return mix(A[q], A[q + 1], c - q); };
  // 점프대: 곧은 자리를 골라 길 가득 놓는다. 지나가면 누구나 난다
  const ramps = [], UP = 6, TOP = 0.95; for (let a = 190; a < LEN - 130; a += 210) { let best = 9, s0 = 0; for (let s = a; s < a + 110 && s < LEN - 110; s += 3) { let q = 0; for (let j = -8; j < 30; j += 3) q = Math.max(q, Math.abs(k[s + j])); if (q < best) { best = q; s0 = s; } } if (s0 && best < (sky ? 0.02 : 9)) ramps.push({ s: s0 }); }
  const tunnels = (sky ? [] : [0.24, 0.6]).map(q => { let a = LEN * q | 0; const r = ramps.find(r => r.s > a - 30 && r.s < a + 52); if (r) a = r.s + 34 | 0; return { s: a, e: a + 48 }; }); // 깃발이 걸린 터널
  const ground = s => { for (const r of ramps) if (s >= r.s && s < r.s + UP) return TOP * ((s - r.s) / UP) ** 1.3; return 0; };
  const pads = [], coins = []; let pd = 0; for (let s = 75; s < LEN - 60; s += 66 + R() * 34) { while (ramps.some(r => s > r.s - 14 && s < r.s + 42)) s += 8; if (s > LEN - 60) break; pads.push({ s, d: (R() - 0.5) * 2 }); }
  for (const p of pads) { for (let j = 0; j < 5; j++) coins.push({ s: p.s - 25 + j * 4.5, d: mix(pd, p.d, j / 4), y: 0.7 }); pd = (R() - 0.5) * 3.6; for (let j = 0; j < 4; j++) coins.push({ s: p.s + 19 + j * 4.5, d: mix(p.d, pd, (j + 1) / 4), y: 0.7 }); } // 동전이 부스터까지 길을 알려 준다
  for (let j = coins.length; j--;) if (ramps.some(r => coins[j].s > r.s - 3 && coins[j].s < r.s + 34)) coins.splice(j, 1); for (const r of ramps) for (let j = 0; j < 5; j++) { const t = 0.16 + j * 0.17; coins.push({ s: r.s + UP + t * LEN / SECS * 1.05, d: 0, y: 1.35 + 3.7 * t - 4.5 * t * t }); } coins.sort((a, b) => a.s - b.s);
  // 밟으면 빨라지는 자리. 턱에 닿지 않고 이어 밟을수록 더 빨라진다
  return { LEN, N, seed, map, pads, ramps, tunnels, coins, ground, UP, TOP, START: 9, pos: (s, d = 0) => { const a = at(h, s); return { x: at(x, s) + Math.cos(a) * d, y: at(y, s), z: at(z, s) + Math.sin(a) * d, h: a, sl: at(sl, s) * (sky ? 0.62 : 1), k: at(k, s) }; }, k: s => at(k, s), slope: s => at(sl, s) };
}

export function makeLuge({ g, pill, text, size, sound, view }) { // view(): 입체 화면(luge3d.js)
  let m = null;
  const racer = (i, human) => ({ i, human, s: 0, d: 0, v: 0, yaw: 0, steer: 0, want: 0, seen: -9, hit: -9, boost: -9, lv: 0, zip: -9, shake: 0, done: 0, pass: -9, rank: 0, y: 0, vy: 0, air: false, coin: 0, streak: 0, lastCoin: -9, took: new Set(), hands: [-9, -9], body: null, lane: 0, pace: 1 });
  function start(n, level, seed = 1 + Math.random() * 1e6 | 0, map) {
    const base = SPEED[level], LEN = Math.round(base * SECS), a = []; m = { n, level, base, track: makeTrack(seed, LEN, map), a, t: 0, go: false, over: false, now: 0 };
    for (let i = 0; i < n; i++) { const r = racer(i, true); r.s = 6; r.d = n > 1 ? (i ? 1.1 : -1.1) : 0; a.push(r); }
    const cpu = 6 - n; for (let j = 0; j < cpu; j++) { const r = racer(n + j, false); r.s = 13 + j * 13 + j * j * 4.5; r.d = r.lane = j % 2 ? -1.25 : 1.25; r.pace = { easy: 0.9, normal: 0.93, hard: 0.97 }[level] + j * { easy: 0.045, normal: 0.06, hard: 0.065 }[level]; a.push(r); }
    view?.()?.reset(m); rank();
  }
  const rank = () => [...m.a].sort((p, q) => (q.done ? 1e6 - q.done : q.s) - (p.done ? 1e6 - p.done : p.s)).forEach((a, i) => { a.rank = i + 1; });

  // ── 핸들 ── 두 손목을 이은 줄의 기울기가 핸들을 돌린 각도
  function pose(i, p, cap, s) {
    if (!m) return; const a = m.a[i], l = p[15], r = p[16], w = Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y) || 0.1; if (l.v >= 0.25) a.hands[0] = m.now; if (r.v >= 0.25) a.hands[1] = m.now; a.body = { l: { x: l.x, y: l.y }, r: { x: r.x, y: r.y }, x: (p[11].x + p[12].x) / 2, y: (p[11].y + p[12].y) / 2, w }; if (l.v < 0.25 || r.v < 0.25 || Math.hypot(r.x - l.x, r.y - l.y) < w * 0.25) return;
    const an = Math.atan2(r.y - l.y, r.x - l.x), dead = 0.06, u = Math.sign(an) * Math.max(0, Math.abs(an) - dead) / 0.62; a.want = clamp(u, -1, 1); a.seen = m.now;
  }
  function bump(a, hard) { if (m.now - a.hit < 0.5) return; a.hit = m.now; if (hard) a.lv = 0; a.shake = hard ? 1 : 0.6; if (a.human) sound('bump', hard); }
  function update(s, dt, lead) {
    m.now = s; if (s < lead) { m.a.forEach(a => { a.steer += (a.want - a.steer) * (1 - Math.exp(-dt * 12)); }); return; } if (!m.go) { m.go = true; m.t = s; sound('go'); }
    const T = m.track, me = m.a.filter(a => a.human), first = Math.max(...me.map(a => a.s)), last = Math.min(...me.map(a => a.s)); for (let n = Math.ceil(dt / 0.02), h = dt / n; n > 0; n--) for (const a of m.a) step(a, h, s, T, first, last);
    for (let i = 0; i < m.a.length; i++) for (let j = i + 1; j < m.a.length; j++) { // 차끼리 부딪힘
      let a = m.a[i], b = m.a[j]; if (a.s < b.s) [a, b] = [b, a]; const ds = a.s - b.s, dd = b.d - a.d; if (ds > 2.05 || Math.abs(dd) > 1.02 || Math.abs(a.y - b.y) > 0.6 || a.done || b.done) continue;
      const side = Math.sign(dd) || 1, push = (1.02 - Math.abs(dd)) * 0.5; if (Math.abs(dd) < 0.6 && ds > 1.2) { const v = a.v; a.v = Math.max(a.v, b.v * 0.97); b.v = Math.min(b.v, v * 0.93); b.s = a.s - 2.05; } b.d += side * push; a.d -= side * push; b.yaw += side * 0.05; a.yaw -= side * 0.05; bump(a); bump(b);
    }
    const old = m.a.map(a => a.rank); rank(); m.a.forEach((a, i) => { if (a.human && a.rank < old[i] && !a.done && m.now - a.pass > 1.2) { a.pass = a.zip = m.now; sound('pass'); } });
    const t = s - m.t; if (me.every(a => a.done && s - m.t - a.done > 1.6) || me.some(a => a.done && t - a.done > 12) || t > 170) m.over = true;
  }
  function step(a, dt, s, T, first, last) {
    const k = T.k(a.s), sl = T.slope(a.s), t = s - m.t; let vt = m.base * (1 + (-sl - 0.14) * 2.2);
    if (a.human) { if (s - a.seen > 0.6) a.want *= 1 - Math.min(1, dt * 3); a.steer += (a.want - a.steer) * (1 - Math.exp(-dt * 11)); }
    else { // 컴퓨터: 자기 줄을 지키며 앞이 막히면 옆으로
      vt *= a.pace * (a.s > first + 60 ? 0.93 : a.s < last - 12 ? (m.level === 'hard' ? 1.12 : 1.05) : 1); for (const b of m.a) if (b !== a && b.s > a.s && b.s - a.s < 7 && Math.abs(b.d - a.d) < 1.15) a.lane = clamp(b.d + (b.d > 0 ? -1.5 : 1.5), -2, 2); if (Math.random() < dt * 0.12) a.lane = (Math.random() - 0.5) * 3.4;
      a.want = clamp((a.lane - a.d) * 0.5 - a.yaw * 2 + k * a.v * a.v * DRIFT[m.level] / (a.v * 0.3 + 0.1), -1, 1); a.steer += (a.want - a.steer) * (1 - Math.exp(-dt * 8));
    }
    if (a.done) { vt = 0; a.want = 0; } const fast = t * 1 && s - a.boost < 1 + a.lv * 0.35; if (fast) vt += 4.5 + a.lv * 2.2; else if (s - a.zip < 1) vt += 3;
    a.v += (vt - a.v) * (1 - Math.exp(-dt * (a.done ? 1.1 : fast ? 3 : t < 4 ? 0.7 : 0.9))); a.yaw += (a.steer * 0.3 - a.yaw) * (1 - Math.exp(-dt * 7));
    a.s += a.v * Math.cos(a.yaw) * dt; a.d += (a.v * a.yaw - (a.air ? 0 : k * a.v * a.v * DRIFT[m.level])) * dt; a.shake *= Math.exp(-dt * 5);
    const gy = T.ground(a.s); if (a.air) { a.vy -= 9 * dt; a.y += a.vy * dt; if (a.y <= gy) { a.y = gy; a.air = false; a.shake = 0.7; if (a.human) sound('land'); } } else if (gy < a.y - 0.3) { a.air = true; a.vy = clamp(3.1 + (a.v - 12) * 0.08, 3, 4.6); if (a.human) sound('jump'); } else a.y = gy;
    const E = HW - 0.52; if (Math.abs(a.d) > E) { const o = Math.sign(a.d); a.d = o * E; if (a.air) a.yaw = 0; else if (m.now - a.hit > 0.5) { a.v *= 0.78; bump(a, true); } if (!a.air) a.v = Math.max(a.v * (1 - dt * 0.75), Math.min(a.v, m.base * 0.6)); if (a.yaw * o > 0) a.yaw *= -0.25; }
    if (a.human && !a.done) for (const p of T.pads) if (a.s > p.s - 0.6 && a.s < p.s + 5 && Math.abs(a.d - p.d) < 2 && s - (p.by?.[a.i] ?? -9) > 2) { (p.by ||= {})[a.i] = s; a.boost = s; a.lv = Math.min(3, a.lv + 1); sound('boost', a.lv); }
    if (a.human && !a.done) for (let j = 0; j < T.coins.length; j++) { const c = T.coins[j]; if (c.s > a.s + 1) break; if (c.s < a.s - 0.6 || a.took.has(j) || Math.abs(c.d - a.d) > 1.05 || Math.abs(c.y - 0.7 - a.y) > 1.2) continue; a.took.add(j); a.coin++; a.streak = s - a.lastCoin < 1.2 ? a.streak + 1 : 0; a.lastCoin = s; sound('coin', a.streak); if (a.coin % 10 === 0) { a.boost = s; a.lv = Math.min(3, a.lv + 1); sound('boost', a.lv); } } // 동전 열 개마다 부스터
    if (!a.done && a.s >= T.LEN) { a.done = t; if (a.human) sound('goal', a.rank); }
  }

  // ── 글자 ── 순위와 남은 길만
  function draw(i, s, lead) {
    const { H, w, cx, x0 } = size(i), a = m.a[i], ph = H * 0.115, y = H * 0.035 + ph / 2, pw = H * 0.27;
    const hot = s - a.boost < 1 + a.lv * 0.35, rush = a.done ? 0 : hot ? 1 : clamp((a.v / m.base - 0.8) * 0.9, 0, 0.35); if (rush > 0.02) { // 빠를 때 화면 가장자리로 흐르는 바람 선
      g.save(); g.beginPath(); g.rect(x0, 0, w, H); g.clip(); g.lineCap = 'round'; const n = hot ? 44 : 20, oy = H * 0.36; for (let j = 0; j < n; j++) { const f = (s * (hot ? 2.6 : 1.5) + j * 0.618) % 1, an = j * 2.39996, c = Math.cos(an), q = Math.sin(an), r0 = Math.hypot(w, H) * (0.3 + f * 0.36), l = H * (0.05 + f * (hot ? 0.24 : 0.12)); g.globalAlpha = rush * Math.sin(f * Math.PI) * 0.75; g.strokeStyle = hot ? ['#8ff2ff', '#ffffff', '#58d8ff'][j % 3] : '#fff'; g.lineWidth = H * (0.002 + f * 0.005); g.beginPath(); g.moveTo(cx + c * r0, oy + q * r0); g.lineTo(cx + c * (r0 + l), oy + q * (r0 + l)); g.stroke(); } g.restore(); }
    if (a.coin) { const ux = x0 + H * 0.035 + pw + H * 0.02, pop = 1 + 0.25 * clamp(1 - (s - a.lastCoin) / 0.25, 0, 1); pill(ux, y - ph / 2, H * 0.235, ph, 'rgba(14,17,22,.72)'); g.beginPath(); g.arc(ux + H * 0.06, y, H * 0.031 * pop, 0, 7); g.fillStyle = '#ffc61a'; g.fill(); g.lineWidth = H * 0.007; g.strokeStyle = '#fff1b0'; g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; g.font = `800 ${Math.round(H * 0.07)}px "Pretendard Variable","Malgun Gothic",sans-serif`; g.fillText(a.coin, ux + H * 0.15, y + H * 0.004); } pill(x0 + H * 0.035, y - ph / 2, pw, ph, 'rgba(14,17,22,.72)');
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = a.rank === 1 ? '#ffd60a' : '#fff'; g.font = `800 ${Math.round(H * 0.08)}px "Pretendard Variable","Malgun Gothic",sans-serif`; g.fillText(`${a.rank}등`, x0 + H * 0.035 + pw / 2, y + H * 0.004);
    const bx = x0 + H * 0.035, bw = w - H * 0.07, by = H * 0.972; g.lineCap = 'round'; for (const [c, e] of [['rgba(255,255,255,.28)', 1], ['#fff', clamp(a.s / m.track.LEN, 0, 1)]]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bw * e, by); g.lineWidth = H * 0.011; g.strokeStyle = c; g.stroke(); }
    for (const b of m.a) { if (b === a) continue; g.beginPath(); g.arc(bx + bw * clamp(b.s / m.track.LEN, 0, 1), by, H * 0.011, 0, 7); g.fillStyle = b.human ? '#2997ff' : '#30d158'; g.fill(); } g.beginPath(); g.arc(bx + bw * clamp(a.s / m.track.LEN, 0, 1), by, H * 0.018, 0, 7); g.fillStyle = '#ffc400'; g.fill(); g.lineWidth = H * 0.004; g.strokeStyle = '#fff'; g.stroke();
    if (a.done) text(a.rank === 1 ? '1등!' : `${a.rank}등으로 도착!`, cx, H * 0.36, H * 0.15, a.rank === 1 ? '#ffd60a' : '#fff', 'center', w * 0.9);
    else if (s > lead - 6 && s - a.seen > 1.2) text('두 손을 보여 주세요!', cx, H * 0.36, H * 0.085, '#fff', 'center', w * 0.9);
    else if (s - a.pass < 0.9) text('추월!', cx, H * 0.19, H * 0.12, '#ffd60a', 'center', w * 0.9); else if (s - a.boost < 0.7) text(['', '슝!', '슈웅!', '슈우웅!'][a.lv] || '슝!', cx, H * 0.19, H * (0.1 + a.lv * 0.02), ['#fff', '#fff', '#ffd60a', '#ff9f0a'][a.lv], 'center', w * 0.9);
  }
  return {
    start, pose, update, draw, get m() { return m; }, get over() { return !!m?.over; },
    scene(s, W, H, real) { const c = m && view?.(); if (c) c.render(m, s, W, H, real); return !!c; },
    ideal(i) { const a = m.a[i], k = m.track.k(a.s + a.v * 0.25); return clamp(-a.d * 0.45 - a.yaw * 2 + k * a.v * DRIFT[m.level] / 0.3, -1, 1); }, // 시험용: 잘 모는 사람의 핸들
  };
}
