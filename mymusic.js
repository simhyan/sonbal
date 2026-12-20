// 내 음악 파일: 이 기기 안에서만 읽고, 박자를 찾아 표적을 만든다. 어디로도 보내지 않는다.
const MAX = 600, SHORT = 130; // 노래를 끝까지 쓴다(10분까지). 2분 남짓보다 짧은 노래는 한 번 더 이어 붙인다
export async function analyze(buf) {
  const len = Math.min(buf.duration, MAX), rate = 22050, hop = 0.01, N = Math.floor(len / hop);
  const band = async (type, f) => { // 낮은 소리와 높은 소리를 나눠 크기 변화를 본다
    const c = new OfflineAudioContext(1, Math.ceil(len * rate), rate), s = c.createBufferSource(), a = c.createBiquadFilter(); s.buffer = buf; a.type = type; a.frequency.value = f; s.connect(a).connect(c.destination); s.start();
    const d = (await c.startRendering()).getChannelData(0), e = new Float32Array(N), w = rate * hop;
    for (let i = 0; i < N; i++) { let t = 0; const o = Math.floor(i * w), z = Math.min(d.length, Math.floor(o + w)); for (let j = o; j < z; j++) t += d[j] * d[j]; e[i] = Math.sqrt(t / w); } return e;
  };
  const [low, mid, high, kick] = await Promise.all([band('lowpass', 160), band('bandpass', 1200), band('highpass', 4000), band('lowpass', 70)]);
  const flux = e => { let m = 0; for (const v of e) m += v; m = m / N + 1e-6; const o = new Float32Array(N); let sum = 0; for (let i = 2; i < N; i++) { o[i] = Math.max(0, Math.log(1 + 8 * e[i] / m) - Math.log(1 + 8 * Math.max(e[i - 1], e[i - 2]) / m)); sum += o[i]; } for (let i = 0; i < N; i++) o[i] /= sum / N + 1e-6; return o; };
  const fl = flux(low), fm = flux(mid), fh = flux(high), on = new Float32Array(N);
  for (let i = 0; i < N; i++) on[i] = fl[i] * 1.3 + fm[i] * 0.8 + fh[i] * 0.5;
  // 조금 부드럽게 하고 평균을 뺀다
  const sm = new Float32Array(N); for (let i = 2; i < N - 2; i++) sm[i] = (on[i - 2] + 2 * on[i - 1] + 3 * on[i] + 2 * on[i + 1] + on[i + 2]) / 9; let mean = 0; for (const v of sm) mean += v; mean /= N; for (let i = 0; i < N; i++) sm[i] -= mean;
  // 빠르기: 같은 모양이 되풀이되는 간격
  const ac = new Float32Array(260); for (let L = 20; L < 260; L++) { let t = 0; for (let i = L; i < N; i++) t += sm[i] * sm[i - L]; ac[L] = t / (N - L); }
  const at = x => { const i = Math.floor(x), k = x - i; return i + 1 < 260 ? ac[i] * (1 - k) + ac[i + 1] * k : 0; };
  let P = 50, best = -1e9; for (let p = 34; p <= 80; p += 0.1) { const v = (at(p) + 0.5 * at(2 * p) + 0.25 * at(3 * p)) * Math.exp(-0.5 * (Math.log2(p / 48) / 0.6) ** 2); if (v > best) { best = v; P = p; } }
  // 박자 이어 가기: 간격은 일정하게(약하게 잡으면 후렴에서 엇박으로 갈아탄다), 소리가 시작되는 곳에 붙게
  let sd = 0; for (const v of sm) sd += v * v; sd = Math.sqrt(sd / N) + 1e-6;
  const sc = new Float32Array(N), from = new Int32Array(N).fill(-1);
  for (let i = 0; i < N; i++) { let m = 0, f = -1; for (let j = Math.max(0, Math.round(i - P * 1.8)); j <= i - P * 0.6; j++) { const v = sc[j] - 1500 * Math.log((i - j) / P) ** 2; if (v > m) { m = v; f = j; } } sc[i] = sm[i] / sd + m; from[i] = f; }
  let e = N - 1; for (let i = Math.max(0, Math.floor(N - P * 1.5)); i < N; i++) if (sc[i] > sc[e]) e = i;
  const idx = []; for (let i = e; i >= 0; i = from[i]) idx.push(i); idx.reverse();
  // 요즘 노래는 대개 빠르기가 일정하다. 일정한 격자가 거의 똑같이 잘 맞으면 그쪽을 써서 조금씩 미끄러지는 일을 막는다
  const hit = x => { const i = Math.round(x); return i > 0 && i < N - 1 ? Math.max(sm[i - 1], sm[i], sm[i + 1]) : 0; };
  const fit = c => { let g = { v: -1e9 }; for (let p = c * 0.99; p <= c * 1.01; p += 0.01) for (let o = 0; o < p; o += 1) { let v = 0, n = 0; for (let x = o; x < N; x += p) { v += hit(x); n++; } v /= n; if (v > g.v) g = { v, p, o }; } return g; };
  let g = fit(P), other = null; // 엇박이 많으면 빠르기를 4:3이나 3:2로 잘못 잡는다. 그쪽이 훨씬 잘 맞으면 바꾼다
  for (const k of [4 / 3, 3 / 4, 3 / 2, 2 / 3]) if (P * k >= 34 && P * k <= 80) { const h = fit(P * k); if (h.v > g.v * 1.2 && (!other || h.v > other.v)) other = h; }
  if (other) g = other;
  let dv = 0; for (const i of idx) dv += hit(i); dv /= idx.length || 1;
  const grid = !!other || g.v > dv * 0.75; if (grid) { P = g.p; idx.length = 0; for (let x = g.o; x < N; x += g.p) idx.push(Math.round(x)); }
  // 반 박자 밀린 곳을 잡았는지 본다: 쿵(낮은 소리)과 짝(가운데 소리)이 실제로 더 크게 치고 나오는 쪽이 박자다
  const rise = (x, i) => { let a = 1e9, b = 0; for (let j = Math.max(0, i - 6); j <= i - 1; j++) a = Math.min(a, x[j]); for (let j = i; j <= Math.min(N - 1, i + 5); j++) b = Math.max(b, x[j]); return Math.max(0, b - (a === 1e9 ? 0 : a)); };
  const power = x => { let on = 0, off = 0; for (let k = 0; k + 1 < idx.length; k++) { on += rise(x, idx[k]); off += rise(x, (idx[k] + idx[k + 1]) >> 1); } return (on - off) / (on + off + 1e-9); };
  const pl = power(kick), pm = power(mid); // 쿵 소리가 뚜렷하면 그것만 믿는다(높은 소리는 엇박에 자주 나와 헷갈린다)
  const weak = pl < 0 && pl > -0.15 && pm > 0.15; // 쿵이 약한 노래에서 짝이 뚜렷이 제자리면 옮기지 않는다
  if (!weak && (Math.abs(pl) > 0.04 ? pl < 0 : pm < -0.1)) { const h = []; for (let k = 0; k + 1 < idx.length; k++) h.push((idx[k] + idx[k + 1]) / 2 | 0); const f = h[0] - Math.round(P); if (f >= 0) h.unshift(f); idx.length = 0; idx.push(...h); }
  // 네 박 가운데 가장 낮은 소리가 센 곳을 첫 박으로
  const dn = [0, 0, 0, 0]; idx.forEach((i, k) => { let m = 0; for (let j = Math.max(0, i - 3); j <= Math.min(N - 1, i + 3); j++) m = Math.max(m, fl[j]); dn[k % 4] += m; }); const down = dn.indexOf(Math.max(...dn));
  const all = new Float32Array(N); for (let i = 0; i < N; i++) all[i] = low[i] + mid[i] + high[i]; const sorted = [...all].sort((a, b) => a - b), med = sorted[N >> 1], top = sorted[Math.floor(N * 0.95)];
  const loud = (a, b) => { let t = 0, n = 0; for (let i = Math.floor(a / hop); i < b / hop && i < N; i++) { t += all[i]; n++; } t /= n || 1; return t < top * 0.08 ? null : t > med ? 'b' : 'a'; };
  return { beats: idx.map(i => i * hop), down, loud, bpm: 6000 / P, dur: len, why: [pl, pm, grid, g.v / dv] };
}
export async function makeSong(file, ac) {
  const buffer = await ac.decodeAudioData(await file.arrayBuffer()); if (buffer.duration < 15) throw Object.assign(new Error('short'), { name: 'TooShort' });
  let a = await analyze(buffer), buf = buffer; const name = file.name.replace(/\.[^.]+$/, '').slice(0, 14);
  if (buffer.duration < SHORT) {
    const n = buffer.length, D = buffer.duration, one = a; buf = ac.createBuffer(buffer.numberOfChannels, n * 2, buffer.sampleRate);
    for (let c = 0; c < buffer.numberOfChannels; c++) { const d = buffer.getChannelData(c); buf.copyToChannel(d, c, 0); buf.copyToChannel(d, c, n); }
    const first = one.beats.slice(0, one.beats.length - ((one.beats.length - one.down) % 4)); // 네 박 묶음이 끝난 데서 이어야 첫 박이 어긋나지 않는다
    a = { ...one, beats: first.concat(one.beats.slice(one.down).map(t => t + D)), dur: D * 2, loud: (x, y) => x >= D ? one.loud(x - D, y - D) : y > D + 0.5 ? null : one.loud(x, y) };
  }
  return { id: 'my_' + name, name, color: '#7be08a', buffer: buf, pre: 3, beat: 0.75, len: a.dur + 3 + (buffer.duration > MAX ? 0.2 : 1), cut: buffer.duration > MAX ? MAX : 0, ...a };
}
// 마지막에 넣은 음악은 이 브라우저에 남겨 둔다
const db = () => new Promise((y, n) => { const r = indexedDB.open('sonbal', 1); r.onupgradeneeded = () => r.result.createObjectStore('m'); r.onsuccess = () => y(r.result); r.onerror = () => n(r.error); });
export async function save(file) { const d = await db(); await new Promise((y, n) => { const t = d.transaction('m', 'readwrite'); t.objectStore('m').put(file, 'last'); t.oncomplete = y; t.onerror = () => n(t.error); }); d.close(); }
export async function load() { const d = await db(); const f = await new Promise((y, n) => { const q = d.transaction('m').objectStore('m').get('last'); q.onsuccess = () => y(q.result); q.onerror = () => n(q.error); }); d.close(); return f; }
// ── 가족 링크 ── 주소의 # 뒤에 열쇠가 있다(# 뒤는 서버로 가지 않는다). 한 번 열면 이 브라우저가 기억한다.
// family 폴더는 그 열쇠로만 풀리는 잠긴 노래와 목록. 열쇠는 이 저장소에 절대 넣지 않는다.
const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname) && !new URLSearchParams(location.search).has('lock'), CHECK = '33217eecceab3e7b5f574649a36f51e10dbebdb7594fea71076efa4d11095917';
const bytes = k => Uint8Array.from(atob(k.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
let key = null;
export async function unlock() {
  if (LOCAL) return true; let kept = null; try { kept = localStorage.getItem('familyKey'); } catch {}
  for (const k of [location.hash.slice(1), kept]) {
    if (!k) continue;
    try { const b = bytes(k), h = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map(x => x.toString(16).padStart(2, '0')).join(''); if (h !== CHECK) continue; key = b; try { localStorage.setItem('familyKey', k); } catch {} return true; } catch {}
  }
  return false;
}
// 가족 노래: 처음에는 목록만 받고, 노래는 고를 때 하나씩 받는다
async function opened(name) {
  const r = await fetch('family/' + name + '?v=6'); if (!r.ok) throw new Error('family ' + r.status);
  const d = await r.arrayBuffer(), k = await crypto.subtle.importKey('raw', key, 'AES-CBC', false, ['decrypt']);
  const p = new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-CBC', iv: d.slice(0, 16) }, k, d.slice(16)));
  if (new TextDecoder().decode(p.subarray(0, 7)) !== 'SONBAL2') throw new Error('family key'); return p.slice(7);
}
export async function family() {
  if (LOCAL) { const r = await fetch(encodeURI('내음악/목록.json')); return r.ok ? (await r.json()).map(o => ({ ...o, fam: true })) : []; }
  return key ? JSON.parse(new TextDecoder().decode(await opened('list.bin'))).map(o => ({ ...o, fam: true })) : [];
}
const loads = {}; let kept = null;
export function fetchSong(o, ac) { // 풀어 둔 소리는 커서 한 곡만 남긴다
  if (o.buffer) { kept = o; return Promise.resolve(o.buffer); }
  return loads[o.id] ||= (async () => {
    const data = LOCAL ? await (await fetch(encodeURI('내음악/' + o.local))).blob() : await opened(o.file);
    const { id, name, color, ...m } = await makeSong(new File([data], o.name + '.mp3'), ac); if (kept && kept !== o) kept.buffer = null; kept = Object.assign(o, m); return m.buffer;
  })().finally(() => { delete loads[o.id]; });
}
