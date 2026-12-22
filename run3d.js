// 달리기의 입체 화면: 달리는 사람의 눈으로 보는 숲길. 땅·나무껍질·바위·통나무는 모두 실제 사진을 찍어 만든 재료(Poly Haven, CC0)
// 긴 쪽 3840점(4K)까지 그리고, 느리면 스스로 낮춘다
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { LANE } from './run.js?v=138';
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), DIR = 'run/', VER = '?v=1';
const SEE = 150, LOOP = 176, GROUND = 8; // 보이는 거리, 숲이 되풀이되는 길이, 땅 무늬가 맞물리는 길이(미터)

export async function makeTrail(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.setScissorTest(true); renderer.autoClear = false;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), HAZE = new THREE.Color('#b9c9b2'); scene.fog = new THREE.Fog(HAZE, 30, SEE);
  const ANISO = renderer.capabilities.getMaxAnisotropy(), TL = new THREE.TextureLoader(), GL = new GLTFLoader();
  const tex = (name, color) => TL.loadAsync(DIR + name + '.webp' + VER).then(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; if (color) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const pbr = async (name, rx, ry, extra = {}) => { const [map, normalMap, arm] = await Promise.all([tex(name + '_diff', true), tex(name + '_nor'), tex(name + '_arm')]); for (const t of [map, normalMap, arm]) t.repeat.set(rx, ry); return new THREE.MeshStandardMaterial({ map, normalMap, aoMap: arm, roughnessMap: arm, roughness: 1, metalness: 0, ...extra }); };
  const model = name => GL.loadAsync(DIR + name + '.gltf' + VER).then(g => { g.scene.updateMatrixWorld(true); const out = []; g.scene.traverse(o => { if (!o.isMesh) return; const geo = o.geometry.clone(); geo.applyMatrix4(o.matrixWorld); for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap', 'metalnessMap']) if (o.material[k]) o.material[k].anisotropy = ANISO; out.push({ geo, mat: o.material }); }); return out; });
  const old = (name, dir) => new Promise(r => TL.load(`${dir}/${name}.webp?v=1`, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; r(t); }, undefined, () => r(null)));

  // 길이 멀리서 살짝 굽고 오르내리는 것처럼 보이게: 눈에서 먼 것일수록 옆과 아래로 민다(그림자와 부딪힘 계산은 곧은 길 그대로)
  const uB = { value: new THREE.Vector2() };
  const bend = mat => { mat.onBeforeCompile = sh => { sh.uniforms.uB = uB; sh.vertexShader = 'uniform vec2 uB;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nmvPosition.xy+=uB*mvPosition.z*mvPosition.z;gl_Position=projectionMatrix*mvPosition;'); }; mat.customProgramCacheKey = () => 'bend'; return mat; };

  const [skyT, pathM, floorM, barkM, logP, rockA, rockB, stumpP, barrelP, fernP, mossP, treesT, firsT] = await Promise.all([
    TL.loadAsync(DIR + 'sky.webp' + VER), pbr('rocky_trail_02', 1.4, 100), pbr('forest_leaves_02', 30, 100), pbr('pine_bark', 2, 7),
    model('dead_tree_trunk'), model('rock_07'), model('rock_09'), model('tree_stump_01'), model('wine_barrel_01'), model('fern_02'), model('rock_moss_set_01'), old('trees', 'luge'), old('firs', 'glide'),
  ]);

  // ── 하늘과 빛 ── 진짜 하늘 사진으로 하늘과 둘레 빛을 만든다
  skyT.colorSpace = THREE.SRGBColorSpace; skyT.mapping = THREE.EquirectangularReflectionMapping; const lit = document.createElement('canvas'); lit.width = 1024; lit.height = 512; { const g = lit.getContext('2d'); g.drawImage(skyT.image, 0, 0, 1024, 512); g.fillStyle = 'rgba(30,36,22,.85)'; g.fillRect(0, 262, 1024, 250); } const litT = new THREE.CanvasTexture(lit); litT.colorSpace = THREE.SRGBColorSpace; litT.mapping = THREE.EquirectangularReflectionMapping; // 둘레 빛의 아래쪽은 하늘이 아니라 어두운 숲 바닥
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(litT); pm.dispose(); litT.dispose(); scene.environment = env.texture; scene.environmentIntensity = 0.75;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(900, 48, 24), new THREE.MeshBasicMaterial({ map: skyT, side: THREE.BackSide, fog: false, depthWrite: false })); dome.material.map.mapping = THREE.UVMapping; dome.renderOrder = -9; dome.frustumCulled = false; dome.rotation.y = 2.2; scene.add(dome);
  const SUN = new THREE.Vector3(-0.42, 0.74, -0.52).normalize(), sun = new THREE.DirectionalLight('#fff0d2', 3.4); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 40, bottom: -14, near: 1, far: 220 }); sun.shadow.camera.updateProjectionMatrix(); scene.add(sun, sun.target, new THREE.HemisphereLight('#cfe2ff', '#4b4a2c', 0.55));

  // ── 땅 ── 넓은 숲 바닥 위에 가장자리가 흐트러진 흙길 한 줄
  const ground = new THREE.Group(); scene.add(ground); const GL_LEN = 400;
  const plane = (w, mat, y, sx) => { const g = new THREE.PlaneGeometry(w, GL_LEN, sx, 100); g.rotateX(-Math.PI / 2); const q = new THREE.Mesh(g, bend(mat)); q.position.set(0, y, -GL_LEN / 2 + 24); q.receiveShadow = true; q.frustumCulled = false; ground.add(q); return q; };
  floorM.envMapIntensity = 0.5; plane(120, floorM, 0, 8);
  const edge = document.createElement('canvas'); edge.width = 256; edge.height = 512; { const c = edge.getContext('2d'), d = c.createImageData(256, 512); let s = 9; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, wob = Array.from({ length: 512 }, (_, y) => [0, 1].map(k => 0.5 * Math.sin(y / 512 * Math.PI * 2 * (3 + k * 2) + k * 2) + 0.35 * Math.sin(y / 512 * Math.PI * 2 * (11 + k * 6) + k)));
    for (let y = 0; y < 512; y++) for (let x = 0; x < 256; x++) { const e = x < 128 ? x + wob[y][0] * 9 : 255 - x + wob[y][1] * 9, a = clamp((e - 12) / 30 + (R() - 0.5) * 0.5, 0, 1); d.data.set([255, 255, 255, a * 255 | 0], (y * 256 + x) * 4); } c.putImageData(d, 0, 0); }
  const edgeT = new THREE.CanvasTexture(edge); edgeT.wrapT = THREE.RepeatWrapping; edgeT.repeat.set(1, GL_LEN / GROUND);
  { const c = edge.getContext('2d').getImageData(0, 0, 256, 512), g2 = document.createElement('canvas'); g2.width = 256; g2.height = 512; const k = g2.getContext('2d'), d = k.createImageData(256, 512); for (let i = 0; i < 256 * 512; i++) { const v = c.data[i * 4 + 3]; d.data.set([v, v, v, 255], i * 4); } k.putImageData(d, 0, 0); edgeT.image = g2; }
  Object.assign(pathM, { alphaMap: edgeT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, envMapIntensity: 0.6 }); plane(LANE * 3 + 1.5, pathM, 0.012, 4).renderOrder = 1;

  // ── 숲 ── LOOP 미터짜리 숲을 두 벌 이어 놓고, 지나간 것을 앞으로 옮겨 끝없이 잇는다
  const strips = [new THREE.Group(), new THREE.Group()]; scene.add(...strips); let seed = 20261222; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rnd = (a, b) => a + R() * (b - a), M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
  const put = (geo, mat, list, { shadow = false, depth = null } = {}) => { // list: [x, y, z, 돌기, 크기, 높이 배율]
    let first = null; for (const st of strips) { const im = new THREE.InstancedMesh(geo, mat, list.length); if (first) im.instanceMatrix = first.instanceMatrix; else { list.forEach(([x, y, z, ry, sc, sy = 1, rx = 0], i) => { im.setMatrixAt(i, M4.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, 0)), S.set(sc, sc * sy, sc))); }); first = im; } im.frustumCulled = false; im.castShadow = shadow; im.receiveShadow = !mat.alphaTest; if (depth) im.customDepthMaterial = depth; st.add(im); }
  };
  const base = p => { p.geo.computeBoundingBox(); const b = p.geo.boundingBox; p.geo.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2); p.geo.computeBoundingBox(); p.size = p.geo.boundingBox.getSize(new THREE.Vector3()); bend(p.mat); return p; }; // 바닥 가운데를 0으로
  const whole = parts => { const box = new THREE.Box3(); for (const p of parts) { p.geo.computeBoundingBox(); box.union(p.geo.boundingBox); } const c = box.getCenter(new THREE.Vector3()); for (const p of parts) { p.geo.translate(-c.x, -box.min.y, -c.z); bend(p.mat); } return { parts, size: box.getSize(new THREE.Vector3()) }; };
  const side = () => (R() < 0.5 ? -1 : 1);
  // 굵은 나무 줄기: 길 가까이에 진짜 원기둥으로 세운다
  bend(barkM); barkM.envMapIntensity = 0.5; const TH = 12, trunkG = new THREE.CylinderGeometry(0.3, 0.5, TH, 18, 1, true), trunks = []; trunkG.translate(0, TH / 2, 0);
  for (let z = 0; z < LOOP; z += 4.4) for (const sd of [-1, 1]) { if (R() < 0.22) continue; trunks.push([sd * rnd(LANE * 1.5 + 2.1, 7.5), -0.3, -z - rnd(0, 4), rnd(0, 6), rnd(0.7, 1.45), rnd(0.8, 1.1), rnd(-0.03, 0.03)]); }
  for (let i = 0; i < 150; i++) trunks.push([side() * rnd(8, 52), -0.3, -rnd(0, LOOP), rnd(0, 6), rnd(0.7, 1.7), 1, rnd(-0.04, 0.04)]);
  put(trunkG, barkM, trunks, { shadow: true });
  // 잎: 사진으로 찍은 나무 그림. 길이 곧아서 늘 눈을 향한다. 줄기마다 위에 잎 덩이를 얹고, 먼 곳에는 나무를 통째로 세운다
  const leafy = (T, n, c, v0, list, tint) => { const g = new THREE.PlaneGeometry(1, 1); g.translate(0, 0.5, 0); const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (c + uv.getX(i)) / n, v0 + uv.getY(i) * (1 - v0));
    put(g, bend(new THREE.MeshBasicMaterial({ map: T, alphaTest: 0.42, side: THREE.DoubleSide, color: tint })), list, { shadow: true, depth: new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: T, alphaTest: 0.42 }) }); };
  const CELLS = []; if (treesT) for (let c = 0; c < 4; c++) CELLS.push([treesT, c, 0.1]); if (firsT) for (const c of [2, 3]) CELLS.push([firsT, c, 0.1]);
  CELLS.forEach(([T, c, v0], k) => { const list = []; trunks.forEach((t, i) => { if (i % CELLS.length !== k) return; const top = TH * t[4] * t[5], w = rnd(7.5, 10.5), sy = rnd(1.6, 1.9); list.push([t[0] + rnd(-0.3, 0.3), top - w * sy * 0.36, t[2] + 0.05, 0, w, sy]); }); leafy(T, 4, c, v0, list, '#b9c6a8'); });
  for (const [T, far] of [[firsT, 0], [treesT, 1]]) { if (!T) continue; for (let c = 0; c < 4; c++) { const list = []; for (let i = 0; i < 26; i++) { const h = far ? rnd(9, 14) : rnd(14, 22); list.push([side() * rnd(far ? 9 : 11, 58), -0.2, -rnd(0, LOOP), 0, h * 0.5, 2]); } leafy(T, 4, c, 0, list, far ? '#b4c0a4' : '#a9b79a'); } }
  // 길가의 고사리·이끼 낀 돌·그루터기
  const ferns = fernP.map(base), moss = mossP.map(base), stump = base(stumpP[0]);
  for (const f of ferns) { f.mat.side = THREE.DoubleSide; f.mat.alphaTest ||= 0.5; f.mat.transparent = false; const k = 1 / Math.max(f.size.x, f.size.z), list = []; for (let i = 0; i < 46; i++) list.push([side() * rnd(LANE * 1.5 + 0.7, i < 34 ? 6 : 13), -0.02, -rnd(0, LOOP), rnd(0, 6), k * rnd(0.9, 1.7), rnd(0.8, 1.2)]); put(f.geo, f.mat, list); }
  for (const p of moss) { const k = 1 / Math.max(p.size.x, p.size.z), list = []; for (let i = 0; i < 4; i++) list.push([side() * rnd(LANE * 1.5 + 0.9, 9), -0.05, -rnd(0, LOOP), rnd(0, 6), k * rnd(0.5, 1.5), 1]); put(p.geo, p.mat, list); }
  { const k = 1 / Math.max(stump.size.x, stump.size.z), list = []; for (let i = 0; i < 3; i++) list.push([side() * rnd(LANE * 1.5 + 1.6, 10), -0.05, -rnd(0, LOOP), rnd(0, 6), k * rnd(1.1, 1.8), 1]); put(stump.geo, stump.mat, list); }

  // ── 장애물 ── 판마다 자리가 달라서, 몇 벌 만들어 두고 눈앞에 오는 것에 돌려 쓴다
  const mesh = (p, shadow = true) => { const q = new THREE.Mesh(p.geo, p.mat); q.castShadow = shadow; q.receiveShadow = true; q.frustumCulled = false; return q; };
  const tapeM = bend(new THREE.MeshStandardMaterial({ color: '#ff6a00', emissive: '#ff5a00', emissiveIntensity: 0.9, roughness: 0.6 })), tape = (r, x) => { const q = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 8, 28), tapeM); q.rotation.y = Math.PI / 2; q.position.x = x; q.frustumCulled = false; return q; };
  const sign = (kind, color) => { const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'); g.translate(256, 256); g.beginPath(); g.arc(0, 0, 236, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = 26; g.strokeStyle = '#fff'; g.stroke(); if (kind === 'down') g.rotate(Math.PI);
    g.beginPath(); g.moveTo(0, -150); g.lineTo(136, -6); g.lineTo(50, -6); g.lineTo(50, 142); g.lineTo(-50, 142); g.lineTo(-50, -6); g.lineTo(-136, -6); g.closePath(); g.fillStyle = '#fff'; g.fill(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; return bend(new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, toneMapped: false, depthWrite: false })); };
  const stripe = document.createElement('canvas'); stripe.width = 64; stripe.height = 256; { const g = stripe.getContext('2d'); for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? '#ffffff' : '#ff5a00'; g.fillRect(0, i * 64, 64, 64); } } const stripeT = new THREE.CanvasTexture(stripe); stripeT.colorSpace = THREE.SRGBColorSpace;
  const postM = bend(new THREE.MeshStandardMaterial({ map: stripeT, emissiveMap: stripeT, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.7 })), post = (x, h) => { const q = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, h, 12), postM); q.position.set(x, h / 2, 0); q.castShadow = true; q.frustumCulled = false; return q; }; // 멀리서도 보이는 줄무늬 말뚝
  const signG = new THREE.PlaneGeometry(1.5, 1.5), upM = sign('up', '#22c55e'), downM = sign('down', '#0a84ff'), board = m => { const q = new THREE.Mesh(signG, m); q.frustumCulled = false; q.renderOrder = 5; return q; };
  for (const p of logP) p.mat.color.setScalar(1.6); for (const p of [...rockA, ...rockB]) p.mat.color.setScalar(1.5); const log = whole(logP), ra = whole(rockA), rb = whole(rockB), barrel = whole(barrelP); barkM.side = THREE.FrontSide;
  const fitTo = (o, grp, want, axis) => { grp.scale.setScalar(want / o.size[axis]); return grp; }, group = (o, shadow) => { const g = new THREE.Group(); for (const p of o.parts) g.add(mesh(p, shadow)); return g; };
  const pools = { jump: [], duck: [], rockA: [], rockB: [], barrel: [] }, obst = new THREE.Group(); scene.add(obst);
  const logLong = log.size.x >= log.size.z ? 'x' : 'z', beamG = new THREE.CylinderGeometry(0.27, 0.33, LANE * 3 + 3.4, 20, 1, false), capM = bend(new THREE.MeshStandardMaterial({ color: '#c9a878', roughness: 0.9 })); beamG.rotateZ(Math.PI / 2);
  const beamM = barkM.clone(); for (const k of ['map', 'normalMap', 'aoMap', 'roughnessMap']) { beamM[k] = barkM[k].clone(); beamM[k].repeat.set(1.5, 4); beamM[k].needsUpdate = true; } bend(beamM);
  for (let i = 0; i < 5; i++) { // 통나무(뛰어넘기)
    const g = new THREE.Group(), body = fitTo(log, group(log), LANE * 3 + 1.6, logLong); if (logLong === 'z') body.rotation.y = Math.PI / 2; const thick = log.size.y * body.scale.x, lift = Math.max(0, 0.5 - thick); body.position.y = lift * 0.5; body.scale.y *= Math.max(1, 0.5 / thick); body.scale[logLong === 'z' ? 'x' : 'z'] *= Math.max(1, 0.5 / thick);
    const b = board(upM); b.position.y = 2.75; g.add(body, b); for (const sd of [-1, 1]) g.add(post(sd * (LANE * 1.5 + 0.45), 1.15)); g.userData.sign = b; g.visible = false; obst.add(g); pools.jump.push(g);
  }
  for (let i = 0; i < 5; i++) { // 걸친 나무(숙이기): 양쪽 바위 위에 큰 줄기가 얹혀 있다
    const g = new THREE.Group(), beam = new THREE.Mesh(beamG, [beamM, capM, capM]); beam.position.y = 1.58; beam.rotation.z = 0.03; beam.castShadow = beam.receiveShadow = true; beam.frustumCulled = false; g.add(beam);
    for (const sd of [-1, 1]) { const o = sd < 0 ? ra : rb, r = group(o), X = sd * (LANE * 1.5 + 1.05); r.scale.setScalar(Math.min(0.8 / o.size.y, 1.3 / Math.max(o.size.x, o.size.z))); r.position.set(X + sd * 0.55, -0.05, 0.2); r.rotation.y = i * 2 + sd; const p = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.26, 1.9, 16), beamM); p.position.set(X, 0.95, 0); p.castShadow = p.receiveShadow = true; p.frustumCulled = false; g.add(r, p, post(sd * (LANE * 1.5 + 0.45), 1.25)); const t = tape(0.345, sd * LANE * 0.5); t.position.y = 1.58; g.add(t); }
    const b = board(downM); b.position.y = 2.95; g.add(b); g.userData.sign = b; g.visible = false; obst.add(g); pools.duck.push(g);
  }
  for (let i = 0; i < 8; i++) for (const [k, o] of [['rockA', ra], ['rockB', rb]]) { const g = new THREE.Group(), r = group(o); r.scale.setScalar(Math.min(1.75 / o.size.y, (LANE * 0.98) / Math.min(o.size.x, o.size.z))); g.add(r); g.userData.turn = Math.max(o.size.x, o.size.z) === o.size.x ? Math.PI / 2 : 0; g.visible = false; obst.add(g); pools[k].push(g); }
  for (let i = 0; i < 8; i++) { const g = new THREE.Group(), k = 0.98 / barrel.size.y; for (const [x, y, z, rz] of [[-0.36, 0, 0.1, 0], [0.36, 0, -0.08, 0], [0, 0.98, 0, 0]]) { const b = group(barrel); b.scale.setScalar(k); b.position.set(x, y, z); b.rotation.y = x * 7 + i; g.add(b); } g.visible = false; obst.add(g); pools.barrel.push(g); }
  // 별: 멀리서도 보이게 크고 빛나게
  const starS = new THREE.Shape(); for (let i = 0; i < 10; i++) { const an = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 0.14 : 0.31; starS[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); } starS.closePath();
  const starG = new THREE.ExtrudeGeometry(starS, { depth: 0.09, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2 }); starG.translate(0, 0, -0.045);
  const NSTAR = 56, stars = new THREE.InstancedMesh(starG, bend(new THREE.MeshStandardMaterial({ color: '#ffd21f', emissive: '#ffaa00', emissiveIntensity: 1.3, metalness: 0.45, roughness: 0.25, fog: false })), NSTAR); stars.frustumCulled = false; scene.add(stars);
  // 도착 문
  const gate = new THREE.Group(); { const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { g.fillStyle = (x + y) % 2 ? '#111' : '#fff'; g.fillRect(x * 64, y * 64, 64, 64); } g.fillStyle = '#ff3b30'; g.fillRect(232, 48, 560, 160); g.fillStyle = '#fff'; g.font = '800 120px "Pretendard Variable","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('도착', 512, 134);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = ANISO; const ban = new THREE.Mesh(new THREE.PlaneGeometry(LANE * 3 + 2.6, 1.7), bend(new THREE.MeshBasicMaterial({ map: t, toneMapped: false, side: THREE.DoubleSide }))); ban.position.y = 4.2; ban.frustumCulled = false; gate.add(ban);
    for (const sd of [-1, 1]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 5.2, 14), beamM); p.position.set(sd * (LANE * 1.5 + 1.2), 2.6, 0); p.castShadow = true; p.frustumCulled = false; gate.add(p); } } scene.add(gate);

  const cams = [0, 1].map(() => new THREE.PerspectiveCamera(70, 1, 0.12, 2000)), look = [{}, {}]; cams.forEach(c => { c.rotation.order = 'YXZ'; });
  let world = null, W = 0, H = 0, ratio = 1, last = 0, slow = 0, seen = 0, was = 0, old0 = 1, fixed = false;
  function reset(m) { world = m; look[0] = {}; look[1] = {}; gate.position.set(0, 0, -m.track.LEN); }
  const hash = n => { const q = Math.sin(n * 12.9898) * 43758.5453; return q - Math.floor(q); };
  function stage(m, a, real) { // 이 사람 눈앞의 숲·장애물·별을 놓는다
    const T = m.track, n = Math.floor(a.s / LOOP); strips[0].position.z = -n * LOOP; strips[1].position.z = -(n + 1) * LOOP; ground.position.z = -Math.floor(a.s / GROUND) * GROUND;
    const used = { jump: 0, duck: 0, rockA: 0, rockB: 0, barrel: 0 }; for (const k in pools) for (const g of pools[k]) g.visible = false;
    for (let j = Math.max(0, a.next - 2); j < T.obs.length; j++) { const o = T.obs[j]; if (o.s > a.s + SEE) break; if (o.s < a.s - 8) continue;
      if (o.kind === 'side') { o.block.forEach((b, k) => { if (!b) return; const kind = ['rockA', 'rockB', 'barrel', 'rockA'][(o.look + k) % 4], g = pools[kind][used[kind]++]; if (!g) return; g.visible = true; g.position.set((k - 1) * LANE, kind === 'barrel' ? 0 : -0.12, -o.s); g.rotation.y = kind === 'barrel' ? hash(o.s + k) * 6 : (g.userData.turn || 0) + (hash(o.s + k) < 0.5 ? Math.PI : 0); }); continue; }
      const g = pools[o.kind][used[o.kind]++]; if (!g) continue; g.visible = true; g.position.set(0, 0, -o.s); g.rotation.y = o.kind === 'jump' && o.look % 2 ? Math.PI : 0; const b = g.userData.sign, near = o.s - a.s; b.rotation.y = -g.rotation.y; b.position.y = (o.kind === 'jump' ? 2.75 : 2.95) + Math.sin(real * 5 + o.s) * 0.12; b.visible = near > 17; b.scale.setScalar(clamp(0.9 + near / 45, 0.9, 2.4));
    }
    let k = 0; for (let j = 0; j < T.coins.length && k < NSTAR; j++) { const c = T.coins[j]; if (c.s < a.s - 3) continue; if (c.s > a.s + SEE * 0.8) break; if (a.took.has(j)) continue; stars.setMatrixAt(k++, M4.compose(V.set(c.lane * LANE, c.y + Math.sin(real * 3 + c.s) * 0.06, -c.s), Q.setFromEuler(E.set(0, real * 2.6 + c.s * 0.4, 0)), S.set(1, 1, 1))); }
    stars.count = k; stars.instanceMatrix.needsUpdate = true;
  }
  function eye(i, a, s, aspect, dt, real) {
    const c = cams[i], L = look[i]; if (L.y == null) { L.y = 1.5; L.roll = 0; L.bob = 0; L.f = 70; L.p = 0; }
    L.bob += dt * (a.done ? 0 : 5.5 + a.pace * 7.5); const amp = a.air || a.done ? 0 : 0.022 + a.pace * 0.045, eyeY = 1.5 - a.tuck * 0.72 + a.y * 0.92 + Math.abs(Math.sin(L.bob)) * amp;
    L.y += (eyeY - L.y) * (1 - Math.exp(-dt * 22)); L.roll += (-a.steer * 0.05 - L.roll) * (1 - Math.exp(-dt * 8)); L.f += (clamp(66 + (a.v / (world.base || 9)) * 9, 66, 80) - L.f) * (1 - Math.exp(-dt * 3)); L.p += ((a.air ? -0.1 : a.tuck > 0.3 ? 0.03 : -0.045) - L.p) * (1 - Math.exp(-dt * 6));
    const sh = a.shake * 0.06; c.fov = aspect < 1 ? L.f + 14 : L.f; c.aspect = aspect; c.position.set(a.d + Math.sin(L.bob * 0.5) * amp * 0.6 + Math.sin(real * 47) * sh, L.y + Math.sin(real * 61) * sh, -a.s); c.rotation.set(L.p + Math.sin(real * 53) * sh * 0.3, 0, L.roll); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
    uB.value.set(0.00026 * Math.sin(a.s / 71) + 0.00013 * Math.sin(a.s / 29 + 1), -0.00016 + 0.00015 * Math.sin(a.s / 47 + 2));
    dome.position.copy(c.position); sun.target.position.set(0, 0, -a.s - 22); sun.position.copy(sun.target.position).addScaledVector(SUN, 110); sun.target.updateMatrixWorld();
  }
  return {
    renderer, scene, cams, reset, get ratio() { return ratio; }, dark: false, free: null, hands: () => null,
    resize(w, h) { W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false); },
    render(m, s, W1, H1, real) {
      if (m !== world) reset(m); if (W1 !== W || H1 !== H) this.resize(W1, H1); const dt = last ? clamp(real - last, 0, 0.1) : 0.03; last = real;
      if (!fixed) { seen += dt; slow++; if (seen > 3) { const ms = seen / slow; if (was && ms > was * 0.88) { ratio = old0; fixed = true; this.resize(W, H); } else if (ms > 0.036 && W * ratio > 1300) { was = ms; old0 = ratio; ratio *= 0.8; this.resize(W, H); } else { if (ms > 0.036 && renderer.shadowMap.enabled && W * ratio <= 1300) { sun.castShadow = false; } was = 0; } seen = slow = 0; } } // 그래도 느리면 그림자를 끈다
      const w = Math.round(W * ratio), h = Math.round(H * ratio);
      for (let i = 0; i < m.n; i++) { const x = Math.round(i * w / m.n), cw = Math.round((i + 1) * w / m.n) - x, a = m.a[i]; eye(i, a, s, cw / h, dt, real); stage(m, a, real); const c = this.free || cams[i]; renderer.setViewport(x, 0, cw, h); renderer.setScissor(x, 0, cw, h); renderer.clear(); renderer.render(scene, c); }
    },
  };
}
