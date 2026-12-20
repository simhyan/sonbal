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
export async function openCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('insecure'), { name: 'Insecure' });
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 15 } } });
  video.srcObject = stream; await video.play();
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
