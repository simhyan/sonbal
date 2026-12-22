// 줄타기: 화면의 표시에 손을 뻗으면 하늘에 뜬 별등에 빛줄이 걸리고, 크게 흔들려 멀리 날아간다
// s: 길을 따라 나아간 거리, d: 길 가운데에서 오른쪽으로, y: 길바닥에서 높이(미터)
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, FONT = '"Pretendard Variable","Malgun Gothic",sans-serif';
const SPEED = { easy: 22, normal: 25, hard: 28 }, GRAV = { easy: 9, normal: 10.5, hard: 12.5 }, NEAR = { easy: 0.95, normal: 0.82, hard: 0.7 };
export const SECS = 75, LEN = 3600, BLOCK = 72;
export const WALL = 13.5, RUNY = 11.5, ROOF = 3.2; // 길 가운데에서 건물 앞면까지, 벽을 달리는 높이, 버스 지붕 높이
const DIVE = { easy: 22, normal: 25, hard: 28 }; // 급강하할 때 떨어지는 빠르기
const herm = (a, b, va, vb, T, u) => { const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * T * va + (3 * u2 - 2 * u3) * b + (u3 - u2) * T * vb; };
const SKIM = [0.6, 0.8]; // 급강하하다 줄을 잡으면: 길 위를 스치는 동안, 다시 솟는 동안(초). 그 앞에 높이만큼 내려오는 동안(D)이 있다
const skimY = (w, t) => t < w.D ? herm(w.y0, 3, w.vy0, 0, w.D, t / w.D) : t < w.D + SKIM[0] ? 3 - 0.35 * Math.sin((t - w.D) / SKIM[0] * Math.PI) ** 2 : herm(3, w.y1, 0, w.vy1, SKIM[1], Math.min(1, (t - w.D - SKIM[0]) / SKIM[1])); // 길바닥 바로 위를 스치고 솟는다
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
  const runs = blocks.map((k, b) => k === 'city' && (b === 5 || b >= 17 && b % 8 === 1) && b * BLOCK < LEN ? { b, s0: b * BLOCK + 8, s1: b * BLOCK + 65 } : null).filter(Boolean); runs.forEach((r, i) => { r.side = i % 2 ? 1 : -1; }); // 옆으로 길게 이어진 벽: 빛줄로 붙어서 달린다. 앞을 막은 벽 둘에 하나꼴로 그 뒤에 나온다(나머지 벽을 넘으면 급강하)
  return { seed, N, blocks, walls, runs, head: s => at(h, s), zone: s => blocks[clamp(Math.floor(s / BLOCK), 0, blocks.length - 1)], pos: (s, d = 0) => { const a = at(h, s); return { x: at(x, s) + Math.cos(a) * d, z: at(z, s) + Math.sin(a) * d, h: a }; } };
}

export function makeSwing({ g, pill, text, size, sound, view, hand }) { // view(): 입체 화면(swing3d.js)
  let m = null; const U = 0.185; // 어깨너비 하나가 화면 높이의 몇 배인지
  const hero = (i, n) => ({ i, human: true, s: 6, d: 0, home: n > 1 ? (i ? 2.6 : -2.6) : 0, y: 34, v: 0, vy: 0, vd: 0, mode: 'stand', air: 0, mark: null, sw: null, combo: 0, best: 0, got: 0, n: 0, last: i ? 1 : -1, seen: -9, hands: [-9, -9], body: null, at: [{ x: -0.8, y: 1.2 }, { x: 0.8, y: 1.2 }], armed: [true, true], inAt: [-9, -9], caught: -9, fell: -9, flip: -9, flash: '', done: 0, land: null, steer: 0, shake: 0, pep: 0, out: [false, false], reach: 0, gift: 0, spinAt: -9, spin: 0, spinT: 1, burst: -9, dive: 0, soar: 0, wr: null, ran: -1, bus: null, rd: null, roll: -9 });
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
    if (a.mode === 'wall') { if (a.wr.on) { a.v = Math.min(m.base * 1.9, a.v + 2.2); a.wr.n++; } return; } // 벽을 달릴 때는 팔을 흔들수록 빨라진다
    if (a.mode === 'ride') return;
    if (a.mode === 'swing') a.gift = Math.min(8, a.gift + 1); else { a.v = Math.min(m.base * 2.1, a.v + 1.6); if (!a.dive) a.vy = Math.min(24, a.vy + 2.1 * clamp((72 - a.y) / 20, 0, 1)); }
    if (a.reach % 4 === 0 && m.now - a.spinAt > 2.2 && !a.dive) { a.gift += a.mode === 'swing' ? 1 : 0; whirl(a, a.reach / 4 % 3 + 1); } // 네 번 뻗을 때마다 재주 하나
  }
  const TRICK = ['', '빙글빙글!', '공중제비!', '회오리!'];
  function whirl(a, kind) { if (a.mode === 'swing') { a.queue = kind; return; } a.spin = kind; a.spinAt = m.now; a.spinT = 0.8 + a.pep * 0.5; a.flash = TRICK[kind]; a.caught = m.now; sound('whirl', a.pep * 5); }
  const inside = (h, q) => Math.hypot(h.x - q.x, h.y - q.y) < m.near || (Math.hypot(h.x, h.y) > 1.45 && Math.hypot(q.x, q.y) > 0.5 && (h.x * q.x + h.y * q.y) / Math.hypot(h.x, h.y) / Math.hypot(q.x, q.y) > 0.9); // 표시에 닿거나, 그쪽으로 팔을 뻗었으면 된다
  function newMark(a) { // 왼쪽과 오른쪽을 번갈아, 위·옆·아래로 돌아가며. 네 번째마다 두 손
    if (a.mode === 'climb') { const side = -a.last; a.mark = { side, climb: true, t: m.now, q: [{ x: side * 0.85, y: -1.65 }] }; return; } // 벽에서는 두 손을 번갈아 머리 위로
    if (wallMark(a)) return;
    a.n++;
    const both = a.n % 4 === 0 && !runSoon(a), side = -a.last, e = ONE[(a.n * 3 + m.seed) % 5], b = TWO[(a.n / 4 + m.seed) % 5 | 0]; a.mark = { both, side, t: m.now, q: both ? b.map(([sd, el, r]) => spot(sd, el, r)) : [spot(side, e[0], e[1])] };
  }
  const diveMost = y => DIVE[m.level] * clamp(0.4 + y / 40, 0.4, 1); // 급강하 빠르기: 땅이 가까워지면(24m 아래) 망토를 편 듯 느려져 별을 잡을 틈이 더 생긴다
  const wallNear = (s, far) => m.track.walls.find(w => w.s > s && w.s < s + far); // 앞을 막은 벽이 가까이 있는가
  const runNear = a => { const R = m.track.runs.find(r => r.b !== a.ran && a.s > r.s0 - 62 && a.s + Math.max(a.v, m.base * 0.6) * 1.2 < r.s1 - 26); return R && a.y < 58 ? R : null; }; // 달릴 수 있는 옆 벽이 다가오는가
  const runSoon = a => m.track.runs.some(r => r.b !== a.ran && a.s > r.s0 - 290 && a.s < r.s0 - 5); // 달릴 벽이 곧 나온다: 그 위로 지나쳐 버리지 않게, 높이 솟는 두 손 표시와 급강하는 쉰다
  function wallMark(a) { // 달릴 수 있는 벽이 다가오면 그쪽으로 손을 뻗게 한다. 둘이 하면 저마다 자기 쪽 벽으로
    const R = a.got >= 3 && (a.mode === 'fly' || a.mode === 'ground') && !a.dive && runNear(a); if (!R) return false; const side = m.n > 1 ? (a.i ? 1 : -1) : R.side; a.ran = R.b; a.mark = { side, wall: R, t: m.now, q: [spot(side, 0.03, 1.8)] }; return true;
  }
  function zip(a, k) { // 옆 벽에 빛줄을 걸고 끌려가서 벽에 발을 붙인다
    const R = k.wall, v1 = Math.max(a.v, m.base * 1.15), d1 = k.side * (WALL - 0.9); let T = clamp(Math.hypot(a.y - RUNY, d1 - a.d) / 27, 0.45, 1.15), s1 = a.s + (a.v + v1) / 2 * T; if (s1 < R.s0 + 2) { s1 = R.s0 + 2; T = Math.max(T, (s1 - a.s) / (m.base * 1.8)); }
    const lim = 3 * Math.abs(a.y - RUNY) / T; a.wr = { R, side: k.side, t: 0, T, s0: a.s, y0: a.y, d0: a.d, v0: a.v, vy0: clamp(a.vy, -lim, lim), s1, d1, v1, n: 0, on: 0, step: 0, foot: 0, hook: { s: s1 + 5, d: k.side * (WALL - 0.2), y: RUNY + 2.6 } };
    a.mode = 'wall'; a.sw = null; a.dive = a.soar = 0; if (a.bus) a.bus.on = false; a.got++; a.combo++; a.best = Math.max(a.best, a.combo); a.caught = m.now; a.flash = '벽으로 슝!'; a.last = k.side; a.mark = null; sound('catch', Math.min(a.combo, 8));
  }
  function kick(a) { // 벽 끝에서 벽을 차고 솟는다. 팔을 많이 흔들었을수록 높이
    const w = a.wr; a.wr = null; a.mode = 'fly'; a.air = 0; a.v = Math.min(m.base * 2.1, a.v + 3); a.vy = 14 + Math.min(w.n, 6); a.flip = a.burst = a.caught = m.now; a.flash = '벽 차고 점프!'; sound('jump');
  }
  function plunge(a) { // 두 손을 머리 위로 모으면 머리부터 떨어진다
    a.mark = null; a.inAt = [-9, -9]; a.dive = m.now; a.vy = Math.min(a.vy, -5); a.v = Math.max(a.v, m.base); a.spinAt = -9; a.got++; a.caught = a.burst = m.now; a.flash = '급강하!'; sound('dive');
  }
  function hitWall(a, W) { // 앞을 막은 벽에 정면으로 붙는다
    a.dive = a.soar = 0; a.wr = null; if (a.bus) a.bus.on = false;
    const y = Math.max(a.y, 3), n = clamp(Math.ceil((W.top + 1.5 - y) / 5), 3, 9); a.s = W.s - 1.3; a.mode = 'climb'; a.sw = null; a.mark = null; a.queue = 0; a.v = 0; a.vy = 0; a.shake = 0.6;
    a.cl = { n: 0, side: 0, y1: y, t0: m.now, top: W.top + 1.5, step: (W.top + 1.5 - y) / n }; a.caught = m.now; a.flash = '벽이다! 두 손을 번갈아 올려요'; sound('bump');
  }
  function climb(a) { // 벽에서 손을 하나 잡을 때마다 한 칸 오른다
    const k = a.mark, c = a.cl; a.last = k.side; a.mark = null; a.got++; a.caught = m.now;
    c.n++; c.y1 = Math.min(c.top, c.y1 + c.step); c.t0 = m.now; const left = Math.round((c.top - c.y1) / c.step); a.flash = left > 0 ? `${left}칸 남았어요!` : ''; sound('catch', Math.min(c.n + 2, 8));
    if (left <= 0) { a.mode = 'fly'; a.y = Math.max(a.y, c.top - 1); a.v = m.base * 1.4; a.vy = 15; a.air = 0; a.flip = m.now; a.burst = m.now; a.combo++; a.best = Math.max(a.best, a.combo); a.flash = '벽 넘기!'; sound('both', 6); a.cl = null; a.soar = 1; }
  }
  function attach(a) {
    if (a.mark.climb) return climb(a); if (a.mark.dive) return plunge(a); if (a.mark.wall) return zip(a, a.mark);
    const k = a.mark, skim = !!a.dive, D = skim ? clamp(1.5 * (a.y - 3) / Math.max(-a.vy, 16), 0.35, 2.2) : 0, quick = m.now - k.t < 1, c = Math.min(++a.combo, 7), T = skim ? D + SKIM[0] + SKIM[1] : k.both ? 1.35 : 1.05, vs1 = m.base + c * 1.3 + (quick ? 2 : 0) + (k.both ? 9 : 0) + (skim ? 10 : 0), y1 = skim ? 15 : k.both ? 36 : 20 + c * 1.6, vy1 = skim ? 30 : k.both ? 21 : 12 + c * 0.6 + (quick ? 1 : 0), run = T * (a.v + vs1) / 2 * 1.04, top = Math.max(a.y, y1) + 11;
    const wall = m.track.zone(a.s + run * 0.56) === 'city', hook = o => ({ s: a.s + run * 0.56, d: wall ? o * 12.6 : a.home + o * 6.5, y: top }); a.sw = { t: 0, T, skim, D, s0: a.s, y0: a.y, d0: a.d, v0: a.v, vy0: skim ? Math.max(a.vy, -3 * Math.max(0, a.y - 3) / D) : a.vy, s1: a.s + run, y1, vs1, vy1, dip: Math.max(4, (a.y + y1) / 2 - T / 8 * (vy1 - a.vy) - (k.both ? 6 : 8)), side: k.both ? 0 : k.side, both: k.both, hooks: k.both ? [hook(-1), hook(1)] : [hook(k.side)] };
    a.mode = 'swing'; a.dive = a.soar = 0; a.rd = null; if (a.bus) a.bus.on = false; a.got++; a.best = Math.max(a.best, a.combo); a.caught = m.now; a.flash = skim ? '잡았다!' : k.both ? '두 손! 슈우웅!' : quick ? '번개처럼!' : ''; if (!k.both) a.last = k.side; a.mark = null; sound(k.both ? 'both' : 'catch', Math.min(a.combo, 8));
  }
  function update(s, dt, lead) { m.now = s; if (s < lead) return; if (!m.go) { m.go = true; m.t = s; sound('go'); for (const a of m.a) { a.mode = 'fly'; a.v = m.base * 0.75; a.vy = 7; a.air = 0; } } for (let n = Math.ceil(dt / 0.02), q = dt / n; n > 0; n--) for (const a of m.a) step(a, q, s - m.t); if (m.a.every(a => a.done && s - m.t - a.done > 2.8)) m.over = true; }
  function step(a, dt, t) { const s0 = a.s; move(a, dt, t); drive(a, dt); if (a.done || a.mode === 'climb' || a.mode === 'land' || a.mode === 'stand') return; const W = m.track.walls.find(w => s0 < w.s - 1.3 && a.s >= w.s - 1.3); if (W && a.y < W.top) hitWall(a, W); }
  function move(a, dt, t) {
    a.shake *= Math.exp(-dt * 4); a.pep *= Math.exp(-dt * 0.16); if (a.done) return; stretch(a); const o = { s: a.s, y: a.y, d: a.d };
    if (a.mode === 'swing') {
      const w = a.sw; w.t += dt; const u = Math.min(1, w.t / w.T), b = Math.sin(Math.PI * u); a.s = herm(w.s0, w.s1, w.v0, w.vs1, w.T, u); a.y = w.skim ? skimY(w, Math.min(w.t, w.T)) : herm(w.y0, w.y1, w.vy0, w.vy1, w.T, u) - w.dip * b * b; if (w.skim && !w.low && w.t > w.D - 0.15) { w.low = a.caught = m.now; a.flash = '길 위를 스쳐요!'; sound('skim'); } a.d = mix(w.d0, a.home, u) - w.side * 2.4 * b * b; a.y = Math.max(a.y, 2.6);
      a.v = (a.s - o.s) / dt; a.vy = (a.y - o.y) / dt; a.steer += (w.side * (0.35 + 0.65 * b) - a.steer) * (1 - Math.exp(-dt * 6)); if (u >= 1) { a.v = Math.min(m.base * 2.1, w.vs1 + a.gift * 1.1); a.vy = Math.min(w.skim ? 34 : 26, w.vy1 + (a.gift * 1.1 + a.pep * 3) * clamp((80 - a.y) / 30, 0.2, 1)); a.gift = 0; a.burst = m.now; a.mode = 'fly'; a.air = 0; a.flip = w.both ? m.now : a.combo % 3 === 0 ? m.now : a.flip; const q = a.queue; a.queue = 0; sound(w.skim ? 'up' : 'fling', Math.min(a.combo, 4) + a.pep * 4 + (w.both ? 3 : 0)); a.sw = null; if (w.skim) { a.flip = m.now; whirl(a, q || 2); a.flash = '하늘 높이!'; a.soar = 2; } else { if (q) whirl(a, q); else if (w.both) whirl(a, 3); if (w.both) a.soar = 1; } } // 높이 솟을 때는 꼭대기까지 표시가 안 나온다(soar). 두 손으로 솟았으면(1) 꼭대기에서 급강하할 수 있다
    } else if (a.mode === 'climb') { // 벽에 붙어 있다: 손을 번갈아 뻗으면 올라가고, 가만히 있으면 천천히 미끄러진다
      const c = a.cl; if (m.now - c.t0 > 2.2) c.y1 = Math.max(4, c.y1 - dt * 1.2); a.y += (c.y1 - a.y) * (1 - Math.exp(-dt * 7)); a.d += (a.home - a.d) * (1 - Math.exp(-dt * 4)); a.v = 0; a.vy = (a.y - o.y) / dt; a.steer *= Math.exp(-dt * 3);
      if (t > SECS) { a.mark = null; a.cl = null; const T = Math.max(1.8, a.y / 13); a.mode = 'land'; a.land = { t: 0, T, s0: a.s, y0: a.y, d0: a.d, v0: 4, vy0: 2, s1: a.s + 8 }; return; } if (!a.mark && m.now - c.t0 > 0.25) newMark(a);
    } else if (a.mode === 'wall') { // 빛줄에 끌려 옆 벽으로 간 다음, 벽에 발을 붙이고 달린다
      const w = a.wr; w.t += dt;
      if (w.t < w.T) { const u = w.t / w.T; a.s = herm(w.s0, w.s1, w.v0, w.v1, w.T, u); a.y = Math.max(2.6 * Math.min(1, u * 4), herm(w.y0, RUNY, w.vy0, 0, w.T, u)); a.d = mix(w.d0, w.d1, u * u * (3 - 2 * u)); a.v = (a.s - o.s) / dt; a.vy = (a.y - o.y) / dt; a.steer += (w.side * 0.8 - a.steer) * (1 - Math.exp(-dt * 6)); }
      else { if (!w.on) { w.on = m.now; a.v = w.v1; a.shake = 0.5; a.caught = m.now; a.flash = '벽 달리기!'; sound('land'); } a.v += (m.base * 1.2 - a.v) * (1 - Math.exp(-dt * 0.7)); a.s += a.v * dt; a.y = RUNY; a.vy = 0; a.d = w.d1; a.steer += (w.side - a.steer) * (1 - Math.exp(-dt * 6));
        if ((w.step += a.v * dt) > 3.2) { w.step = 0; w.foot ^= 1; sound('step', w.foot); } if (a.s >= w.R.s1 || t > SECS) kick(a); }
    } else if (a.mode === 'ride') { // 버스 지붕에 올라타 간다
      const B = a.bus, r = a.rd; r.t += dt; const u = Math.min(1, r.t / 0.5), e = u * u * (3 - 2 * u); a.s = B.s + mix(r.ds, 1, e); a.d = mix(r.d0, B.d, e); a.y = ROOF * e + 1.4 * Math.sin(Math.PI * u); a.v = (a.s - o.s) / dt; a.vy = (a.y - o.y) / dt; a.steer *= Math.exp(-dt * 3); a.air += dt;
      if (t > SECS) { a.mark = null; a.done = t; a.v = a.vy = 0; a.y = ROOF; sound('goal'); return; } if (!a.mark && r.t > 0.5) newMark(a);
    } else if (a.mode === 'ground') { // 손을 안 뻗어 땅에 내려왔다: 길을 달리며 다시 손을 뻗기를 기다린다
      a.air += dt; a.y = 0; a.vy = 0; a.v += (m.base * 0.32 - a.v) * (1 - Math.exp(-dt * 1.5)); a.s += a.v * dt; a.d += (a.home - a.d) * (1 - Math.exp(-dt * 2)); a.steer *= Math.exp(-dt * 3);
      if (t > SECS) { a.mark = null; a.done = t; a.v = 0; sound('goal'); return; } if (!a.mark && a.air > 0.6) newMark(a);
    } else if (a.mode === 'land') { const w = a.land; w.t += dt; const u = Math.min(1, w.t / w.T); a.s = herm(w.s0, w.s1, w.v0, 2, w.T, u); a.y = Math.max(0, herm(w.y0, 0, w.vy0, -3, w.T, u)); a.d = mix(w.d0, a.home, u); a.v = (a.s - o.s) / dt; a.vy = (a.y - o.y) / dt; a.steer *= 1 - dt * 3; if (u >= 1) { a.done = t; a.y = 0; a.v = a.vy = 0; a.shake = 1; sound('goal'); } return; }
    else {
      a.air += dt; a.vy -= m.g * (a.dive ? 2.3 : 1) * dt; if (a.dive) a.vy = Math.max(a.vy, -diveMost(a.y)); a.s += a.v * dt; a.y += a.vy * dt; a.d += (a.home - a.d) * (1 - Math.exp(-dt * 2)); a.steer *= Math.exp(-dt * 3); const low = m.now - a.fell < 2.5; a.v += (m.base * (low ? 0.6 : 0.92) - a.v) * (1 - Math.exp(-dt * 0.35));
      if (a.y <= 0 && a.vy < 0) { a.y = 0; a.vy = 0; a.v = m.base * 0.4; a.combo = 0; a.pep *= 0.5; a.fell = a.roll = m.now; a.dive = a.soar = 0; if (a.mark?.dive) a.mark = null; a.shake = 1.4; a.mode = 'ground'; a.air = 0; sound('bump'); return; } // 손을 안 뻗으면 땅까지 떨어진다
      if (t > SECS) { a.mark = null; a.dive = a.soar = 0; const T = Math.max(1.8, a.y / 13 + Math.max(0, a.vy) / 14); a.mode = 'land'; a.land = { t: 0, T, s0: a.s, y0: a.y, d0: a.d, v0: a.v, vy0: a.vy, s1: a.s + a.v * T * 0.62 }; return; }
      if (a.mark?.dive && (a.vy < -14 || a.y < 34)) a.mark = null; // 급강하할 때를 놓쳤다
      if (!a.mark && a.air > 0.15) { // 놓자마자 다음 표시. 높이 솟았을 때는 꼭대기에서 급강하 표시가 먼저 나온다
        if (!a.soar) { if (!a.dive || m.now - a.dive > 0.25) newMark(a); } else if (a.vy < 8) { const ok = a.soar === 1; a.soar = 0; if (ok && a.y > 42 && !wallNear(a.s, 170) && !runSoon(a)) a.mark = { both: true, dive: true, side: 0, t: m.now, q: [{ x: -0.3, y: -1.75 }, { x: 0.3, y: -1.75 }] }; } }
    }
    for (const k of [0, 1]) if (!a.armed[k] && (!a.from?.[k] || Math.hypot(a.at[k].x - a.from[k].x, a.at[k].y - a.from[k].y) > 0.7)) a.armed[k] = true; // 손을 한 번 뗐다가 다시 뻗어야 한다
    if (a.mark?.wall) { if (a.s + a.v * 0.6 > a.mark.wall.s1 - 20) a.mark.wall = null; } else if (a.mark && !a.mark.climb && !a.mark.dive) wallMark(a); // 달릴 벽을 지나쳤으면 보통 별이 되고, 별이 떠 있을 때 달릴 벽이 다가오면 벽 표시로 바뀐다
    if (!a.mark || a.mode !== 'fly' && a.mode !== 'ground' && a.mode !== 'climb' && a.mode !== 'ride') return; const K = a.mark, fresh = k => m.now - a.hands[k] < 0.6;
    if (K.both) { for (const k of [0, 1]) if (fresh(k) && inside(a.at[k], K.q[k])) a.inAt[k] = m.now; if (m.now - a.inAt[0] < 0.45 && m.now - a.inAt[1] < 0.45) grab(a, [0, 1]); }
    else for (const k of [0, 1]) if (fresh(k) && a.armed[k] && inside(a.at[k], K.q[0])) { grab(a, [k]); break; }
  }
  function drive(a, dt) { // 버스: 땅에서 오래 달리고 있으면 뒤에서 와서 지붕에 태워 준다
    let B = a.bus; if (!B) { if (a.mode !== 'ground' || a.air < 1.1 || a.done || wallNear(a.s - 30, 90)) return; B = a.bus = { s: a.s - 28, v: a.v + 12, d: a.home + (a.home < 0 ? -3 : 3), on: false, honk: false }; }
    const W = wallNear(B.s, 90), most = W ? Math.sqrt(12 * Math.max(0, W.s - 14 - B.s)) : 99, k = 1 - Math.exp(-dt * 2.5); let to = m.base * 0.5; // 앞을 막은 벽 앞에서는 선다
    if (a.done) to = 0; else if (B.on) to = m.base * 0.62; else if (a.mode === 'ground' && a.air > 1.1) { if ((B.s < a.s - 45 || B.s > a.s + 60) && !wallNear(a.s - 30, 30)) { B.s = a.s - 28; B.v = a.v + 12; B.honk = false; } to = a.v + clamp((a.s - 1 - B.s) * 1.4, -5, 12); if (!B.honk && B.s > a.s - 16) { B.honk = true; sound('horn'); }
      if (Math.abs(a.s - 1 - B.s) < 1.2 && !wallNear(a.s, 40)) { B.on = true; a.mode = 'ride'; a.rd = { t: 0, ds: a.s - B.s, d0: a.d }; a.caught = m.now; a.flash = '버스 지붕에 탔어요!'; a.shake = 0.5; sound('hop'); } }
    B.v += (Math.min(to, most) - B.v) * k; B.s += B.v * dt;
  }
  const grab = (a, ks) => { a.from ||= [null, null]; for (const k of ks) { a.armed[k] = false; a.from[k] = { ...a.at[k] }; } attach(a); };

  // ── 글자와 표시 ──
  function draw(i, s, lead) {
    const { H, w, cx, x0 } = size(i), a = m.a[i], ph = H * 0.115, y = H * 0.035 + ph / 2, px = x0 + H * 0.035, other = m.a[1 - i], t = s - lead, oy = H * 0.5, on = k => s - a.hands[k] < 0.6, sc = Math.min(1, (w / 2 - H * 0.135) / (2.25 * U * H)), X = q => cx + q.x * U * H * sc, Y = q => oy + q.y * U * H * sc;
    const rush = a.done || t < 0 ? 0 : clamp((Math.hypot(a.v, a.vy) / m.base - 0.75) * 1.1, 0, 1); if (rush > 0.05) { g.save(); g.beginPath(); g.rect(x0, 0, w, H); g.clip(); g.lineCap = 'round'; for (let j = 0; j < 34; j++) { const f = (s * 2.2 + j * 0.618) % 1, an = j * 2.39996, c = Math.cos(an), q = Math.sin(an), r0 = Math.hypot(w, H) * (0.32 + f * 0.36), l = H * (0.05 + f * 0.2); g.globalAlpha = rush * Math.sin(f * Math.PI) * 0.55; g.strokeStyle = '#fff'; g.lineWidth = H * (0.002 + f * 0.005); g.beginPath(); g.moveTo(cx + c * r0, oy + q * r0); g.lineTo(cx + c * (r0 + l), oy + q * (r0 + l)); g.stroke(); } g.restore(); }
    const far = Math.round(a.s - 6); g.font = `800 ${Math.round(H * 0.08)}px ${FONT}`; const sw = Math.max(H * 0.24, g.measureText(`${far}m`).width + H * 0.1); pill(px, y - ph / 2, sw, ph, 'rgba(14,17,22,.72)'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = other && a.s > other.s + 1 ? '#ffd60a' : '#fff'; g.fillText(`${far}m`, px + sw / 2, y + H * 0.004);
    const bw = w - H * 0.07, by = H * 0.972, left = clamp(t / SECS, 0, 1); g.lineCap = 'round'; for (const [c, e] of [['rgba(255,255,255,.35)', 1], ['#fff', left]]) { g.beginPath(); g.moveTo(px, by); g.lineTo(px + bw * e, by); g.lineWidth = H * 0.011; g.strokeStyle = c; g.stroke(); }
    const ring = (q, kind, hit) => { const bx = X(q), yy = Y(q), r = H * (kind === 'dive' ? 0.14 : 0.118) * (1 + 0.05 * Math.sin(s * 9)), c = { one: '#28f0c8', both: '#ffd21f', wall: '#4fb6ff', dive: '#ff6fae' }[kind]; g.save(); g.shadowColor = c; g.shadowBlur = H * 0.05; g.beginPath(); g.arc(bx, yy, r, 0, 7); g.fillStyle = hit ? 'rgba(255,255,255,.55)' : 'rgba(10,20,30,.38)'; g.fill(); g.lineWidth = H * 0.026; g.strokeStyle = c; g.stroke(); g.restore(); g.beginPath(); g.arc(bx, yy, r + H * 0.018, 0, 7); g.lineWidth = H * 0.008; g.strokeStyle = '#fff'; g.stroke(); // 별 그림. 급강하는 아래 화살표, 벽은 벽돌
      g.beginPath(); if (kind === 'dive') for (const [px2, py2] of [[-0.17, -0.58], [0.17, -0.58], [0.17, 0], [0.47, 0], [0, 0.62], [-0.47, 0], [-0.17, 0]]) g.lineTo(bx + px2 * r, yy + py2 * r); else if (kind === 'wall') for (const [x1, y1, x2] of [[-0.56, -0.47, -0.04], [0.04, -0.47, 0.56], [-0.56, -0.13, -0.32], [-0.24, -0.13, 0.24], [0.32, -0.13, 0.56], [-0.56, 0.21, -0.04], [0.04, 0.21, 0.56]]) g.rect(bx + x1 * r, yy + y1 * r, (x2 - x1) * r, r * 0.26); else for (let j = 0; j < 10; j++) { const e = j * Math.PI / 5 - Math.PI / 2, rr = r * (j % 2 ? 0.27 : 0.6); g.lineTo(bx + Math.cos(e) * rr, yy + Math.sin(e) * rr); } g.closePath(); g.fillStyle = c; g.fill(); g.lineJoin = 'round'; g.lineWidth = H * (kind === 'wall' ? 0.005 : 0.008); g.strokeStyle = '#fff'; g.stroke(); };
    if (a.mark && !a.done) { const K = a.mark; if (K.dive) ring({ x: 0, y: K.q[0].y }, 'dive', s - a.inAt[0] < 0.45 || s - a.inAt[1] < 0.45); else for (const [j, q] of K.q.entries()) ring(q, K.wall ? 'wall' : K.both ? 'both' : 'one', K.both && s - a.inAt[j] < 0.45); }
    if (!a.done) for (const k of [0, 1]) { const q = a.at[k], hx = X(q), hy = Y(q), r = H * 0.044, c = on(k) ? '#ff5a1f' : '#8e949c'; g.globalAlpha = on(k) ? 1 : 0.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(cx + (k ? 1 : -1) * 0.4 * U * H * sc, oy); g.lineTo(hx, hy); g.lineWidth = H * 0.012; g.strokeStyle = 'rgba(255,255,255,.55)'; g.stroke(); g.beginPath(); g.arc(hx, hy, r, 0, 7); g.fillStyle = c; g.fill(); g.lineWidth = H * 0.008; g.strokeStyle = '#fff'; g.stroke(); hand(hx, hy, r * 1.7, k === 0); g.globalAlpha = 1; } // 카메라 속 내 손이 있는 자리
    const say = (q, size, c = '#fff', yy = 0.21) => text(q, cx, H * yy, H * size, c, 'center', w * 0.92);
    if (a.done) { say(`${far}m 날았어요!`, 0.13, '#ffd60a', 0.25); return; } if (t > -6 && s - a.seen > 1.2) say('두 손을 보여 주세요!', 0.085); else if (t < 0) say('별 표시로 손을 쭉 뻗어요!', 0.075); else if (a.mark?.dive) say('두 손을 머리 위로 모아요! 급강하!', 0.075, '#ff9cc6', 0.37); else if (a.mark?.both) say('두 손 모두!', 0.1, '#ffd60a', 0.19); else if (s - a.caught < 0.8 && (a.flash || a.combo > 1)) say(a.flash || `${a.combo}번 연속!`, 0.1, a.flash ? '#ffd60a' : '#fff', a.mode === 'climb' ? 0.8 : 0.21); else if (a.mode === 'climb') say('손을 번갈아 위로 쭉!', 0.085, '#ffd60a', 0.8); else if (a.mark?.wall) say('벽으로 손을 뻗어요!', 0.085, '#8fd2ff'); else if (a.mode === 'wall') say(a.wr.on ? '팔을 흔들어 달려요!' : '', 0.08, '#8fd2ff', 0.8); else if (a.dive) say(a.mark ? '지금! 별을 잡아요!' : '', 0.09, '#ffd60a'); else if (a.mode === 'ground' || a.mode === 'ride') say('손을 쭉 뻗어 다시 날아요!', 0.085, '#ffd60a'); else if (a.mode === 'fly' && a.vy < -7 && a.y < 16) say('손을 뻗어요! 떨어져요!', 0.085, '#ff8a5c'); else if (a.mode === 'land') say('착지!', 0.1);
  }
  return { start, pose, update, draw, get m() { return m; }, get over() { return !!m?.over; },
    scene(s, W, H, real) { const c = m && view?.(); if (c) c.render(m, s, W, H, real); return !!c; },
    ideal(i) { const a = m.a[i], rest = [{ x: -0.8, y: 1.1 }, { x: 0.8, y: 1.1 }]; if (a.mode === 'wall') { const k = m.now * 2.4 % 2 | 0; rest[k] = { x: k ? 0.9 : -0.9, y: -1.2 }; } if (a.mark) a.mark.both ? (rest[0] = a.mark.q[0], rest[1] = a.mark.q[1]) : rest[a.mark.side < 0 ? 0 : 1] = a.mark.q[0]; return rest; } }; // 시험용: 잘하는 사람의 두 손
}
