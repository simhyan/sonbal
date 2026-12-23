// 구구단: 블록 줄을 하나씩 쌓아 네모를 만들면서 곱셈을 배운다.
// "3 × 4"는 블록 3개짜리 줄이 4줄. 줄을 손으로 톡 쳐서 쌓고, 모두 몇 개인지 숫자 방울을 손으로 고른다.
// 틀리면 줄을 하나씩 세어 주고(3, 6, 9, 12) 다시 고르게 한다. 좌표는 몸 중심에서 몸통 길이 단위.
const COL = { 2: '#ff8a3d', 3: '#ffc42e', 4: '#35c66b', 5: '#22b8e6', 6: '#5b74f5', 7: '#a25cf0', 8: '#f55fa6', 9: '#ef5350' };
const ONE = ['', '일', '이', '삼', '사', '오', '육', '칠', '팔', '구'];
export const numKo = n => (n >= 20 ? ONE[n / 10 | 0] : '') + (n >= 10 ? '십' : '') + ONE[n % 10];
// 외울 때 읽는 소리: 이 일은 이, 이 이는 사, 이 사 팔, 삼 사 십이
export const chant = (a, b) => { const n = a * b, bare = ['2x4', '3x2', '4x2'].includes(`${a}x${b}`); return `${ONE[a]} ${ONE[b]}${n < 10 && !bare ? ('일삼육칠팔'.includes(ONE[b]) ? '은' : '는') : ''} ${numKo(n)}`; };
const shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
const mix = (hex, to, k) => { const a = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)); return `rgb(${a.map(v => Math.round(v + (to - v) * k)).join(',')})`; };
const ease = k => 1 - (1 - k) ** 3, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function speak(s) { // 맞혔을 때 구구단을 읽어 준다(기기에 한국어 읽기가 있을 때만)
  try { if (!('speechSynthesis' in window) || speechSynthesis.speaking) return; const u = new SpeechSynthesisUtterance(s); u.lang = 'ko-KR'; u.rate = 0.9; u.pitch = 1.15; speechSynthesis.speak(u); } catch {}
}

export function makeGugu({ ding, text }) {
  const m = { a: [], level: 'easy', n: 1, sit: false, dan: 2, order: [], k: 1 }, sprites = new Map();
  const R = () => m.sit ? 0.6 : 0.52; // 손이 닿았다고 보는 거리
  const pos = p => m.sit ? [[-1.6 * m.k, -1.0], [1.6 * m.k, -1.0], [0, -2.15]][p] : [[-1.35, -0.9], [1.35, -0.9], [0, -2.15]][p];
  const learn = () => m.level !== 'hard'; // 줄을 하나씩 쌓으며 차례로. 어려움은 섞인 순서로 바로 묻는다
  const bAt = k => m.order[k];

  function start(n, level, dan, sit) {
    Object.assign(m, { level, n, sit, dan, order: level === 'hard' ? shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]) : [1, 2, 3, 4, 5, 6, 7, 8, 9] });
    m.a = Array.from({ length: n }, (_, i) => ({ i, idx: -1, b: 0, rows: 0, phase: 'idle', t0: 0, tg: [], score: 0, right: 0, first: 0, asked: 0, tried: false, wrong: [], facts: {}, hint: 0, from: null }));
    try { speechSynthesis?.cancel(); } catch {}
  }
  function choices(a) { // 정답과 헷갈릴 만한 수. 쉬움은 둘, 나머지는 셋
    const d = m.dan, n = d * a.b, near = shuffle([d * (a.b - 1), d * (a.b + 1), n + 1, n - 1, (d + 1) * a.b, (d - 1) * a.b, n + d + 1].filter((v, i, l) => v > 0 && v !== n && l.indexOf(v) === i));
    const pick = m.level === 'easy' ? [d * (a.b + (a.b > 1 && Math.random() < 0.5 ? -1 : 1))] : near.slice(0, 2);
    return [n, ...pick].filter(v => !a.wrong.includes(v));
  }
  function ask(a, now) {
    const l = shuffle(choices(a)), p = shuffle(l.length > 2 ? [0, 1, 2] : [0, 1]); a.phase = 'ask'; a.t0 = now;
    a.tg = l.map((n, i) => ({ kind: 'num', n, p: p[i], born: now, armed: false, since: 0, last: 0 }));
  }
  function next(a, now) {
    if (a.idx >= 8) { a.phase = 'done'; a.t0 = now; a.tg = []; return; } // 아홉 문제를 다 풀면 끝
    a.idx++; a.b = bAt(a.idx); a.tried = false; a.wrong = []; a.hint = 0; a.asked++;
    if (learn()) { a.rows = a.b - 1; a.phase = 'row'; a.t0 = now; a.tg = [{ kind: 'row', p: a.b % 2 ? 0 : 1, born: now, armed: false, since: 0, last: 0 }]; }
    else { a.rows = m.level === 'hard' ? 0 : a.b; ask(a, now); }
  }
  function tick(i, now) { // now: 초
    const a = m.a[i]; if (!a) return;
    if (a.phase === 'idle') next(a, now);
    else if (a.phase === 'fly') { if (now - a.t0 > 0.45) { a.rows = a.b; ding(523 + a.b * 40, 0.14); ask(a, now); } }
    else if (a.phase === 'hint') { const h = Math.min(a.b, Math.floor((now - a.t0 - 0.5) / 0.55) + 1); if (h > a.hint) { a.hint = h; ding(392 + h * 45, 0.12); } if (now - a.t0 > 0.5 + a.b * 0.55 + 0.7) ask(a, now); }
    else if (a.phase === 'yay') { if (now - a.t0 > 1.7) next(a, now); }
  }
  const over = now => m.a.length > 0 && m.a.every(a => a.phase === 'done' && now - a.t0 > 1.2); // 모두 다 풀었는지
  const prog = i => { const a = m.a[i]; return a ? (a.phase === 'done' ? 9 : Math.max(0, a.idx)) / 9 : 0; };
  function pick(a, t, now) {
    const n = m.dan * a.b;
    if (t.kind === 'row') { a.phase = 'fly'; a.t0 = now; a.from = pos(t.p); a.tg = []; ding(660, 0.12); return; }
    if (t.n === n) {
      a.right++; if (!a.tried) a.first++; a.score += a.tried ? 5 : 10; a.facts[a.b] ||= a.tried ? 'ok' : 'first'; a.phase = 'yay'; a.t0 = now; a.rows = a.b; a.tg = [];
      [659, 784, 1047].forEach((f, k) => ding(f, 0.16, k * 0.09)); speak(chant(m.dan, a.b));
    } else { a.tried = true; a.wrong.push(t.n); a.phase = 'hint'; a.t0 = now; a.hint = 0; a.rows = a.b; a.tg = []; ding(196, 0.14); }
  }
  function pose(i, limbs, now) { // 손이 표시 밖에 있다가 들어와 잠깐 머물러야 고른 것으로 본다(지나가다 스친 것은 빼려고)
    const a = m.a[i]; if (!a || (a.phase !== 'row' && a.phase !== 'ask')) return;
    for (const t of a.tg) {
      if (now - t.born < 0.3) continue; const [x, y] = pos(t.p), on = limbs.slice(0, 2).some(h => h && h.v >= 0.35 && Math.hypot(h.x - x, h.y - y) < R());
      if (!on) { t.armed = true; if (t.since && now - t.last > 0.2) t.since = 0; continue; }
      if (!t.armed) continue; t.since ||= now; t.last = now;
      if (now - t.since >= (t.kind === 'row' ? 0.1 : 0.4)) { pick(a, t, now); break; }
    }
  }
  function ideal(i, now, wrong) { // 시험용 가짜 몸이 손을 뻗을 곳
    const a = m.a[i]; if (!a || (a.phase !== 'row' && a.phase !== 'ask')) return null;
    const n = m.dan * a.b, t = a.phase === 'row' ? a.tg[0] : a.tg.find(q => wrong && !a.tried ? q.n !== n : q.n === n); if (!t || now - t.born < 0.6) return null;
    const [x, y] = pos(t.p); return { x, y, hand: t.p === 0 ? 0 : 1 };
  }

  // ── 그리기 ──
  function cube(s, color, dark) { // 윤기 나는 말랑한 블록. 크기와 색마다 한 번만 그려 둔다
    const z = Math.max(4, Math.round(s)), key = `${color}${dark ? 'd' : ''}${z}`; let c = sprites.get(key); if (c) return c;
    c = document.createElement('canvas'); c.width = c.height = z; const g = c.getContext('2d'), p = z * 0.045, w = z - p * 2, r = z * 0.2, base = dark ? mix(color, 0, 0.16) : color;
    const body = g.createLinearGradient(0, p, 0, z - p); body.addColorStop(0, mix(color, 255, dark ? 0.2 : 0.38)); body.addColorStop(0.45, base); body.addColorStop(1, mix(color, 0, dark ? 0.42 : 0.3));
    g.fillStyle = body; g.beginPath(); g.roundRect(p, p, w, w, r); g.fill();
    g.save(); g.clip(); const low = g.createRadialGradient(z / 2, z * 1.05, z * 0.1, z / 2, z * 1.05, z * 0.75); low.addColorStop(0, 'rgba(255,255,255,.28)'); low.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = low; g.fillRect(0, 0, z, z); g.restore();
    const hi = g.createLinearGradient(0, p, 0, z * 0.5); hi.addColorStop(0, 'rgba(255,255,255,.75)'); hi.addColorStop(1, 'rgba(255,255,255,.05)'); g.fillStyle = hi; g.beginPath(); g.roundRect(z * 0.14, z * 0.1, z * 0.72, z * 0.3, z * 0.13); g.fill();
    g.lineWidth = Math.max(1, z * 0.035); g.strokeStyle = mix(color, 0, 0.5); g.globalAlpha = 0.55; g.beginPath(); g.roundRect(p, p, w, w, r); g.stroke();
    sprites.set(key, c); if (sprites.size > 60) sprites.delete(sprites.keys().next().value); return c;
  }
  function row(g, x, y, s, n, color, dark, alpha = 1) { const c = cube(s, color, dark); g.globalAlpha = alpha; for (let k = 0; k < n; k++) g.drawImage(c, x + k * s, y, s, s); g.globalAlpha = 1; }
  function face(g, cx, cy, s, now, glad) { // 줄 한가운데의 얼굴
    const e = s * 0.2, blink = (now * 0.9 + cx * 0.01) % 4 < 0.12 ? 0.15 : 1;
    for (const d of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.ellipse(cx + d * e, cy - s * 0.06, s * 0.13, s * 0.15 * blink, 0, 0, 7); g.fill(); g.fillStyle = '#1d2330'; g.beginPath(); g.ellipse(cx + d * e + s * 0.015, cy - s * 0.045, s * 0.07, s * 0.085 * blink, 0, 0, 7); g.fill(); }
    g.strokeStyle = '#1d2330'; g.lineWidth = s * 0.05; g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy + s * (glad ? 0.1 : 0.14), s * (glad ? 0.17 : 0.11), 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
    if (glad) { g.fillStyle = 'rgba(255,120,140,.55)'; for (const d of [-1, 1]) { g.beginPath(); g.ellipse(cx + d * s * 0.38, cy + s * 0.14, s * 0.08, s * 0.05, 0, 0, 7); g.fill(); } }
  }
  function draw(g, i, o, now) { // o: { cx, CY, U, x0, w, H }
    const a = m.a[i]; if (!a) return; const { cx, CY, U, x0, w, H } = o, d = m.dan, col = COL[d], n = d * a.b, one = m.n === 1, t = now - a.t0;
    m.k = Math.min(1, (w / 2 / U - 0.65) / 1.85);
    const X = p => cx + pos(p)[0] * U, Y = p => CY + pos(p)[1] * U, f = "'Pretendard Variable', Pretendard, system-ui, sans-serif";
    const num = (s, x, y, px, color, al = 'center') => { g.font = `800 ${px}px ${f}`; g.textAlign = al; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = px * 0.16; g.strokeStyle = 'rgba(12,14,20,.6)'; g.strokeText(s, x, y); g.fillStyle = color; g.fillText(s, x, y); };
    // 쌓이는 네모: 혼자면 몸 왼쪽에 크게, 둘이면 다리 옆에
    const B = one ? { x: x0 + H * 0.035, y: H * 0.17, w: cx - 2.25 * U - x0 - H * 0.035, h: H * 0.78 } : { x: x0 + H * 0.02, y: CY - 0.25 * U, w: cx - 0.75 * U - x0 - H * 0.02, h: H * 0.95 - CY + 0.25 * U };
    const s = Math.min(B.w / (d + 1.5), B.h / 9, H * 0.085), ax = B.x + (B.w - s * (d + 1.5)) / 2, ay = B.y + B.h, hop = a.phase === 'yay' ? Math.abs(Math.sin(t * 9)) * s * 0.22 * Math.max(0, 1 - t / 1.2) : 0;
    const label = r => a.phase === 'hint' ? r < a.hint : a.phase === 'yay' ? r === a.rows - 1 : m.level === 'easy' && (a.phase === 'ask' ? r < a.rows - 1 : r < a.rows);
    if (!a.rows && m.level === 'hard') { g.setLineDash([s * 0.2, s * 0.16]); g.lineWidth = s * 0.05; g.strokeStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.roundRect(ax, ay - a.b * s, d * s, a.b * s, s * 0.2); g.stroke(); g.setLineDash([]); num('?', ax + d * s / 2, ay - a.b * s / 2, s * 1.1, 'rgba(255,255,255,.8)'); }
    for (let r = 0; r < a.rows; r++) {
      const y = ay - (r + 1) * s - hop, dim = a.phase === 'hint' && r >= a.hint; row(g, ax, y, s, d, col, r % 2 === 1, dim ? 0.35 : 1);
      if (label(r)) num(String(d * (r + 1)), ax + d * s + s * 0.2, y + s / 2, s * 0.62, a.phase === 'hint' && r === a.hint - 1 || a.phase === 'yay' ? '#ffd84a' : '#fff', 'left');
      else if (m.level === 'easy' && a.phase === 'ask' && r === a.rows - 1) num('?', ax + d * s + s * 0.2, y + s / 2, s * 0.62, '#ffd84a', 'left');
    }
    if (a.rows) face(g, ax + d * s / 2, ay - (a.rows - 0.5) * s - hop, Math.min(s, d * s * 0.6), now, a.phase === 'yay' || a.phase === 'done');
    if (a.phase === 'fly') { const k = ease(clamp(t / 0.45, 0, 1)), fx = cx + a.from[0] * U - d * s / 2, fy = CY + a.from[1] * U - s / 2, tx = ax, ty = ay - a.b * s; row(g, fx + (tx - fx) * k, fy + (ty - fy) * k - Math.sin(k * Math.PI) * s, s, d, col, (a.b - 1) % 2 === 1); }
    if (a.phase === 'yay') for (let q = 0; q < 10; q++) { const an = q * 0.63 + i, rr = s * (1 + t * 5), px = ax + d * s / 2 + Math.cos(an) * rr, py = ay - a.rows * s / 2 + Math.sin(an) * rr * 0.8; g.globalAlpha = Math.max(0, 1 - t / 0.9); g.fillStyle = q % 2 ? '#ffd84a' : '#fff'; g.beginPath(); g.arc(px, py, s * 0.09, 0, 7); g.fill(); g.globalAlpha = 1; }
    // 위쪽 식
    const big = H * (one ? 0.095 : 0.07), ey = H * 0.072, eq = a.phase === 'done' ? `${d}단 끝!` : a.phase === 'row' || a.phase === 'fly' ? `${d} × ${a.b}` : `${d} × ${a.b} = ${a.phase === 'yay' ? n : '?'}`;
    text(eq, cx, ey, big, a.phase === 'yay' || a.phase === 'done' ? '#ffd84a' : '#fff', 'center', w * 0.62);
    const sub = a.phase === 'done' ? (m.n > 1 && !over(now) ? '친구를 기다려요' : '') : a.phase === 'yay' ? chant(d, a.b) : a.phase === 'hint' ? Array.from({ length: a.hint }, (_, r) => d * (r + 1)).join(', ') : `${d}개씩 ${a.b}줄`;
    if (sub) text(sub, cx, ey + big * 0.78, H * 0.04, a.phase === 'yay' || a.phase === 'hint' ? '#ffd84a' : 'rgba(255,255,255,.85)', 'center', w * 0.62);
    // 오른쪽 구구단표(혼자일 때): 맞힌 줄이 하나씩 채워진다
    if (one) { const tx = cx + 2.35 * U, px = Math.min(H * 0.05, (x0 + w - tx - H * 0.03) / 5.2); if (px > H * 0.022) for (let b = 1; b <= 9; b++) { const done = a.facts[b], cur = b === a.b; num(`${d} × ${b} = ${done ? d * b : cur && a.phase !== 'yay' ? '?' : ''}`, tx, H * 0.2 + (b - 1) * H * 0.082, px, cur ? '#ffd84a' : done ? '#fff' : 'rgba(255,255,255,.4)', 'left'); } }
    // 손으로 고르는 것들
    for (const q of a.tg) {
      const x = X(q.p), y = Y(q.p), k = ease(clamp((now - q.born) / 0.3, 0, 1)), hold = q.since ? clamp((now - q.since) / (q.kind === 'row' ? 0.1 : 0.4), 0, 1) : 0;
      if (q.kind === 'row') {
        const bs = Math.min(U * 0.4, U * 1.5 / d) * k, bob = Math.sin(now * 5) * U * 0.05;
        g.lineWidth = U * 0.035; g.strokeStyle = `rgba(255,255,255,${0.45 + 0.3 * Math.sin(now * 6)})`; g.beginPath(); g.arc(x, y, U * (0.56 + 0.04 * Math.sin(now * 6)), 0, 7); g.stroke();
        row(g, x - d * bs / 2, y - bs / 2 + bob, bs, d, col, (a.b - 1) % 2 === 1); face(g, x, y + bob, Math.min(bs, d * bs * 0.6), now, false);
        num(`+${d}`, x, y + U * 0.42, U * 0.24, '#ffd84a');
      } else {
        const rr = U * 0.44 * k, gr = g.createRadialGradient(x - rr * 0.3, y - rr * 0.35, rr * 0.1, x, y, rr); gr.addColorStop(0, '#fff'); gr.addColorStop(1, mix(col, 255, 0.72));
        g.fillStyle = 'rgba(12,14,20,.28)'; g.beginPath(); g.arc(x, y + rr * 0.08, rr * 1.04, 0, 7); g.fill(); g.fillStyle = gr; g.beginPath(); g.arc(x, y, rr, 0, 7); g.fill();
        g.lineWidth = rr * 0.1; g.strokeStyle = col; g.beginPath(); g.arc(x, y, rr * 0.95, 0, 7); g.stroke();
        if (hold) { g.lineWidth = rr * 0.16; g.strokeStyle = '#ffd84a'; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, rr * 1.12, -Math.PI / 2, -Math.PI / 2 + hold * Math.PI * 2); g.stroke(); }
        g.font = `800 ${rr * (q.n > 9 ? 0.92 : 1.05)}px ${f}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#1d2330'; g.fillText(String(q.n), x, y + rr * 0.04);
      }
    }
  }
  return { m, start, tick, pose, ideal, draw, over, prog };
}
