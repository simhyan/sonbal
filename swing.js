// 줄타기: 화면의 표시에 손을 뻗으면 하늘에 뜬 별등에 빛줄이 걸리고, 크게 흔들려 멀리 날아간다
// s: 길을 따라 나아간 거리, d: 길 가운데에서 오른쪽으로, y: 길바닥에서 높이(미터)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, FONT = '"Pretendard Variable","Malgun Gothic",sans-serif';
const SPEED = { easy: 22, normal: 25, hard: 28 }, GRAV = { easy: 9, normal: 10.5, hard: 12.5 }, NEAR = { easy: 0.95, normal: 0.82, hard: 0.7 };
export const SECS = 75, LEN = 3600, BLOCK = 72;
const herm = (a, b, va, vb, T, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * T * va + (3 * u2 - 2 * u3) * b + (u3 - u2) * T * vb; };
// 표시의 자리: 어깨 가운데에서 어깨너비의 몇 배인지(x 오른쪽, y 아래쪽)
const spot = (side, el, r = 1.75) => ({ x: side * (0.45 + r * Math.cos(el)), y: -r * 0.89 * Math.sin(el) - 0.05 }); // 팔을 쭉 펴야 닿는 곳. el이 0보다 작으면 아래쪽
const ONE = [[1.15], [0.6], [0.2], [-0.4, 1.95], [-0.8, 2.1]], TWO = [[[-1, 0.95], [1, 0.95]], [[-1, -0.75, 2.05], [1, -0.75, 2.05]], [[-1, 0.95], [1, -0.75, 2.05]], [[-1, 0.2], [1, 0.2]], [[-1, -0.75, 2.05], [1, 0.95]]]; // 위, 옆, 아래로 고루

export function makeCity(seed) {
  let r = seed; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, N = LEN + 700, k = new Float32Array(N), x = new Float32Array(N), z = new Float32Array(N), h = new Float32Array(N); let i = 120, hd = 0;
  while (i < N - 200) { const n = 110 + R() * 110 | 0, big = 0.2 + R() * 0.28; let dir = R() < 0.5 ? -1 : 1; if (Math.abs(hd + dir * big) > 0.6) dir = -dir; for (let j = 0; j < n; j++) k[i + j] = dir * big / n * 2 * Math.sin((j + 0.5) / n * Math.PI) ** 2; hd += dir * big; i += n + 50 + (R() * 90 | 0); }
  for (let q = 1; q < N; q++) { h[q] = h[q - 1] + k[q]; const a = (h[q] + h[q - 1]) / 2; x[q] = x[q - 1] + Math.sin(a); z[q] = z[q - 1] - Math.cos(a); }
  const at = (A, s) => { const c = clamp(s, 0, N - 1.001), q = c | 0; return mix(A[q], A[q + 1], c - q); };
  const blocks = Array.from({ length: Math.ceil(N / BLOCK) }, (_, b) => b >= 11 && b <= 14 || b >= 33 && b <= 36 ? 'river' : b >= 22 && b <= 24 || b >= 44 && b <= 45 ? 'park' : 'city'); // 강을 건너는 다리와 공원을 지난다
  const walls = blocks.map((k, b) => k === 'city' && b >= 3 && b % 4 === 3 && b * BLOCK < LEN ? { s: b * BLOCK + 30, top: 40 + R() * 10 | 0 } : null).filter(Boolean); // 길을 앞에서 막는 벽: 정면으로 붙어서 타고 넘는다
  return { seed, N, blocks, walls, head: s => at(h, s), zone: s => blocks[clamp(Math.floor(s / BLOCK), 0, blocks.length - 1)], pos: (s, d = 0) => { const a = at(h, s); return { x: at(x, s) + Math.cos(a) * d, z: at(z, s) + Math.sin(a) * d, h: a }; } };
}

export function makeSwing({ g, pill, text, size, sound, view, hand }) { // view(): 입체 화면(swing3d.js)
  let m = null; const U = 0.185; // 어깨너비 하나가 화면 높이의 몇 배인지
  const hero = (i, n) => ({ i, human: true, s: 6, d: 0, home: n > 1 ? (i ? 2.6 : -2.6) : 0, y: 34, v: 0, vy: 0, vd: 0, mode: 'stand', air: 0, mark: null, sw: null, combo: 0, best: 0, got: 0, n: 0, last: i ? 1 : -1, seen: -9, hands: [-9, -9], body: null, at: [{ x: -0.8, y: 1.2 }, { x: 0.8, y: 1.2 }], armed: [true, true], inAt: [-9, -9], caught: -9, fell: -9, flip: -9, flash: '', done: 0, land: null, steer: 0, shake: 0, pep: 0, out: [false, false], reach: 0, gift: 0, spinAt: -9, spin: 0, spinT: 1, burst: -9 });
  function start(n, level, seed = 1 + Math.random() * 1e6 | 0) { m = { n, level, base: SPEED[level], g: GRAV[level], near: NEAR[level], track: makeCity(seed), a: [], t: 0, go: false, over: false, now: 0, seed }; for (let i = 0; i < n; i++) { const a = hero(i, n); a.d = a.home; m.a.push(a); } view?.()?.reset(m); }

  // ── 손 ── 어깨 가운데에서 손까지를 어깨너비로 잰다
  function pose(i, p) {
    if (!m) return; const a = m.a[i], w = Math.hypot(p[11].x - p[12].x, p[11].y - p[12].y) || 0.1, cx = (p[11].x + p[12].x) / 2, cy = (p[11].y + p[12].y) / 2; a.body = { l: { x: p[15].x, y: p[15].y }, r: { x: p[16].x, y: p[16].y }, x: cx, y: cy, w };
    [p[15], p[16]].forEach((q, k) => { if (q.v < 0.25) return; a.hands[k] = m.now; a.seen = m.now; a.at[k] = { x: clamp((q.x - cx) / w, -2.6, 2.6), y: clamp((q.y - cy) / w, -2.4, 2) }; });
  }
  function stretch(a) { // 손이 움직인 길이를 모아서, 팔을 한 번 크게 뻗은 만큼마다 하나로 센다
    a.way ||= [0, 0]; for (const k of [0, 1]) { const q = a.at[k], o = a.old?.[k] || q, d = Math.hypot(q.x - o.x, q.y - o.y); if (m.now - a.hands[k] > 0.4 || d < 0.03) continue; a.way[k] += Math.min(d, 1.2); a.far = Math.max(a.far || 0, Math.hypot(q.x, q.y)); if (a.way[k] > 2.4 && a.far > 1) { a.way[k] = a.far = 0; push(a, k); } }
    a.old = a.at.map(q => ({ ...q }));
  }
  function push(a, k) {
    if (a.mode === 'stand' || a.mode === 'land' || a.mode === 'climb' || a.done) return; a.pep = Math.min(1, a.pep + 0.1); a.reach++; a.burst = m.now; a.side = k;
    if (a.mode === 'swing') a.gift = Math.min(8, a.gift + 1); else { a.v = Math.min(m.base * 2.1, a.v + 1.6); a.vy = Math.min(24, a.vy + 2.1 * clamp((72 - a.y) / 20, 0, 1)); }
    if (a.reach % 4 === 0 && m.now - a.spinAt > 2.2) { a.gift += a.mode === 'swing' ? 1 : 0; whirl(a, a.reach / 4 % 3 + 1); } // 네 번 뻗을 때마다 재주 하나
  }
  const TRICK = ['', '빙글빙글!', '공중제비!', '회오리!'];
  function whirl(a, kind) { if (a.mode === 'swing') { a.queue = kind; return; } a.spin = kind; a.spinAt = m.now; a.spinT = 0.8 + a.pep * 0.5; a.flash = TRICK[kind]; a.caught = m.now; sound('whirl', a.pep * 5); }
  const inside = (h, q) => Math.hypot(h.x - q.x, h.y - q.y) < m.near || (Math.hypot(h.x, h.y) > 1.45 && Math.hypot(q.x, q.y) > 0.5 && (h.x * q.x + h.y * q.y) / Math.hypot(h.x, h.y) / Math.hypot(q.x, q.y) > 0.9); // 표시에 닿거나, 그쪽으로 팔을 뻗었으면 된다
  function newMark(a) { // 왼쪽과 오른쪽을 번갈아, 위·옆·아래로 돌아가며. 네 번째마다 두 손
    if (a.mode === 'climb') { const side = -a.last; a.mark = { side, climb: true, t: m.now, q: [{ x: side * 0.85, y: -1.65 }] }; return; } // 벽에서는 두 손을 번갈아 머리 위로
    a.n++;
    const both = a.n % 4 === 0, side = -a.last, e = ONE[(a.n * 3 + m.seed) % 5], b = TWO[(a.n / 4 + m.seed) % 5 | 0]; a.mark = { both, side, t: m.now, q: both ? b.map(([sd, el, r]) => spot(sd, el, r)) : [spot(side, e[0], e[1])] };
  }
  function hitWall(a, W) { // 앞을 막은 벽에 정면으로 붙는다
    const y = Math.max(a.y, 3), n = clamp(Math.ceil((W.top + 1.5 - y) / 5), 3, 9); a.s = W.s - 1.3; a.mode = 'climb'; a.sw = null; a.mark = null; a.queue = 0; a.v = 0; a.vy = 0; a.shake = 0.6;
    a.cl = { n: 0, side: 0, y1: y, t0: m.now, top: W.top + 1.5, step: (W.top + 1.5 - y) / n }; a.caught = m.now; a.flash = '벽이다! 두 손을 번갈아 올려요'; sound('bump');
  }
  function climb(a) { // 벽에서 손을 하나 잡을 때마다 한 칸 오른다
    const k = a.mark, c = a.cl; a.last = k.side; a.mark = null; a.got++; a.caught = m.now;
    c.n++; c.y1 = Math.min(c.top, c.y1 + c.step); c.t0 = m.now; const left = Math.round((c.top - c.y1) / c.step); a.flash = left > 0 ? `${left}칸 남았어요!` : ''; sound('catch', Math.min(c.n + 2, 8));
    if (left <= 0) { a.mode = 'fly'; a.y = Math.max(a.y, c.top - 1); a.v = m.base * 1.4; a.vy = 15; a.air = 0; a.flip = m.now; a.burst = m.now; a.combo++; a.best = Math.max(a.best, a.combo); a.flash = '벽 넘기!'; sound('both', 6); a.cl = null; }
  }
  function attach(a) {
    if (a.mark.climb) return climb(a);
    const k = a.mark, quick = m.now - k.t < 1, c = Math.min(++a.combo, 7), T = k.both ? 1.35 : 1.05, vs1 = m.base + c * 1.3 + (quick ? 2 : 0) + (k.both ? 9 : 0), y1 = k.both ? 36 : 20 + c * 1.6, vy1 = k.both ? 21 : 12 + c * 0.6 + (quick ? 1 : 0), run = T * (a.v + vs1) / 2 * 1.04, top = Math.max(a.y, y1) + 11;
    const wall = m.track.zone(a.s + run * 0.56) === 'city', hook = o => ({ s: a.s + run * 0.56, d: wall ? o * 12.6 : a.home + o * 6.5, y: top }); a.sw = { t: 0, T, s0: a.s, y0: a.y, d0: a.d, v0: a.v, vy0: a.vy, s1: a.s + run, y1, vs1, vy1, dip: Math.max(4, (a.y + y1) / 2 - T / 8 * (vy1 - a.vy) - (k.both ? 6 : 8)), side: k.both ? 0 : k.side, both: k.both, hooks: k.both ? [hook(-1), hook(1)] : [hook(k.side)] };
    a.mode = 'swing'; a.got++; a.best = Math.max(a.best, a.combo); a.caught = m.now; a.flash = k.both ? '두 손! 슈우웅!' : quick ? '번개처럼!' : ''; if (!k.both) a.last = k.side; a.mark = null; sound(k.both ? 'both' : 'catch', Math.min(a.combo, 8));
  }
  function update(s, dt, lead) { m.now = s; if (s < lead) return; if (!m.go) { m.go = true; m.t = s; sound('go'); for (const a of m.a) { a.mode = 'fly'; a.v = m.base * 0.75; a.vy = 7; a.air = 0; } } for (let n = Math.ceil(dt / 0.02), q = dt / n; n > 0; n--) for (const a of m.a) step(a, q, s - m.t); if (m.a.every(a => a.done && s - m.t - a.done > 2.8)) m.over = true; }
  function step(a, dt, t) { const s0 = a.s; move(a, dt, t); if (a.done || a.mode === 'climb' || a.mode === 'land' || a.mode === 'stand') return; const W = m.track.walls.find(w => s0 < w.s - 1.3 && a.s >= w.s - 1.3); if (W && a.y < W.top) hitWall(a, W); }
  function move(a, dt, t) {
    a.shake *= Math.exp(-dt * 4); a.pep *= Math.exp(-dt * 0.16); if (a.done) return; stretch(a); const o = { s: a.s, y: a.y, d: a.d };
    if (a.mode === 'swing') {
      const w = a.sw; w.t += dt; const u = Math.min(1, w.t / w.T), b = Math.sin(Math.PI * u); a.s = herm(w.s0, w.s1, w.v0, w.vs1, w.T, u); a.y = herm(w.y0, w.y1, w.vy0, w.vy1, w.T, u) - w.dip * b * b; a.d = mix(w.d0, a.home, u) - w.side * 2.4 * b * b; a.y = Math.max(a.y, 2.6);
      a.v = (a.s - o.s) / dt; a.vy = (a.y - o.y) / dt; a.steer += (w.side * (0.35 + 0.65 * b) - a.steer) * (1 - Math.exp(-dt * 6)); if (u >= 1) { a.v = Math.min(m.base * 2.1, w.vs1 + a.gift * 1.1); a.vy = Math.min(26, w.vy1 + (a.gift * 1.1 + a.pep * 3) * clamp((80 - a.y) / 30, 0.2, 1)); a.gift = 0; a.burst = m.now; a.mode = 'fly'; a.air = 0; a.flip = w.both ? m.now : a.combo % 3 === 0 ? m.now : a.flip; const q = a.queue; a.queue = 0; sound('fling', Math.min(a.combo, 4) + a.pep * 4 + (w.both ? 3 : 0)); a.sw = null; if (q) whirl(a, q); else if (w.both) whirl(a, 3); }
    } else if (a.mode === 'climb') { // 벽에 붙어 있다: 손을 번갈아 뻗으면 올라가고, 가만히 있으면 천천히 미끄러진다
      const c = a.cl; if (m.now - c.t0 > 2.2) c.y1 = Math.max(4, c.y1 - dt * 1.2); a.y += (c.y1 - a.y) * (1 - Math.exp(-dt * 7)); a.d += (a.home - a.d) * (1 - Math.exp(-dt * 4)); a.v = 0; a.vy = (a.y - o.y) / dt; a.steer *= Math.exp(-dt * 3);
      if (t > SECS) { a.mark = null; a.cl = null; const T = Math.max(1.8, a.y / 13); a.mode = 'land'; a.land = { t: 0, T, s0: a.s, y0: a.y, d0: a.d, v0: 4, vy0: 2, s1: a.s + 8 }; return; } if (!a.mark && m.now - c.t0 > 0.25) newMark(a);
    } else if (a.mode === 'ground') { // 손을 안 뻗어 땅에 내려왔다: 길을 달리며 다시 손을 뻗기를 기다린다
      a.air += dt; a.y = 0; a.vy = 0; a.v += (m.base * 0.32 - a.v) * (1 - Math.exp(-dt * 1.5)); a.s += a.v * dt; a.d += (a.home - a.d) * (1 - Math.exp(-dt * 2)); a.steer *= Math.exp(-dt * 3);
      if (t > SECS) { a.mark = null; a.done = t; a.v = 0; sound('goal'); return; } if (!a.mark && a.air > 0.6) newMark(a);
    } else if (a.mode === 'land') { const w = a.land; w.t += dt; const u = Math.min(1, w.t / w.T); a.s = herm(w.s0, w.s1, w.v0, 2, w.T, u); a.y = Math.max(0, herm(w.y0, 0, w.vy0, -3, w.T, u)); a.d = mix(w.d0, a.home, u); a.v = (a.s - o.s) / dt; a.vy = (a.y - o.y) / dt; a.steer *= 1 - dt * 3; if (u >= 1) { a.done = t; a.y = 0; a.v = a.vy = 0; a.shake = 1; sound('goal'); } return; }
    else {
      a.air += dt; a.vy -= m.g * dt; a.s += a.v * dt; a.y += a.vy * dt; a.d += (a.home - a.d) * (1 - Math.exp(-dt * 2)); a.steer *= Math.exp(-dt * 3); const low = m.now - a.fell < 2.5; a.v += (m.base * (low ? 0.6 : 0.92) - a.v) * (1 - Math.exp(-dt * 0.35));
      if (a.y <= 0 && a.vy < 0) { a.y = 0; a.vy = 0; a.v = m.base * 0.4; a.combo = 0; a.pep *= 0.5; a.fell = m.now; a.shake = 1.4; a.mode = 'ground'; a.air = 0; sound('bump'); return; } // 손을 안 뻗으면 땅까지 떨어진다
      if (t > SECS) { a.mark = null; const T = Math.max(1.8, a.y / 13 + Math.max(0, a.vy) / 14); a.mode = 'land'; a.land = { t: 0, T, s0: a.s, y0: a.y, d0: a.d, v0: a.v, vy0: a.vy, s1: a.s + a.v * T * 0.62 }; return; }
      if (!a.mark && a.air > 0.15) newMark(a); // 놓자마자 다음 표시
    }
    for (const k of [0, 1]) if (!a.armed[k] && (!a.from?.[k] || Math.hypot(a.at[k].x - a.from[k].x, a.at[k].y - a.from[k].y) > 0.7)) a.armed[k] = true; // 손을 한 번 뗐다가 다시 뻗어야 한다
    if (!a.mark || a.mode !== 'fly' && a.mode !== 'ground' && a.mode !== 'climb') return; const K = a.mark, fresh = k => m.now - a.hands[k] < 0.6;
    if (K.both) { for (const k of [0, 1]) if (fresh(k) && inside(a.at[k], K.q[k])) a.inAt[k] = m.now; if (m.now - a.inAt[0] < 0.45 && m.now - a.inAt[1] < 0.45) grab(a, [0, 1]); }
    else for (const k of [0, 1]) if (fresh(k) && a.armed[k] && inside(a.at[k], K.q[0])) { grab(a, [k]); break; }
  }
  const grab = (a, ks) => { a.from ||= [null, null]; for (const k of ks) { a.armed[k] = false; a.from[k] = { ...a.at[k] }; } attach(a); };

  // ── 글자와 표시 ──
  function draw(i, s, lead) {
    const { H, w, cx, x0 } = size(i), a = m.a[i], ph = H * 0.115, y = H * 0.035 + ph / 2, px = x0 + H * 0.035, other = m.a[1 - i], t = s - lead, oy = H * 0.5, on = k => s - a.hands[k] < 0.6, sc = Math.min(1, (w / 2 - H * 0.135) / (2.25 * U * H)), X = q => cx + q.x * U * H * sc, Y = q => oy + q.y * U * H * sc;
    const rush = a.done || t < 0 ? 0 : clamp((Math.hypot(a.v, a.vy) / m.base - 0.75) * 1.1, 0, 1); if (rush > 0.05) { g.save(); g.beginPath(); g.rect(x0, 0, w, H); g.clip(); g.lineCap = 'round'; for (let j = 0; j < 34; j++) { const f = (s * 2.2 + j * 0.618) % 1, an = j * 2.39996, c = Math.cos(an), q = Math.sin(an), r0 = Math.hypot(w, H) * (0.32 + f * 0.36), l = H * (0.05 + f * 0.2); g.globalAlpha = rush * Math.sin(f * Math.PI) * 0.55; g.strokeStyle = '#fff'; g.lineWidth = H * (0.002 + f * 0.005); g.beginPath(); g.moveTo(cx + c * r0, oy + q * r0); g.lineTo(cx + c * (r0 + l), oy + q * (r0 + l)); g.stroke(); } g.restore(); }
    const far = Math.round(a.s - 6); g.font = `800 ${Math.round(H * 0.08)}px ${FONT}`; const sw = Math.max(H * 0.24, g.measureText(`${far}m`).width + H * 0.1); pill(px, y - ph / 2, sw, ph, 'rgba(14,17,22,.72)'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = other && a.s > other.s + 1 ? '#ffd60a' : '#fff'; g.fillText(`${far}m`, px + sw / 2, y + H * 0.004);
    const bw = w - H * 0.07, by = H * 0.972, left = clamp(t / SECS, 0, 1); g.lineCap = 'round'; for (const [c, e] of [['rgba(255,255,255,.35)', 1], ['#fff', left]]) { g.beginPath(); g.moveTo(px, by); g.lineTo(px + bw * e, by); g.lineWidth = H * 0.011; g.strokeStyle = c; g.stroke(); }
    const ring = (q, gold, hit) => { const bx = X(q), yy = Y(q), r = H * 0.118 * (1 + 0.05 * Math.sin(s * 9)), c = gold ? '#ffd21f' : '#28f0c8'; g.save(); g.shadowColor = c; g.shadowBlur = H * 0.05; g.beginPath(); g.arc(bx, yy, r, 0, 7); g.fillStyle = hit ? 'rgba(255,255,255,.55)' : 'rgba(10,20,30,.38)'; g.fill(); g.lineWidth = H * 0.026; g.strokeStyle = c; g.stroke(); g.restore(); g.beginPath(); g.arc(bx, yy, r + H * 0.018, 0, 7); g.lineWidth = H * 0.008; g.strokeStyle = '#fff'; g.stroke(); // 별 그림
      g.beginPath(); for (let j = 0; j < 10; j++) { const e = j * Math.PI / 5 - Math.PI / 2, rr = r * (j % 2 ? 0.27 : 0.6); g.lineTo(bx + Math.cos(e) * rr, yy + Math.sin(e) * rr); } g.closePath(); g.fillStyle = c; g.fill(); g.lineJoin = 'round'; g.lineWidth = H * 0.008; g.strokeStyle = '#fff'; g.stroke(); };
    if (a.mark && !a.done) for (const [j, q] of a.mark.q.entries()) ring(q, a.mark.both, a.mark.both && s - a.inAt[j] < 0.45);
    if (!a.done) for (const k of [0, 1]) { const q = a.at[k], hx = X(q), hy = Y(q), r = H * 0.044, c = on(k) ? '#ff5a1f' : '#8e949c'; g.globalAlpha = on(k) ? 1 : 0.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + (k ? 1 : -1) * 0.4 * U * H * sc, oy); g.lineTo(hx, hy); g.lineWidth = H * 0.012; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke(); g.beginPath(); g.arc(hx, hy, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = H * 0.008; g.strokeStyle = '#fff'; g.stroke(); hand(hx, hy, r * 1.7, k === 0); g.globalAlpha = 1; } // 카메라 속 내 손이 있는 자리
    const say = (q, size, c = '#fff', yy = 0.21) => text(q, cx, H * yy, H * size, c, 'center', w * 0.92);
    if (a.done) { say(`${far}m 날았어요!`, 0.13, '#ffd60a', 0.25); return; } if (t > -6 && s - a.seen > 1.2) say('두 손을 보여 주세요!', 0.085); else if (t < 0) say('별 표시로 손을 쭉 뻗어요!', 0.075); else if (a.mark?.both) say('두 손 모두!', 0.1, '#ffd60a', 0.19); else if (s - a.caught < 0.8 && (a.flash || a.combo > 1)) say(a.flash || `${a.combo}번 연속!`, 0.1, a.flash ? '#ffd60a' : '#fff', a.mode === 'climb' ? 0.8 : 0.21); else if (a.mode === 'climb') say('손을 번갈아 위로 쭉!', 0.085, '#ffd60a', 0.8); else if (a.mark?.wall) say('벽으로 손을 뻗어요!', 0.085, '#ffd60a'); else if (a.mode === 'ground') say('손을 쭉 뻗어 다시 날아요!', 0.085, '#ffd60a'); else if (a.mode === 'fly' && a.vy < -7 && a.y < 16) say('손을 뻗어요! 떨어져요!', 0.085, '#ff8a5c'); else if (a.mode === 'land') say('착지!', 0.1);
  }
  return { start, pose, update, draw, get m() { return m; }, get over() { return !!m?.over; },
    scene(s, W, H, real) { const c = m && view?.(); if (c) c.render(m, s, W, H, real); return !!c; },
    ideal(i) { const a = m.a[i], rest = [{ x: -0.8, y: 1.1 }, { x: 0.8, y: 1.1 }]; if (a.mark) a.mark.both ? (rest[0] = a.mark.q[0], rest[1] = a.mark.q[1]) : rest[a.mark.side < 0 ? 0 : 1] = a.mark.q[0]; return rest; } }; // 시험용: 잘하는 사람의 두 손
}
