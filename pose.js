// 카메라와 몸 인식. 영상은 이 기기 안에서만 처리하고 어디로도 보내지 않는다.
const V = '0.10.21';
const LIB = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}`;
const MODEL = m => `https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_${m}/float16/1/pose_landmarker_${m}.task`;
// 정밀한 full을 먼저 쓴다(어두운 방에서 lite보다 훨씬 덜 어긋난다). 이 기기에서 너무 느리면 가벼운 lite로 바꾸고 기억한다
const SLOW = 48, KEY = 'poseModel'; let files = null, lm = null, name = 'full', count = 1, cost = [];
try { if (localStorage.getItem(KEY) === 'lite') name = 'lite'; } catch {}
export const info = () => ({ name, cost: [...cost].sort((a, b) => a - b)[cost.length >> 1] });
async function make() {
  const { FilesetResolver, PoseLandmarker } = await import(`${LIB}/vision_bundle.mjs`); files ||= await FilesetResolver.forVisionTasks(`${LIB}/wasm`);
  const one = delegate => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetPath: MODEL(name), delegate }, runningMode: 'VIDEO', numPoses: count, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { return await one('GPU'); } catch (e) { console.warn('GPU 안 됨', e); return one('CPU'); }
}
export async function loadPose(n = 1) { count = n; lm = await make(); }
export async function setCount(n) { if (n === count) return; count = n; cost = []; await lm.setOptions({ numPoses: n }); }
let swapping = false;
async function watch(ms) { // 처음 10장은 준비라 빼고, 30장의 가운데 값으로 판단
  if (cost.length < 40) cost.push(ms); if (name !== 'full' || swapping || cost.length !== 40) return;
  const m = cost.slice(10).sort((a, b) => a - b)[15]; if (m <= SLOW * (count > 1 ? 1.4 : 1)) { cost.push(m); return; }
  swapping = true; name = 'lite'; try { const old = lm, next = await make(); if (next) { lm = next; old.close(); } try { localStorage.setItem(KEY, 'lite'); } catch {} } catch (e) { console.error(e); name = 'full'; } cost = []; swapping = false;
}
// 카메라 열기. back: 뒤 카메라, zoom: 1·0.8·0.6. got은 기기가 실제로 더 넓게 찍은 배율(1이면 그대로). 나머지는 화면에서 줄여 보인다
const PHONE = /Android|iPhone|iPad/i.test(navigator.userAgent) || navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform), tried = {}; // 이번에 견주어 본 결과
// 두 카메라 화면을 흑백으로 견주어, 뒤의 것이 몇 배로 찍혔는지 찾는다(1보다 작으면 더 넓다). 같은 곳을 찍은 것 같지 않으면 null
export function shrink(A, B) {
  let best = -1, at = null; for (let k = 0.45; k < 1.9; k *= 1.045) for (let oy = -2; oy <= 2; oy++) for (let ox = -2; ox <= 2; ox++) {
    let n = 0, all = 0, sa = 0, sb = 0, aa = 0, bb = 0, ab = 0; for (let y = 2; y < A.h - 2; y += 2) for (let x = 2; x < A.w - 2; x += 2) { all++; const u = Math.round(B.w / 2 + (x - A.w / 2) * k + ox * 2), v = Math.round(B.h / 2 + (y - A.h / 2) * k + oy * 2); if (u < 0 || v < 0 || u >= B.w || v >= B.h) continue; const p = A.d[y * A.w + x], q = B.d[v * B.w + u]; n++; sa += p; sb += q; aa += p * p; bb += q * q; ab += p * q; }
    if (n < all * 0.35) continue; const c = (n * ab - sa * sb) / Math.sqrt(Math.max(1, (n * aa - sa * sa) * (n * bb - sb * sb))); if (c > best) { best = c; at = k; }
  }
  return best > 0.62 ? at : null;
}
async function still(s) { // 카메라 화면 한 장을 작은 흑백으로
  const v = document.createElement('video'); v.muted = v.playsInline = true; v.srcObject = s; await v.play(); await new Promise(r => setTimeout(r, 700)); const w = 96, h = Math.round(w * v.videoHeight / v.videoWidth), c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(v, 0, 0, w, h); v.srcObject = null; const q = g.getImageData(0, 0, w, h).data; return { w, h, d: Float32Array.from({ length: w * h }, (_, i) => q[i * 4] * 0.3 + q[i * 4 + 1] * 0.6 + q[i * 4 + 2] * 0.1) };
}
export async function openCamera(video, { back = false, zoom = 1 } = {}) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('insecure'), { name: 'Insecure' });
  const wide = zoom < 1, face = back ? 'environment' : 'user', stop = s => s?.getTracks().forEach(t => t.stop());
  // 넓게 찍을 때는 잘라 내지 않은 그대로를 받고, 휴대폰은 위아래도 넓은 4:3으로 받는다
  // 뒤 카메라는 1080, 앞 카메라는 720으로 받는다(몸 인식은 어차피 작게 줄여서 본다)
  const ask = id => navigator.mediaDevices.getUserMedia({ audio: false, video: { ...(id ? { deviceId: { exact: id } } : { facingMode: face }), width: { ideal: back ? 1920 : 1280 }, height: { ideal: back ? (wide && PHONE ? 1440 : 1080) : wide && PHONE ? 960 : 720 }, frameRate: { ideal: wide ? 30 : 60, min: 15 }, ...(wide ? { resizeMode: { ideal: 'none' } } : {}) } });
  const range = s => { try { return s.getVideoTracks()[0].getCapabilities?.().zoom || null; } catch { return null; } };
  const set = async (s, z) => { try { await s.getVideoTracks()[0].applyConstraints({ advanced: [{ zoom: z }] }); return true; } catch { return false; } };
  stop(video.srcObject); video.srcObject = null;
  let s = await ask(), r = range(s), got = 1;
  if (wide && !(r && r.min < 1)) { // 같은 쪽의 다른 카메라와 견주어 정말 더 넓은 것만 고른다
    if (!tried[face]) {
      const now = s.getVideoTracks()[0].getSettings().deviceId, side = back ? /back|rear|environment|후면|뒤/i : /front|user|전면|앞/i, list = (await navigator.mediaDevices.enumerateDevices().catch(() => [])).filter(d => d.kind === 'videoinput' && d.deviceId && d.deviceId !== now && side.test(d.label) && !/tele|망원|depth|true|desk/i.test(d.label)).slice(0, 3);
      tried[face] = { id: null, k: 1 }; if (list.length) { try { const A = await still(s); stop(s); s = null; for (const d of list) { let q = null; try { q = await ask(d.deviceId); const k = shrink(A, await still(q)); if (k && k < 0.93 && k < tried[face].k) tried[face] = { id: d.deviceId, k }; } catch (e) { console.warn('견주지 못함', e); } stop(q); } } finally { if (!s) s = await ask(); } }
    }
    const w = tried[face]; if (w.id) { stop(s); try { s = await ask(w.id); got = w.k; } catch { s = await ask(); } r = range(s); }
  }
  if (r && r.min < 1) { const z = Math.max(r.min, zoom); if (await set(s, z)) got *= z; }
  video.srcObject = s; await video.play(); return { got };
}
// 새 장면마다 cb(사람마다 landmarks 목록, 찍힌 시각 ms). 좌우는 거울처럼 뒤집고, 길이 단위는 화면 높이로 맞춘다.
export function track(video, cb) {
  let last = -1;
  const run = cap => {
    const w = video.videoWidth, h = video.videoHeight; if (!w) return;
    const ts = Math.max(last + 1, performance.now()); last = ts;
    let r; const t0 = performance.now(); try { r = lm.detectForVideo(video, ts); watch(performance.now() - t0); } catch (e) { console.error(e); return; }
    cb((r.landmarks || []).map(p => p.map(a => ({ x: (1 - a.x) * w / h, y: a.y, v: a.visibility ?? 1 }))), cap, w / h);
  };
  if (video.requestVideoFrameCallback) {
    const f = (now, meta) => { const c = meta.captureTime; run(c && now - c >= 0 && now - c < 500 ? c : now - 50); video.requestVideoFrameCallback(f); };
    video.requestVideoFrameCallback(f);
  } else { let t = -1; const f = () => { if (video.currentTime !== t) { t = video.currentTime; run(performance.now() - 50); } requestAnimationFrame(f); }; f(); }
}
