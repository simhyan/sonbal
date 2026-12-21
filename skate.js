// 스케이트보드: 몸을 낮추면 빨라지고 일어서면 느려진다. 몸을 기울이면 그쪽으로 돈다. 바다가 보이는 산길을 내려간다
// 길은 썰매차의 것을 쓴다. d: 길 가운데에서 오른쪽으로 얼마나, tuck: 얼마나 낮췄는지(0 선 것, 1 웅크린 것)
import { makeTrack } from './luge.js?v=128';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k;
export const HW = 4; // 길 반쪽 너비
const SPEED = { easy: 12.5, normal: 15.5, hard: 18.5 }, DRIFT = { easy: 0.17, normal: 0.235, hard: 0.28 }, SECS = 128, LOW = 0.4, FONT = '"Pretendard Variable","Malgun Gothic",sans-serif';

function makeRoad(seed, base) {
  const LEN = Math.round(base * SECS), T = makeTrack(seed, LEN, 'road'), bars = [], P = T.pads; let r = seed + 5; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  for (let i = 1; i < P.length; i += 2) { const a = P[i - 1].s + 34, b = P[i].s - 24; let best = 9, at = 0; for (let s = a; s < b; s += 2) { if (T.ramps.some(q => s > q.s - 16 && s < q.s + 40) || T.tunnels.some(q => s > q.s - 12 && s < q.e + 6)) continue; const k = Math.abs(T.k(s)); if (k < best) { best = k; at = s; } } if (at) bars.push({ s: at }); } // 숙여서 지나가는 막대
  for (const p of P) p.d *= 1.5; T.coins = T.coins.filter(c => c.y < 0.8 && !bars.some(b => Math.abs(b.s - c.s) < 3)); for (const c of T.coins) c.d *= 1.45;
  for (const q of T.ramps) for (let j = 0; j < 5; j++) { const t = 0.16 + j * 0.17; T.coins.push({ s: q.s + T.UP + t * base * 1.2, d: 0, y: 1.35 + 3.7 * t - 4.5 * t * t }); } T.coins.sort((a, b) => a.s - b.s);
  return Object.assign(T, { bars });
}

export function makeSkate({ g, pill, text, size, sound, view }) { // view(): 입체 화면(luge3d.js)
  let m = null;
  const racer = (i, human) => ({ i, human, s: 0, d: 0, v: 0, yaw: 0, steer: 0, want: 0, tuck: 0, low: 0, seen: -9, hit: -9, boost: -9, lv: 0, zip: -9, shake: 0, done: 0, pass: -9, rank: 0, y: 0, vy: 0, air: false, coin: 0, streak: 0, lastCoin: -9, took: new Set(), hands: [-9, -9], body: null, b0: null, lane: 0, pace: 1, next: 0, under: -9, dip: 0 });
  function start(n, level, seed = 1 + Math.random() * 1e6 | 0) {
    const base = SPEED[level], a = []; m = { n, level, base, track: makeRoad(seed, base), a, t: 0, go: false, over: false, now: 0 };
    for (let i = 0; i < n; i++) { const r = racer(i, true); r.s = 6; r.d = n > 1 ? (i ? 1.3 : -1.3) : 0; a.push(r); }
    const cpu = 6 - n; for (let j = 0; j < cpu; j++) { const r = racer(n + j, false); r.s = 13 + j * 12 + j * j * 4; r.d = r.lane = j % 2 ? -1.5 : 1.5; r.pace = { easy: 0.92, normal: 1.08, hard: 1.2 }[level] + j * { easy: 0.07, normal: 0.075, hard: 0.075 }[level]; a.push(r); }
    view?.()?.reset(m); rank();
  }
  const rank = () => [...m.a].sort((p, q) => (q.done ? 1e6 - q.done : q.s) - (p.done ? 1e6 - p.done : p.s)).forEach((a, i) => { a.rank = i + 1; });

  // ── 몸 ── 어깨가 선 자리보다 얼마나 내려왔는지가 낮추기, 윗몸과 어깨의 기울기가 돌기. 출발 전에 서 있는 모습을 외워 둔다
  function pose(i, p) {
    if (!m) return; const a = m.a[i], l = p[11], r = p[12], n = p[0]; if (l.v < 0.4 || r.v < 0.4) return;
    const x = (l.x + r.x) / 2, y = (l.y + r.y) / 2, w = Math.hypot(l.x - r.x, l.y - r.y), hip = p[23].v > 0.5 && p[24].v > 0.5, hx = (p[23].x + p[24].x) / 2, hy = (p[23].y + p[24].y) / 2;
    const u = Math.max(w, hip ? (hy - y) * 0.7 : 0, (y - n.y) * 1.3, 0.03), b = a.b0 ||= { y, u, lean: 0, n: 0 }, flat = Math.abs(r.x - l.x), tilt = Math.atan2((r.y - l.y) * Math.sign(r.x - l.x || 1), Math.max(flat, b.u * 0.35)) * clamp(flat / (b.u * 0.6), 0, 1), an = Math.atan2(x - hx, Math.max(hy - y, b.u * 0.75)), lean = hip ? tilt * 0.55 + an * 0.6 : tilt * 1.1;
    if (!m.go) { b.n++; const k = Math.max(0.06, 1 / b.n); b.y += (y - b.y) * (y < b.y ? Math.max(k, 0.3) : k * 0.4); b.u += (u - b.u) * k; b.lean += (clamp(lean, -0.2, 0.2) - b.lean) * k; }
    const drop = (y - b.y) / b.u; if (m.go && drop < 0.15) b.y += (y - b.y) * (drop < 0 ? 0.15 : 0.004); // 조금씩 움직여도 선 높이를 따라간다
    const v = lean - b.lean; a.want = clamp(Math.sign(v) * Math.max(0, Math.abs(v) - 0.05) / 0.34, -1, 1); a.low = m.go ? clamp((drop - 0.15) / 0.75, 0, 1) : 0; a.seen = a.hands[0] = a.hands[1] = m.now;
    a.body = { x, y: b.y, w: b.u, head: { x: n.x, y: n.y }, l: { x: l.x, y: l.y }, r: { x: r.x, y: r.y }, hip: hip ? { x: hx, y: hy } : { x: x - Math.sin(lean) * b.u * 1.3, y: y + b.u * 1.3 } };
  }
  function bump(a, hard) { if (m.now - a.hit < 0.5) return; a.hit = m.now; if (hard) a.lv = 0; a.shake = hard ? 1 : 0.6; if (a.human) sound('bump', hard); }
  function update(s, dt, lead) {
    m.now = s; if (s < lead) return; if (!m.go) { m.go = true; m.t = s; sound('go'); }
    const T = m.track, me = m.a.filter(a => a.human), first = Math.max(...me.map(a => a.s)), last = Math.min(...me.map(a => a.s)); for (let n = Math.ceil(dt / 0.02), h = dt / n; n > 0; n--) for (const a of m.a) step(a, h, s, T, first, last);
    for (let i = 0; i < m.a.length; i++) for (let j = i + 1; j < m.a.length; j++) { // 서로 부딪히면 옆으로 밀린다
      let a = m.a[i], b = m.a[j]; if (a.s < b.s) [a, b] = [b, a]; const ds = a.s - b.s, dd = b.d - a.d; if (ds > 1.5 || Math.abs(dd) > 0.95 || Math.abs(a.y - b.y) > 0.6 || a.done || b.done) continue;
      const side = Math.sign(dd) || 1, push = (0.95 - Math.abs(dd)) * 0.5; b.d += side * push; a.d -= side * push; b.yaw += side * 0.04; a.yaw -= side * 0.04; bump(a); bump(b);
    }
    const old = m.a.map(a => a.rank); rank(); m.a.forEach((a, i) => { if (a.human && a.rank < old[i] && !a.done && m.now - a.pass > 1.2) { a.pass = a.zip = m.now; sound('pass'); } });
    const t = s - m.t; if (me.every(a => a.done && t - a.done > 1.8) || me.some(a => a.done && t - a.done > 12) || t > 175) m.over = true;
  }
  function step(a, dt, s, T, first, last) {
    const k = T.k(a.s), sl = T.slope(a.s), t = s - m.t, bar = T.bars[a.next], D = DRIFT[m.level];
    if (a.human) { if (s - a.seen > 0.6) { a.want *= 1 - Math.min(1, dt * 3); a.low *= 1 - Math.min(1, dt * 1.5); } a.steer += (a.want - a.steer) * (1 - Math.exp(-dt * 10)); }
    else { // 컴퓨터: 곧은 길에서는 웅크리고 굽은 길에서는 일어선다
      a.low = bar && bar.s - a.s < 12 ? 1 : clamp(1.05 - Math.abs(T.k(a.s + 8)) * 28, 0.15, 0.9); for (const b of m.a) if (b !== a && b.s > a.s && b.s - a.s < 7 && Math.abs(b.d - a.d) < 1.1) a.lane = clamp(b.d + (b.d > 0 ? -1.7 : 1.7), -2.6, 2.6); if (Math.random() < dt * 0.12) a.lane = (Math.random() - 0.5) * 4.6;
      a.want = clamp((a.lane - a.d) * 0.45 - a.yaw * 2 + k * a.v * D / 0.33, -1, 1); a.steer += (a.want - a.steer) * (1 - Math.exp(-dt * 7));
    }
    if (a.done) { a.want = 0; a.low = 0; } a.tuck += (a.low - a.tuck) * (1 - Math.exp(-dt * 9)); a.dip = Math.max(a.dip - dt * 1.4, a.tuck);
    let vt = m.base * (1 + (-sl - 0.14) * 1.6) * (a.human ? 0.6 + 0.74 * a.tuck : a.pace * (0.9 + 0.2 * a.tuck) * (a.s > first + 60 ? 0.92 : a.s < last - 12 ? (m.level === 'hard' ? 1.12 : 1.05) : 1)); if (a.done) vt = 0;
    const fast = s - a.boost < 1 + a.lv * 0.35; if (fast) vt += 4 + a.lv * 1.6; else if (s - a.zip < 1) vt += 2.5;
    a.v += (vt - a.v) * (1 - Math.exp(-dt * (a.done ? 1.1 : fast ? 3 : t < 3 ? 0.8 : vt < a.v ? 1.5 : 1.1))); a.yaw += (a.steer * (0.36 - 0.07 * a.tuck) - a.yaw) * (1 - Math.exp(-dt * 6.5));
    a.s += a.v * Math.cos(a.yaw) * dt; a.d += (a.v * a.yaw - (a.air ? 0 : k * a.v * a.v * D)) * dt; a.shake *= Math.exp(-dt * 5);
    const gy = T.ground(a.s); if (a.air) { a.vy -= 9 * dt; a.y += a.vy * dt; if (a.y <= gy) { a.y = gy; a.air = false; a.shake = 0.6; if (a.human) sound('land'); } } else if (gy < a.y - 0.3) { a.air = true; a.vy = clamp(3.1 + (a.v - 12) * 0.08, 3, 4.6); if (a.human) sound('jump'); } else a.y = gy;
    const E = HW - 0.42; if (Math.abs(a.d) > E) { const o = Math.sign(a.d); a.d = o * E; if (a.air) a.yaw = 0; else if (s - a.hit > 0.5) { a.v *= 0.8; bump(a, true); } if (!a.air) a.v = Math.max(a.v * (1 - dt * 0.7), Math.min(a.v, m.base * 0.55)); if (a.yaw * o > 0) a.yaw *= -0.25; }
    if (bar && a.s >= bar.s) { a.next++; if (a.human && !a.done) { if (a.dip > LOW) { a.under = a.zip = s; a.boost = s; a.lv = Math.min(3, a.lv + 1); sound('under', a.lv); } else { a.v *= 0.5; a.duck = s; a.hit = -9; bump(a, true); } } }
    if (a.human && !a.done) for (const p of T.pads) if (a.s > p.s - 0.6 && a.s < p.s + 5 && Math.abs(a.d - p.d) < 2 && s - (p.by?.[a.i] ?? -9) > 2) { (p.by ||= {})[a.i] = s; a.boost = s; a.lv = Math.min(3, a.lv + 1); sound('boost', a.lv); }
    if (a.human && !a.done) for (let j = 0; j < T.coins.length; j++) { const c = T.coins[j]; if (c.s > a.s + 1) break; if (c.s < a.s - 0.6 || a.took.has(j) || Math.abs(c.d - a.d) > 1.1 || Math.abs(c.y - 0.7 - a.y) > 1.2) continue; a.took.add(j); a.coin++; a.streak = s - a.lastCoin < 1.2 ? a.streak + 1 : 0; a.lastCoin = s; sound('coin', a.streak); if (a.coin % 10 === 0) { a.boost = s; a.lv = Math.min(3, a.lv + 1); sound('boost', a.lv); } }
    if (!a.done && a.s >= T.LEN) { a.done = t; if (a.human) sound('goal', a.rank); }
  }

  // ── 글자 ── 순위와 빠르기만
  function draw(i, s, lead) {
    const { H, w, cx, x0 } = size(i), a = m.a[i], ph = H * 0.115, y = H * 0.035 + ph / 2, pw = H * 0.2, px = x0 + H * 0.035, t = s - lead, duo = m.n > 1;
    const hot = s - a.boost < 1 + a.lv * 0.35, rush = a.done ? 0 : hot ? 1 : clamp((a.v / m.base - 0.95) * 1.5, 0, 0.6); if (rush > 0.02) { g.save(); g.beginPath(); g.rect(x0, 0, w, H); g.clip(); g.lineCap = 'round'; const n = hot ? 44 : 26, oy = H * 0.42; for (let j = 0; j < n; j++) { const f = (s * (hot ? 2.6 : 1.8) + j * 0.618) % 1, an = j * 2.39996, c = Math.cos(an), q = Math.sin(an), r0 = Math.hypot(w, H) * (0.3 + f * 0.36), l = H * (0.05 + f * (hot ? 0.24 : 0.15)); g.globalAlpha = rush * Math.sin(f * Math.PI) * 0.75; g.strokeStyle = hot ? ['#8ff2ff', '#ffffff', '#58d8ff'][j % 3] : '#fff'; g.lineWidth = H * (0.002 + f * 0.005); g.beginPath(); g.moveTo(cx + c * r0, oy + q * r0); g.lineTo(cx + c * (r0 + l), oy + q * (r0 + l)); g.stroke(); } g.restore(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; pill(px, y - ph / 2, pw, ph, 'rgba(14,17,22,.72)'); g.fillStyle = a.rank === 1 ? '#ffd60a' : '#fff'; g.font = `800 ${Math.round(H * 0.075)}px ${FONT}`; g.fillText(`${a.rank}등`, px + pw / 2, y + H * 0.004);
    const kx = px + pw + H * 0.02, kw = H * 0.27; pill(kx, y - ph / 2, kw, ph, 'rgba(14,17,22,.72)'); g.font = `800 ${Math.round(H * (0.056 + 0.012 * a.tuck))}px ${FONT}`; g.fillStyle = a.tuck > 0.5 || hot ? '#ff9f0a' : '#fff'; g.fillText(`${Math.round(a.v * 5)}km`, kx + kw / 2, y + H * 0.004);
    const bx = px, bw = w - H * 0.07, by = H * 0.972; g.lineCap = 'round'; for (const [c, e] of [['rgba(255,255,255,.28)', 1], ['#fff', clamp(a.s / m.track.LEN, 0, 1)]]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bw * e, by); g.lineWidth = H * 0.011; g.strokeStyle = c; g.stroke(); }
    for (const b of m.a) { if (b === a) continue; g.beginPath(); g.arc(bx + bw * clamp(b.s / m.track.LEN, 0, 1), by, H * 0.011, 0, 7); g.fillStyle = b.human ? '#2997ff' : '#30d158'; g.fill(); } g.beginPath(); g.arc(bx + bw * clamp(a.s / m.track.LEN, 0, 1), by, H * 0.018, 0, 7); g.fillStyle = '#ffc400'; g.fill(); g.lineWidth = H * 0.004; g.strokeStyle = '#fff'; g.stroke();
    const free = duo && !a.done ? w - H * 0.36 : w, say = (q, px, c = '#fff') => text(q, x0 + (free < w ? free / 2 + H * 0.01 : w / 2), H * 0.25, H * px, c, 'center', free * 0.94), bar = m.track.bars[a.next], near = bar && (bar.s - a.s) / Math.max(6, a.v) < 1.7; // 둘이면 거울을 피해서 쓴다
    if (a.done) say(a.rank === 1 ? '1등!' : `${a.rank}등으로 도착!`, 0.14, a.rank === 1 ? '#ffd60a' : '#fff');
    else if (t > -6 && s - a.seen > 1.2) say('어깨까지 보여 주세요!', 0.08);
    else if (t < 0) say('똑바로 서 있어요', 0.08);
    else if (near && a.tuck < LOW) say('숙여요!', 0.14, '#ffd60a');
    else if (s - a.under < 0.8) say('통과!', 0.12, '#ffd60a');
    else if (s - (a.duck ?? -9) < 0.9) say('쿵!', 0.12);
    else if (t < 4.5) say(duo ? '낮추면 빨라져요!' : '몸을 낮추면 빨라져요!', 0.08);
    else if (t < 9) say(duo ? '기울이면 돌아요!' : '몸을 기울이면 그쪽으로 돌아요!', 0.08);
    else if (s - a.pass < 0.9) say('추월!', 0.12, '#ffd60a'); else if (s - a.boost < 0.7) say(['', '슝!', '슈웅!', '슈우웅!'][a.lv] || '슝!', 0.1 + a.lv * 0.015, ['#fff', '#fff', '#ffd60a', '#ff9f0a'][a.lv]);
  }
  return {
    start, pose, update, draw, get m() { return m; }, get over() { return !!m?.over; },
    scene(s, W, H, real) { const c = m && view?.(); if (c) c.render(m, s, W, H, real); return !!c; },
    ideal(i) { const a = m.a[i], T = m.track, p = T.pads.find(q => q.s > a.s && q.s - a.s < 40), to = p ? p.d : 0, k = T.k(a.s + a.v * 0.25); return clamp((to - a.d) * 0.35 - a.yaw * 2 + k * a.v * DRIFT[m.level] / 0.33, -1, 1); }, // 시험용: 잘 타는 사람
    idealLow(i) { const a = m.a[i], T = m.track, b = T.bars[a.next]; return b && b.s - a.s < a.v * 0.9 ? 1 : clamp(1.25 - Math.abs(T.k(a.s + a.v * 0.4)) * 26, 0.1, 1); },
  };
}
