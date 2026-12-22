// 모든 게임이 함께 쓰는 한 파일: 화질 다섯 단계(480 · 720 · 1080 · 2K · 4K), 전체화면(아이폰은 홈 화면에 추가 안내), 초대 QR
// 고른 화질은 같은 주소의 모든 게임이 함께 쓴다(localStorage 'gq'). 처음에는 720.
const KEY = 'gq';
export const LEVELS = [
  { k: '480', name: '저화질', tag: '480', px: 854 * 480, long: 854, note: '발열이 가장 적습니다. 화면은 흐릿합니다' },
  { k: '720', name: '일반화질', tag: '720', px: 1280 * 720, long: 1280, note: '발열이 적고 볼 만합니다' },
  { k: '1080', name: '중화질', tag: '1080', px: 1920 * 1080, long: 1920, note: '선명함과 발열의 중간입니다' },
  { k: '2k', name: '고화질', tag: '2K', px: 2560 * 1440, long: 2560, note: '선명하지만 폰이 따뜻해집니다' },
  { k: '4k', name: '최고화질', tag: '4K', px: 3840 * 2160, long: 3840, note: '가장 선명하지만 폰이 뜨거워질 수 있습니다' },
];
const at = k => LEVELS.findIndex(l => l.k === k);
let cur = null; try { cur = localStorage.getItem(KEY) } catch { }
if (at(cur) < 0) cur = '720';
let top = LEVELS.length - 1;   // 이 게임이 낼 수 있는 가장 높은 화질(원래 4K로 그리지 않던 게임은 1080까지만)
const subs = new Set(), fire = () => subs.forEach(f => { try { f(cur) } catch { } });
export const quality = () => level().k;
export const level = () => LEVELS[Math.min(at(cur), top)];
export const limitTo = k => { if (at(k) >= 0) top = at(k) };
export const budget = () => level().px;          // 한 화면에 그릴 점 수 한도
export const longSide = () => level().long;      // 긴 쪽 점 수 한도
export const onQuality = f => (subs.add(f), () => subs.delete(f));
export function setQuality(k) { if (!LEVELS.some(l => l.k === k) || k === cur) return; cur = k; try { localStorage.setItem(KEY, k) } catch { } fire() }
// 화면(w×h, CSS 크기)을 지금 화질로 그릴 때 쓸 수 있는 가장 큰 배율
export const capPR = (w = innerWidth, h = innerHeight) => Math.sqrt(budget() / Math.max(1, (w || 1) * (h || 1)));
addEventListener('storage', e => { if (e.key === KEY && LEVELS.some(l => l.k === e.newValue) && e.newValue !== cur) { cur = e.newValue; fire() } });

// ── 전체화면 ──
const ua = navigator.userAgent || '';
export const isIOS = /iPhone|iPod|iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const standalone = () => navigator.standalone === true || matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches;
const de = document.documentElement, fsReq = de.requestFullscreen || de.webkitRequestFullscreen;
export const fullOffer = () => !isFull() && !!(fsReq || isIOS);   // 전체화면 버튼을 보여 줄 만한가
export const isFull = () => !!(document.fullscreenElement || document.webkitFullscreenElement) || standalone();
// 전체화면으로 바꾼다. 아이폰 사파리처럼 길이 없으면 홈 화면에 추가하는 방법을 보여 준다
export async function goFull() {
  if (isFull()) return true;
  if (fsReq) { try { await fsReq.call(de, { navigationUI: 'hide' }); return true } catch { } }
  if (isIOS) iosGuide();
  return false;
}

// ── 화면 조각 ──
let styled = false;
function css() {
  if (styled) return; styled = true;
  const s = document.createElement('style');
  s.textContent = `
.gq-bar{display:flex;gap:8px;justify-content:center;flex-wrap:wrap;pointer-events:auto}
.gq-bar button,.gq-card button{all:unset;box-sizing:border-box;font:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent;touch-action:manipulation}
.gq-bar button{min-height:40px;padding:0 14px;border-radius:20px;background:rgba(12,16,20,.72);color:#fff;font-size:14px;font-weight:700;line-height:40px;white-space:nowrap;border:1px solid rgba(255,255,255,.22)}
.gq-bar button b{font-weight:800;color:#ffd75e;margin-left:6px}
.gq-bar button:focus-visible,.gq-card button:focus-visible{outline:3px solid #ffd75e;outline-offset:2px}
.gq-veil{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.62);display:flex;align-items:center;justify-content:center;padding:16px;touch-action:manipulation;-webkit-user-select:none;user-select:none}
.gq-card{width:min(360px,100%);max-height:100%;overflow:auto;background:#fff;color:#14181c;border-radius:16px;padding:20px;font-family:inherit;text-align:left;word-break:keep-all}
.gq-card h2{margin:0 0 12px;font-size:20px;font-weight:800;line-height:1.3;color:#14181c;letter-spacing:0}
.gq-card p,.gq-card li{margin:0;font-size:15px;line-height:1.55;color:#3a424a;font-weight:500}
.gq-card ol{margin:0 0 4px;padding-left:20px}
.gq-card .gq-opt{display:block!important;width:100%;padding:8px 14px!important;margin-bottom:6px;border-radius:12px;border:2px solid #d9dee3!important;background:#fff}
.gq-card .gq-opt strong{display:block;font-size:16px;font-weight:800;color:#14181c}
.gq-card .gq-opt span{display:block;font-size:13px;line-height:1.4;color:#5a646e;margin-top:2px;font-weight:500}
.gq-card .gq-opt[aria-pressed=true]{border-color:#1769e0!important;background:#eef4ff}
.gq-card .gq-close{display:block!important;width:100%;margin-top:8px;min-height:46px;line-height:46px;border-radius:12px;background:#14181c;color:#fff;font-size:16px;font-weight:800;text-align:center}
.gq-card .gq-copy{display:block!important;width:100%;margin-top:12px;min-height:46px;line-height:46px;border-radius:12px;background:#eef1f4;color:#14181c;font-size:16px;font-weight:800;text-align:center}
.gq-card .gq-qr{display:block!important;position:static!important;inset:auto;transform:none;width:min(240px,70%)!important;height:auto!important;aspect-ratio:1;margin:8px auto 12px;image-rendering:pixelated;pointer-events:none}
.gq-url{font-size:13px!important;color:#5a646e!important;word-break:break-all;text-align:center}
@media (max-height:560px){.gq-card{padding:14px}.gq-card h2{font-size:17px;margin-bottom:8px}.gq-card .gq-opt{padding:8px 12px!important;margin-bottom:6px}.gq-card .gq-opt span{display:none}.gq-card .gq-qr{width:min(150px,40vh)!important}}`;
  document.head.append(s);
}
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x != null) e.textContent = x; return e };
function sheet(title) {
  css();
  const veil = el('div', 'gq-veil'), card = el('div', 'gq-card'), close = () => veil.remove();
  veil.setAttribute('role', 'dialog'); veil.setAttribute('aria-label', title);
  card.append(el('h2', '', title)); veil.append(card);
  veil.addEventListener('click', e => { if (e.target === veil) close() });
  for (const t of ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'keydown']) veil.addEventListener(t, e => e.stopPropagation());   // 게임 조작으로 새지 않게
  document.body.append(veil);
  const done = () => { const b = el('button', 'gq-close', '닫기'); b.type = 'button'; b.onclick = close; card.append(b); b.focus?.({ preventScroll: true }) };
  return { card, close, done };
}
export function qualitySheet() {
  const { card, close, done } = sheet('화질');
  for (const l of LEVELS.slice(0, top + 1).reverse()) {
    const b = el('button', 'gq-opt'); b.type = 'button'; b.setAttribute('aria-pressed', l === level());
    b.append(el('strong', '', `${l.name} ${l.tag}`), el('span', '', l.note));
    b.onclick = () => { setQuality(l.k); close() }; card.append(b);
  }
  done();
}
export function iosGuide() {
  const { card, done } = sheet('아이폰 전체화면'), ol = el('ol');
  const inApp = /KAKAOTALK|NAVER|Instagram|FBAN|FBAV|Line\//i.test(ua);
  for (const t of [inApp ? '오른쪽 아래 메뉴에서 "Safari로 열기"를 누릅니다' : '사파리 아래쪽 공유 버튼(네모에 화살표)을 누릅니다', '"홈 화면에 추가"를 누릅니다', '홈 화면에 생긴 아이콘으로 열면 주소창 없이 전체화면으로 열립니다']) ol.append(el('li', '', t));
  card.append(ol); done();
}
// 화질 · 전체화면 버튼 줄을 host 안에 넣는다
export function mountBar(host, { full = true, pick = true, max = '4k' } = {}) {
  css(); limitTo(max);
  const bar = el('div', 'gq-bar'), q = el('button'), f = el('button', '', '전체화면');
  q.type = f.type = 'button';
  const paint = () => { q.textContent = '화질'; q.append(el('b', '', level().tag)); f.hidden = !full || !fullOffer(); f.style.display = f.hidden ? 'none' : ''; q.style.display = pick ? '' : 'none' };
  q.onclick = e => { e.stopPropagation(); qualitySheet() }; f.onclick = e => { e.stopPropagation(); goFull().then(paint) };
  onQuality(paint); for (const t of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(t, paint);
  bar.append(q, f); paint(); host?.append(bar); return bar;
}

// ── 초대 QR ──
export async function drawQR(canvas, text, cell = 6) {
  const m = await import('https://cdn.jsdelivr.net/npm/qrcode-generator@1.4.4/+esm'), q = m.default(0, 'M'); q.addData(text); q.make();
  const n = q.getModuleCount(); canvas.width = canvas.height = (n + 4) * cell;
  const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.fillStyle = '#000';
  for (let y = 0; y < n; y++)for (let x = 0; x < n; x++)if (q.isDark(y, x)) g.fillRect((x + 2) * cell, (y + 2) * cell, cell, cell);
}
// 친구 초대 창: QR과 주소, 주소 복사(또는 공유)
export function inviteSheet(url, title = '친구 초대') {
  const { card, done } = sheet(title), cv = el('canvas', 'gq-qr'), copy = el('button', 'gq-copy', navigator.share ? '주소 보내기' : '주소 복사');
  cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', '초대 QR');
  card.append(el('p', '', '친구가 폰 카메라로 QR을 비추면 바로 들어옵니다.'), cv, el('p', 'gq-url', url)); copy.type = 'button';
  copy.onclick = async () => { try { if (navigator.share) await navigator.share({ url }); else { await navigator.clipboard.writeText(url); copy.textContent = '복사했습니다' } } catch { } };
  card.append(copy); done();
  drawQR(cv, url).catch(() => { cv.remove() });
}
