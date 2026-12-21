// 패러글라이딩: 두 손을 들면 올라가고, 내리면 내려가고, 한 손을 내리면 그쪽으로 돈다. 산에서 호수를 지나 잔디밭에 내려앉는다
// 산길 중간에 깎아지른 바위 협곡이 두 번 나온다. 벽 사이를 바짝 붙어 빠져나가고, 좌우로 크게 흔들면 윙오버
// s: 나아간 거리, d: 길 가운데에서 오른쪽으로, h: 길 바닥 높이에서 위로(미터)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const WIDE = 17, HIGH = 21;
const SPEED = { easy: 17, normal: 21, hard: 25 }, RING = { easy: 5, normal: 4.3, hard: 3.7 }, GAP = { easy: 10.5, normal: 9, hard: 7.6 }, SKIM = 2.4, SECS = 86, FONT = '"Pretendard Variable","Malgun Gothic",sans-serif';

export function makeValley(seed, LEN, rad, gap0 = GAP.normal) {
  let r = seed; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, N = LEN + 560, k = new Float32Array(N), x = new Float32Array(N), y = new Float32Array(N), z = new Float32Array(N), h = new Float32Array(N), L1 = Math.round(LEN * 0.68), L2 = LEN - 150, p1 = R() * 9, p2 = R() * 9, p3 = R() * 9;
  let i = 60, hd = 0; while (i < L1) { const n = 70 + R() * 60 | 0, big = 0.35 + R() * 0.4; let dir = R() < 0.5 ? -1 : 1; if (Math.abs(hd + dir * big) > 0.65) dir = -dir; for (let j = 0; j < n && i + j < N; j++) k[i + j] = dir * big / n * 2 * Math.sin((j + 0.5) / n * Math.PI) ** 2; hd += dir * big; i += n + (10 + R() * 40 | 0); }
  for (let q = 1; q < N; q++) { h[q] = h[q - 1] + k[q]; const a = (h[q] + h[q - 1]) / 2; x[q] = x[q - 1] + Math.sin(a); z[q] = z[q - 1] - Math.cos(a); y[q] = y[q - 1] - (0.2 + 0.07 * Math.sin(q / 41 + p1) + 0.04 * Math.sin(q / 17 + p2)) * (1 - smooth(L1 - 90, L1, q)); }
  const y0 = y[L1 + 5]; for (let q = 0; q < N; q++) y[q] -= y0;
  const at = (A, s) => { const c = clamp(s, 0, N - 1.001), q = c | 0; return mix(A[q], A[q + 1], c - q); }, ns = (a, b, p) => Math.sin(a + p) * Math.cos(b - p * 1.3);
  // 협곡: 양쪽에 바위벽이 솟아 길이 좁아진다. gw(s, 쪽)는 길 가운데에서 벽까지
  const gorges = [[0.08, 0.28], [0.44, 0.14]].map(([f, l], i) => ({ i, s0: Math.round(LEN * f), s1: Math.round(LEN * (f + l)) })), IN = 46;
  const gorge = s => { for (const q of gorges) if (s > q.s0 - 50 && s < q.s1 + 50) return smooth(q.s0 - 50, q.s0, s) * (1 - smooth(q.s1, q.s1 + 50, s)); return 0; };
  const gw = (s, o) => { const e = gorge(s); if (!e) return 1e9; const g = gap0 * (1 + 0.16 * Math.sin(s * 0.031 + p1) + 0.07 * Math.sin(s * 0.093 + p2 + o)) + 0.9 * o * Math.sin(s * 0.017 + p3); return mix(IN, Math.max(g, 6.2), e); };
  const wall = (s, d) => { const e = gorge(s); if (!e) return 0; const o = d < 0 ? -1 : 1, u = Math.abs(d), g = gw(s, o), w = smooth(0, 3.2, u - g), top = 34 + 14 * ns(s * 0.019, o, p1) + 6 * ns(s * 0.07, o * 2, p3); return w * smooth(0, 0.35, e) * (top + 2.4 * ns(s * 0.21, u * 0.35, p3) + 1.4 * ns(s * 0.6, u * 0.8 + o, p2)) + w * w * Math.max(0, u - g - 3.2) * 0.5; };
  // 땅 높이: 산에서는 한쪽이 솟고 한쪽이 꺼지고, 아래에서는 호수와 잔디밭
  const rel = (s, d) => wall(s, d) + base(s, d), base = (s, d) => {
    const u = Math.abs(d), o = d < 0 ? -1 : 1, lake = smooth(L1 - 70, L1 + 6, s), side = Math.sin(s * 0.006 + p3), far = Math.max(0, u - 19), fine = 1 - smooth(24, 50, u), rough = 1.3 * ns(s * 0.085, d * 0.1, p1) * (1 + far * 0.03) + 0.5 * ns(s * 0.27, d * 0.25, p2) * fine;
    const hill = d * side * 0.16 * Math.min(1, 19 / (u + 1)) * (u < 19 ? 1 : 0) + (u >= 19 ? o * side * 3.04 : 0) + far * (o * side * 0.62 + 0.12) + rough + Math.min(far * 0.16, 14) * ns(s * 0.021, d * 0.03, p2);
    if (!lake) return hill; const end = smooth(L2 - 4, L2 + 10, s), back = Math.max(0, s - LEN - 90), shore = 33 + 6 * Math.sin(s * 0.023 + p1), up = Math.max(0, u - shore), low = mix(-3, 1.3 + 0.25 * ns(s * 0.1, d * 0.12, p2), Math.max(end, smooth(shore - 5, shore + 4, u))) + (up * 0.62 + Math.min(up * 0.2, 12) * ns(s * 0.024, d * 0.035, p3)) * (1 - 0.55 * smooth(L2, LEN, s)) + back * 0.34;
    return mix(hill, low, lake);
  };
  const ground = (s, d) => Math.max(at(y, s) + rel(s, d), s > L1 - 30 && s < L2 + 12 ? 0 : -1e9); // 물 위에서는 물 높이
  const rings = [], coins = []; let d = 0, hh = 9; for (let s = 95; s < L2 - 10; s += 66 + R() * 22) { const nd = clamp(d + (R() - 0.5) * 22, -11, 11), low = rings.length % 4 === 2; d = nd; hh = low ? 5.2 : 6 + R() * 8; rings.push({ s, d, h: 0, up: hh, big: rings.length % 4 === 3 }); }
  const room = (s, d, k) => clamp(d, -gw(s, -1) + k, gw(s, 1) - k); for (const q of rings) { q.d = room(q.s, q.d, rad + 1.4); q.h = Math.max(q.up, ground(q.s, q.d) - at(y, q.s) + rad + 0.6); }
  // 바위 구멍: 협곡마다 길을 가로막은 바위벽에 뚫린 구멍. 가운데에 고리가 있다
  const arches = gorges.map(g => { const s = Math.round(mix(g.s0, g.s1, 0.55)), d = room(s, (R() - 0.5) * 6, rad + 2.6), h = Math.max(8 + R() * 3, ground(s, d) - at(y, s) + rad + 2.8), j = rings.reduce((b, q, i) => Math.abs(q.s - s) < Math.abs(rings[b].s - s) ? i : b, 0); Object.assign(rings[j], { s, d, h, big: true, arch: true }); return { s, d, h, r: rad + 1.7, top: 30 }; }); rings.sort((a, b) => a.s - b.s);
  // 찻길 다리: 협곡 앞쪽을 가로지르는 높은 다리. 밑으로 빠져나가면 점수, 다리판에 걸리면 쿵
  const bridges = gorges.map(g => { const s = Math.round(mix(g.s0, g.s1, 0.22)); let lo = 15; for (const q of rings) { const e = Math.abs(q.s - s); if (e < 14) lo = Math.max(lo, q.h + rad + 1.6); else if (e < 45) lo = Math.max(lo, q.h + 3.2); } for (let dd = -gw(s, -1) + 1; dd <= gw(s, 1) - 1; dd += 1.5) lo = Math.max(lo, ground(s, dd) - at(y, s) + 9); lo = Math.min(lo, 19); return { s, lo, hi: lo + 1.7 }; });
  const mark = (R() < 0.5 ? -1 : 1) * (5 + R() * 4); let a = { s: 30, d: 0, h: 10 }; for (const q of rings) { for (let j = 1; j <= 5; j++) { const t = j / 6, e = t * t * (3 - 2 * t), s = mix(a.s, q.s, t), dd = room(s, mix(a.d, q.d, e), 2); coins.push({ s, d: dd, h: Math.max(mix(a.h, q.h, e), ground(s, dd) - at(y, s) + 2) }); } a = q; }
  for (let j = 0; j < 8; j++) { const s = L2 + 6 + j * 13, e = smooth(0, 7, j), dd = mix(a.d, mark, e); coins.push({ s, d: dd, h: ground(s, dd) - at(y, s) + mix(7.5, 2.4, j / 7) }); }
  return { LEN, N, L1, L2, seed, rings, coins, rad, mark, rel, ground, gorges, arches, bridges, gorge, gw, face: (s, d) => { const u = Math.abs(d), g = gw(s, d < 0 ? -1 : 1); return u > g - 0.6 && u < g + 7; }, at: (s, u, yy) => yy, y: s => at(y, s), head: s => at(h, s), slope: s => at(y, s + 1) - at(y, s), lake: s => s > L1 && s < L2,
    // 길 옆으로 멀어질수록 옆으로만 뻗어 굽은 안쪽이 겹치지 않게
    pos: (s, u = 0) => { const a = at(h, s), c = Math.cos(a), w = Math.abs(u), o = u < 0 ? -1 : 1, q = smooth(20, 80, w); return { x: at(x, s) + mix(c * w, w / c, q) * o, z: at(z, s) + mix(Math.sin(a) * w * o, 0, q), h: a }; } };
}

export function makeGlide({ g, pill, text, size, sound, view }) { // view(): 입체 화면(glide3d.js)
  let m = null;
  const flyer = i => ({ i, human: true, s: 0, d: 0, h: 10, v: 0, vy: 0, yaw: 0, steer: 0, want: 0, lift: 0, wantUp: 0, hy: [0, 0], seen: -9, hands: [-9, -9], body: null, score: 0, rings: 0, combo: 0, next: 0, took: new Set(), boost: -9, hit: -9, ringT: -9, missT: -9, lowT: 0, low: 0, lowS: -9, coinT: -9, streak: 0, done: 0, land: 0, shake: 0, alt: 9, skimT: 0, skim: 0, skimS: -9, wo: 0, woN: 0, woS: -9, pkS: 0, pkT: -9, gin: -1, gHit: 0, gS: -9, gGain: 0, wallSide: 0, px: 1, pxT: 0, pxOff: 0, pxS: -9, ai: 0, archS: -9, archHit: 0, bi: 0, brS: -9, brHit: 0 });
  function start(n, level, seed = 1 + Math.random() * 1e6 | 0) {
    const base = SPEED[level], LEN = Math.round(base * SECS), a = []; m = { n, level, base, track: makeValley(seed, LEN, RING[level], GAP[level]), a, t: 0, go: false, over: false, now: 0 };
    for (let i = 0; i < n; i++) { const r = flyer(i); r.s = 4; r.d = n > 1 ? (i ? 4.5 : -4.5) : 0; a.push(r); } view?.()?.reset(m);
  }
  // ── 손 ── 두 손의 기울기가 도는 쪽, 두 손의 높이가 위아래
  function pose(i, p, cap, s) {
    if (!m) return; const a = m.a[i], l = p[15], r = p[16], w = Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y) || 0.1, y = (p[11].y + p[12].y) / 2; if (l.v >= 0.25) a.hands[0] = m.now; if (r.v >= 0.25) a.hands[1] = m.now; a.body = { l: { x: l.x, y: l.y }, r: { x: r.x, y: r.y }, x: (p[11].x + p[12].x) / 2, y, w };
    if (l.v < 0.25 || r.v < 0.25) return; const dy = (r.y - l.y) / w, up = (y - (l.y + r.y) / 2) / w - 0.5, dz = (v, q, f) => clamp(Math.sign(v) * Math.max(0, Math.abs(v) - q) / f, -1, 1);
    a.want = dz(dy, 0.12, 0.85); a.wantUp = dz(up, 0.14, 0.75); a.hy = [l, r].map(q => clamp((y - q.y) / w, -0.9, 2)); a.seen = m.now;
  }
  function update(s, dt, lead) {
    m.now = s; if (s < lead) { m.a.forEach(a => { a.steer += (a.want - a.steer) * (1 - Math.exp(-dt * 9)); a.alt = a.h - (m.track.ground(a.s, a.d) - m.track.y(a.s)); }); return; } if (!m.go) { m.go = true; m.t = s; sound('go'); }
    for (let n = Math.ceil(dt / 0.02), q = dt / n; n > 0; n--) for (const a of m.a) step(a, q, s);
    if (m.n > 1) { const [p, q] = m.a, e = q.d - p.d; if (Math.abs(p.s - q.s) < 3 && Math.abs(e) < 4.5 && Math.abs(p.h - q.h) < 4 && !p.done && !q.done) { const o = (Math.sign(e) || 1) * (4.5 - Math.abs(e)) * Math.min(1, dt * 3); q.d += o / 2; p.d -= o / 2; } } // 둘이 겹치지 않게 밀어낸다
    const t = s - m.t; if (m.a.every(a => a.done && t - a.done > 2.8) || m.a.some(a => a.done && t - a.done > 15) || t > 160) m.over = true;
  }
  function step(a, dt, s) {
    const T = m.track, t = s - m.t, y = T.y(a.s); if (s - a.seen > 0.6) { a.want *= 1 - Math.min(1, dt * 3); a.wantUp *= 1 - Math.min(1, dt * 3); }
    a.steer += (a.want - a.steer) * (1 - Math.exp(-dt * 8)); a.lift += (a.wantUp - a.lift) * (1 - Math.exp(-dt * 6)); a.shake *= Math.exp(-dt * 4);
    if (a.done) { a.v *= Math.exp(-dt * 1.3); a.s += a.v * dt; a.h = T.ground(a.s, a.d) - T.y(a.s) + a.stand; a.alt = a.stand; a.yaw *= Math.exp(-dt * 3); a.vy = 0; return; }
    const fin = smooth(T.L2 - 5, T.LEN - 6, a.s), low = a.alt < 4.2 && !fin, fast = s - a.boost < 1.5, vt = m.base * (1 - a.lift * 0.22 + a.wo * 0.12) + (low ? m.base * 0.2 : 0) + (fast ? m.base * 0.4 : 0) - fin * m.base * 0.35;
    a.v += (vt - a.v) * (1 - Math.exp(-dt * (fast ? 2.6 : t < 3 ? 0.9 : 1.1))); a.yaw += (a.steer * 0.62 - a.yaw) * (1 - Math.exp(-dt * 4.5)); a.s += a.v * Math.cos(a.yaw) * dt; a.d += a.v * Math.sin(a.yaw) * dt;
    if (Math.abs(a.d) > WIDE) { a.d = clamp(a.d, -WIDE, WIDE); a.yaw *= 1 - Math.min(1, dt * 6); }
    const wl = -T.gw(a.s, -1) + 1.3, wr = T.gw(a.s, 1) - 1.3; a.wallSide = 0; // 바위벽에 부딪히면 튕겨 나온다
    if (a.d < wl || a.d > wr) { const o = a.d > wr ? 1 : -1; a.d = clamp(a.d, wl, wr); a.yaw = -o * 0.18; a.wallSide = o; if (s - a.hit > 0.9) { a.hit = s; a.shake = 1.2; a.v *= 0.8; a.combo = 0; a.gHit = 1; a.px = 1; sound('bump', false); } }
    // 윙오버: 한쪽으로 크게 돌았다가 곧바로 반대쪽으로 크게 돌기를 이어 가면 날개가 크게 흔들린다
    if (Math.abs(a.steer) > 0.5) { const o = Math.sign(a.steer); if (o !== a.pkS) { if (a.pkS && s - a.pkT < 1.9) { a.wo = Math.min(1, a.wo + 0.45); if (++a.woN >= 2 && t > 1) { a.woG = 15 + Math.min(a.woN, 6) * 5; a.score += a.woG; a.woS = s; sound('ring', Math.min(a.woN - 1, 6)); } } else a.woN = 0; a.pkS = o; } a.pkT = s; } else if (s - a.pkT > 1.9) { a.woN = 0; a.pkS = 0; }
    a.wo *= Math.exp(-dt * 0.7);
    const gy = T.ground(a.s, a.d) - T.y(a.s); a.vy += (a.lift * 7.2 * (1 - fin) - a.vy) * (1 - Math.exp(-dt * 4)); a.h += a.vy * dt; if (a.h > HIGH) { a.h = HIGH; a.vy = Math.min(0, a.vy); }
    if (fin) a.h = Math.min(a.h, mix(a.h, gy + 1, Math.min(1, dt * (0.4 + fin * 5)))) ;
    a.alt = a.h - gy; if (a.alt < 1.15 && !fin) { if (s - a.hit > 0.9) { a.hit = s; a.shake = 1; a.v *= 0.82; a.combo = 0; a.px = 1; sound('bump', T.lake(a.s)); } a.h = gy + 1.15; a.vy = Math.max(a.vy, 3.2); } // 땅에 스치면 통 튀어 오른다
    else if (low && t > 2) { a.lowT += dt; if (a.lowT > 0.5) { a.lowT -= 0.5; a.score += 10 * a.px; a.low = s - a.lowS < 0.8 ? a.low + 10 * a.px : 10 * a.px; a.lowS = s; sound('low', a.low); } } else a.lowT = 0;
    const deep = T.gorge(a.s), gap = Math.min(a.d - wl, wr - a.d), near = t > 2 && (a.alt < 4.2 || deep > 0.85 && gap < SKIM + 0.8); // 근접 배수: 땅이나 벽 가까이 오래 붙어 날수록 ×2 … ×5
    if (near && s - a.hit > 1) { a.pxOff = 0; a.pxT += dt; if (a.pxT > 2.2 && a.px < 5) { a.pxT = 0; a.px++; a.pxS = s; sound('up'); } } else { a.pxT = Math.max(0, a.pxT - dt); a.pxOff += dt; if (a.pxOff > 1.6 && a.px > 1) { a.pxOff = 0.6; a.px--; } }
    for (; a.bi < T.bridges.length && a.s >= T.bridges[a.bi].s; a.bi++) { const q = T.bridges[a.bi]; if (a.h > q.hi + 0.4) continue; if (a.h > q.lo - 0.5) { a.hit = s; a.shake = 1.3; a.v *= 0.7; a.combo = 0; a.px = 1; a.gHit = 1; a.brHit = 1; a.h = q.lo - 1.2; sound('bump', false); } else { a.brHit = 0; a.score += 200 * a.px; sound('up'); } a.brS = s; }
    for (; a.ai < T.arches.length && a.s >= T.arches[a.ai].s; a.ai++) { const q = T.arches[a.ai]; if (Math.hypot(a.d - q.d, a.h - q.h) > q.r - 0.7) { a.hit = s; a.shake = 1.5; a.v *= 0.6; a.combo = 0; a.px = 1; a.gHit = 1; a.archHit = 1; a.d = mix(a.d, q.d, 0.7); a.h = mix(a.h, q.h, 0.7); sound('bump', false); } else { a.archHit = 0; a.score += 300 * a.px; sound('up'); } a.archS = s; } // 구멍 밖 바위에 부딪히면 긁히며 겨우 빠져나간다
    if (deep > 0.85 && gap < SKIM && t > 2 && s - a.hit > 1.2) { a.skimT += dt; if (a.skimT > 0.4) { a.skimT -= 0.4; a.skim = s - a.skimS < 0.7 ? a.skim + 15 * a.px : 15 * a.px; a.score += 15 * a.px; a.skimS = s; sound('low', a.skim); } } else a.skimT = 0; // 벽에 바짝 붙어 날면 점수
    for (const q of T.gorges) { if (a.s > q.s0 && a.s < q.s1 && a.gin !== q.i) { a.gin = q.i; a.gHit = 0; } if (a.gin === q.i && a.s >= q.s1) { a.gin = -1; a.gGain = a.gHit ? 50 : 200; a.score += a.gGain; a.gS = s; sound(a.gHit ? 'ring' : 'up', 3); } }
    for (; a.next < T.rings.length && a.s >= T.rings[a.next].s; a.next++) { const q = T.rings[a.next]; if (Math.hypot(a.d - q.d, a.h - q.h) < T.rad + 0.5) { a.combo++; a.rings++; a.gain = (100 + Math.min(a.combo - 1, 5) * 20 + (q.big ? 100 : 0)) * (q.arch ? 1 : a.px); a.score += a.gain; a.ringT = a.boost = s; a.took.add('r' + a.next); sound('ring', Math.min(a.combo, 6)); if (q.big || a.combo % 3 === 0) sound('up'); } else { a.combo = 0; a.missT = s; } }
    for (let j = a.cj || 0; j < T.coins.length; j++) { const c = T.coins[j]; if (c.s > a.s + 1.5) break; if (c.s < a.s - 1.5) { a.cj = j; continue; } if (a.took.has(j) || Math.hypot(c.d - a.d, c.h - a.h) > 2.3) continue; a.took.add(j); a.score += 10; a.streak = s - a.coinT < 1.4 ? a.streak + 1 : 0; a.coinT = s; sound('coin', a.streak); }
    if (a.s >= T.LEN) { a.done = t; a.stand = 0.95; a.off = Math.abs(a.d - T.mark); a.land = a.off < 2.5 ? 300 : a.off < 6 ? 200 : 100; a.score += a.land; sound('goal', a.land); }
  }

  // ── 글자 ── 점수와 빠르기만
  function draw(i, s, lead) {
    const { H, w, cx, x0 } = size(i), a = m.a[i], ph = H * 0.115, y = H * 0.035 + ph / 2, px = x0 + H * 0.035, other = m.a[1 - i], t = s - lead;
    const hot = s - a.boost < 1.2, rush = a.done ? 0 : hot ? 1 : s - a.skimS < 0.5 ? 0.8 : a.alt < 4.2 && t > 2 || a.wo > 0.5 ? 0.45 : 0; if (rush) { g.save(); g.beginPath(); g.rect(x0, 0, w, H); g.clip(); g.lineCap = 'round'; const n = hot ? 40 : 22, oy = H * 0.42; for (let j = 0; j < n; j++) { const f = (s * 2.2 + j * 0.618) % 1, an = j * 2.39996, c = Math.cos(an), q = Math.sin(an), r0 = Math.hypot(w, H) * (0.3 + f * 0.36), l = H * (0.05 + f * 0.2); g.globalAlpha = rush * Math.sin(f * Math.PI) * 0.7; g.strokeStyle = '#fff'; g.lineWidth = H * (0.002 + f * 0.005); g.beginPath(); g.moveTo(cx + c * r0, oy + q * r0); g.lineTo(cx + c * (r0 + l), oy + q * (r0 + l)); g.stroke(); } g.restore(); }
    g.font = `800 ${Math.round(H * 0.08)}px ${FONT}`; const sw = Math.max(H * 0.2, g.measureText(a.score).width + H * 0.1); pill(px, y - ph / 2, sw, ph, 'rgba(14,17,22,.72)'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = other && a.score > other.score ? '#ffd60a' : '#fff'; g.fillText(a.score, px + sw / 2, y + H * 0.004);
    const km = Math.round(a.v * 5.4); pill(px + sw + H * 0.02, y - ph / 2, H * 0.26, ph, 'rgba(14,17,22,.72)'); g.font = `800 ${Math.round(H * 0.06)}px ${FONT}`; g.fillStyle = hot ? '#ff9f0a' : '#fff'; g.fillText(`${km}km`, px + sw + H * 0.15, y + H * 0.004);
    if (a.px > 1 && !a.done) { const pop = 1 + Math.max(0, 1 - (s - a.pxS) / 0.35) * 0.25, bx = px + sw + H * 0.3, bw = H * 0.2 * pop, C = ['', '', '#5fd0ff', '#7dff6a', '#ffd60a', '#ff5fa2'][a.px]; pill(bx, y - ph / 2 * pop, bw, ph * pop, 'rgba(14,17,22,.72)'); g.font = `800 ${Math.round(H * 0.062 * pop)}px ${FONT}`; g.fillStyle = C; g.fillText(`×${a.px}`, bx + bw / 2, y + H * 0.004); g.lineWidth = H * 0.006; g.strokeStyle = C; g.beginPath(); g.arc(bx + bw / 2, y, ph * 0.62 * pop, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, a.pxT / 2.2) * (a.px < 5 ? 1 : 0)); g.stroke(); } // 근접 배수
    const bx = px, bw = w - H * 0.07, by = H * 0.972; g.lineCap = 'round'; for (const [c, e] of [['rgba(255,255,255,.35)', 1], ['#fff', clamp(a.s / m.track.LEN, 0, 1)]]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bw * e, by); g.lineWidth = H * 0.011; g.strokeStyle = c; g.stroke(); } g.beginPath(); g.arc(bx + bw * clamp(a.s / m.track.LEN, 0, 1), by, H * 0.018, 0, 7); g.fillStyle = '#ffc400'; g.fill(); g.lineWidth = H * 0.004; g.strokeStyle = '#fff'; g.stroke();
    const free = other && !a.done ? w - H * 0.36 : w, say = (q, px, c = '#fff', yy = 0.26) => text(q, x0 + (free < w ? free / 2 + H * 0.01 : w / 2), H * yy, H * px, c, 'center', free * 0.94); // 둘이면 거울을 피해서 쓴다
    if (a.done) say(a.land === 300 ? '딱 맞게 착지! +300' : `착지 성공! +${a.land}`, 0.12, a.land === 300 ? '#ffd60a' : '#fff');
    else if (t > -6 && s - a.seen > 1.2) say('두 손을 보여 주세요!', 0.085);
    else if (t < 0) say(other ? '한 손을 내리면 돌아요' : '한 손을 내리면 그쪽으로 돌아요', 0.07, '#fff', 0.24);
    else if (t < 5) say(other ? '두 손 들면 위로!' : '두 손을 들면 위로, 내리면 아래로!', 0.07, '#fff', 0.24);
    else if (a.s > m.track.L2 - 40) say('빨간 과녁에 내려요!', 0.08);
    else if (s - a.brS < 1.5) say(a.brHit ? '쿵! 다리 밑으로!' : `다리 밑 통과! +${200 * a.px}`, 0.09, a.brHit ? '#fff' : '#ffd60a');
    else if (s - a.archS < 1.6) say(a.archHit ? '쿵! 구멍 가운데로!' : other ? `구멍 통과! +${300 * a.px}` : `바위 구멍 통과! +${300 * a.px}`, 0.09, a.archHit ? '#fff' : '#ffd60a');
    else if (s - a.pxS < 1) say(`근접 ×${a.px}!`, 0.085 + a.px * 0.006, ['', '', '#5fd0ff', '#7dff6a', '#ffd60a', '#ff5fa2'][a.px]);
    else if (s - a.gS < 2.2) say(a.gHit ? `협곡 통과! +${a.gGain}` : other ? `깔끔! +${a.gGain}` : `한 번도 안 부딪혔어요! +${a.gGain}`, 0.085, '#ffd60a');
    else if (m.track.bridges.some(q => a.s > q.s - 90 && a.s < q.s - 20)) say(other ? '다리 밑으로!' : '다리 밑으로 빠져나가요!', 0.08, '#fff', 0.24);
    else if (m.track.arches.some(q => a.s > q.s - 110 && a.s < q.s - 25)) say(other ? '구멍으로!' : '바위 구멍으로 쏙!', 0.08, '#fff', 0.24);
    else if (m.track.gorges.some(q => a.s > q.s0 - 140 && a.s < q.s0 - 20)) say(other ? '협곡이에요!' : '바위 협곡이에요! 벽 사이로!', 0.08, '#fff', 0.24);
    else if (s - a.ringT < 0.9) say(a.combo > 1 ? other ? `${a.combo}연속 +${a.gain}` : `${a.combo}번 연속! +${a.gain}` : `통과! +${a.gain}`, 0.1 + Math.min(a.combo, 5) * 0.008, '#ffd60a');
    else if (s - a.hit < 0.8) say(a.wallSide || m.track.gorge(a.s) > 0.5 ? '쿵! 벽이에요' : '앗!', 0.1); else if (s - a.woS < 0.9) say(`윙오버! +${a.woG}`, 0.09 + Math.min(a.woN, 5) * 0.006, '#ff9f0a');
    else if (s - a.skimS < 0.6 && a.skim >= 30) say(`벽 스치기! +${a.skim}`, 0.09, '#8ff2ff'); else if (s - a.lowS < 0.6 && a.low >= 20) say(`낮게 쌩! +${a.low}`, 0.09, '#8ff2ff');
  }
  const aimAt = a => { const T = m.track, q = T.rings[a.next] || { s: T.LEN, d: T.mark, h: 5 }; return q; };
  return {
    start, pose, update, draw, get m() { return m; }, get over() { return !!m?.over; }, rank: i => m.a[i],
    scene(s, W, H, real) { const c = m && view?.(); if (c) c.render(m, s, W, H, real); return !!c; },
    ideal(i) { const a = m.a[i], q = aimAt(a), e = Math.max(8, q.s - a.s); return clamp(Math.atan((q.d - a.d) / Math.min(e, 28)) / 0.62 * 1.2, -1, 1); }, // 시험용: 잘 나는 사람의 손
    idealUp(i) { const a = m.a[i], q = aimAt(a), e = Math.max(6, q.s - a.s); return clamp((q.h - a.h) / Math.min(e, 26) * a.v / 7.2, -1, 1); },
  };
}
