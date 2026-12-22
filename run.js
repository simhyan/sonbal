// 달리기: 제자리에서 뛰면 숲길을 달린다. 옆으로 한 발 옮기면 줄을 바꾸고, 뛰어오르면 통나무를 넘고, 숙이면 나무 밑으로 지나간다
// 길은 곧은 세 줄. s: 달려온 거리(미터), d: 길 가운데에서 오른쪽으로 얼마나, y: 땅에서 뜬 높이, tuck: 얼마나 숙였는지(0~1)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const LANE = 1.5; // 줄 사이 거리
const SPEED = { easy: 7.4, normal: 8.8, hard: 10.2 }, GAP = { easy: 2.9, normal: 2.3, hard: 1.85 }, SECS = 78, LOW = 0.45, FONT = '"Pretendard Variable","Malgun Gothic",sans-serif';
const SIDE = 0.7, BACK = 0.33, HOP = 0.3; // 어깨너비의 몇 배를 옮기면 옆줄인지, 돌아오는 자리, 뛰어오른 것으로 치는 높이

// 장애물: jump 통나무(뛰어넘기), duck 걸친 나무(숙이기), side 바위·통(옆줄로). block: 막힌 줄(왼쪽·가운데·오른쪽)
export function makeCourse(seed, level) {
  let r = seed % 2147483647 || 7; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
  const base = SPEED[level], LEN = Math.round(base * SECS), obs = [], coins = [], gap = base * GAP[level];
  let s = base * 6, lane = 0, last = '';
  while (s < LEN - base * 4) {
    const q = R(), kind = obs.length < 3 ? ['side', 'jump', 'duck'][obs.length] : q < 0.46 ? 'side' : q < 0.76 ? 'jump' : 'duck', o = { s, kind: kind === last && kind !== 'side' && R() < 0.6 ? 'side' : kind, block: [true, true, true], look: R() * 4 | 0 };
    if (o.kind === 'side') { // 한 줄이나 두 줄을 막는다. 열린 줄 가운데 하나로 별을 이어 준다
      const two = obs.length > 4 && R() < (level === 'easy' ? 0.3 : 0.5), pick = obs.length < 3 ? 1 : R() * 3 | 0, keep = two ? [pick] : [0, 1, 2].filter(k => k !== pick); o.block = [0, 1, 2].map(k => !keep.includes(k));
      const near = keep.slice().sort((a, b) => Math.abs(a - 1 - lane) - Math.abs(b - 1 - lane) || R() - 0.5); lane = (two || R() < 0.6 ? near[0] : near[near.length - 1]) - 1;
    }
    o.lane = lane; obs.push(o); last = o.kind;
    const from = obs.length > 1 ? obs[obs.length - 2] : null, a = from ? from.s + 3 : s - gap * 0.8, n = Math.max(3, Math.min(7, Math.floor((s - a) / 2.2)));
    for (let j = 0; j < n; j++) { const cs = s - (n - 1 - j) * 2.2 - (o.kind === 'side' ? 0 : 2.6); if (cs > a) coins.push({ s: cs, lane, y: 0.8 }); } // 다음 장애물의 열린 줄로 이끄는 별
    if (o.kind === 'jump') for (const [ds, y] of [[-1.1, 1.75], [0.2, 2.05], [1.5, 1.75]]) coins.push({ s: s + ds, lane, y });
    if (o.kind === 'duck') for (const ds of [-0.8, 0.8]) coins.push({ s: s + ds, lane, y: 0.62 });
    s += gap * (0.92 + R() * 0.42);
  }
  coins.sort((a, b) => a.s - b.s);
  return { LEN, base, obs, coins, seed };
}

export function makeRun({ g, pill, text, size, sound, view }) { // view(): 입체 화면(run3d.js)
  let m = null;
  const racer = i => ({ i, human: true, s: 0, d: 0, lane: 0, v: 0, y: 0, vy: 0, air: false, hop: -9, armed: true, low: 0, tuck: 0, dip: 0, pace: 0, e: 0, steer: 0, yaw: 0, seen: -9, hit: -9, boost: -9, good: -9, shake: 0, done: 0, rank: 1, coin: 0, streak: 0, lastCoin: -9, took: new Set(), next: 0, clear: 0, bumps: 0, hands: [-9, -9], body: null, b0: null, sig: null, foot: 0, stepAt: -9, steps: 0, why: '' });
  function start(n, level, seed = 1 + Math.random() * 1e6 | 0) {
    const track = makeCourse(seed, level); m = { n, level, base: track.base, track, a: [], t: 0, go: false, over: false, now: 0 };
    for (let i = 0; i < n; i++) m.a.push(racer(i)); view?.()?.reset(m);
  }
  const rank = () => [...m.a].sort((p, q) => (q.done ? 1e6 - q.done : q.s) - (p.done ? 1e6 - p.done : p.s)).forEach((a, i) => { a.rank = i + 1; });
  const score = a => a.coin * 10 + a.clear * 50;

  // ── 몸 ── 어깨 가운데가 서 있던 자리에서 옆으로 얼마나 갔는지가 줄, 위로 솟으면 뛰기, 내려가면 숙이기. 팔다리가 번갈아 움직이는 빠르기가 달리기
  function pose(i, p, cap) {
    if (!m) return; const a = m.a[i], l = p[11], r = p[12], n = p[0]; if (l.v < 0.4 || r.v < 0.4) return;
    const x = (l.x + r.x) / 2, y = (l.y + r.y) / 2, w = Math.hypot(l.x - r.x, l.y - r.y), hip = p[23].v > 0.5 && p[24].v > 0.5, hx = (p[23].x + p[24].x) / 2, hy = (p[23].y + p[24].y) / 2;
    const u = Math.max(w, hip ? (hy - y) * 0.7 : 0, (y - n.y) * 1.3, 0.03), b = a.b0 ||= { x, y, u, n: 0 }, now = cap ?? performance.now();
    if (!m.go) { b.n++; const k = Math.max(0.06, 1 / b.n); b.x += (x - b.x) * k; b.y += (y - b.y) * k; b.u += (u - b.u) * k; }
    const dx = (x - b.x) / b.u, rise = (b.y - y) / b.u;
    if (m.go && !a.done) {
      if (Math.abs(rise) < 0.14) b.y += (y - b.y) * 0.03; // 조금씩 움직여도 선 높이를 따라간다
      if (a.lane === 0 && Math.abs(dx) < BACK) b.x += (x - b.x) * 0.012;
      a.lane = dx > SIDE ? 1 : dx < -SIDE ? -1 : Math.abs(dx) < BACK ? 0 : a.lane;
      if (rise > HOP && a.armed) { a.armed = false; a.hop = m.now; } else if (rise < 0.12) a.armed = true;
      a.low = clamp((-rise - 0.22) / 0.4, 0, 1);
      // 달리기: 두 발목·두 무릎·두 손목의 높이 차이가 얼마나 빨리 바뀌는지. 다리가 안 보이면 팔만 본다
      const pair = (i, j, k) => p[i].v > 0.5 && p[j].v > 0.5 ? (p[i].y - p[j].y) / b.u * k : null, raw = [pair(27, 28, 1), pair(25, 26, 1.2), pair(15, 16, 0.8), pair(13, 14, 1.1)], S = a.sig ||= { v: raw.map(q => q || 0), t: now, flip: 0 }, dt = clamp((now - S.t) / 1000, 0.008, 0.2); S.t = now;
      let top = 0, lead = null; raw.forEach((q, k) => { if (q === null) return; const old = S.v[k]; S.v[k] += (q - old) * 0.5; top = Math.max(top, Math.max(0, Math.abs(S.v[k] - old) - 0.015) / dt); if (lead === null) lead = S.v[k]; });
      a.e += (Math.min(top, 5) - a.e) * (1 - Math.exp(-dt * 3.2)); a.pace = clamp((a.e - 0.6) / 1.3, 0, 1);
      if (lead !== null && Math.abs(lead) > 0.07 && Math.sign(lead) !== S.flip) { S.flip = Math.sign(lead); if (m.now - a.stepAt > 0.16) step1(a); }
    }
    a.seen = a.hands[0] = a.hands[1] = m.now;
    a.body = { x: b.x, y: b.y, w: b.u, at: x, lane: a.lane, side: SIDE, head: { x: n.x, y: n.y }, l: { x: l.x, y: l.y }, r: { x: r.x, y: r.y }, hip: hip ? { x: hx, y: hy } : { x, y: y + b.u * 1.3 } };
  }
  function step1(a) { a.stepAt = m.now; a.steps++; a.foot = 1 - a.foot; if (!a.air && !a.done) sound('step', a.foot); }
  function bump(a) { a.hit = m.now; a.v *= 0.35; a.shake = 1; a.bumps++; a.streak = 0; sound('bump', true); }
  function update(s, dt, lead) {
    m.now = s; if (s < lead) return; if (!m.go) { m.go = true; m.t = s; sound('go'); }
    for (let n = Math.ceil(dt / 0.02), h = dt / n; n > 0; n--) for (const a of m.a) step(a, h, s);
    rank(); const t = s - m.t, A = m.a; if (A.every(a => a.done && t - a.done > 2.4) || A.some(a => a.done && t - a.done > 14) || t > 170) m.over = true;
  }
  function step(a, dt, s) {
    const T = m.track, t = s - m.t;
    if (s - a.seen > 0.6) { a.pace *= 1 - Math.min(1, dt * 2); a.low *= 1 - Math.min(1, dt * 1.5); }
    if (a.pace > 0.15 && s - a.stepAt > 0.42 - a.pace * 0.14 && s - a.seen < 0.6) step1(a); // 발이 안 보여도 발소리는 난다
    if (a.done) { a.low = 0; a.lane = 0; }
    a.tuck += (a.low - a.tuck) * (1 - Math.exp(-dt * 11)); a.dip = Math.max(a.dip - dt * 1.6, a.tuck);
    const hurt = s - a.hit < 0.7, vt = a.done ? 0 : m.base * (0.52 + 0.62 * a.pace) * (hurt ? 0.6 : 1) + (s - a.boost < 0.9 ? 1.6 : 0);
    a.v += (vt - a.v) * (1 - Math.exp(-dt * (a.done ? 1.6 : t < 2.5 ? 1.1 : vt < a.v ? 1.6 : 1.3)));
    const to = a.lane * LANE, old = a.d; a.d += (to - a.d) * (1 - Math.exp(-dt * 11)); a.yaw = (a.d - old) / Math.max(dt, 1e-4); a.steer = clamp(a.yaw / 6, -1, 1);
    a.s += a.v * dt; a.shake *= Math.exp(-dt * 5);
    if (!a.air && s - a.hop < 0.22 && !a.done) { a.air = true; a.vy = 5.4; a.hop = -9; sound('hop'); }
    if (a.air) { a.vy -= 14.5 * dt; a.y += a.vy * dt; if (a.y <= 0) { a.y = 0; a.vy = 0; a.air = false; a.shake = Math.max(a.shake, 0.45); sound('land'); } }
    const o = T.obs[a.next];
    if (o && a.s >= o.s) { // 장애물을 지나는 순간
      a.next++; if (!a.done) {
        const k = clamp(Math.round(a.d / LANE), -1, 1) + 1, ok = o.kind === 'jump' ? a.y > 0.33 || a.air && a.vy > 2 : o.kind === 'duck' ? a.dip > LOW : !o.block[k];
        if (ok) { a.clear++; a.good = s; a.why = o.kind; if (o.kind !== 'side') { a.boost = s; sound(o.kind === 'duck' ? 'under' : 'over'); } else sound('pass'); } else { a.why = o.kind; bump(a); }
      }
    }
    if (!a.done) for (let j = 0; j < T.coins.length; j++) { const c = T.coins[j]; if (c.s > a.s + 1.7) break; if (c.s < a.s - 0.8 || a.took.has(j) || Math.abs(c.lane * LANE - a.d) > 0.8) continue; if (c.y > 1.5 && a.y < 0.3) continue; a.took.add(j); a.coin++; a.streak = s - a.lastCoin < 1 ? a.streak + 1 : 0; a.lastCoin = s; sound('coin', a.streak); }
    if (!a.done && a.s >= T.LEN) { a.done = t; sound('goal', a.rank); }
  }

  // 다음 장애물까지 남은 시간과, 지금 해야 할 일(없으면 '')
  function cue(a) {
    const o = m.track.obs[a.next]; if (!o || a.done) return null; const tt = (o.s - a.s) / Math.max(a.v, 3); if (tt > 1.9) return null;
    if (o.kind === 'jump') return { k: 'up', tt }; if (o.kind === 'duck') return { k: 'down', tt };
    const k = clamp(Math.round(a.d / LANE), -1, 1) + 1; if (!o.block[k]) return { k: 'ok', tt };
    const free = [0, 1, 2].filter(q => !o.block[q]).sort((p, q) => Math.abs(p - k) - Math.abs(q - k))[0]; return { k: free < k ? 'left' : 'right', tt };
  }
  function arrow(x, y, r, k, c) { // 둥근 판 위의 굵은 화살표
    g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = r * 0.1; g.strokeStyle = '#fff'; g.stroke(); g.rotate({ up: 0, right: Math.PI / 2, down: Math.PI, left: -Math.PI / 2 }[k]);
    g.beginPath(); g.moveTo(0, -r * 0.62); g.lineTo(r * 0.56, -r * 0.02); g.lineTo(r * 0.2, -r * 0.02); g.lineTo(r * 0.2, r * 0.58); g.lineTo(-r * 0.2, r * 0.58); g.lineTo(-r * 0.2, -r * 0.02); g.lineTo(-r * 0.56, -r * 0.02); g.closePath(); g.fillStyle = '#fff'; g.fill(); g.restore();
  }
  function starIcon(x, y, r) { g.beginPath(); for (let i = 0; i < 10; i++) { const an = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * 0.46 : r; g.lineTo(x + Math.cos(an) * q, y + Math.sin(an) * q); } g.closePath(); g.fillStyle = '#ffd60a'; g.fill(); }

  // ── 글자 ── 모은 별, 남은 길, 그리고 지금 할 동작 하나
  function draw(i, s, lead) {
    const { H, w, cx, x0 } = size(i), a = m.a[i], ph = H * 0.115, y = H * 0.035 + ph / 2, px = x0 + H * 0.035, t = s - lead, duo = m.n > 1;
    if (s - a.hit < 0.45) { g.save(); g.globalAlpha = (1 - (s - a.hit) / 0.45) * 0.4; g.fillStyle = '#ff453a'; g.fillRect(x0, 0, w, H); g.restore(); }
    g.textAlign = 'center'; g.textBaseline = 'middle'; const pw = H * 0.25; pill(px, y - ph / 2, pw, ph, 'rgba(14,17,22,.72)'); starIcon(px + ph * 0.55, y, ph * 0.3); g.fillStyle = '#fff'; g.font = `800 ${Math.round(H * 0.066)}px ${FONT}`; g.fillText(`${a.coin}`, px + pw * 0.62, y + H * 0.004);
    const bx = px, bw = w - H * 0.07, by = H * 0.972; g.lineCap = 'round'; for (const [c, e] of [['rgba(255,255,255,.28)', 1], ['#fff', clamp(a.s / m.track.LEN, 0, 1)]]) { g.beginPath(); g.moveTo(bx, by); g.lineTo(bx + bw * e, by); g.lineWidth = H * 0.011; g.strokeStyle = c; g.stroke(); }
    for (const b of m.a) { if (b === a) continue; g.beginPath(); g.arc(bx + bw * clamp(b.s / m.track.LEN, 0, 1), by, H * 0.012, 0, 7); g.fillStyle = '#2997ff'; g.fill(); } g.beginPath(); g.arc(bx + bw * clamp(a.s / m.track.LEN, 0, 1), by, H * 0.018, 0, 7); g.fillStyle = '#ffc400'; g.fill(); g.lineWidth = H * 0.004; g.strokeStyle = '#fff'; g.stroke();
    const free = duo && !a.done ? w - H * 0.36 : w, mx = x0 + (free < w ? free / 2 + H * 0.01 : w / 2), say = (q, px, c = '#fff', yy = 0.25) => text(q, mx, H * yy, H * px, c, 'center', free * 0.94), c = t > 0 ? cue(a) : null;
    if (a.done) say(duo ? (a.rank === 1 ? '1등!' : '도착!') : '도착!', 0.14, '#ffd60a');
    else if (t > -6 && s - a.seen > 1.2) say('어깨까지 보여 주세요!', 0.08);
    else if (t < 0) say('똑바로 서 있어요', 0.08);
    else if (s - a.hit < 0.7) say('쿵!', 0.13);
    else if (c && c.k !== 'ok') { const col = { up: '#30d158', down: '#0a84ff', left: '#ff9f0a', right: '#ff9f0a' }[c.k], r = H * (0.085 + 0.012 * Math.sin(s * 14)); arrow(mx, H * 0.2, r, c.k, col); say({ up: '점프!', down: '숙여요!', left: '왼쪽!', right: '오른쪽!' }[c.k], 0.1, '#fff', 0.36); }
    else if (s - a.good < 0.6 && a.why !== 'side') say('좋아요!', 0.1, '#ffd60a');
    else if (t < 5 && a.next === 0) say(duo ? '제자리에서 뛰어요!' : '제자리에서 뛰면 달려요!', 0.08);
  }
  return {
    start, pose, update, draw, cue, score, get m() { return m; }, get over() { return !!m?.over; },
    scene(s, W, H, real) { const c = m && view?.(); if (c) c.render(m, s, W, H, real); return !!c; },
    ideal(i, lag = 0) { // 시험용: 잘 달리는 사람. lane 줄, hop 뛰기, low 숙이기
      const a = m.a[i], T = m.track, o = T.obs[a.next], v = Math.max(a.v, 3), tt = o ? (o.s - a.s) / v - lag : 9; let lane = a.lane, hop = false, low = 0;
      const c = T.coins.find((c, j) => c.s > a.s + v * lag && !a.took.has(j)); if (c && c.s - a.s < 14) lane = c.lane;
      if (o && o.kind === 'side' && tt < 1.5) lane = o.lane; if (o && o.kind === 'jump' && tt < 0.3 && tt > -0.1) hop = true; if (o && o.kind === 'duck' && tt < 0.75) low = 1;
      const pre = T.obs[a.next - 1]; if (pre && pre.kind === 'duck' && a.s - pre.s < v * (0.2 + lag)) low = 1; return { lane, hop, low };
    },
  };
}
