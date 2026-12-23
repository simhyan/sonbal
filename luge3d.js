// 썰매차의 입체 화면: 숲속 내리막길과 차, 사람. 규칙은 luge.js에 있고 여기서는 그 상태를 보고 그리기만 한다
// 차 안에서는 앞이 +z, 오른쪽이 -x
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeProps, makeHeaven, makeWeather, vec, tint as hue, cap, bloom, HASH, loadDetail, grain } from './mapkit.js?v=130';

const V3 = THREE.Vector3, Q4 = THREE.Quaternion, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const X = new V3(1, 0, 0), UP = new V3(0, 1, 0), FW = new V3(0, 0, 1), t1 = new V3(), t2 = new V3(), q1 = new Q4(), q2 = new Q4(), q3 = new Q4(), q4 = new Q4();
const CH = 50, SEE = 260;

export async function makeRide(canvas, { HW, board = false, K = null }) {
  const forest = { photo: 'forest',
    haze: '#949397', fog: [19, 177], exposure: 1.03,
    hemi: ['#d6e7f0', '#77805a', 1.84], sun: ['#ffe1aa', 1.28, [4.84, 6.11, -4.03]],
    sky: { low: '#f7e5c8', mid: '#a6c6cd', high: '#497690', cloudDark: '#96a9aa', cloudLight: '#fff4dc', glow: '#ffe5b1', cover: .52 }
  }, skyRide = { photo: 'sky',
    haze: '#cbd4dc', fog: [38, 190], exposure: .96,
    hemi: ['#d8ecff', '#89987c', 1.7], sun: ['#fff3df', 3.08, [-5.84, 7.0, -4.67]],
    sky: { low: '#deedff', mid: '#84b7df', high: '#315e99', cloudDark: '#95aec8', cloudLight: '#ffffff', glow: '#fff4d9', cover: .35, scale: 1.15 }
  }, coast = { photo: 'sea',
    haze: '#b6b9c5', fog: [45, 258], exposure: .99,
    hemi: ['#d3f2ff', '#99b6af', 1.68], sun: ['#fff0cf', 3.05, [6.2, 7.94, -3.54]],
    sky: { low: '#d4f0ee', mid: '#67bcd6', high: '#2368a1', cloudDark: '#91b1c1', cloudLight: '#fffcf5', glow: '#ffefc8', cover: .21, scale: 2.4 }
  };
  // board: 스케이트보드. 길과 숲은 같이 쓰고 찻길·난간·바위·사람·보는 눈이 다르다
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.setScissorTest(true); renderer.autoClear = false;
  const scene = new THREE.Scene(), TL = new THREE.TextureLoader(), GL = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), rep = t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  const tex = async (n, color = true) => { const t = await TL.loadAsync(n); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  const WHO = ['Male_Child_01', 'Female_Child_01', 'Male_Adult_13', 'Female_Adult_01', 'Male_Child_02', 'Sports_Male_04'];
  const [groundN, trees, bush, grass, dirt, ...men] = await Promise.all([tex('court/ground_n.webp', false), tex('luge/trees.webp?v=2'), tex('luge/bush.webp?v=2'), tex('luge/grass.webp?v=2'), tex('luge/dirt.webp?v=2'), ...WHO.map(n => GL.loadAsync(`court/${n}.low.glb`).then(g => g.scene))]);
  await loadDetail(['asphalt', 'slab']); [groundN, grass, dirt].forEach(rep); const rock = board ? rep(await tex('glide/rock.webp?v=2')) : null;

  // ── 빛과 하늘 ──
  const hemi = new THREE.HemisphereLight(), sun = new THREE.DirectionalLight(), SUN = new V3(); scene.add(hemi);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.00038; sun.shadow.normalBias = 0.022; sun.shadow.radius = 2; Object.assign(sun.shadow.camera, { left: -6.5, right: 6.5, top: 6.5, bottom: -6.5, near: 1, far: 40 }); scene.add(sun, sun.target);
  const mesh = (geo, mat, x = 0, y = 0, z = 0, o = scene) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); o.add(m); return m; };
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, rr = (a, b) => a + (b - a) * R();
  const far = new THREE.Group(); scene.add(far);
  const fogRange = { value: new THREE.Vector2() }, haze = { value: new THREE.Color() };
  let activeLight, heaven;
  function illuminate(light) {
    if (activeLight === light) return;
    heaven?.dispose();
    heaven = makeHeaven(renderer, scene, far, light);
    activeLight = light;
    heaven.dome.position.y = 8;
    SUN.copy(heaven.sun).multiplyScalar(18);
    sun.color.set(light.sun[0]); sun.intensity = light.sun[1];
    hemi.color.set(light.hemi[0]); hemi.groundColor.set(light.hemi[1]); hemi.intensity = light.hemi[2];
    scene.fog = new THREE.Fog(light.haze, light.fog[0], Math.min(SEE, light.fog[1]));
    renderer.setClearColor(light.haze, 1);
    fogRange.value.set(scene.fog.near, scene.fog.far); haze.value.copy(scene.fog.color).convertLinearToSRGB();
  }
  const ridge = (y0, amp, c0, c1, sd) => cv(2048, 256, (g, w, h) => { // 먼 산줄기: 숲으로 덮인 산이 겹겹이
    seed = sd; const a = Array.from({ length: 5 }, () => [1 + (R() * 7 | 0), R() * 7, R()]), top = x => y0 * h + a.reduce((s, [f, p, k], i) => s + Math.sin(x / w * Math.PI * 2 * f + p) * amp * h * k / (1 + i * 0.5), 0) + R() * 2.4;
    const q = g.createLinearGradient(0, y0 * h - amp * h, 0, h); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 2) g.lineTo(x, top(x)); g.lineTo(w, h); g.fill();
    g.globalCompositeOperation = 'source-atop'; for (let i = 0; i < 5200; i++) { const x = R() * w, y = R() * h, s = 1.5 + R() * 4; g.fillStyle = `rgba(${R() < 0.5 ? '20,40,30' : '225,235,205'},${0.02 + R() * 0.05})`; g.beginPath(); g.ellipse(x, y, s, s * 0.8, 0, 0, 7); g.fill(); }
  });
  [[0.5, 0.2, K?.ridges[0][0] || '#9fb7c3', K?.ridges[0][1] || '#c6d5d6', 5, 280, 95, 14], [0.45, 0.24, K?.ridges[1][0] || '#7f9f97', K?.ridges[1][1] || '#bccdc4', 23, 268, 66, 0]].forEach(([a, b, c, d, e, r, h, y], i) => { const t = ridge(a, b, c, d, e); t.wrapS = THREE.RepeatWrapping; const m = mesh(new THREE.CylinderGeometry(r, r, h, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, transparent: true, fog: false, depthWrite: false, toneMapped: false }), 0, y, 0, far); m.renderOrder = -8 + i; });
  if (K ? K.sea : board) { const t = cv(1024, 64, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, K?.haze || '#a9cde6'); q.addColorStop(0.25, K?.sea || '#5b9fce'); q.addColorStop(1, K?.sea || '#2f78b0'); g.fillStyle = q; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { const y = R() * R() * h; g.fillStyle = `rgba(255,255,255,${0.1 + R() * 0.35})`; g.fillRect(R() * w, y, 2 + R() * 9, 0.7 + y * 0.02); } }); const m = mesh(new THREE.CylinderGeometry(262, 262, 34, 48, 1, true), new THREE.MeshBasicMaterial({ map: t, side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false }), 0, -6, 0, far); m.renderOrder = -5; } // 멀리 보이는 바다

  // ── 바닥 재료 ──
  const roadT = board ? rep(cv(1024, 1024, (g, w, h) => { // 아스팔트 찻길: 가운데 노란 두 줄, 가장자리 흰 줄
    seed = 77; g.fillStyle = K?.road || '#77787c'; g.fillRect(0, 0, w, h); grain(g, 'asphalt', 0, 0, w, h, 256); for (let i = 0; i < 420; i++) { const x = R() * w, y = R() * h, s = rr(14, 130), c = R() < 0.5 ? '190,190,196' : '30,31,36', k = rr(0.03, 0.09); for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x, y + dy, 0, x, y + dy, s); q.addColorStop(0, `rgba(${c},${k})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - s, y + dy - s, s * 2, s * 2); } }
    for (const x of [0.14, 0.36, 0.64, 0.86]) { const q = g.createLinearGradient((x - 0.07) * w, 0, (x + 0.07) * w, 0); q.addColorStop(0, 'rgba(34,35,40,0)'); q.addColorStop(0.5, 'rgba(34,35,40,.2)'); q.addColorStop(1, 'rgba(34,35,40,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    g.fillStyle = K ? K.line || 'rgba(0,0,0,0)' : '#f0ac10'; for (const x of [-22, 8]) g.fillRect(w / 2 + x, 0, 14, h); g.fillStyle = '#e9ebee'; for (const x of [34, w - 50]) g.fillRect(x, 0, 16, h);
    for (let i = 0; i < 6; i++) { let x = R() * w, y = R() * h; g.lineWidth = rr(2, 5); g.strokeStyle = 'rgba(38,39,44,.6)'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 22; k++) { x += rr(-18, 18); y += rr(4, 20); g.lineTo(x, y); } g.stroke(); }
    const im = g.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) { const n = (R() - 0.5) * 46; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
  })) : rep(cv(1024, 1024, (g, w, h) => { // 6.6미터 사각형 콘크리트
    seed = 77; g.fillStyle = K?.road || '#bdb8b0'; g.fillRect(0, 0, w, h); grain(g, 'slab', 0, 0, w, h, 512, .85); if (K?.line) { g.fillStyle = K.line; g.fillRect(w / 2 - 9, 0, 18, h * 0.55); }
    const spot = (n, s0, s1, a) => { for (let i = 0; i < n; i++) { const x = R() * w, y = R() * h, s = rr(s0, s1), c = R() < 0.5 ? '255,250,238' : '64,58,48', k = rr(a * 0.4, a); for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x, y + dy, 0, x, y + dy, s); q.addColorStop(0, `rgba(${c},${k})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - s, y + dy - s, s * 2, s * 2); } } };
    spot(120, 40, 190, 0.1); spot(500, 5, 26, 0.09);
    for (const x of [0.32, 0.68]) { const q = g.createLinearGradient((x - 0.13) * w, 0, (x + 0.13) * w, 0); q.addColorStop(0, 'rgba(70,64,56,0)'); q.addColorStop(0.5, 'rgba(70,64,56,.17)'); q.addColorStop(1, 'rgba(70,64,56,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    for (const [x0, x1] of [[0, 0.1], [1, 0.9]]) { const q = g.createLinearGradient(x0 * w, 0, x1 * w, 0); q.addColorStop(0, 'rgba(74,66,44,.5)'); q.addColorStop(1, 'rgba(74,66,44,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
    g.strokeStyle = 'rgba(60,54,46,.55)'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 4); g.lineTo(w, 4); g.stroke();
    for (let i = 0; i < 5; i++) { let x = R() * w, y = R() * h; g.lineWidth = rr(1, 2.2); g.strokeStyle = 'rgba(58,52,44,.5)'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 26; k++) { x += rr(-16, 16); y += rr(2, 16); g.lineTo(x, y); } g.stroke(); }
    const im = g.getImageData(0, 0, w, h); for (let i = 0; i < im.data.length; i += 4) { const n = (R() - 0.5) * 26; im.data[i] += n; im.data[i + 1] += n; im.data[i + 2] += n; } g.putImageData(im, 0, 0);
    for (let i = 0; i < 46; i++) { g.save(); g.translate(R() < 0.5 ? R() * R() * w * 0.3 : w - R() * R() * w * 0.3, R() * h); g.rotate(R() * 7); g.fillStyle = ['#8a6a35', '#6f7a34', '#a08a3c', '#5d4a2c'][R() * 4 | 0]; g.beginPath(); g.ellipse(0, 0, rr(5, 10), rr(2, 4.5), 0, 0, 7); g.fill(); g.restore(); } // 떨어진 잎
  }));
  const shadeT = rep(cv(512, 512, (g, w, h) => { // 나뭇잎 사이로 드는 햇빛
    seed = 5; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < (K ? K.tree ? 520 * Math.min(1, K.treeMix ?? 1) : 60 : 520); i++) { const cx = R() * w, y = R() * h, s = R() < 0.35 ? rr(26, 64) : rr(5, 20), k = 0.25 + 0.75 * smooth(-0.35, 0.5, Math.sin(cx / w * 6.283) + Math.sin(y / h * 6.283 + 1)); for (const a of [-w, 0, w]) for (const b of [-h, 0, h]) { const q = g.createRadialGradient(cx + a, y + b, s * 0.35, cx + a, y + b, s); q.addColorStop(0, `rgba(44,52,62,${0.33 * k})`); q.addColorStop(1, 'rgba(38,46,60,0)'); g.fillStyle = q; g.fillRect(cx + a - s, y + b - s, s * 2, s * 2); } }
  }));
  const shady = (m, soil) => {
    m.onBeforeCompile = s => {
      s.uniforms.uS = { value: shadeT }; s.uniforms.uD = { value: dirt };
      s.vertexShader = `varying vec3 vWp;${soil ? 'attribute float soil;varying float vSo;' : ''}\n` + s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;${soil ? 'vSo=soil;' : ''}`);
      s.fragmentShader = `uniform sampler2D uS,uD;varying vec3 vWp;${soil ? 'varying float vSo;' : ''}\n` + s.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>\n${soil ? 'float nz=texture2D(uS,vWp.xz*.11).g;diffuseColor.rgb=mix(diffuseColor.rgb*' + (K ? vec(K.ground) : 'vec3(1.)') + ',texture2D(uD,vWp.xz*.45).rgb*' + (K ? vec(K.soil) : 'vec3(1.)') + ',smoothstep(.35,.65,vSo+(nz-.6)*.8));' + (K?.snowy ? `diffuseColor.rgb=mix(diffuseColor.rgb,${vec(new THREE.Color(K.cover).toArray())}*(.86+.2*nz),smoothstep(${(1 - K.snowy).toFixed(2)},${(1.15 - K.snowy * 0.6).toFixed(2)},.5+nz*.5));` : '') + 'diffuseColor.rgb*=.75+.5*texture2D(uS,vWp.zx*.031).g;' : ''}diffuseColor.rgb*=texture2D(uS,vWp.xz*.075).rgb;`);
      if (!soil) s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+.28*(texture2D(uS,vWp.xz*.23).g-.7),.26,1.);');
    }; m.customProgramCacheKey = () => 'shady' + !!soil + (K?.name || ''); return m;
  };
  const roadM = shady(new THREE.MeshStandardMaterial({ map: roadT, normalMap: groundN, normalScale: new THREE.Vector2(0.32, 0.32), roughness: K?.weather === 'rain' ? .43 : .83, metalness: 0 })), landM = shady(new THREE.MeshLambertMaterial({ map: grass }), true);
  const curbT = board ? rep(cv(256, 256, (g, w, h) => { seed = 9; g.fillStyle = K?.edge || '#9b978c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const c = rr(70, 190) | 0; g.fillStyle = `rgba(${c},${c - 4},${c - 14},.5)`; g.beginPath(); g.ellipse(R() * w, R() * h, rr(1, 5), rr(1, 4), R() * 3, 0, 7); g.fill(); } })) : rep(cv(256, 256, (g, w, h) => { // 노랑·검정 줄무늬
    seed = 9; g.fillStyle = K?.edge || '#cdb03c'; g.fillRect(0, 0, w, h); g.fillStyle = K ? 'rgba(20,20,20,.18)' : '#34352f'; for (let x = -1; x < 3; x++) { g.beginPath(); g.moveTo(x * 128, 0); g.lineTo(x * 128 + 64, 0); g.lineTo(x * 128 + 128, h); g.lineTo(x * 128 + 64, h); g.fill(); }
    for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${R() < 0.6 ? '150,142,126' : '50,46,36'},${rr(0.06, 0.4)})`; g.beginPath(); g.ellipse(R() * w, R() * h, rr(1, 7), rr(1, 4), R() * 3, 0, 7); g.fill(); }
  })), curbM = shady(new THREE.MeshStandardMaterial({ map: curbT, roughness: 0.85, metalness: 0 }));

  // ── 나무와 덤불 ── 늘 보는 쪽을 향하는 실사 그림
  const uT = { value: 0 }, plantM = (map, cut, tint) => new THREE.ShaderMaterial({
    uniforms: { map: { value: map }, uT, haze, fogRange }, alphaToCoverage: true,
    vertexShader: `attribute vec3 iP;attribute vec4 iS;varying vec2 vU;varying float vF,vB,vY,vH;uniform float uT;
void main(){vec3 r=normalize(vec3(viewMatrix[0][0],0.,viewMatrix[2][0]));float c=floor(iS.z),m=iS.w<0.?-1.:1.;vec3 w=iP+r*position.x*iS.x+vec3(0.,position.y*iS.y,0.)+r*(fract(iS.z)-.5)*position.y*position.y*iS.y;
w.xz+=r.xz*sin(uT*1.3+iP.x*.7+iP.z*.4)*.01*position.y*position.y*iS.y;vec4 v=viewMatrix*vec4(w,1.);gl_Position=projectionMatrix*v;
vU=vec2((c+.5+position.x*m*.985)/4.,position.y*.985+.006);vB=abs(iS.w);${HASH}vY=position.y;vF=-v.z;}`,
    fragmentShader: `uniform sampler2D map;uniform vec3 haze;uniform vec2 fogRange;varying vec2 vU;varying float vF,vB,vY,vH;
void main(){vec4 c=texture2D(map,vU);float a=clamp((c.a-${cut})/max(fwidth(c.a),.0001)+.5,0.,1.);if(a<.05)discard;vec3 k=c.rgb*vB*mix(.6,1.08,vY);k=mix(vec3(dot(k,vec3(.3,.6,.1))),k,.72)*vec3(1.1,1.04,.94)*${K && tint ? hue(K, tint) : 'vec3(1.)'};${map === trees ? bloom(K) : ''}${cap(K)}gl_FragColor=vec4(k,a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor.rgb=mix(gl_FragColor.rgb,haze,smoothstep(fogRange.x,fogRange.y,vF)*.93);}`,
  });
  const treeM = plantM(trees, '.4', K?.tree), bushM = plantM(bush, '.38', K?.bush), card = new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0);
  const plants = (list, mat, g) => {
    if (K) list = mat === treeM ? K.tree ? list.filter((q, i) => i * 0.618 % 1 < (K.treeMix ?? 1)) : [] : K.bush ? list : []; if (!list.length) return; const I = new THREE.InstancedBufferGeometry(); I.index = card.index; I.setAttribute('position', card.attributes.position); I.setAttribute('iP', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(q => q.slice(0, 3))), 3)); I.setAttribute('iS', new THREE.InstancedBufferAttribute(new Float32Array(list.flatMap(q => q.slice(3))), 4)); I.instanceCount = list.length;
    const b = new THREE.Box3(); for (const q of list) b.expandByPoint(t1.set(q[0], q[1], q[2])); I.boundingSphere = b.getBoundingSphere(new THREE.Sphere()); I.boundingSphere.radius += 9; const m = new THREE.Mesh(I, mat); m.userData.own = true; g.add(m);
  };

  // ── 길 ── 50미터씩 나눠 만든다
  let props = null, chunks = [], T = null, world = null; const air = K && makeWeather(scene, K.weather); const U = [0, 0.5, 1.4, 3, 5.5, 9, 14, 22, 34, 52];
  const noise = (s, f, p) => Math.sin(s * f + p) * 0.6 + Math.sin(s * f * 2.3 + p * 1.7) * 0.4;
  const rise = (s, o, u) => { // 길 밖 땅의 높이: 한쪽은 비탈, 한쪽은 골짜기. 자리에 따라 바뀐다
    const a = noise(s, 0.011, T.seed % 7) * o, up = smooth(-0.25, 0.35, a), hill = u * 0.62 - 1.25 * (1 - Math.exp(-u / 9)), dale = -u * 0.36 + Math.max(0, u - 26) * 0.5;
    return mix(dale, hill, up) * (K?.hills ?? 1) * smooth(0, 2.2, u) + noise(s + o * 40, 0.16, 2) * 0.22 * smooth(0.4, 4, u) + 0.16;
  };
  const spot = (s, o, u) => { const p = T.pos(s), w = HW + 0.3 + u, k = smooth(0.5, 12, u), c = Math.cos(p.h); return [p.x + mix(c * w, w / c, k) * o, p.y + rise(s, o, u), p.z + mix(Math.sin(p.h) * w * o, 0, k)]; }; // 멀어질수록 옆으로만 뻗어 굽은 길 안쪽이 안 겹친다
  const strip = (rows, cols, at, uvAt, extra) => {
    const p = [], uv = [], ix = [], ex = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) { p.push(...at(i, j)); uv.push(...uvAt(i, j)); if (extra) ex.push(extra(i, j)); if (i < rows && j < cols) { const a = i * (cols + 1) + j, b = a + cols + 1; ix.push(a, a + 1, b, b, a + 1, b + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (extra) g.setAttribute('soil', new THREE.Float32BufferAttribute(ex, 1)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const side = (s, o) => smooth(-0.25, 0.35, noise(s, 0.011, T.seed % 7) * o), tall = (s, o) => smooth(0.62, 0.95, side(s, o)) * smooth(-0.1, 0.35, noise(s, 0.047, o * 4 + T.seed % 3)) * smooth(30, 60, s); // 산 쪽에는 바위벽, 골짜기 쪽에는 난간
  function edges(s0, g, own) {
    const posts = []; for (const o of [-1, 1]) {
      let any = false; for (let i = 0; i <= 25; i++) any ||= tall(s0 + i * 2, o) > 0.02;
      if (any) { const M = 7, rows = 50, hh = s => tall(s, o) * (3.4 + 1.5 * noise(s, 0.19, o)), geo = strip(rows, M, (i, j0) => { const s = s0 + i, t = (o > 0 ? j0 : M - j0) / M, h = hh(s), r = 0.28 * noise(s * 1.7 + t * 9, 0.6, t * 5 + o) * Math.sin(t * Math.PI), [x, y, z] = spot(s, o, 0.55 + t * t * 1.5 + r + (1 - tall(s, o)) * 0.5); const p = T.pos(s); return [x, (t > 0.98 ? Math.max(y, p.y) : p.y) - 0.1 + Math.sin(t * Math.PI / 2) * h, z]; }, (i, j0) => [(s0 + i) / 3.2, (o > 0 ? j0 : M - j0) / M * 1.5]); own(geo, rockM); }
      for (let b = 0; b < 50; b += 2) { const s = s0 + b; if (side(s + 1, o) > 0.45 || s < 4) continue; posts.push(spinAt(s, o * (HW + 0.52), 0.95)); own(strip(2, 4, (i, j) => { const y = [0.48, 0.56, 0.64, 0.72, 0.8][o > 0 ? j : 4 - j], k = [0, 0.05, 0, 0.05, 0][j], p = T.pos(s + i, o * (HW + 0.42 + k)); return [p.x, p.y + y, p.z]; }, () => [0, 0]), railM); }
    }
    if (posts.length) { const m = new THREE.InstancedMesh(postG0, railM, posts.length); posts.forEach((q, i) => m.setMatrixAt(i, q)); g.add(m); } return tall;
  }
  const rockM = board ? new THREE.MeshStandardMaterial({ map: rock, roughness: 0.95, metalness: 0, color: '#cfd2d4', side: THREE.DoubleSide }) : null, railM = new THREE.MeshStandardMaterial({ color: '#cdd2d6', roughness: 0.42, metalness: 0.45, side: THREE.DoubleSide }), postG0 = new THREE.BoxGeometry(0.1, 1, 0.12).translate(0, 0.5, 0), dum0 = new THREE.Object3D();
  const spinAt = (s, d, h) => { const p = T.pos(s, d); dum0.position.set(p.x, p.y - 0.1, p.z); dum0.rotation.set(0, -p.h, 0); dum0.scale.set(1, h, 1); dum0.updateMatrix(); return dum0.matrix.clone(); };
  function chunk(c) {
    const g = new THREE.Group(), s0 = c * CH - 30, at = (s, d, y = 0) => { const p = T.pos(s, d); return [p.x, p.y + y, p.z]; }, own = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.own = true; g.add(m); return m; };
    own(strip(50, 4, (i, j) => at(s0 + i, (j / 4 - 0.5) * 2 * HW), (i, j) => [j / 4, (s0 + i) / 6.6]), roadM);
    for (const o of [-1, 1]) {
      const prof = board ? [[0, 0, 0], [0.08, 0.02, 0.3], [0.16, 0.03, 0.5], [0.24, 0.05, 0.8], [0.3, 0.08, 1]] : [[0, 0, 0], [0.03, 0.14, 0.5], [0.08, 0.17, 0.6], [0.26, 0.17, 0.95], [0.3, 0, 1]], col = j => prof[o > 0 ? j : 4 - j], row = j => U[o > 0 ? j : U.length - 1 - j];
      own(strip(50, 4, (i, j) => at(s0 + i, o * (HW + col(j)[0]), col(j)[1]), (i, j) => [(s0 + i) / 1.5, 1 - col(j)[2]]), curbM);
      own(strip(25, U.length - 1, (i, j) => spot(s0 + i * 2, o, row(j)), (i, j) => { const q = spot(s0 + i * 2, o, row(j)); return [q[0] / 2.1, q[2] / 2.4]; }, (i, j) => { const u = row(j), s = s0 + i * 2; return clamp(0.1 + noise(s, 0.09, o * 3) * 0.55 * smooth(0.2, 1.4, u) * (1 - smooth(5, 12, u)) + (u < 0.3 ? 0.45 : 0), 0, 1); }), landM);
    }
    const cliff = board ? edges(s0, g, own) : null; seed = 1 + (T.seed + c * 7919) % 2147483000; R(); const A = [], B = [], put = (L, s, o, u, w, h, cell, b, lean = 0) => { if (cliff && u < 4.2 && cliff(s, o) > 0.25 || u < w * 0.5 + 1 && T.tunnels.some(q => s > q.s - 2 && s < q.e + 2)) return; const p = spot(s, o, u); L.push([p[0], p[1] - h * 0.02, p[2], w, h, cell + 0.5 - o * lean, b * (R() < 0.5 ? -1 : 1)]); };
    for (const o of [-1, 1]) {
      for (let i = 0; i < 17; i++) { const s = s0 + R() * CH, u = rr(1.3, 5.5), h = rr(6.5, 14); if (noise(s, 0.05, o * 2 + 1) < -0.5) continue; put(A, s, o, u, h * rr(0.48, 0.62), h, R() * 4 | 0, rr(0.72, 1.12), rr(0, 0.22)); } // 길가
      for (let i = 0; i < 38; i++) { const u = 6 + R() * R() * 42, h = rr(7, 17); put(A, s0 + R() * CH, o, u, h * 0.52, h, [0, 1, 1, 2, 3, 3][R() * 6 | 0], rr(0.62, 1.05)); } // 숲
      for (let i = 0; i < 52; i++) { const u = 0.8 + R() * R() * 8, h = rr(0.7, 2.3); put(B, s0 + R() * CH, o, u, h * rr(1, 1.4), h, [0, 2, 1, 2][R() * 4 | 0], rr(0.75, 1.15)); } // 덤불
      for (let i = 0; i < 105; i++) { const u = 0.12 + R() * R() * 3.2, h = rr(0.28, 0.75) * (1 + u * 0.15); put(B, s0 + R() * CH, o, u, h * rr(1.2, 1.9), h, 3, rr(0.75, 1.25)); } // 풀
    }
    for (const o of [-1, 1]) for (let i = 0; i < 45; i++) { const u = 2.5 + R() * 9, h = rr(0.5, 1.1); put(B, s0 + R() * CH, o, u, h * rr(1.2, 1.8), h, 3, rr(0.6, 1)); } // 비탈의 긴 풀
    plants(A, treeM, g); plants(B, bushM, g); props?.add(g, s0, s0 + CH, (s, o, u) => { if (!o) { const p = T.pos(s); return [p.x, p.y, p.z, p.h]; } if (cliff && u < 5 && cliff(s, o) > 0.2) return null; const q = spot(s, o, u); return [...q, T.pos(s).h]; }); return { g, s0, s1: s0 + CH };
  }
  // 표지판과 출발·도착 문, 빨라지는 자리
  const diamond = cv(256, 256, g => { g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = '#f07c14'; g.beginPath(); g.roundRect(-84, -84, 168, 168, 14); g.fill(); g.lineWidth = 7; g.strokeStyle = '#23201c'; g.beginPath(); g.roundRect(-74, -74, 148, 148, 10); g.stroke(); g.rotate(-Math.PI / 4); g.lineWidth = 17; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(-20, 52); g.lineTo(-20, 6); g.quadraticCurveTo(-20, -22, 16, -22); g.lineTo(34, -22); g.moveTo(16, -46); g.lineTo(42, -22); g.lineTo(16, 2); g.stroke(); });
  const steel = new THREE.MeshStandardMaterial({ color: '#9aa0a4', roughness: 0.45, metalness: 0.6 }), pole = new THREE.CylinderGeometry(0.035, 0.035, 2.3, 8).translate(0, 1.15, 0), plate = new THREE.PlaneGeometry(1.15, 1.15), signM = new THREE.MeshStandardMaterial({ map: diamond, alphaTest: 0.5, roughness: 0.5, side: THREE.DoubleSide });
  const gateT = (word, c) => cv(1024, 160, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); for (const x0 of [0, w - 192]) for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { g.fillStyle = (i + j) % 2 ? '#16181c' : '#f4f4f2'; g.fillRect(x0 + i * 32, j * 32, 32, 32); } g.fillStyle = '#fff'; g.font = '800 112px "Pretendard Variable","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, w / 2, h / 2 + 8); });
  const gates = [gateT('출발', '#1f7a3a'), gateT('도착', '#c7271d')].map(t => { const g = new THREE.Group(); mesh(new THREE.BoxGeometry(HW * 2 + 1.2, 0.95, 0.12), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 }), 0, 3.5, 0, g); for (const o of [-1, 1]) mesh(new THREE.CylinderGeometry(0.09, 0.09, 4, 12), steel, o * (HW + 0.52), 1.95, 0, g); scene.add(g); return g; });
  // 부스터: 바닥에서 흐르는 큰 화살표, 빛나는 문, 위에서 까딱이는 화살표. 멀리서도 보이게 안개를 타지 않는다
  const padT = rep(cv(256, 256, () => {}));
  const padPaint = (base, edge) => { const c = padT.image, g = c.getContext('2d'), w = 256; g.fillStyle = base; g.fillRect(0, 0, w, w); g.fillStyle = edge; for (const x of [0, w - 16]) g.fillRect(x, 0, 16, w); g.fillStyle = '#fff'; for (const y of [-128, 0, 128, 256]) { g.beginPath(); g.moveTo(34, y + 92); g.lineTo(w / 2, y + 12); g.lineTo(w - 34, y + 92); g.lineTo(w - 34, y + 140); g.lineTo(w / 2, y + 60); g.lineTo(34, y + 140); g.closePath(); g.fill(); } padT.needsUpdate = true; };
  const neon = (color, opacity, add) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide, ...(add ? { blending: THREE.AdditiveBlending } : {}) }), hoopG = new THREE.TorusGeometry(2.2, 0.16, 10, 40, Math.PI), haloG = new THREE.TorusGeometry(2.2, 0.48, 8, 40, Math.PI), hoopM = neon('#e9feff', 1), haloM = neon('#1fb4ff', 0.5, true), arrowM = new THREE.MeshBasicMaterial({ color: '#ffe600', toneMapped: false, fog: false });
  const arrowG = (() => { const s = new THREE.Shape(); s.moveTo(0, -0.62); s.lineTo(0.62, 0.05); s.lineTo(0.26, 0.05); s.lineTo(0.26, 0.6); s.lineTo(-0.26, 0.6); s.lineTo(-0.26, 0.05); s.lineTo(-0.62, 0.05); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -0.07); })(), arrowE = new THREE.MeshBasicMaterial({ color: '#1d1d1f', side: THREE.BackSide, fog: false }), bob = [];
  const beamG = new THREE.CylinderGeometry(1.5, 2.2, 22, 24, 1, true).translate(0, 11, 0), beamM = new THREE.MeshBasicMaterial({ map: cv(8, 128, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#000'); q.addColorStop(1, '#2aa8ff'); g.fillStyle = q; g.fillRect(0, 0, w, h); }), transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false }); // 하늘로 솟는 빛기둥
  const jumpM = new THREE.MeshBasicMaterial({ map: cv(1024, 224, (g, w, h) => { g.fillStyle = '#ff4d12'; g.fillRect(0, 0, w, h); g.lineWidth = 16; g.strokeStyle = '#fff'; g.strokeRect(14, 14, w - 28, h - 28); g.fillStyle = '#fff'; g.font = '900 156px "Pretendard Variable","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('점프!', w / 2, h / 2 + 10); for (const x of [130, 250, w - 250, w - 130]) { g.beginPath(); g.moveTo(x - 44, 150); g.lineTo(x, 66); g.lineTo(x + 44, 150); g.fill(); } }), toneMapped: false, fog: false }), jumpG = new THREE.BoxGeometry(HW * 2 + 1.1, 1.45, 0.12), postG = new THREE.CylinderGeometry(0.14, 0.14, 6, 12), postM = new THREE.MeshBasicMaterial({ color: '#ff4d12', toneMapped: false, fog: false });
  // 점프대와 동전
  const rampT = cv(512, 256, (g, w, h) => { g.fillStyle = '#ff4d12'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; for (let x = 0; x < 4; x++) { const c = 64 + x * 128; for (const y of [30, 130]) { g.beginPath(); g.moveTo(c - 44, y + 62); g.lineTo(c, y); g.lineTo(c + 44, y + 62); g.lineTo(c + 44, y + 92); g.lineTo(c, y + 30); g.lineTo(c - 44, y + 92); g.fill(); } } g.fillRect(0, 0, w, 14); }), rampM = new THREE.MeshBasicMaterial({ map: rampT, side: THREE.DoubleSide, toneMapped: false, fog: false });
  const coinG = (() => { const st = new THREE.Shape(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 + Math.PI / 2, r = i % 2 ? 0.135 : 0.31; st[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } const star = new THREE.ExtrudeGeometry(st, { depth: 0.13, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.022, bevelSegments: 1 }).translate(0, 0, -0.065), L = [[new THREE.CylinderGeometry(0.47, 0.47, 0.09, 28).rotateX(Math.PI / 2), 1, 0.66, 0.2], [new THREE.TorusGeometry(0.49, 0.085, 8, 28), 1, 0.9, 0.62], [new THREE.TorusGeometry(0.385, 0.018, 4, 24).translate(0, 0, 0.045), 1, 0.92, 0.6], [new THREE.TorusGeometry(0.385, 0.018, 4, 24).translate(0, 0, -0.045), 1, 0.92, 0.6], [star, 1, 1, 0.78]];
    return mergeGeometries(L.map(([g, ...c]) => { const q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count; q.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: n * 3 }, (_, i) => c[i % 3]), 3)); return q; })); })(), coinM = new THREE.MeshStandardMaterial({ color: '#ffb81c', vertexColors: true, metalness: 0.55, roughness: 0.24, envMapIntensity: 1.6, emissive: '#d07800', emissiveIntensity: 0.62, fog: false }); let coins = null; const dummy = new THREE.Object3D();
  const flagT = cv(128, 160, (g, w, h) => { g.fillStyle = '#e0161f'; g.fillRect(0, 0, w, h); g.fillStyle = '#b30f18'; g.fillRect(0, 0, w, 12); g.translate(w / 2, h / 2 + 4); g.fillStyle = '#ffd60a'; g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 22 : 40; g.lineTo(Math.cos(i * Math.PI / 8) * r, Math.sin(i * Math.PI / 8) * r); } g.fill(); }), flagM = new THREE.MeshBasicMaterial({ map: flagT, side: THREE.DoubleSide }), flagG = new THREE.PlaneGeometry(0.62, 0.8).translate(0, -0.4, 0);
  const limbG = new THREE.CylinderGeometry(0.09, 0.09, 2.7, 12).translate(0, 1.35, 0), beamB = new THREE.BoxGeometry(HW * 2 + 0.4, 0.24, 0.24), signB = new THREE.BoxGeometry(6.4, 1.42, 0.08), limbM = [new THREE.MeshBasicMaterial({ color: '#17181b' }), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, map: rep(cv(512, 64, (g, w, h) => { g.fillStyle = '#ffd000'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181b'; for (let x = -1; x < 8; x++) { g.beginPath(); g.moveTo(x * 64, h); g.lineTo(x * 64 + 32, h); g.lineTo(x * 64 + 64, 0); g.lineTo(x * 64 + 32, 0); g.fill(); } })) }), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false, map: cv(1024, 228, (g, w, h) => { g.fillStyle = '#ffd000'; g.fillRect(0, 0, w, h); g.lineWidth = 14; g.strokeStyle = '#17181b'; g.strokeRect(12, 12, w - 24, h - 24); g.fillStyle = '#17181b'; g.font = '900 150px "Pretendard Variable","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('숙여요!', w / 2, h / 2 + 10); for (const x of [120, w - 120]) { g.beginPath(); g.moveTo(x - 50, 74); g.lineTo(x, 160); g.lineTo(x + 50, 74); g.fill(); } }) })]; // 몸을 낮춰야 지나가는 막대
  const roofM = new THREE.MeshBasicMaterial({ color: '#dfe8ea', transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false }), greenM = new THREE.MeshStandardMaterial({ color: '#25b35a', map: roadT, transparent: true, opacity: 0.86, roughness: 0.8, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  const padM = new THREE.MeshBasicMaterial({ map: padT, transparent: true, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });

  // ── 차 ── 앞이 둥근 플라스틱 통
  const flat = g => { const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); return q; };
  const shell = () => { // 앞(t=0)에서 뒤(t=1)로 단면을 이어 붙인다
    const N = 34, M = 19, p = [], ix = [], wide = t => 0.43 * Math.pow(Math.min(1, (t + 0.008) / 0.28), 0.36) * (1 - 0.1 * smooth(0.25, 0.5, t) * (1 - smooth(0.5, 0.8, t))) + 0.015, top = t => 0.43 - 0.07 * smooth(0, 0.35, t) - 0.06 * smooth(0.28, 0.5, t) * (1 - smooth(0.6, 0.85, t)) + 0.13 * smooth(0.72, 0.93, t);
    for (let i = 0; i <= N; i++) {
      const t = (i / N) ** 1.35, z = 0.87 - t * 1.75, w = wide(t), h = top(t), f = 0.225 - 0.07 * smooth(0, 0.14, t), q = Math.min(0.055, w * 0.45), n = Math.max(0.004, w - q);
      const half = [[w * 0.72, 0.07], [w * 0.93, 0.1], [w, 0.2], [w * 1.02, h - 0.05], [w, h - 0.012], [w - q * 0.5, h], [n, h - 0.016], [n * 0.93, h - 0.08], [n * 0.82, f + 0.012]];
      for (const [x, y] of half) p.push(x, y, z); p.push(0, f, z); for (const [x, y] of half.slice().reverse()) p.push(-x, y, z);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < M - 1; j++) { const a = i * M + j, b = a + M; ix.push(a, a + 1, b, b, a + 1, b + 1); }
    for (let j = 0; j < 9; j++) { const a = j, b = M - 1 - j; ix.push(a, b, a + 1, a + 1, b, b - 1); } // 앞코 막기
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
  };
  const rnd = (w, h, d, x, y, z, rx = 0) => { const s = new THREE.Shape(), r = Math.min(w, h) * 0.3, a = w / 2, b = h / 2; s.moveTo(-a + r, -b); s.lineTo(a - r, -b); s.quadraticCurveTo(a, -b, a, -b + r); s.lineTo(a, b - r); s.quadraticCurveTo(a, b, a - r, b); s.lineTo(-a + r, b); s.quadraticCurveTo(-a, b, -a, b - r); s.lineTo(-a, -b + r); s.quadraticCurveTo(-a, -b, -a + r, -b); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 2, curveSegments: 5 }).translate(0, 0, -d / 2).rotateX(rx).translate(x, y, z); };
  const WH = [[0.475, 0.15, -0.5, 0.15], [-0.475, 0.15, -0.5, 0.15], [0.475, 0.12, 0.5, 0.12], [-0.475, 0.12, 0.5, 0.12]], drum = (k, w, n) => WH.map(([x, y, z, r]) => flat(new THREE.CylinderGeometry(r * k, r * k, w, n).rotateZ(Math.PI / 2).translate(x, y, z)));
  const plastic = mergeGeometries([flat(shell()), flat(rnd(0.12, 0.13, 0.68, 0, 0.2, 0.38)), flat(rnd(0.76, 0.4, 0.07, 0, 0.36, -0.86, -0.22)), ...[-1, 1].flatMap(o => [0, 1, 2].map(k => flat(new THREE.BoxGeometry(0.2, 0.014, 0.03).translate(o * 0.17, 0.245 + k * 0.012, 0.5 + k * 0.075))))]);
  const black = mergeGeometries([flat(rnd(0.78, 0.1, 0.06, 0, 0.13, -0.93)), ...drum(1, 0.12, 22)]), rims = mergeGeometries(drum(0.56, 0.13, 14));
  const tube = (pts, r, n = 16) => flat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(q => new V3(...q))), n, r, 8));
  const barG = mergeGeometries([tube([[-0.42, 0.05, -0.1], [-0.3, 0.05, -0.065], [-0.13, 0.02, 0], [0, 0, 0.02], [0.13, 0.02, 0], [0.3, 0.05, -0.065], [0.42, 0.05, -0.1]], 0.018, 30), tube([[-0.16, 0.026, 0], [-0.05, 0.075, 0.03], [0.05, 0.075, 0.03], [0.16, 0.026, 0]], 0.008), flat(new THREE.CylinderGeometry(0.026, 0.03, 0.5, 12).translate(0, -0.24, 0.02))]);
  const gripG = mergeGeometries([...[-1, 1].flatMap(o => [tube([[o * 0.31, 0.05, -0.068], [o * 0.37, 0.05, -0.086], [o * 0.45, 0.05, -0.11]], 0.026, 6), tube([[o * 0.27, 0.052, -0.03], [o * 0.33, 0.045, 0], [o * 0.46, 0.04, -0.035]], 0.0065, 8), tube([[o * 0.27, 0.06, -0.04], [o * 0.2, 0.07, 0.05], [o * 0.1, 0.06, 0.1], [o * 0.02, 0, 0.1], [0, -0.1, 0.06]], 0.004, 22)]), flat(rnd(0.055, 0.04, 0.05, 0, 0, 0.02))]);
  const COL = ['#f2b90c', '#ee4a8b', '#22a845', '#e2361f', '#1d78d8', '#e9ecee'], rubber = new THREE.MeshStandardMaterial({ color: '#1a1b1d', roughness: 0.75, metalness: 0 }), chrome = new THREE.MeshStandardMaterial({ color: '#d3d7da', roughness: 0.22, metalness: 0.95 });
  const hat = new THREE.SphereGeometry(0.148, 26, 16, 0, Math.PI * 2, 0, Math.PI * 0.56).scale(0.94, 0.98, 1.14), ventG = mergeGeometries([[0, 0.135, 0.07], [0, 0.12, -0.1], [-0.07, 0.118, 0.06], [0.07, 0.118, 0.06], [-0.08, 0.1, -0.08], [0.08, 0.1, -0.08]].map(([x, y, z]) => flat(new THREE.SphereGeometry(0.018, 8, 6).scale(0.8, 0.5, 1.4).translate(x, y, z))));
  const blobM = new THREE.MeshBasicMaterial({ map: cv(128, 128, g => { const q = g.createRadialGradient(64, 64, 8, 64, 64, 62); q.addColorStop(0, 'rgba(20,22,24,.75)'); q.addColorStop(0.6, 'rgba(20,22,24,.5)'); q.addColorStop(1, 'rgba(20,22,24,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); }), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });

  const flameG = new THREE.ConeGeometry(0.13, 0.9, 12, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -0.45), flameM = new THREE.MeshBasicMaterial({ color: '#59e2ff', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, fog: false });

  // ── 탄 사람 ──
  const aim = (P, n, v) => { const o = P.b[n], r = P.ref[n]; t2.copy(v).normalize(); q1.setFromUnitVectors(r.d, t2).multiply(r.q); P.g.getWorldQuaternion(q2); q1.premultiply(q2); o.parent.getWorldQuaternion(q2).invert(); o.quaternion.copy(q2.multiply(q1)); o.updateMatrixWorld(true); };
  const turn = (P, n, ax, a) => { const o = P.b[n]; if (!o) return; q1.setFromAxisAngle(ax, a); P.g.getWorldQuaternion(q3); q1.premultiply(q3).multiply(q3.invert()); o.parent.getWorldQuaternion(q2); q4.copy(q2).invert().multiply(q1).multiply(q2); o.quaternion.premultiply(q4); o.updateMatrixWorld(true); };
  const local = (P, n, v = new V3()) => P.g.worldToLocal(P.b[n].getWorldPosition(v));
  const reach = (P, a, b, L1, L2, to, hint) => { // 두 마디로 손이나 발을 자리에 대기
    const r = to.clone().sub(local(P, a)), d = clamp(r.length(), 0.12, (L1 + L2) * 0.995); r.normalize(); const c = clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1), pl = hint.clone().addScaledVector(r, -hint.dot(r)).normalize(), u = r.clone().multiplyScalar(c).addScaledVector(pl, Math.sqrt(1 - c * c)); aim(P, a, u); aim(P, b, r.multiplyScalar(d).addScaledVector(u, -L1));
  };
  function rider(src, i) {
    const g = new THREE.Group(), b = {}, kid = /Child/.test(WHO[i]); src.scale.setScalar(kid ? 1.26 : 0.97); g.add(src); g.rotation.order = 'YXZ'; scene.add(g);
    src.traverse(o => { if (/^Bip01_/.test(o.name)) b[o.name.slice(6)] = o; if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material; m.metalness = 0; m.roughness = 0.82; m.envMapIntensity = 0.7; if (/opacity/i.test(m.name)) { m.alphaTest = 0.4; m.transparent = false; m.side = THREE.DoubleSide; } } });
    g.updateMatrixWorld(true); const ref = {}, bind = {}, cut = { value: 0 }, glove = { value: new THREE.Vector2() }, top = b.Neck.getWorldPosition(new V3()).y + 0.005; for (const k in b) bind[k] = b[k].quaternion.clone();
    src.traverse(o => { // 내 눈으로 볼 때는 내 머리를 그리지 않는다
      if (!o.isMesh) return; o.skeleton?.update(); const A = o.geometry.attributes.position, h = new Float32Array(A.count), v = new V3(); for (let q = 0; q < A.count; q++) { o.getVertexPosition(q, v).applyMatrix4(o.matrixWorld); h[q] = v.y > top && Math.abs(v.x) < 0.2 ? 1 : 0; } o.geometry.setAttribute('hd', new THREE.BufferAttribute(h, 1));
      const J = o.geometry.attributes.skinIndex, Wt = o.geometry.attributes.skinWeight, gl = new Float32Array(A.count); if (J) for (let q = 0; q < A.count; q++) { let l = 0, r2 = 0; for (let n = 0; n < 4; n++) { const nm = o.skeleton.bones[J.getComponent(q, n)]?.name || '', w = Wt.getComponent(q, n); if (/_L_(Hand|Finger)/.test(nm)) l += w; else if (/_R_(Hand|Finger)/.test(nm)) r2 += w; } gl[q] = l > 0.5 ? 1 : r2 > 0.5 ? -1 : 0; } o.geometry.setAttribute('gl', new THREE.BufferAttribute(gl, 1));
      o.material.onBeforeCompile = s => { s.uniforms.uCut = cut; s.uniforms.uG = glove; s.vertexShader = 'attribute float hd,gl;varying float vHd,vGl;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHd=hd;vGl=gl;'); s.fragmentShader = 'uniform float uCut;uniform vec2 uG;varying float vHd,vGl;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\nif(uCut*vHd>.5)discard;float gv=abs(vGl)>.5?(vGl>0.?uG.x:uG.y):0.;if(gv>0.)diffuseColor.rgb=gv>.75?vec3(.95,.13,.0):vec3(.32);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\nif(gv>.75)totalEmissiveRadiance+=vec3(.3,.03,.0);'); };
    });
    const hold = (n, dir) => { const w = b[n].getWorldQuaternion(new Q4()), d = () => X.clone().applyQuaternion(w).normalize(); if (dir) w.premultiply(new Q4().setFromUnitVectors(d(), dir.clone().normalize())); ref[n] = { q: w, d: d() }; };
    const len = (p, q) => b[p].getWorldPosition(new V3()).distanceTo(b[q].getWorldPosition(new V3())), P = { g, b, i, ref, bind, kid, cut, glove, st: 9 };
    for (const [s, e] of [['L', 1], ['R', -1]]) { const d = new V3(e * 0.45, -0.3, 0.85); hold(s + '_UpperArm', d); hold(s + '_Forearm', d); for (const n of ['Thigh', 'Calf', 'Foot']) hold(`${s}_${n}`); }
    P.A = [len('R_UpperArm', 'R_Forearm'), len('R_Forearm', 'R_Hand')]; P.L = [len('R_Thigh', 'R_Calf'), len('R_Calf', 'R_Foot')];
    const seat = new V3(0, 0.32, kid ? -0.28 : -0.42), sit = () => { src.position.add(seat.clone().sub(local(P, 'Pelvis'))); g.updateMatrixWorld(true); }; sit(); turn(P, 'Pelvis', X, -0.3); sit(); // 앉히기: 엉덩이를 자리에 대고 다리를 앞으로
    turn(P, 'Spine', X, 0.28); turn(P, 'Spine1', X, 0.12); P.sp = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].filter(n => b[n]).map(n => [n, b[n].quaternion.clone()]);
    for (const [s, e] of [['L', 1], ['R', -1]]) { reach(P, s + '_Thigh', s + '_Calf', ...P.L, new V3(e * 0.19, 0.31, Math.min(0.68, local(P, s + '_Thigh').z + (P.L[0] + P.L[1]) * 0.93)), new V3(e * 0.25, 1, 0.2)); aim(P, s + '_Foot', new V3(e * 0.12, 0.8, 0.6)); }
    const put = (a, m, o) => { const q = mesh(a, m, 0, 0, 0, o); q.castShadow = q.receiveShadow = true; return q; };
    put(plastic, new THREE.MeshStandardMaterial({ color: COL[i], roughness: 0.36, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 1.2 }), g); put(black, rubber, g); put(rims, steel, g);
    P.bar = new THREE.Group(); P.bar.position.set(0, 0.77, kid ? 0.31 : 0.29); P.bar.scale.setScalar(1.12); P.bar.rotation.x = -0.6; P.turner = new THREE.Group(); P.bar.add(P.turner); g.add(P.bar); put(barG, chrome, P.turner); put(gripG, rubber, P.turner);
    P.hat = put(hat, new THREE.MeshStandardMaterial({ color: i === 0 ? '#2f86e8' : i === 1 ? '#ffffff' : '#f4a70d', roughness: 0.3, metalness: 0 }), g); mesh(ventG, rubber, 0, 0, 0, P.hat); P.hat.scale.setScalar(kid ? 1.02 : 0.92);
    P.blob = mesh(new THREE.PlaneGeometry(1.35, 2.35).rotateX(-Math.PI / 2), blobM, 0, 0.012, 0.03, g); P.blob.renderOrder = 1;
    P.fire = [-1, 1].map(o => { const f = mesh(flameG, flameM, o * 0.22, 0.2, -0.95, g); f.visible = false; return f; }); return P;
  }
  // ── 보드 탄 사람 ── 다리를 굽혀 낮아지고, 기울인 쪽으로 윗몸이 넘어가며 손이 땅에 닿을 듯 내려간다
  const deckG = L2 => { const s = new THREE.Shape(), a = 0.135, b = L2 / 2; s.moveTo(-a, -b + 0.2); s.quadraticCurveTo(-a, -b, 0, -b); s.quadraticCurveTo(a, -b, a, -b + 0.2); s.lineTo(a, b - 0.2); s.quadraticCurveTo(a, b, 0, b); s.quadraticCurveTo(-a, b, -a, b - 0.2); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.006, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }).rotateX(-Math.PI / 2); };
  const WP = [[0.12, 0.36], [-0.12, 0.36], [0.12, -0.36], [-0.12, -0.36]], wheelsG = mergeGeometries(WP.map(([x, z]) => new THREE.CylinderGeometry(0.052, 0.052, 0.062, 18).rotateZ(Math.PI / 2).translate(x, 0.052, z))), truckG = mergeGeometries([0.36, -0.36].flatMap(z => [new THREE.BoxGeometry(0.2, 0.026, 0.035).translate(0, 0.055, z), new THREE.BoxGeometry(0.07, 0.05, 0.1).translate(0, 0.083, z)])), TOPY = 0.142;
  const SUIT = ['#ff5a1f', '#1f7bff', '#25b35a', '#ffc21a', '#8a4dff', '#ff4f93'];
  function boarder(src, i) {
    const g = new THREE.Group(), b = {}, kid = /Child/.test(WHO[i]); src.scale.setScalar(kid ? 1.26 : 0.97); g.add(src); g.rotation.order = 'YXZ'; scene.add(g);
    src.traverse(o => { if (/^Bip01_/.test(o.name)) b[o.name.slice(6)] = o; if (o.isMesh) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material; m.metalness = 0; m.roughness = 0.82; m.envMapIntensity = 0.7; if (/opacity/i.test(m.name)) { m.alphaTest = 0.4; m.transparent = false; m.side = THREE.DoubleSide; } } });
    g.updateMatrixWorld(true); const ref = {}, bind = {}; for (const k in b) bind[k] = b[k].quaternion.clone(); const len = (p, q) => b[p].getWorldPosition(new V3()).distanceTo(b[q].getWorldPosition(new V3())), P = { g, b, i, ref, bind, kid, src, tk: 0, ln: 0, hd: [new V3(0.4, 0.9, 0), new V3(-0.4, 0.9, 0)] };
    const hold = (n, dir) => { const w = b[n].getWorldQuaternion(new Q4()), d = () => X.clone().applyQuaternion(w).normalize(); if (dir) w.premultiply(new Q4().setFromUnitVectors(d(), dir.clone().normalize())); ref[n] = { q: w, d: d() }; };
    for (const [s, e] of [['L', 1], ['R', -1]]) { const d = new V3(e * 0.5, -0.8, 0); hold(s + '_UpperArm', d); hold(s + '_Forearm', d); for (const n of ['Thigh', 'Calf', 'Foot']) hold(`${s}_${n}`); }
    P.A = [len('R_UpperArm', 'R_Forearm'), len('R_Forearm', 'R_Hand')]; P.L = [len('R_Thigh', 'R_Calf'), len('R_Calf', 'R_Foot')]; P.an = b.R_Foot.getWorldPosition(new V3()).y;
    const put = (a, m, y, o) => { const q = mesh(a, m, 0, y, 0, o); q.castShadow = true; return q; }; P.deck = new THREE.Group(); g.add(P.deck); put(deckG(1.14), new THREE.MeshStandardMaterial({ color: SUIT[i], roughness: 0.5 }), 0.104, P.deck); const top = put(deckG(1.1), new THREE.MeshStandardMaterial({ color: '#1c1d21', roughness: 0.95 }), 0.118, P.deck); top.scale.set(0.94, 0.8, 1);
    put(truckG, steel, 0, P.deck); put(wheelsG, new THREE.MeshStandardMaterial({ color: '#ff8a1c', roughness: 0.5 }), 0, P.deck);
    P.hat = put(hat, new THREE.MeshStandardMaterial({ color: SUIT[i], roughness: 0.28 }), 0, g); mesh(ventG, rubber, 0, 0, 0, P.hat); P.hat.scale.setScalar(kid ? 1.05 : 0.95);
    P.blob = mesh(new THREE.PlaneGeometry(0.75, 1.6).rotateX(-Math.PI / 2), blobM, 0, 0.012, 0, g); P.blob.renderOrder = 1; P.fire = [-1, 1].map(o => { const f = mesh(flameG, flameM, o * 0.1, 0.1, -0.55, g); f.visible = false; return f; }); return P;
  }
  function stance(P, a, s, dt) {
    const b = P.b, k = 1 - Math.exp(-dt * 10); P.tk += (a.tuck - P.tk) * k; P.ln += (clamp(a.steer, -1, 1) - P.ln) * k; const t = a.air ? Math.max(0.35, P.tk * 0.8) : P.tk, st = P.ln, abs = Math.abs(st), leg = P.L[0] + P.L[1], hipY = TOPY + P.an + leg * mix(0.95, 0.5, t), tw = mix(0.5, 0.32, t);
    P.deck.rotation.z = st * 0.16; for (const n of ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head']) if (b[n]) b[n].quaternion.copy(P.bind[n]); P.g.updateMatrixWorld(true);
    const set = () => { P.src.position.add(new V3(-st * mix(0.2, 0.34, t), hipY - abs * 0.06, mix(-0.02, -0.16, t)).sub(local(P, 'Pelvis'))); P.g.updateMatrixWorld(true); };
    turn(P, 'Pelvis', UP, tw); turn(P, 'Pelvis', X, t * 0.6); turn(P, 'Pelvis', FW, st * mix(0.26, 0.36, t)); set(); turn(P, 'Spine', X, 0.06 + t * 0.4); turn(P, 'Spine1', X, t * 0.32); turn(P, 'Spine', FW, st * 0.16); turn(P, 'Spine1', UP, -tw * 0.45); turn(P, 'Head', X, -t * 1.02); turn(P, 'Head', UP, -tw * 0.5 - st * 0.2); turn(P, 'Head', FW, -st * 0.3);
    for (const [q, e, z] of [['L', 1, 0.3], ['R', -1, -0.27]]) { reach(P, q + '_Thigh', q + '_Calf', ...P.L, new V3(e * 0.035 - st * 0.02, TOPY + P.an, z), new V3(e * 0.55 + 0.25, 0.1, 1)); aim(P, q + '_Foot', new V3(0.32, -0.42, 0.85)); }
    [['L', 1], ['R', -1]].forEach(([q, e], i) => {
      const sh = local(P, q + '_UpperArm', new V3()), L2 = P.A[0] + P.A[1], inn = clamp((-st * e - 0.3) / 0.5, 0, 1), out = clamp((st * e - 0.25) / 0.5, 0, 1), w = Math.sin(s * 2.3 + e + P.i) * 0.03;
      const to = sh.clone().add(new V3(e * 0.42, -0.6 + w, 0.1).multiplyScalar(L2)); const back = local(P, 'Pelvis', t1).clone().add(new V3(e * 0.1, 0.13, -0.17)); to.lerp(back, smooth(0.35, 0.8, t) * (1 - Math.max(inn, out))); if (inn) to.lerp(new V3(sh.x + e * 0.25, t > 0.4 ? 0.1 : sh.y - 0.3, sh.z + 0.02), inn); if (out) to.lerp(sh.clone().add(new V3(e * 0.85, 0.28, -0.1).multiplyScalar(L2)), out); if (a.air) to.copy(sh).add(new V3(e * 0.8, 0.35, 0.05).multiplyScalar(L2));
      P.hd[i].lerp(to, k); reach(P, q + '_UpperArm', q + '_Forearm', ...P.A, P.hd[i], new V3(e * 0.8, -0.2, -0.5)); b[q + '_Hand'].quaternion.copy(P.bind[q + '_Hand']);
    });
    P.g.updateMatrixWorld(true); local(P, 'Head', t1);  const f = t * 0.12; P.hat.position.set(t1.x - st * 0.01, t1.y + (P.kid ? 0.112 : 0.095), t1.z + 0.015 + f * 0.1); P.hat.rotation.set(0.02 + f, -st * 0.2 + tw * 0.1, st * 0.2);
  }
  const FIST = new Q4().setFromAxisAngle(FW, -1.25), THUMB = new Q4().setFromAxisAngle(FW, -0.5);
  function steer(P, st) { // 핸들을 돌리고 손이 따라간다
    if (Math.abs(st - P.st) < 0.012) return; P.st = st; const b = P.b; P.turner.rotation.set(0, -st * 0.5, st * 0.5); P.g.updateMatrixWorld(true);
    for (const [n, q] of P.sp) b[n].quaternion.copy(q); b.Spine.updateMatrixWorld(true); turn(P, 'Spine', FW, st * 0.1); turn(P, 'Head', FW, -st * 0.05); turn(P, 'Head', UP, -st * 0.25);
    for (const [s, e] of [['L', 1], ['R', -1]]) {
      const to = P.g.worldToLocal(P.turner.localToWorld(new V3(e * 0.375, 0.1, -0.17))); reach(P, s + '_UpperArm', s + '_Forearm', ...P.A, to, new V3(e * 0.75, -0.65, -0.1)); b[s + '_Hand'].quaternion.copy(P.bind[s + '_Hand']); b[s + '_Hand'].updateMatrixWorld(true); turn(P, s + '_Hand', X, 0.12);
      for (const k in b) if (k.startsWith(s + '_Finger')) b[k].quaternion.copy(P.bind[k]).multiply(k.startsWith(s + '_Finger0') ? THUMB : FIST);
    }
    P.g.updateMatrixWorld(true); local(P, 'Head', t1); P.hat.position.set(t1.x, t1.y + (P.kid ? 0.115 : 0.1), t1.z + 0.012); P.hat.rotation.set(0.02, -st * 0.25, st * 0.05);
  }

  // ── 하늘길 ── 숲 위로 높이 놓인 파란 찻길
  let pts = [], skyMade = null, kit = null; const skyKit = () => kit ||= (() => {
    const P = (c, r, m, o) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, side: THREE.DoubleSide, ...o }), B = THREE.MeshBasicMaterial;
    const road = rep(cv(1024, 1024, (g, w, h) => { // 가로 6.6미터, 세로 8미터
      seed = 31; g.fillStyle = '#34569a'; g.fillRect(0, 0, w, h); grain(g, 'asphalt', 0, 0, w, h, 256, 1);
      for (let i = 0; i < 260; i++) { const x = R() * w, y = R() * h, s = rr(20, 130), c = R() < 0.5 ? '120,150,255' : '8,14,70', a = rr(0.03, 0.1); for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x, y + dy, 0, x, y + dy, s); q.addColorStop(0, `rgba(${c},${a})`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(x - s, y + dy - s, s * 2, s * 2); } }
      for (const x of [0.33, 0.67]) { const q = g.createLinearGradient((x - 0.1) * w, 0, (x + 0.1) * w, 0); q.addColorStop(0, 'rgba(8,12,50,0)'); q.addColorStop(0.5, 'rgba(8,12,50,.22)'); q.addColorStop(1, 'rgba(8,12,50,0)'); g.fillStyle = q; g.fillRect(0, 0, w, h); }
      g.fillStyle = '#f5f7fb'; g.fillRect(w / 2 - 13, 120, 26, 420); g.fillStyle = '#ffc21a'; for (const x of [58, w - 82]) for (const y of [60, 572]) g.fillRect(x, y, 24, 230);
      for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(38,66,128,${rr(0.25, 0.8)})`; const x = [w / 2, 70, w - 70][R() * 3 | 0] + rr(-16, 16); g.beginPath(); g.ellipse(x, R() * h, rr(0.6, 3), rr(0.8, 4), R() * 3, 0, 7); g.fill(); } // 닳은 선
      g.lineCap = 'round'; for (let i = 0; i < 11; i++) { const x = rr(0.14, 0.86) * w, y = R() * h, l = rr(160, 620), b = rr(-46, 46); g.strokeStyle = `rgba(10,12,24,${rr(0.13, 0.34)})`; g.lineWidth = rr(9, 17); for (const o of [0, 92]) for (const dy of [-h, 0, h]) { g.beginPath(); g.moveTo(x + o, y + dy); g.quadraticCurveTo(x + o + b, y + dy + l / 2, x + o + b * 0.4, y + dy + l); g.stroke(); } } // 타이어 자국
      for (const y of [0, h / 2]) { g.fillStyle = 'rgba(8,12,30,.75)'; g.fillRect(0, y, w, 7); g.fillStyle = 'rgba(190,210,255,.28)'; g.fillRect(0, y + 7, w, 3); for (let x = 26; x < w; x += 108) for (const o of [-20, 28]) { const Y = (y + o + h) % h; g.fillStyle = 'rgba(6,10,26,.6)'; g.beginPath(); g.arc(x, Y + 1.5, 8, 0, 7); g.fill(); g.fillStyle = '#9fb0cc'; g.beginPath(); g.arc(x, Y, 5.5, 0, 7); g.fill(); } } // 이음매와 볼트
      for (const x of [0, w - 34]) { const q = g.createLinearGradient(x, 0, x + 34, 0); q.addColorStop(x ? 0 : 1, 'rgba(6,10,26,0)'); q.addColorStop(x ? 1 : 0, 'rgba(6,10,26,.6)'); g.fillStyle = q; g.fillRect(x, 0, 34, h); }
    })), gloss = rep(cv(256, 256, (g, w, h) => { seed = 8; g.fillStyle = 'rgb(0,176,0)'; g.fillRect(0, 0, w, h); for (let i = 0; i < 46; i++) { const x = R() * w, y = R() * h, s = rr(14, 60), c = R() < 0.55 ? 70 : 235; for (const dx of [-w, 0, w]) for (const dy of [-h, 0, h]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, s); q.addColorStop(0, `rgba(0,${c},0,.55)`); q.addColorStop(1, `rgba(0,${c},0,0)`); g.fillStyle = q; g.fillRect(0, 0, w, h); } } })), tread = rep(cv(256, 128, (g, w, h) => { // 타이어: 가로가 둘레, 세로가 단면
      g.fillStyle = '#34363b'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181b'; for (let i = 0; i < 16; i++) { g.save(); g.translate(i * 16 + 4, 0); g.transform(1, 0, 0.35, 1, 0, 0); g.fillRect(0, 0, 6, 26); g.fillRect(-14, h - 26, 6, 26); g.restore(); } g.fillStyle = '#121316'; for (const y of [30, h - 34]) g.fillRect(0, y, w, 4); g.fillStyle = '#4a4d54'; for (const y of [38, h - 42]) g.fillRect(0, y, w, 3); g.fillStyle = 'rgba(150,135,110,.2)'; for (let i = 0; i < 60; i++) g.fillRect(R() * w, R() * h, rr(4, 26), rr(1, 5));
    }));
    gloss.colorSpace = THREE.NoColorSpace; const roadN = groundN.clone(); rep(roadN); roadN.repeat.set(3, 3.6);
    const check = cv(256, 192, (g, w, h) => { for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? '#15171b' : '#f6f6f4'; g.fillRect(i * 32, j * 32, 32, 32); } });
    const board = d => rep(cv(1024, 128, (g, w, h) => { g.fillStyle = '#ffb514'; g.fillRect(0, 0, w, h); g.fillStyle = '#17181b'; g.fillRect(0, 0, w, 9); g.fillRect(0, h - 9, w, 9); g.font = '900 74px "Pretendard Variable","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('꽉 잡아요!', 250, h / 2 + 5); g.lineWidth = 22; g.strokeStyle = '#17181b'; for (let i = 0; i < 6; i++) { const x = 540 + i * 82; g.beginPath(); g.moveTo(x - 16 * d, 30); g.lineTo(x + 18 * d, 64); g.lineTo(x - 16 * d, 98); g.stroke(); } }));
    const paint = word => cv(1024, 256, (g, w, h) => { g.font = 'italic 900 190px "Pretendard Variable","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = '#ffb514'; g.strokeText(word, w / 2, h / 2 + 10); g.fillStyle = '#fff'; g.fillText(word, w / 2, h / 2 + 10); });
    const top = word => cv(1024, 200, (g, w, h) => { g.fillStyle = '#17181b'; g.fillRect(0, 0, w, h); g.fillStyle = '#ffb514'; g.fillRect(0, h - 26, w, 26); g.fillRect(0, 0, w, 14); for (const x0 of [0, w - 160]) for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { g.fillStyle = (i + j) % 2 ? '#17181b' : '#f6f6f4'; g.fillRect(x0 + i * 32, 14 + j * 32, 32, 32); } g.font = 'italic 900 138px "Pretendard Variable","Malgun Gothic",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ffd24a'; g.fillText(word, w / 2, h / 2 + 2); });
    const glow = c => new B({ color: c, toneMapped: false }), dark = P('#1b1d21', 0.5, 0.1), yel = P('#ffb514', 0.5, 0.05), checkM = new B({ map: check, side: THREE.DoubleSide }), bar = new THREE.BoxGeometry(1, 1, 1), bulb = new THREE.SphereGeometry(0.12, 14, 10);
    const gate = word => { const g = new THREE.Group(), X0 = HW + 1.15; mesh(new THREE.BoxGeometry(6.4, 1.35, 0.5), [yel, yel, yel, dark, new B({ map: top(word), toneMapped: false }), new B({ map: top(word), toneMapped: false })], 0, 5, 0, g);
      for (const o of [-1, 1]) { mesh(new THREE.BoxGeometry(0.75, 3.4, 0.6), dark, o * X0, 1.7, 0, g); mesh(new THREE.BoxGeometry(0.16, 3.4, 0.64), yel, o * (X0 - 0.36), 1.7, 0, g); const k = mesh(new THREE.BoxGeometry(0.75, 2.5, 0.6), dark, o * (X0 - 0.63), 4.3, 0, g); k.rotation.z = o * 0.72; ['#ff3b30', '#ffcc00', '#34c759'].forEach((c, i) => mesh(bulb, glow(c), o * X0, 2.7 - i * 0.36, 0.34, g)); const f = mesh(new THREE.PlaneGeometry(1.7, 1.2), checkM, o * 2.4, 6.5, 0, g); f.rotation.z = o * 0.14; mesh(bar, steel, o * 1.55, 6.3, 0, g).scale.set(0.05, 1.9, 0.05); }
      g.visible = false; scene.add(g); return g; };
    const decal = word => new THREE.MeshBasicMaterial({ map: paint(word), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    return { road: P('#ffffff', 0.95, 0, { map: road, roughnessMap: gloss, normalMap: roadN, normalScale: new THREE.Vector2(0.5, 0.5), envMapIntensity: 0.85 }), dark: P('#4c5258', 0.7, 0.3), rail: P('#c3c9ce', 0.4, 0.6), tireM: new THREE.MeshStandardMaterial({ map: tread, color: '#c9ccd2', roughness: 0.82 }), tire: new THREE.TorusGeometry(0.29, 0.135, 12, 26), post: new THREE.CylinderGeometry(0.035, 0.035, 1, 6).translate(0, 0.5, 0), leg: new THREE.CylinderGeometry(0.13, 0.13, 1, 8).translate(0, 0.5, 0), bar, checkM, flag: new THREE.PlaneGeometry(1.15, 0.8).translate(0.6, 0, 0), fwd: new B({ map: board(1), side: THREE.DoubleSide, toneMapped: false }), back: new B({ map: board(-1), side: THREE.DoubleSide, toneMapped: false }), gates: [gate('출발!'), gate('도착!')], go: decal('가자 가자!') };
  })();
  const inst = (geo, mat, list, g, cast) => { if (!list.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length); list.forEach((q, i) => m.setMatrixAt(i, q)); m.receiveShadow = !!cast; g.add(m); };
  const spin = (x, y, z, ry, rz, sx, sy, sz) => { dummy.position.set(x, y, z); dummy.rotation.set(0, ry, rz); dummy.scale.set(sx, sy, sz); dummy.updateMatrix(); const m = dummy.matrix.clone(); dummy.scale.set(1, 1, 1); dummy.rotation.set(0, 0, 0); return m; };
  const floor = (x, z) => { // 숲 바닥: 길보다 늘 낮고, 멀어질수록 산비탈로 올라간다
    const c = 0.3 + 0.2 * Math.sin(x * 0.012 + T.seed % 5) * Math.sin(z * 0.014 + T.seed % 3), deep = 8 + 2.5 * Math.sin(x * 0.02 + z * 0.017); let h = 1e9; for (const q of pts) { const d = Math.hypot(q[0] - x, q[2] - z), v = q[1] - deep + c * Math.max(0, d - 7); if (v < h) h = v; }
    return h + 0.7 * Math.sin(x * 0.11) * Math.sin(z * 0.13);
  };
  const hits = (x, z, w, top) => pts.some(q => (q[0] - x) ** 2 + (q[2] - z) ** 2 < (w / 2 + HW + 1.4) ** 2 && top > q[1] - 0.8 && top < q[1] + 30); // 나무가 찻길을 뚫는지
  function skyChunk(c) {
    const K = skyKit(), g = new THREE.Group(), s0 = Math.max(0, c * CH - 30), s1 = c * CH + 20, n = s1 - s0, at = (s, d, y = 0) => { const p = T.pos(s, d); return [p.x, p.y + y, p.z]; }, own = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.receiveShadow = true; m.userData.own = true; g.add(m); return m; }, E = HW + 0.62;
    own(strip(n, 4, (i, j) => at(s0 + i, (j / 4 - 0.5) * 2 * E), (i, j) => [0.5 + (j / 4 - 0.5) * E / HW, (s0 + i) / 8]), K.road);
    own(strip(n, 1, (i, j) => at(s0 + i, (j ? -1 : 1) * E, -0.4), () => [0, 0]), K.dark); for (const o of [-1, 1]) { own(strip(n, 1, (i, j) => at(s0 + i, o * E, j ? 0.02 : -0.4), () => [0, 0]), K.dark); for (const y of [0.62, 1.12]) own(strip(n, 2, (i, j) => at(s0 + i, o * (E - 0.04 + (j === 1 ? 0.05 : 0)), y + j * 0.04), () => [0, 0]), K.rail); }
    seed = 1 + (T.seed + c * 6007) % 2147483000; R(); const tires = [], posts = [], legs = [], bars = [], flags = [];
    for (const o of [-1, 1]) { for (let s = s0; s < s1; s += 0.86) { const p = T.pos(s, o * (HW + 0.16)); tires.push(spin(p.x, p.y + 0.4, p.z, -p.h + Math.PI / 2 + rr(-0.25, 0.25), 0, 1, rr(0.94, 1.06), 1)); } for (let s = s0; s < s1; s += 2.5) { const p = T.pos(s, o * E); posts.push(spin(p.x, p.y, p.z, 0, 0, 1, 1.16, 1)); } }
    for (let s = s0 + 5; s < s1; s += 12.5) { const o = (s / 12.5 | 0) % 2 ? 1 : -1, p = T.pos(s, o * E); posts.push(spin(p.x, p.y, p.z, 0, 0, 1.1, 3.5, 1.1)); flags.push(spin(p.x, p.y + 3.05, p.z, -p.h + (o > 0 ? 0.5 : Math.PI - 0.5), 0, 1, 1, 1)); }
    for (let s = s0 + 6; s < s1; s += 12.5) { // 길을 받치는 쇠기둥. 아래로 다른 길이 지나가면 세우지 않는다
      const a = T.pos(s, -E + 0.3), b = T.pos(s, E - 0.3), m = T.pos(s), W2 = 2 * E - 0.6; if (pts.some(q => q[1] < m.y - 5 && (q[0] - m.x) ** 2 + (q[2] - m.z) ** 2 < 90)) continue;
      const fa = floor(a.x, a.z) - 1, fb = floor(b.x, b.z) - 1; legs.push(spin(a.x, fa, a.z, 0, 0, 1, a.y - 0.3 - fa, 1), spin(b.x, fb, b.z, 0, 0, 1, b.y - 0.3 - fb, 1)); const q = 4.5; for (let y = m.y - 0.6, i = 0; y - q > Math.min(fa, fb) && i < 5; y -= q, i++) { const l = Math.hypot(W2, q), an = Math.atan2(q, W2); bars.push(spin(m.x, y - q / 2, m.z, -m.h, i % 2 ? an : -an, l, 0.11, 0.11), spin(m.x, y, m.z, -m.h, 0, W2, 0.14, 0.14)); } }
    inst(K.tire, K.tireM, tires, g, true); inst(K.post, K.rail, posts, g); inst(K.leg, K.rail, legs, g); inst(K.bar, K.rail, bars, g); inst(K.flag, K.checkM, flags, g);
    const p = T.pos((s0 + s1) / 2); return { g, s0, s1, p: new V3(p.x, p.y, p.z) };
  }
  function skyLand(out) { // 숲: 48미터 네모로 나눈 땅과 나무
    const S = 48, done = new Set(); for (const q of pts) for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) if (i * i + j * j < 11) done.add((Math.round(q[0] / S) + i) + ',' + (Math.round(q[2] / S) + j)); const all = pts;
    for (const key of done) {
      const [ix, iz] = key.split(',').map(Number), g = new THREE.Group(), x0 = (ix - 0.5) * S, z0 = (iz - 0.5) * S, cx = ix * S, cz = iz * S; pts = all.filter(q => Math.hypot(q[0] - cx, q[2] - cz) < 260); let near = 1e9; for (const q of pts) near = Math.min(near, Math.hypot(q[0] - cx, q[2] - cz));
      const m = new THREE.Mesh(strip(8, 8, (i, j) => { const x = x0 + j * S / 8, z = z0 + (8 - i) * S / 8; return [x, floor(x, z), z]; }, (i, j) => [(x0 + j * 6) / 2.1, (z0 + (8 - i) * 6) / 2.4], () => 0), landM); m.userData.own = true; g.add(m);
      seed = 1 + Math.abs(ix * 7351 + iz * 3571 + T.seed) % 2147483000; R(); const A = [], B = [];
      for (let i = 0; i < (near < 70 ? 46 : 26); i++) { const x = x0 + R() * S, z = z0 + R() * S, h = rr(7, 15), w = h * 0.54, y = floor(x, z); if (hits(x, z, w, y + h)) continue; A.push([x, y - h * 0.03, z, w, h, (R() * 4 | 0) + 0.5, rr(0.82, 1.3) * (R() < 0.5 ? -1 : 1)]); }
      for (let i = 0; i < (near < 60 ? 46 : 8); i++) { const x = x0 + R() * S, z = z0 + R() * S, h = rr(1.6, 4.2), w = h * 1.35, y = floor(x, z); if (hits(x, z, w, y + h)) continue; B.push([x, y - h * 0.05, z, w, h, [0, 2, 1, 2][R() * 4 | 0] + 0.5, rr(0.9, 1.4) * (R() < 0.5 ? -1 : 1)]); }
      plants(A, treeM, g); plants(B, bushM, g); out.push({ g, p: new V3(cx, floor(cx, cz), cz), land: true });
    } pts = all;
  }
  function skyWorld() {
    const K = skyKit(); pts = []; for (let s = 0; s < T.N; s += 4) { const p = T.pos(s); pts.push([p.x, p.y, p.z]); }
    for (let c = 0; c * CH - 30 < T.LEN + 240; c++) chunks.push(skyChunk(c)); skyLand(chunks); for (const q of chunks) scene.add(q.g);
    const lay = (mat, b, e, o, y0, y1, u) => { const q = new THREE.Mesh(strip(e - b, 1, (i, j) => { const a = T.pos(b + i, o); return [a.x, a.y + (j ? y1 : y0), a.z]; }, (i, j) => [u * i / 8, j]), mat); q.userData.own = true; roadside.add(q); };
    for (let s = 20; s < T.LEN; s++) { if (Math.abs(T.k(s)) < 0.016) continue; const g = Math.sign(T.k(s)); let e = s; while (e < T.LEN && T.k(e) * g > 0.013) e++; if (e - s > 8) lay(g > 0 ? K.fwd : K.back, s - 4, e + 2, -g * (HW + 0.5), 0.72, 1.62, g); s = e; } // 굽은 길 바깥쪽 노란 안내판
    const d = new THREE.Mesh(strip(6, 4, (i, j) => { const a = T.pos(T.START + 7 + i * 0.5, (j / 4 - 0.5) * 6); return [a.x, a.y + 0.02, a.z]; }, (i, j) => [j / 4, i / 6]), K.go); d.userData.own = true; d.renderOrder = 1; roadside.add(d);
  }
  const crew = men.map(board ? boarder : rider), barO = [], padO = [], roadside = new THREE.Group(); scene.add(roadside);
  const wipe = o => o.traverse(q => { if (q.userData.own) q.geometry.dispose(); if (q.isInstancedMesh) q.dispose(); });
  function reset(m) { // 새 길
    for (const c of chunks) { scene.remove(c.g); wipe(c.g); } wipe(roadside); roadside.children.forEach(q => { if (q.userData.drop) q.dispose(); }); roadside.clear(); bob.length = 0; T = m.track; world = m; chunks = []; props = K && (props || makeProps(K, 7, { gap: s => s < 6 })); const sky = T.map === 'sky';
    illuminate(K || (board ? coast : sky ? skyRide : forest));
    sky ? padPaint('#00b84a', '#d8ff3e') : padPaint('#0b4dff', '#7df3ff'); if (sky) skyWorld(); else for (let c = 0; c * CH - 30 < T.LEN + 240; c++) { const q = chunk(c); chunks.push(q); scene.add(q.g); }
    const signs = sky ? skyKit().gates : gates; for (const q of [...gates, ...(kit?.gates || [])]) q.visible = signs.includes(q);
    [T.START, T.LEN].forEach((s, i) => { const p = T.pos(s), g = signs[i]; g.position.set(p.x, p.y, p.z); g.rotation.y = -p.h; });
    for (const r of T.ramps) { const a = T.pos(r.s + T.UP + 1), g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = -a.h; const w = mesh(arrowG, postM, 0, 7.4, 0, g); w.scale.setScalar(1.7); mesh(arrowG, arrowE, 0, 0, 0, w).scale.set(1.16, 1.14, 1.6); bob.push(w); roadside.add(g); }
    padO.length = 0; for (const p of T.pads) { const q = new THREE.Mesh(strip(22, 1, (i, j) => { const a = T.pos(p.s - 5 + i * 0.5, p.d + (j - 0.5) * 4); return [a.x, a.y + 0.025, a.z]; }, (i, j) => [j, i / 7]), padM); q.userData.own = true; q.renderOrder = 2; roadside.add(q);
      const a = T.pos(p.s + 2, p.d), g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = -a.h; mesh(hoopG, hoopM, 0, 0.05, 0, g); mesh(haloG, haloM, 0, 0.05, 0, g).renderOrder = 4; const w = mesh(arrowG, arrowM, 0, 4, 0, g); w.scale.setScalar(1.9); mesh(beamG, beamM, 0, 0, 0, g).renderOrder = 4; mesh(arrowG, arrowE, 0, 0, 0, w).scale.set(1.16, 1.14, 1.6); bob.push(w); roadside.add(g); if (board) padO.push(g); }
    for (const r of T.ramps) { { const a = T.pos(r.s + T.UP + 1), g = new THREE.Group(); g.position.set(a.x, a.y, a.z); g.rotation.y = -a.h; mesh(jumpG, jumpM, 0, 5.4, 0, g); for (const o of [-1, 1]) mesh(postG, postM, o * (HW + 0.5), 3, 0, g); roadside.add(g); }
      const n = 8, up = t => T.TOP * t ** 1.3, at = (s, d, y) => { const a = T.pos(s, d); return [a.x, a.y + y, a.z]; }, W2 = HW - 0.02; const top = new THREE.Mesh(strip(n, 4, (i, j) => at(r.s + T.UP * i / n, (j / 2 - 1) * W2, up(i / n) + 0.03), (i, j) => [j / 4, i / n]), rampM); top.userData.own = true; roadside.add(top);
      const back = new THREE.Mesh(strip(1, 4, (i, j) => at(r.s + T.UP, (j / 2 - 1) * W2, i ? up(1) + 0.03 : 0), (i, j) => [j / 4, 0.02]), rampM); back.userData.own = true; roadside.add(back); for (const o of [-1, 1]) { const e = new THREE.Mesh(strip(n, 1, (i, j) => at(r.s + T.UP * i / n, o * W2, j ? up(i / n) + 0.03 : 0), () => [0.02, 0.02]), rampM); e.userData.own = true; roadside.add(e); } }
    for (const q of T.tunnels) { const n = q.e - q.s, TW = HW + 0.62, TH = 4.7, arc = (s, u, y0 = 0) => { const a = T.pos(s, -Math.cos(u * Math.PI) * TW); return [a.x, T.pos(s).y + y0 + Math.sin(u * Math.PI) ** 0.62 * TH, a.z]; };
      const roof = new THREE.Mesh(strip(n, 14, (i, j) => arc(q.s + i, j / 14), (i, j) => [j / 14, i]), roofM); roof.userData.own = true; roof.renderOrder = 3; roadside.add(roof);
      const ribs = new THREE.Mesh(mergeGeometries(Array.from({ length: n / 6 + 1 }, (_, i) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 15 }, (_, j) => new V3(...arc(q.s + i * 6, j / 14)))), 28, 0.06, 6))), steel); ribs.userData.own = true; roadside.add(ribs);
      const F = new THREE.InstancedMesh(flagG, flagM, Math.floor(n / 1.6) * 6); let c = 0; for (let i = 0; i < Math.floor(n / 1.6); i++) for (let j = 0; j < 6; j++) { const s = q.s + 0.8 + i * 1.6, u = 0.2 + j * 0.12, v = arc(s, u); dummy.position.set(v[0], v[1] - 0.12, v[2]); dummy.rotation.set(0, -T.pos(s).h + Math.sin(i * 7.1 + j * 3.3) * 0.25, 0); dummy.updateMatrix(); F.setMatrixAt(c++, dummy.matrix); } F.frustumCulled = false; roadside.add(F); F.userData.drop = true; }
    for (let s = sky || board ? 1e9 : 40, last = -99; s < T.LEN - 30; s += 2) { if (Math.abs(T.k(s)) < 0.021 || s - last < 90) continue; let e = s; while (Math.abs(T.k(e)) > 0.008 && e < T.LEN) e++; let b = s; while (Math.abs(T.k(b)) > 0.008) b--; last = e; const q = new THREE.Mesh(strip(e - b, 2, (i, j) => { const a = T.pos(b + i, (j - 1) * (HW - 0.01)); return [a.x, a.y + 0.012, a.z]; }, (i, j) => [j / 2, i / 6.6]), greenM); q.userData.own = true; q.renderOrder = 1; q.receiveShadow = true; roadside.add(q); s = e; } // 굽은 길의 초록 칠
    barO.length = 0;  for (const r of T.bars || []) { const p = T.pos(r.s), g = new THREE.Group(); g.position.set(p.x, p.y, p.z); g.rotation.y = -p.h; for (const o of [-1, 1]) mesh(limbG, limbM[0], o * (HW + 0.2), 0, 0, g); mesh(beamB, limbM[1], 0, 1.46, 0, g); mesh(signB, limbM[2], 0, 2.32, 0, g); const w = mesh(arrowG, arrowM, 0, 4.4, 0, g); w.scale.setScalar(1.9); mesh(arrowG, arrowE, 0, 0, 0, w).scale.set(1.16, 1.14, 1.6); bob.push(w); roadside.add(g); barO.push(g); }
    if (coins) { scene.remove(coins); coins.dispose(); } coins = new THREE.InstancedMesh(coinG, coinM, 60); coins.frustumCulled = false; scene.add(coins); T.coins.forEach(c => { const a = T.pos(c.s, c.d); c.x = a.x; c.h = a.y + c.y; c.z = a.z; });
    let end = -99; for (let s = sky ? 1e9 : 50; s < T.LEN - 10; s += 4) { const k = T.k(s + 14); if (Math.abs(k) < 0.02 || s - end < 45) continue; end = s; const [x, y, z] = spot(s + 12, k > 0 ? -1 : 1, 0.75), g = new THREE.Group(); mesh(plate, signM, 0, 2.2, 0.05, g).scale.x = k > 0 ? 1 : -1; mesh(pole, steel, 0, 0, 0, g); g.position.set(x, y - 0.1, z); g.rotation.y = -T.pos(s).h; roadside.add(g); }
    look.forEach(l => { l.h = null; }); slow = seen = was = last = 0;
  }

  // ── 그리기 ──
  const cams = [0, 1].map(() => new THREE.PerspectiveCamera(60, 1, 0.07, 420)), look = [{}, {}]; cams.forEach(c => { c.rotation.order = 'YXZ'; }); let W = 0, H = 0, ratio = 1, last = 0, slow = 0, seen = 0, was = 0, old = 1, fixed = false;
  function place(P, a, s, dt) {
    const p = T.pos(a.s, a.d), g = P.g; P.lean = mix(P.lean || 0, clamp(a.steer * 0.07, -0.1, 0.1), 1 - Math.exp(-dt * 8)); if (board) P.lean = 0; const b = Math.sin(a.s * 7.3) * 0.004 * clamp(a.v / 10, 0, 1);
    const on = T.ground(a.s); P.nose = mix(P.nose || 0, a.air ? clamp(a.vy * 0.05, -0.12, 0.2) : on > 0 ? 0.16 : 0, 1 - Math.exp(-dt * 10)); P.blob.position.y = 0.012 - a.y + on; g.position.set(p.x, p.y + b + a.y, p.z); g.rotation.set(-Math.atan(p.sl) - P.nose + Math.sin(s * 47) * a.shake * 0.015, Math.PI - p.h - a.yaw, P.lean + Math.sin(s * 53) * a.shake * 0.03); g.updateMatrixWorld(true);
  }
  function eye(i, P, a, s, aspect, dt) { // 탄 사람의 눈
    const c = cams[i], L = look[i], n = T.pos(a.s + 7 + a.v * 0.35), g = P.g, k = 1 - Math.exp(-dt * 6), me = T.pos(a.s).h + a.yaw, h0 = Math.atan2(n.x - g.position.x, -(n.z - g.position.z)) - me, h = me + Math.atan2(Math.sin(h0), Math.cos(h0)); if (L.h == null) { L.h = h; L.f = 70; L.b = 0; }
    L.h += (mix(me, h, 0.62) - L.h) * k; const fast = s - a.boost < 1 + a.lv * 0.3; L.f += ((fast ? 78 + a.lv * 4 : 70 + clamp((a.v - 10) * 0.7, 0, 7)) - L.f) * (1 - Math.exp(-dt * 5)); L.b += (-a.steer * 0.055 - L.b) * k;
    const narrow = aspect < 1.25, j = a.shake * 0.02; c.fov = L.f + (narrow ? 11 : 0); c.aspect = aspect; c.position.copy(g.localToWorld(t1.set(0, 1.2, narrow ? -0.4 : -0.34))); c.position.x += Math.sin(s * 61) * j; c.position.y += Math.sin(s * 71) * j + Math.sin(a.s * 5.1) * 0.0035;
    c.rotation.set(Math.atan(n.sl) * 0.8 - (narrow ? 0.29 : 0.27) + (a.air ? -0.05 : 0), -L.h, L.b); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  }
  function chase(i, P, a, s, aspect, dt) { // 보드: 바로 뒤에서 낮게 따라가는 눈
    const c = cams[i], L = look[i], narrow = aspect < 1.25, back = narrow ? 4.6 : 4.1, b = T.pos(Math.max(0, a.s - back), a.d), n = T.pos(a.s + 7 + a.v * 0.2, a.d * 0.75), k = 1 - Math.exp(-dt * 7), hot = s - a.boost < 1 + a.lv * 0.3; if (L.h == null) { L.d = a.d; L.y = 0; L.f = 62; L.b = 0; L.h = 1; } L.d += (a.d - L.d) * (1 - Math.exp(-dt * 6)); L.y += (a.y * 0.7 - L.y) * k; L.f += ((hot ? 80 : 58 + clamp((a.v / world.base - 0.55) * 17, 0, 16)) - L.f) * (1 - Math.exp(-dt * 4)); L.b += (-a.steer * 0.11 - L.b) * k;
    const e = T.pos(Math.max(0, a.s - back), L.d), low = a.tuck * 0.28, j = a.shake * 0.05; c.fov = L.f + (narrow ? 6 : 0); c.aspect = aspect; c.position.set(e.x + Math.sin(s * 61) * j, e.y + 1.75 - low + L.y + Math.sin(s * 71) * j, e.z); const dx = n.x - e.x, dy = n.y + 0.75 + L.y - c.position.y, dz = n.z - e.z; c.rotation.set(Math.atan2(dy, Math.hypot(dx, dz)) - 0.03, Math.atan2(-dx, -dz), L.b); c.updateProjectionMatrix(); c.updateMatrixWorld(true);
  }
  return {
    hands(i, n) { // 화면에 보이는 내 두 손의 자리(0~1)
      const P = crew[n > 1 ? i : 0], c = cams[i]; return ['L', 'R'].map(k => { const b = P.b[k + '_Finger2'] || P.b[k + '_Hand']; if (!b) return null; b.getWorldPosition(t1).project(c); return [(t1.x + 1) / 2, (1 - t1.y) / 2]; }); },
    renderer, scene, crew, cams, reset, get ratio() { return ratio; }, dark: !!K && (K.sky.stars || 0) > 0.3 || ['snow', 'rain'].includes(K?.weather), free: null,
    resize(w, h) { W = w; H = h; renderer.setPixelRatio(1); renderer.setSize(Math.round(w * ratio), Math.round(h * ratio), false); },
    render(m, s, W1, H1, real) {
      if (m !== world) reset(m); if (W1 !== W || H1 !== H) this.resize(W1, H1); const dt = last ? clamp(real - last, 0, 0.1) : 0.03; last = real; uT.value = real % 1000; padT.offset.y = -(real * 1.6) % 1; bob.forEach((w, i) => { w.position.y = w.userData.y ||= w.position.y; w.position.y = w.userData.y + Math.sin(real * 6 + i) * 0.3; }); haloM.opacity = 0.42 + 0.22 * Math.sin(real * 9);
      if (!fixed) { seen += dt; slow++; if (seen > 3) { const ms = seen / slow; if (was && ms > was * 0.88) { ratio = old; fixed = true; this.resize(W, H); } else if (ms > 0.036 && W * ratio > 1300) { was = ms; old = ratio; ratio *= 0.8; this.resize(W, H); } else was = 0; seen = slow = 0; } } // 느리면 조금 흐리게
      const me = m.a.filter(a => a.human), map = m.n > 1 ? [0, 1, 2, 3, 4, 5] : [0, 2, 3, 4, 5, 1];
      m.a.forEach((a, i) => { const P = crew[map[i]], near = me.some(b => a.s - b.s > -6 && a.s - b.s < 150); P.g.visible = near; if (near) { place(P, a, s, dt); const hot = s - a.boost < 1 + a.lv * 0.35; P.fire.forEach((f, q) => { f.visible = hot; f.scale.set(board ? 0.45 : 1, board ? 0.45 : 1, (board ? 0.2 : 0) + 0.7 * (board ? 0.6 : 1) + 0.5 * Math.abs(Math.sin(s * 43 + q))); }); if (board) { stance(P, a, s, dt); return; } P.glove.value.set(...a.hands.map(h => a.human ? (s - h < 0.6 ? 1 : 0.5) : 0)); if (P.st === 9 || me.some(b => a.s - b.s < 45)) steer(P, clamp(a.steer, -1, 1)); } });
      const w = Math.round(W * ratio), h = Math.round(H * ratio);
      for (let i = 0; i < m.n; i++) {
        const x = Math.round(i * w / m.n), cw = Math.round((i + 1) * w / m.n) - x, P = crew[map[i]], a = m.a[i], hide = !this.free && !board; (board ? chase : eye)(i, P, a, s, cw / h, dt); const c = this.free || cams[i]; if (this.free) { c.aspect = cw / h; c.updateProjectionMatrix(); }
        for (const q of chunks) q.g.visible = q.p ? q.p.distanceTo(c.position) < (q.land ? 215 : 190) : q.s1 > a.s - 8 && q.s0 < a.s + SEE; far.position.set(c.position.x, c.position.y - 8, c.position.z); if (hide) { P.cut.value = 1; P.hat.visible = false; }
        { let q = 0; for (let j = 0; j < T.coins.length && q < 60; j++) { const e = T.coins[j]; if (e.s < a.s - 2 || e.s > a.s + 130 || a.took.has(j)) continue; dummy.position.set(e.x, e.h, e.z); dummy.rotation.y = real * 3.2 + j * 0.5; dummy.updateMatrix(); coins.setMatrixAt(q++, dummy.matrix); } coins.count = q; coins.instanceMatrix.needsUpdate = true; } // 내가 먹은 동전은 내 화면에서만 사라진다
        if (board) { barO.forEach((o, j) => { o.visible = j >= a.next; }); padO.forEach((o, j) => { const e = T.pads[j].s + 2 - a.s; o.visible = e > -0.5; o.children[3].visible = e > 16; }); m.a.forEach((b, j) => { if (b !== a) { const q = crew[map[j]]; q.was = q.g.visible; if (b.s < a.s - 0.9 && b.s > a.s - 6.5) q.g.visible = false; } }); } // 지난 막대와 바로 뒤에 붙은 사람은 화면을 가려서 숨긴다
        sun.target.position.copy(P.g.position); sun.position.copy(P.g.position).add(SUN); renderer.shadowMap.needsUpdate = true;
        renderer.setViewport(x, 0, cw, h); renderer.setScissor(x, 0, cw, h); renderer.clear(); air?.at(c, real, h); if (props) props.uT.value = real; renderer.render(scene, c); if (hide) { P.cut.value = 0; P.hat.visible = true; } if (board) m.a.forEach((b, j) => { if (b !== a) crew[map[j]].g.visible = crew[map[j]].was; });
      }
    },
  };
}
