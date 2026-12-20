// 카메라와 몸 인식. 영상은 이 기기 안에서만 처리하고 어디로도 보내지 않는다.
const V = '0.10.21';
const LIB = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${V}`;
const MODEL = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task';
export async function loadPose() {
  const { FilesetResolver, PoseLandmarker } = await import(`${LIB}/vision_bundle.mjs`);
  const fs = await FilesetResolver.forVisionTasks(`${LIB}/wasm`);
  const make = delegate => PoseLandmarker.createFromOptions(fs, { baseOptions: { modelAssetPath: MODEL, delegate }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 });
  try { return await make('GPU'); } catch (e) { console.warn('GPU 안 됨', e); return make('CPU'); }
}
export async function openCamera(video) {
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('insecure'), { name: 'Insecure' });
  const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60, min: 15 } } });
  video.srcObject = stream; await video.play();
}
// 새 장면마다 cb(landmarks|null, 찍힌 시각 ms). 좌우는 거울처럼 뒤집고, 길이 단위는 화면 높이로 맞춘다.
export function track(video, lm, cb) {
  let last = -1;
  const run = cap => {
    const w = video.videoWidth, h = video.videoHeight; if (!w) return;
    const ts = Math.max(last + 1, performance.now()); last = ts;
    let r; try { r = lm.detectForVideo(video, ts); } catch (e) { console.error(e); return; }
    const p = r.landmarks?.[0]; cb(p ? p.map(a => ({ x: (1 - a.x) * w / h, y: a.y, v: a.visibility ?? 1 })) : null, cap, w / h);
  };
  if (video.requestVideoFrameCallback) {
    const f = (now, meta) => { const c = meta.captureTime; run(c && now - c >= 0 && now - c < 500 ? c : now - 50); video.requestVideoFrameCallback(f); };
    video.requestVideoFrameCallback(f);
  } else { let t = -1; const f = () => { if (video.currentTime !== t) { t = video.currentTime; run(performance.now() - 50); } requestAnimationFrame(f); }; f(); }
}
