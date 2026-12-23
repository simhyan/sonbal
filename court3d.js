// 테니스의 입체 화면: 코트, 사람, 공. 놀이 규칙은 tennis.js에 있고 여기서는 그 상태를 보고 그리기만 한다
// 자리: 놀이의 (x, h, z)를 (-x, h, z)로 옮긴다. 0번은 -Z에서 +z를 보고, 1번은 그 반대
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, A = 'court/', clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sgn = i => i ? -1 : 1;
export const CAM = { back: 8.4, h: 3.5, look: 0.9, fov: 31, follow: 0.62 };

export async function makeCourt(canvas, { Z, WIDE }) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.setScissorTest(true); renderer.autoClear = false;
  const scene = new THREE.Scene(), TL = new THREE.TextureLoader(), GL = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const tex = async (n, color) => { const t = await TL.loadAsync(A + n); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
  const [sky, groundN, trees, crowd, ...men] = await Promise.all([tex('sky.webp', true), tex('ground_n.webp'), tex('trees.webp', true), tex('crowd.webp', true), ...['Male_Child_01', 'Female_Child_01', 'Sports_Male_04'].map(n => GL.loadAsync(A + n + '.low.glb').then(g => g.scene))]);

  // ── 빛 ──
  scene.add(new THREE.HemisphereLight('#cfe0f5', '#8a978c', 1.6));
  const sun = new THREE.DirectionalLight('#ffedcc', 3.7); sun.position.set(13, 17, -5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.2; Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 4, far: 42 }); scene.add(sun);
  scene.fog = new THREE.Fog('#c3d6ea', 34, 120);
  const mesh = (geo, mat, x = 0, y = 0, z = 0, o = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); o.add(m); return m; };
  const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
  const lam = (color, o = {}) => new THREE.MeshLambertMaterial({ color, ...o });

  // 하늘
  const dome = mesh(new THREE.CylinderGeometry(95, 95, 62, 40, 1, true), new THREE.MeshBasicMaterial({ map: sky, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }), 0, 30, 0); sky.wrapS = THREE.MirroredRepeatWrapping; sky.repeat.set(4, 1); dome.renderOrder = -5;

  // ── 바닥 ── 칠한 하드코트: 색은 차분하게, 조금씩 얼룩
  const L = Z - 0.35;
  const paint = (c1, seed) => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.fillStyle = c1; g.fillRect(0, 0, 512, 512); let r = seed; const R = () => (r = (r * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 260; i++) { const x = R() * 512, y = R() * 512, s = 20 + R() * 90, q = g.createRadialGradient(x, y, 0, x, y, s), w = R() < 0.5 ? '255,255,255' : '0,10,20'; q.addColorStop(0, `rgba(${w},${0.008 + R() * 0.014})`); q.addColorStop(1, `rgba(${w},0)`); g.fillStyle = q; g.fillRect(x - s, y - s, s * 2, s * 2); }
    const im = g.getImageData(0, 0, 512, 512); for (let i = 0; i < im.data.length; i += 4) { const n = (R() - 0.5) * 24; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t;
  };
  const floor = (w, d, map, y, rep) => { map.repeat.set(...rep); const n = groundN.clone(); n.wrapS = n.wrapT = THREE.RepeatWrapping; n.repeat.set(w / 1.6, d / 1.6); const m = mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map, normalMap: n, normalScale: new THREE.Vector2(0.6, 0.6), roughness: 0.88, metalness: 0 }), 0, y, 0); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; };
  const SIDE = WIDE + 4.6, END = Z + 8.4; // 담장 자리
  const floors = [[paint('#3d7159', 77), paint('#4a6b4f', 77)], [paint('#33658f', 31), paint('#a8623c', 31)]], ground = [floor(90, 90, floors[0][0], 0, [12, 12]), floor(WIDE * 2, L * 2, floors[1][0], 0.004, [2, 4])]; floors[0][1].repeat.set(12, 12); floors[1][1].repeat.set(2, 4); // 테니스는 파란 코트, 족구는 붉은 코트
  const white = new THREE.MeshStandardMaterial({ color: '#e9ebee', roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const line = (w, d, x, z) => { const m = mesh(new THREE.PlaneGeometry(w, d), white, x, 0.009, z); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; return m; }, only = []; // only: 테니스에만 있는 선과 심판 의자
  const IN = WIDE * 0.76, SV = L * 0.54;
  for (const k of [-1, 1]) { line(0.07, L * 2 + 0.1, k * WIDE, 0); only.push(line(0.06, L * 2, k * IN, 0), line(IN * 2, 0.06, 0, k * SV), line(0.06, 0.22, 0, k * (L - 0.12))); line(WIDE * 2 + 0.07, 0.1, 0, k * L); }
  only.push(line(0.06, SV * 2, 0, 0));

  // 바닥에 쌓인 흔적: 뛰어다닌 자리, 신발 자국, 공 자국, 담장 그늘. 한 장으로 덮는다
  { const W = 1024, H = Math.round(W * END / SIDE), k = W / (SIDE * 2), c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); let r = 5; const R = () => (r = (r * 16807) % 2147483647) / 2147483647, px = x => (x + SIDE) * k, pz = z => (z + END) * k;
    const spot = (x, z, a, b, col, al) => { g.save(); g.translate(px(x), pz(z)); g.scale(a * k, b * k); const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, `rgba(${col},${al})`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    for (const e of [-1, 1]) { spot(0, e * (L + 0.25), WIDE * 0.8, 1.15, '214,222,214', 0.26); for (let i = 0; i < 5; i++) spot((R() - 0.5) * WIDE * 1.4, e * (L + (R() - 0.4) * 1.4), 0.5 + R() * 0.7, 0.3 + R() * 0.4, '226,230,220', 0.2); spot(0, e * SV * 0.9, WIDE * 0.5, 0.8, '214,222,226', 0.13); }
    for (let i = 0; i < 34; i++) spot((R() - 0.5) * SIDE * 2, (R() - 0.5) * END * 2, 0.6 + R() * 2.2, 0.5 + R() * 1.6, R() < 0.6 ? '6,18,20' : '220,226,214', 0.04 + R() * 0.09);
    g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const e = R() < 0.5 ? -1 : 1, x = px((R() - 0.5) * WIDE * 1.9), z = pz(e * (L * (0.55 + R() * 0.62))), a = R() * 6.3, l = (0.08 + R() * 0.2) * k; g.strokeStyle = `rgba(12,18,24,${0.05 + R() * 0.12})`; g.lineWidth = 1.5 + R() * 2.5; g.beginPath(); g.moveTo(x, z); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 0.6, z + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, z + Math.sin(a) * l); g.stroke(); }
    for (let i = 0; i < 120; i++) { g.fillStyle = `rgba(222,232,150,${0.06 + R() * 0.12})`; g.beginPath(); g.ellipse(px((R() - 0.5) * WIDE * 1.9), pz((R() - 0.5) * L * 1.9), 1.6 + R() * 1.6, 2 + R() * 2.4, R(), 0, 7); g.fill(); }
    for (const [x0, z0, x1, z1, a] of [[SIDE, 0, SIDE - 1.6, 0, 0.62], [-SIDE, 0, -SIDE + 1, 0, 0.4], [0, -END, 0, -END + 0.9, 0.5], [0, END, 0, END - 0.9, 0.4]]) { const q = g.createLinearGradient(px(x0), pz(z0), px(x1), pz(z1)); q.addColorStop(0, `rgba(4,14,20,${a})`); q.addColorStop(x0 > 0 ? 0.86 : 0.3, `rgba(4,14,20,${a * (x0 > 0 ? 0.72 : 0.4)})`); q.addColorStop(1, 'rgba(4,14,20,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; const m = mesh(new THREE.PlaneGeometry(SIDE * 2, END * 2), new THREE.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0, 0.011, 0); m.rotation.x = -Math.PI / 2; m.receiveShadow = true; m.renderOrder = 1; }

  // ── 그물 ── 가운데가 살짝 처진다
  const NW = WIDE + 0.5, top = x => 0.9 + 0.1 * (x / NW) ** 2;
  const strip = (h0, h1, z = 0) => {
    const n = 24, p = [], uv = [], ix = [];
    for (let i = 0; i <= n; i++) { const x = -NW + 2 * NW * i / n; p.push(x, h0(x), z, x, h1(x), z); uv.push(x / 0.36, h0(x) / 0.36, x / 0.36, h1(x) / 0.36); if (i < n) { const a = i * 2; ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const nc = document.createElement('canvas'); nc.width = nc.height = 128;
  { const g = nc.getContext('2d'); g.fillStyle = 'rgba(16,20,24,.16)'; g.fillRect(0, 0, 128, 128); g.strokeStyle = '#14181c'; g.lineWidth = 4.5; for (let i = 0; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 128); g.moveTo(0, i); g.lineTo(128, i); g.stroke(); } }
  const nt = new THREE.CanvasTexture(nc); nt.wrapS = nt.wrapT = THREE.RepeatWrapping; nt.anisotropy = 16;
  mesh(strip(() => 0.03, top), new THREE.MeshBasicMaterial({ map: nt, transparent: true, side: THREE.DoubleSide, depthWrite: false })).renderOrder = 2;
  const tape = lam('#f1f2f3', { side: THREE.DoubleSide }); for (const z of [-0.012, 0.012]) mesh(strip(x => top(x) - 0.07, x => top(x) + 0.005, z), tape); only.push(box(0.05, 0.9, 0.02, tape, 0, 0.45, 0));
  const steel = lam('#20332b'), metal = lam('#8d969c'); for (const k of [-1, 1]) mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.07, 10), steel, k * NW, 0.53, 0).castShadow = true;

  // ── 담장과 관중석 ──
  const cloth = (() => { const c = document.createElement('canvas'); c.width = 2048; c.height = 256; const g = c.getContext('2d'); let r = 21; const R = () => (r = (r * 16807) % 2147483647) / 2147483647; const q = g.createLinearGradient(0, 0, 0, 256); q.addColorStop(0, '#3a7a60'); q.addColorStop(0.7, '#2c6650'); q.addColorStop(1, '#1d4537'); g.fillStyle = q; g.fillRect(0, 0, 2048, 256); // 담장에 두른 천: 주름, 올, 위아래 끈 구멍
    for (let i = 0; i < 90; i++) { const x = R() * 2048, w = 12 + R() * 54, u = g.createLinearGradient(x, 0, x + w, 0), a = 0.05 + R() * 0.13; u.addColorStop(0, 'rgba(0,12,8,0)'); u.addColorStop(0.45, `rgba(0,12,8,${a})`); u.addColorStop(0.6, `rgba(190,235,215,${a * 0.7})`); u.addColorStop(1, 'rgba(190,235,215,0)'); g.fillStyle = u; g.save(); g.transform(1, 0, (R() - 0.5) * 0.3, 1, 0, 0); g.fillRect(x - 60, 0, w + 120, 256); g.restore(); }
    g.fillStyle = 'rgba(0,10,8,.1)'; for (let y = 0; y < 256; y += 4) g.fillRect(0, y, 2048, 1); for (let x = 0; x < 2048; x += 4) g.fillRect(x, 0, 1, 256);
    g.fillStyle = '#e7ece8'; g.fillRect(0, 26, 2048, 7); g.fillStyle = 'rgba(0,14,10,.4)'; g.fillRect(0, 12, 2048, 2); for (let x = 16; x < 2048; x += 51) for (const y of [7, 247]) { g.fillStyle = '#c3cbc7'; g.beginPath(); g.arc(x, y, 4, 0, 7); g.fill(); g.fillStyle = '#10261e'; g.beginPath(); g.arc(x, y, 2, 0, 7); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; })();
  const wallM = lam('#ffffff', { map: cloth }), concrete = lam('#8c9299'), dark = lam('#39434d'), seat = lam('#2b5077');
  for (const k of [-1, 1]) {
    box(SIDE * 2, 2.1, 0.08, wallM, 0, 1.05, k * END); box(0.08, 2.1, END * 2, wallM, k * SIDE, 1.05, 0); box(SIDE * 2, 0.06, 0.14, metal, 0, 2.12, k * END); box(0.14, 0.06, END * 2, metal, k * SIDE, 2.12, 0);
    for (let x = -SIDE; x <= SIDE + 0.1; x += SIDE / 5) box(0.07, 2.2, 0.12, steel, x, 1.1, k * (END - 0.03));
    for (let z = -END; z <= END + 0.1; z += END / 7) box(0.12, 2.2, 0.07, steel, k * (SIDE - 0.03), 1.1, z);
    for (let r = 0; r < 4; r++) {
      box(SIDE * 2 + 8, 0.55, 0.95, concrete, 0, 1.55 + r * 0.55, k * (END + 1 + r * 0.95)); box(SIDE * 2 + 8, 0.34, 0.08, seat, 0, 2.1 + r * 0.55, k * (END + 1.28 + r * 0.95));
      box(0.95, 0.55, END * 2, concrete, k * (SIDE + 1 + r * 0.95), 1.55 + r * 0.55, 0); box(0.08, 0.34, END * 2, seat, k * (SIDE + 1.28 + r * 0.95), 2.1 + r * 0.55, 0);
    }
    box(SIDE * 2 + 18, 0.9, 0.2, dark, 0, 4.15, k * (END + 5)); box(0.2, 0.9, END * 2 + 12, dark, k * (SIDE + 5), 4.15, 0);
  }
  // 관중: 사람 모델을 찍은 작은 사진을 한 번에 그린다. 점수가 나면 손을 들고 뛴다
  const spots = []; let rs = 9; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  for (const k of [-1, 1]) for (let r = 0; r < 4; r++) {
    for (let x = -SIDE - 2; x < SIDE + 2; x += 0.62) if (rnd() < 0.8) spots.push([x + rnd() * 0.12, 2.5 + r * 0.55, k * (END + 1.02 + r * 0.95), k > 0 ? Math.PI : 0]);
    for (let z = -END; z < END; z += 0.66) if (rnd() < 0.7) spots.push([k * (SIDE + 1.02 + r * 0.95), 2.5 + r * 0.55, z + rnd() * 0.12, k > 0 ? -Math.PI / 2 : Math.PI / 2]);
  }
  const cg = new THREE.PlaneGeometry(1.1, 1.375), cm = new THREE.MeshBasicMaterial({ map: crowd, alphaTest: 0.45, color: '#e6e2da' }), cell = new Float32Array(spots.length * 2), uT = { value: 0 }, uJoy = { value: 0 };
  cm.onBeforeCompile = s => {
    s.uniforms.uT = uT; s.uniforms.uJoy = uJoy;
    s.vertexShader = 'attribute vec2 cell;uniform float uT,uJoy;\n' + s.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\n{float up=step(fract(instanceMatrix[3].x*.37+instanceMatrix[3].z*.71)+.001,uJoy*.75);vec2 c=mix(cell,vec2(4.+mod(cell.x,4.),0.),up);vMapUv=vec2((uv.x+c.x)/8.,(uv.y+c.y)/2.);}')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y+=abs(sin(uT*7.+cell.x*1.9+instanceMatrix[3].x*3.))*.16*uJoy;');
  };
  const ci = new THREE.InstancedMesh(cg, cm, spots.length), M = new THREE.Matrix4(), tint = new THREE.Color();
  spots.forEach(([x, y, z, r], i) => { M.makeRotationY(r).setPosition(x, y, z); ci.setMatrixAt(i, M); const n = Math.floor(rnd() * 12); cell[i * 2] = n % 8; cell[i * 2 + 1] = n < 8 ? 1 : 0; ci.setColorAt(i, tint.setScalar(0.72 + rnd() * 0.3)); });
  cg.setAttribute('cell', new THREE.InstancedBufferAttribute(cell, 2)); ci.frustumCulled = false; scene.add(ci);
  // 나무
  const treeM = rep => { const t = trees.clone(); t.wrapS = THREE.RepeatWrapping; t.repeat.set(rep, 1); return new THREE.MeshBasicMaterial({ map: t, alphaTest: 0.4, color: '#b9c2b4', side: THREE.DoubleSide }); };
  for (const k of [-1, 1]) { mesh(new THREE.PlaneGeometry(80, 9), treeM(2.6), 0, 3.6, k * (END + 11)); mesh(new THREE.PlaneGeometry(80, 9), treeM(2.6), k * (SIDE + 12), 3.6, 0).rotation.y = Math.PI / 2; }
  // 조명탑, 심판 의자, 긴 의자
  const lampM = lam('#d9dee2'), wood = lam('#e8eaec'), ux = NW + 0.95;
  for (const x of [-1, 1]) for (const z of [-1, 1]) { mesh(new THREE.CylinderGeometry(0.1, 0.16, 12, 8), metal, x * (SIDE + 7), 6, z * END * 0.72); box(1.9, 0.9, 0.25, lampM, x * (SIDE + 6.9), 12, z * END * 0.72); }
  for (const x of [-0.35, 0.35]) for (const z of [-0.35, 0.35]) only.push(box(0.06, 1.75, 0.06, steel, ux + x, 0.87, z));
  only.push(box(0.8, 0.07, 0.8, wood, ux, 1.75, 0), box(0.08, 0.75, 0.8, wood, ux + 0.4, 2.1, 0)); for (let i = 1; i < 5; i++) only.push(box(0.05, 0.04, 0.7, steel, ux - 0.38, i * 0.35, 0)); only.slice(-10).forEach(o => { o.castShadow = true; });
  for (const k of [-1, 1]) { box(0.5, 0.07, 1.7, wood, -NW - 1.7, 0.45, k * 2.6).castShadow = true; for (const q of [-0.7, 0.7]) box(0.4, 0.42, 0.06, steel, -NW - 1.7, 0.21, k * 2.6 + q); }

  // 의자 곁 소품: 수건, 물병, 가방, 공 바구니, 파라솔
  { const cyl = (a, b, h, mat, x, y, z) => { const m = mesh(new THREE.CylinderGeometry(a, b, h, 14), mat, x, y, z); m.castShadow = true; return m; }, bx = -NW - 1.7, col = c => lam(c), red = col('#d8453a'), blue = col('#2f7fd0'), sand = col('#e8c65a'), yl = new THREE.MeshLambertMaterial({ color: '#d6ea3a' });
    for (const k of [-1, 1]) { const M = k < 0 ? blue : red, z = k * 2.6; box(0.52, 0.03, 0.42, M, bx, 0.5, z + 0.5); box(0.03, 0.26, 0.42, M, bx + 0.26, 0.38, z + 0.5); for (let i = 0; i < 2; i++) { cyl(0.04, 0.04, 0.2, blue, bx + 0.05, 0.585, z - 0.35 - i * 0.14); cyl(0.022, 0.022, 0.05, wood, bx + 0.05, 0.71, z - 0.35 - i * 0.14); } const b = box(0.34, 0.34, 0.75, M, bx + 0.05, 0.17, z + k * 1.35); b.castShadow = true; box(0.36, 0.05, 0.77, dark, bx + 0.05, 0.24, z + k * 1.35);
      cyl(0.03, 0.03, 2.5, metal, bx - 0.5, 1.25, z); const top = mesh(new THREE.ConeGeometry(1.25, 0.42, 8, 1, true), new THREE.MeshLambertMaterial({ color: k < 0 ? '#e9eef2' : '#f0e6d2', side: THREE.DoubleSide }), bx - 0.5, 2.55, z); top.castShadow = true; }
    cyl(0.24, 0.17, 0.4, steel, bx, 0.2, 0); const bg = new THREE.SphereGeometry(0.075, 10, 8); for (let i = 0; i < 15; i++) { const a = i * 2.4, q = i < 9 ? 0.17 : 0.08; mesh(bg, yl, bx + Math.cos(a) * q, i < 9 ? 0.41 : 0.5, Math.sin(a) * q); } }

  { // 움직이지 않는 상자들은 재질마다 하나로 합쳐 빨리 그린다
    const by = new Map(); scene.updateMatrixWorld(true); scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh && !only.includes(o) && o.material.isMeshLambertMaterial) { const k = o.material.uuid + o.castShadow; by.set(k, (by.get(k) || []).concat(o)); } });
    for (const L of by.values()) { if (L.length < 2) continue; const g = mergeGeometries(L.map(o => o.geometry.clone().applyMatrix4(o.matrixWorld))); if (!g) continue; const m = mesh(g, L[0].material); m.castShadow = L[0].castShadow; L.forEach(o => { o.removeFromParent(); o.geometry.dispose(); }); }
  }

  // 담장 가운데의 이름판
  const sc = document.createElement('canvas'); sc.width = 1024; sc.height = 128; { const g = sc.getContext('2d'); g.fillStyle = '#16382c'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#dfe9e4'; g.font = '800 66px "Pretendard Variable","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('AR가족 게임', 512, 66); }
  const sb = new THREE.CanvasTexture(sc); sb.colorSpace = THREE.SRGBColorSpace; sb.anisotropy = 16; for (const k of [-1, 1]) mesh(new THREE.PlaneGeometry(5.6, 0.7), new THREE.MeshLambertMaterial({ map: sb }), 0, 1.62, k * (END - 0.1)).rotation.y = k > 0 ? Math.PI : 0;

  // ── 사람 ──
  const X = new V3(1, 0, 0), UP = new V3(0, 1, 0), FW = new V3(0, 0, 1), t1 = new V3(), t2 = new V3(), t3 = new V3(), q1 = new Q4(), q2 = new Q4(), q3 = new Q4(), q4 = new Q4();
  const FIST = new Q4().setFromAxisAngle(FW, -1.2);
  function racket(color) { // 손잡이가 0, 머리 쪽이 +y, 면이 ±z
    const g = new THREE.Group(), fr = new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.1 }), grip = lam('#23262b'), add = (geo, mat, y, sy = 1) => { const m = mesh(geo, mat, 0, y, 0, g); m.scale.y = sy; m.castShadow = true; return m; };
    add(new THREE.CylinderGeometry(0.016, 0.018, 0.19, 8), grip, 0.02); for (const k of [-1, 1]) { const m = add(new THREE.CylinderGeometry(0.009, 0.009, 0.17, 6), fr, 0.19); m.position.x = k * 0.032; m.rotation.z = -k * 0.36; }
    add(new THREE.TorusGeometry(0.125, 0.012, 6, 28), fr, 0.42, 1.28);
    const c = document.createElement('canvas'); c.width = c.height = 128; const s = c.getContext('2d'); s.strokeStyle = '#f4f6f2'; s.lineWidth = 2.4; for (let i = 0; i <= 128; i += 10) { s.beginPath(); s.moveTo(i, 0); s.lineTo(i, 128); s.moveTo(0, i); s.lineTo(128, i); s.stroke(); } const st = new THREE.CanvasTexture(c); st.anisotropy = 4;
    const face = mesh(new THREE.CircleGeometry(0.123, 24), new THREE.MeshBasicMaterial({ map: st, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.9 }), 0, 0.42, 0, g); face.scale.y = 1.28; face.renderOrder = 3; return g;
  }
  function person(src, i, color, sport) {
    const g = new THREE.Group(), b = {}; g.add(src); g.rotation.y = i ? Math.PI : 0; scene.add(g);
    src.traverse(o => {
      if (/^Bip01_/.test(o.name)) b[o.name.slice(6)] = o;
      if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; const m = o.material; m.metalness = 0; m.roughness = 0.8; if (/opacity/i.test(m.name)) { m.alphaTest = 0.4; m.transparent = false; m.side = THREE.DoubleSide; } if (sport) { // 청바지를 흰 운동 바지로: 다리 높이에 있는 푸른 회색만 밝게
        src.updateWorldMatrix(true, true); o.skeleton.update(); const P = o.geometry.attributes.position, h = new Float32Array(P.count), v = new V3(); for (let q = 0; q < P.count; q++) h[q] = o.getVertexPosition(q, v).applyMatrix4(o.matrixWorld).y; o.geometry.setAttribute('hy', new THREE.BufferAttribute(h, 1));
        m.onBeforeCompile = s => { s.vertexShader = 'attribute float hy;varying float vHy;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHy=hy;'); s.fragmentShader = 'varying float vHy;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n{vec3 c=diffuseColor.rgb;float hi=max(c.r,max(c.g,c.b)),lo=min(c.r,min(c.g,c.b)),k=smoothstep(.90,.86,vHy)*smoothstep(.09,.12,vHy)*(1.-smoothstep(.62,.75,(hi-lo)/(hi+.002)))*smoothstep(-.02,.0,c.b-c.r*.97);diffuseColor.rgb=mix(c,vec3(.50,.52,.55)+dot(c,vec3(.33))*1.1,k);}'); };
      } }
    });
    g.updateMatrixWorld(true); const inv = g.getWorldQuaternion(new Q4()).invert(), ref = {}, bind = {}; for (const k in b) bind[k] = b[k].quaternion.clone();
    const hold = (n, dir) => { const w = inv.clone().multiply(b[n].getWorldQuaternion(new Q4())), d = () => X.clone().applyQuaternion(w).normalize(); if (dir) w.premultiply(new Q4().setFromUnitVectors(d(), dir.clone().normalize())); ref[n] = { q: w, d: d() }; };
    for (const [s, e] of [['L', 1], ['R', -1]]) { const d = new V3(e * 0.75, -0.25, 0.7); hold(s + '_UpperArm', d); hold(s + '_Forearm', d); for (const n of ['Thigh', 'Calf', 'Foot']) hold(`${s}_${n}`); }
    const h = n => b[n].getWorldPosition(new V3()).y, rk = racket(color); scene.add(rk);
    return { g, b, i, ref, bind, rk, rq: new Q4(), hip0: b.Pelvis.position.clone(), L1: b.L_Thigh.getWorldPosition(new V3()).distanceTo(b.L_Calf.getWorldPosition(new V3())), L2: b.L_Calf.getWorldPosition(new V3()).distanceTo(b.L_Foot.getWorldPosition(new V3())), foot0: Math.min(h('L_Foot'), h('R_Foot')), ph: 0, yaw: 0, hy: 0, hp: 0 };
  }
  // 뼈를 몸 기준 방향으로. 늘 같은 기준 자세에서 돌려서 팔이 꼬이지 않는다
  const aim = (P, n, x, y, z) => { const o = P.b[n], r = P.ref[n]; t2.set(x, y, z).normalize(); q1.setFromUnitVectors(r.d, t2).multiply(r.q); P.g.getWorldQuaternion(q2); q1.premultiply(q2); o.parent.getWorldQuaternion(q2).invert(); o.quaternion.copy(q2.multiply(q1)); o.updateMatrixWorld(true); };
  const turn = (P, n, ax, a) => { const o = P.b[n]; q1.setFromAxisAngle(ax, a); P.g.getWorldQuaternion(q3); q1.premultiply(q3).multiply(q3.invert()); o.parent.getWorldQuaternion(q2); q4.copy(q2).invert().multiply(q1).multiply(q2); o.quaternion.premultiply(q4); o.updateMatrixWorld(true); };
  function move(P, a, s, dt, ball, Zp) {
    const { b, g } = P, J = a.pose, hs = a.hand === 16 ? 1 : -1, R = hs > 0 ? 'R' : 'L';
    for (const k in b) b[k].quaternion.copy(P.bind[k]); b.Pelvis.position.copy(P.hip0); g.position.set(-a.x, 0, -sgn(P.i) * Zp); g.updateMatrixWorld(true);
    // 다리: 무릎을 조금 굽힌 준비 자세, 움직일 때는 옆걸음
    const v = Math.abs(a.vx), dir = Math.sign(-a.vx * sgn(P.i)) || 1, run = clamp((v - 0.15) / 1.2, 0, 1); P.ph += dt * (3.5 + v * 2.6); const br = Math.sin(s * 2.6 + P.i) * 0.02;
    const roll = clamp(Math.atan2(-(J[23][0] + J[24][0]) / 2, Math.max(0.5, (J[23][1] + J[24][1]) / 2)), -0.4, 0.4); // 윗몸 기울기
    const yaw = clamp(-J[a.hand][0] * 0.62 + hs * 0.12, -1, 1); P.yaw += (yaw - P.yaw) * (1 - Math.exp(-dt * 16));
    const lift = [0, 1].map(k => foot ? clamp((J[28 - k][1] - J[27 + k][1] - 0.1) / 0.8, 0, 1) : 0), hit = a.hitAt && s >= a.hitS ? clamp(1 - (s - a.hitS) / 0.34, 0, 1) : 0; if (foot && hit) lift[a.foot === 28 ? 1 : 0] = Math.max(lift[a.foot === 28 ? 1 : 0], hit);
    if (foot) P.yaw = (lift[1] - lift[0]) * 0.5; turn(P, 'Pelvis', UP, P.yaw * 0.42); const lean = clamp(-P.yaw * 0.16, -0.16, 0.16), sink = Math.abs(P.yaw) * 0.16;
    for (const [S, e, o] of [['L', 1, 0], ['R', -1, Math.PI]]) { const c = Math.sin(P.ph * 2 + o), up = Math.max(0, Math.cos(P.ph * 2 + o)) * run, sd = e * 0.2 + c * 0.3 * run * dir; const u = lift[o ? 1 : 0], q = -(J[o ? 28 : 27][0] - J[o ? 24 : 23][0]); if (u > 0) { // 찬 다리는 내 다리를 따라 앞으로 올라간다
      const w = u * u * (3 - 2 * u), x = clamp(q, -1.4, 1.4) * 0.8 * w + sd * (1 - w), T = [x, -1 + w * 0.62, 0.5 + w * 0.55], C = [x, -1 + w * 0.75, -0.55 + w * 1.5];
        if (hit && (a.foot === 28) === !!o) { // 맞는 순간에는 발등이 공에 닿게 무릎을 접는다
          const hp = b[S + '_Thigh'].getWorldPosition(t1), r = new V3(-a.hitAt.x, clamp(a.hitAt.h, 0.25, 0.9) - BR * 0.5, a.hitAt.z).sub(hp).applyQuaternion(q3.copy(g.quaternion).invert()); r.z -= BR * 0.8; const d = clamp(r.length(), 0.2, (P.L1 + P.L2) * 0.985); r.normalize();
          const ca = clamp((P.L1 ** 2 + d * d - P.L2 ** 2) / (2 * P.L1 * d), -1, 1), pole = new V3(0, 0.3, 1).addScaledVector(r, -(r.y * 0.3 + r.z)).normalize(), th = r.clone().multiplyScalar(ca).addScaledVector(pole, Math.sqrt(1 - ca * ca)), cf = r.multiplyScalar(d).addScaledVector(th, -P.L1).normalize(), kk = clamp(hit * 1.6, 0, 1);
          T.forEach((v, n) => { T[n] += (th.getComponent(n) - v) * kk; }); C.forEach((v, n) => { C[n] += (cf.getComponent(n) - v) * kk; });
        }
        aim(P, S + '_Thigh', ...T); aim(P, S + '_Calf', ...C); aim(P, S + '_Foot', e * 0.15, -0.3 + w * 0.35, 1); continue; }
      aim(P, S + '_Thigh', sd + lean, -1, 0.5 + sink + br + up * 0.5); aim(P, S + '_Calf', sd * 0.35 + lean, -1, -0.55 - sink - up * 0.7); aim(P, S + '_Foot', e * 0.22, -0.42 - up * 0.5, 1); }
    const fy = Math.min(b.L_Foot.getWorldPosition(t1).y, b.R_Foot.getWorldPosition(t3).y); g.position.y = P.foot0 - fy; g.updateMatrixWorld(true);
    for (const n of ['Spine', 'Spine1', 'Spine2']) if (b[n]) { turn(P, n, UP, P.yaw * 0.3); turn(P, n, FW, roll / 3); } turn(P, 'Spine', X, 0.2 - Math.max(...lift) * 0.4);
    // 팔: 화면에서 본 방향은 그대로, 깊이는 팔 길이에서 모자란 만큼 앞으로
    const on = !foot && a.hitAt && s >= a.hitS ? clamp(1 - (s - a.hitS) / 0.32, 0, 1) : 0;
    for (const [S, j] of [['L', 0], ['R', 1]]) {
      const sh = J[11 + j], el = J[13 + j], w = J[15 + j], ax = el[0] - sh[0], ay = el[1] - sh[1], fx = w[0] - el[0], fy2 = w[1] - el[1];
      const D = [-ax, -ay, Math.sqrt(Math.max(0, 0.36 - ax * ax - ay * ay)) * 0.45 + 0.06, -fx, -fy2, Math.sqrt(Math.max(0, 0.3 - fx * fx - fy2 * fy2)) * 0.85 + 0.08];
      if (S === R && on > 0) { // 맞는 순간에는 팔이 공에 닿게
        b[S + '_UpperArm'].getWorldPosition(t1); t3.set(-a.hitAt.x, a.hitAt.h, a.hitAt.z).sub(t1).applyQuaternion(q3.copy(g.quaternion).invert()); t3.y -= 0.12; t3.z += 0.1; t3.normalize();
        const k = on * on * (3 - 2 * on); [t3.x, t3.y, t3.z].forEach((q, n) => { D[n] += (q * 0.6 - D[n]) * k; D[n + 3] += (q * 0.55 - D[n + 3]) * k; });
      }
      aim(P, S + '_UpperArm', D[0], D[1], D[2]); aim(P, S + '_Forearm', D[3], D[4], D[5]);
    }
    if (!foot) for (const k in b) if (k.startsWith(R + '_Finger') && !k.startsWith(R + '_Finger0')) b[k].quaternion.multiply(FIST);
    if (ball) { // 고개는 공을 본다
      b.Head.getWorldPosition(t1); t3.set(-ball.x, ball.h, ball.z).sub(t1).applyQuaternion(q3.copy(g.quaternion).invert()); const k = 1 - Math.exp(-dt * 9);
      P.hy += ((t3.z > 0.2 ? clamp(Math.atan2(t3.x, t3.z) - P.yaw, -0.8, 0.8) : 0) - P.hy) * k; P.hp += (clamp(-Math.atan2(t3.y, Math.hypot(t3.x, t3.z)), -0.5, 0.45) - P.hp) * k;
    }
    turn(P, 'Head', UP, P.hy); turn(P, 'Head', X, P.hp - 0.1); g.updateMatrixWorld(true);
    // 라켓: 자루는 팔뚝에서 조금 위로 꺾고, 면은 늘 그물 쪽
    const hand = b[R + '_Hand'].getWorldPosition(t1), fo = t2.copy(hand).sub(b[R + '_Forearm'].getWorldPosition(t3)).normalize(), f = new V3(0, 0, sgn(P.i)), y = fo.clone().addScaledVector(UP, 0.55 * (1 - on)).addScaledVector(f, 0.12).normalize(); hand.addScaledVector(fo, 0.055);
    const z = f.clone().addScaledVector(UP, 0.12); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 0.05) { z.set(hs * sgn(P.i), 0, 0); z.addScaledVector(y, -z.dot(y)); } z.normalize();
    M.makeBasis(t3.crossVectors(y, z), y, z); q1.setFromRotationMatrix(M); P.rq.slerp(q1, 1 - Math.exp(-dt * 30)); P.rk.quaternion.copy(P.rq); P.rk.position.copy(hand);
  }
  const kids = [person(men[0], 0, '#ffc928', true), person(men[1], 1, '#35c3ff')], rival = person(men[2], 1, '#e8412f');

  // ── 공 ──
  let foot = false, BR = 0.08;
  const bc = document.createElement('canvas'); bc.width = 128; bc.height = 64;
  { const g = bc.getContext('2d'); g.fillStyle = '#d6ea2c'; g.fillRect(0, 0, 128, 64); for (let i = 0; i < 1500; i++) { g.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,220,.25)' : 'rgba(90,110,0,.2)'; g.fillRect(Math.random() * 128, Math.random() * 64, 1.5, 1.5); } g.strokeStyle = '#f6f8ee'; g.lineWidth = 4; g.beginPath(); for (let x = 0; x <= 128; x += 2) g.lineTo(x, 32 + Math.sin(x / 128 * Math.PI * 4) * 17); g.stroke(); }
  const bt = new THREE.CanvasTexture(bc); bt.colorSpace = THREE.SRGBColorSpace; const bg = new THREE.SphereGeometry(0.08, 24, 16), ball = mesh(bg, new THREE.MeshStandardMaterial({ map: bt, roughness: 0.95, emissive: '#b9cc10', emissiveIntensity: 0.28 }));
  const jc = document.createElement('canvas'); jc.width = 256; jc.height = 128; // 족구공: 흰 바탕에 파랑과 노랑 조각
  { const g = jc.getContext('2d'); g.fillStyle = '#f4f5f6'; g.fillRect(0, 0, 256, 128); for (let r = 0; r < 4; r++) for (let i = 0; i < 4; i++) { const x = i * 64 + (r % 2) * 32 + 16, y = 16 + r * 32, sx = 1 / Math.max(0.45, Math.sin(y / 128 * Math.PI)); for (const ox of [-256, 0, 256]) { g.beginPath(); for (let q = 0; q < 5; q++) g.lineTo(x + ox + Math.cos(q * 1.2566 - 1.57) * 11 * sx, y + Math.sin(q * 1.2566 - 1.57) * 11); g.closePath(); g.fillStyle = (i + r) % 2 ? '#1c4fb8' : '#ffc21a'; g.fill(); } } }
  const jt = new THREE.CanvasTexture(jc); jt.colorSpace = THREE.SRGBColorSpace; const skins = [ball.material, new THREE.MeshStandardMaterial({ map: jt, roughness: 0.55, emissive: '#ffffff', emissiveMap: jt, emissiveIntensity: 0.18 })];
  const ghost = mesh(bg, new THREE.MeshBasicMaterial({ color: '#e6f85a', transparent: true, opacity: 0.4, depthTest: false, depthWrite: false })); ghost.renderOrder = 8; // 내 몸 뒤에 있어도 비쳐 보이게
  const disc = (c, o, r0 = 0) => { const m = mesh(r0 ? new THREE.RingGeometry(r0, 1, 40) : new THREE.CircleGeometry(1, 24), new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), 0, 0.014, 0); m.rotation.x = -Math.PI / 2; m.renderOrder = 1; return m; };
  const blob = disc('#0a1a18', 0.5), feet = [0, 1].map(() => { const m = disc('#0a1a18', 0.16); m.scale.set(0.27, 0.2, 1); return m; });
  const tail = Array.from({ length: 6 }, (_, i) => { const m = mesh(bg, new THREE.MeshBasicMaterial({ color: '#f1f8a8', transparent: true, opacity: 0.3 * (1 - i / 6), depthWrite: false })); m.renderOrder = 4; return m; });
  const mark = disc('#ffffff', 0.7, 0.8); // 공이 올 자리

  // ── 화면 ──
  const cams = [0, 1].map(() => new THREE.PerspectiveCamera(CAM.fov, 1, 0.2, 260)), camX = [0, 0]; let W = 0, H = 0, ratio = 1, last = 0, joy = 0, slow = 0, seen = 0, was = 0, old = 1, fixed = false;
  function place(i, a, aspect, dt) { // 선수를 따라 옆으로 조금 움직인다
    const c = cams[i], k = sgn(i), narrow = aspect < 1.25; camX[i] += (a.x * (narrow ? 0.8 : CAM.follow) - camX[i]) * (1 - Math.exp(-dt * 4));
    c.fov = CAM.fov + (narrow ? 3 : 0); c.aspect = aspect; const off = foot ? -k * (narrow ? 1.1 : 1.9) : 0; c.position.set(-camX[i] + off, CAM.h, -k * (Z + CAM.back)); c.lookAt(-camX[i] * 0.8, CAM.look, -k * 1.5); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  }
  return {
    renderer, scene, kids, rival, cams, get ratio() { return ratio; },
    reset(f = false) { foot = f; BR = f ? 0.16 : 0.08; ground.forEach((m, i) => { m.material.map = floors[i][f ? 1 : 0]; }); only.forEach(l => { l.visible = !f; }); ball.material = skins[f ? 1 : 0]; for (const b of [ball, ghost]) b.scale.setScalar(BR / 0.08); ghost.material.color.set(f ? '#ffffff' : '#e6f85a'); tail.forEach((t, i) => { t.scale.setScalar((0.85 - i * 0.065) * BR / 0.08); t.material.color.set(f ? '#ffffff' : '#f1f8a8'); }); camX[0] = camX[1] = 0; last = 0; slow = seen = was = 0; },
    resize(w, h) { W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false); },
    where(i, p) { const v = t1.set(-p.x, p.h, p.z).project(cams[i]); return [v.x, v.y, H / (2 * Math.tan(cams[i].fov * Math.PI / 360) * Math.max(0.5, p.z * sgn(i) + Z + CAM.back))]; }, // 칸 안의 -1~1 자리와 1미터의 크기
    render(m, s, ballAt, n, W1, H1, real) {
      if (W1 !== W || H1 !== H) this.resize(W1, H1); const dt = last ? clamp(real - last, 0, 0.1) : 0.03; last = real;
      // 느리면 조금 흐리게 해 본다. 그래도 빨라지지 않으면(몸 인식 때문에 느린 것) 원래대로 되돌리고 그만둔다
      if (!fixed) { seen += dt; slow++; if (seen > 3) { const ms = seen / slow; if (was && ms > was * 0.88) { ratio = old; fixed = true; this.resize(W, H); } else if (ms > 0.042 && W * ratio > 1300) { was = ms; old = ratio; ratio *= 0.8; this.resize(W, H); } else was = 0; seen = slow = 0; } }
      const ps = [kids[0], m.a[1].cpu ? rival : kids[1]]; for (const p of [kids[1], rival]) p.g.visible = p === ps[1]; for (const p of [...kids, rival]) p.rk.visible = !foot && p.g.visible;
      const b = ballAt(s); ps.forEach((p, i) => { move(p, m.a[i], s, dt, b, Z + 0.42); feet[i].position.set(-m.a[i].x, 0.012, p.g.position.z + sgn(i) * 0.05); });
      uT.value = s; joy += ((m.phase === 'point' ? 1 : 0) - joy) * (1 - Math.exp(-dt * 5)); uJoy.value = joy;
      const vis = !!b && m.phase !== 'ready', rally = vis && m.phase === 'rally'; ball.visible = blob.visible = vis;
      if (vis) { ball.position.set(-b.x, Math.max(BR, b.h), b.z); ball.rotation.set(s * (foot ? 14 : 9), s * 4, 0); ghost.position.copy(ball.position); const r = BR + 0.03 + b.h * 0.05; blob.position.set(-b.x, 0.014, b.z); blob.scale.set(r, r, 1); blob.material.opacity = clamp(0.6 - b.h * 0.13, 0.12, 0.6); }
      tail.forEach((t, i) => { const q = s - (i + 1) * 0.022; t.visible = rally && q > m.ball.t0; if (t.visible) { const p = ballAt(q); if (foot) { const f = m.ball.kind === 'strong'; t.material.color.set(f ? ['#fff0a8', '#ffc53a', '#ff9420', '#ff6a1a', '#f04a1e', '#c93a20'][i] : '#ffffff'); t.material.opacity = (f ? 0.75 : 0.28) * (1 - i / 6.5); } // 강슛은 불꽃 꼬리
        t.position.set(-p.x, Math.max(BR, p.h), p.z); } });
      const me = rally ? m.a[m.ball.to] : null;
      if (me) { const near = Math.abs(s - m.ball.t0 - m.ball.D) < m.win; mark.position.set(-m.ball.x1, 0.016, m.ball.z1); mark.scale.setScalar(0.34); mark.material.color.set(near ? '#ffffff' : '#ffb02e'); mark.material.opacity = near ? 0.95 : 0.6; }
      renderer.shadowMap.needsUpdate = true; const w = Math.round(W * ratio), h = Math.round(H * ratio);
      for (let i = 0; i < n; i++) {
        const x = Math.round(i * w / n), cw = Math.round((i + 1) * w / n) - x; place(i, m.a[i], cw / h, dt); ghost.visible = vis && b.z * sgn(i) < 0; mark.visible = !!me && m.ball.to === i;
        renderer.setViewport(x, 0, cw, h); renderer.setScissor(x, 0, cw, h); renderer.clear(); renderer.render(scene, cams[i]);
      }
    },
  };
}
