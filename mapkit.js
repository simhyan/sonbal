// 맵 꾸미기 도구: 색 입힌 모양, 길가에 늘어놓기, 하늘, 날씨. 맵마다 다른 값은 maps.js에 있다
import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const V3 = THREE.Vector3, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), num = v => { const n = v.toFixed(4); return n.includes('.') ? n : n + '.'; };
export const dusk = K => (K?.sky.stars || 0) > 0.3, tint = (K, c, v = 1) => vec(c.map(q => (dusk(K) ? q * q * 0.8 : q) * v)), snowy = K => (K?.snow || 0) > 0.6 || (K?.snowy || 0) > 0.5 && (c => Math.min(c.r, c.g, c.b) / Math.max(c.r, c.g, c.b) > 0.6)(new THREE.Color(K.cover)) || K?.weather === 'snow'; // 밤에는 나무가 저 혼자 밝지 않게
// 나무마다 다른 꽃빛·단풍빛: 잎만 물들이고 줄기는 그대로 둔다. vH는 나무마다 다른 0~1
export const bloom = K => K?.bloom ? `if(vH<${num(K.bloomMix)}){float q=vH/${num(K.bloomMix)},lu=dot(c.rgb,vec3(.3,.6,.1));vec3 bc=${K.bloom.slice(1).reduce((s, q, i) => `mix(${s},${vec(q)},step(${num((i + 1) / K.bloom.length)},q))`, vec(K.bloom[0]))};k=mix(k,bc*(.1+pow(lu,.6)*1.05)*vB*mix(.7,1.1,vY),smoothstep(-.02,.06,c.g-c.r*.92)*smoothstep(.12,.3,vY));}` : '';
export const HASH = 'vH=fract(sin(dot(floor(iP.xz*9.),vec2(12.9898,78.233)))*43758.5453);';
export const cap = K => snowy(K) ? `k=mix(k,vec3(${dusk(K) ? '.3,.38,.5' : '.82,.88,.95'}),smoothstep(.2,.75,dot(c.rgb,vec3(.3,.6,.1))*1.6+(vY-.5)*.7)*.72);` : ''; // 가지에 쌓인 눈
export const vec = a => `vec3(${a.map(num).join(',')})`;

// ── 모양 ── 조각마다 색이 꼭짓점에 들어 있어서 하나로 묶어도 된다
const M4 = new THREE.Matrix4(), EU = new THREE.Euler(), Q = new THREE.Quaternion();
const done = (g, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, sx = 1, sy = 1, sz = 1) => {
  const q = g.index ? g.toNonIndexed() : g; q.deleteAttribute('uv'); q.applyMatrix4(M4.compose(new V3(x, y, z), Q.setFromEuler(EU.set(rx, ry, rz)), new V3(sx, sy, sz))); const n = q.attributes.position.count, col = new THREE.Color(c), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) col.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); return q;
};
export const kit = {
  box: (w, h, d, c, x, y, z, rx, ry, rz) => done(new THREE.BoxGeometry(w, h, d), c, x, y, z, rx, ry, rz),
  cyl: (a, b, h, c, x, y, z, rx, ry, rz, n = 12) => done(new THREE.CylinderGeometry(a, b, h, n), c, x, y, z, rx, ry, rz),
  cone: (r, h, c, x, y, z, rx, ry, rz, n = 12) => done(new THREE.ConeGeometry(r, h, n), c, x, y, z, rx, ry, rz),
  ball: (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => done(new THREE.SphereGeometry(r, 14, 10), c, x, y, z, 0, 0, 0, sx, sy, sz),
  ring: (r, t, c, x, y, z, rx, ry, rz, arc = Math.PI * 2) => done(new THREE.TorusGeometry(r, t, 8, Math.max(10, Math.round(28 * arc / 6.283)), arc), c, x, y, z, rx, ry, rz),
  rock: (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => { const g0 = new THREE.IcosahedronGeometry(r, 3); g0.deleteAttribute('uv'); g0.deleteAttribute('normal'); const g = mergeVertices(g0), p = g.attributes.position, k = (x || 0) + (z || 0) * 1.7 + r; for (let i = 0; i < p.count; i++) { const a = p.getX(i) / r, b = p.getY(i) / r, e = p.getZ(i) / r, n = 1 + 0.2 * Math.sin(a * 3.1 + k) * Math.sin(b * 2.7 + k * 2) + 0.14 * Math.sin(e * 5.3 + k * 3) + 0.07 * Math.sin(a * 9 + b * 7); p.setXYZ(i, a * r * n, b * r * n, e * r * n); } g.computeVertexNormals(); return done(g, c, x, y, z, 0, 0, 0, sx, sy, sz); },
  lathe: (pts, c, x, y, z, n = 20) => { const g = new THREE.LatheGeometry(pts.map(([r, h]) => new THREE.Vector2(Math.max(r, 0.001), h)), n); return done(g, c, x, y, z); },
  merge: l => mergeGeometries(l.flat(9).filter(Boolean)),
};

// ── 길가에 늘어놓기 ── spot(s, 쪽 -1·1, 길가에서 몇 미터) → [x, y, z, 방향]
export function makeProps(K, seed0, { gap = null } = {}) {
  const uT = { value: 0 }, dm = new THREE.Object3D(), list = (K?.props || []).map((p, i) => { try { const geo = p.build(kit); geo.computeBoundingSphere(); geo.computeBoundingBox(); const bb = geo.boundingBox, foot = Math.max(bb.max.x, -bb.min.x, bb.max.z, -bb.min.z) * 0.75; const M = p.glow ? new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide, toneMapped: false }) : new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.7 });
    M.onBeforeCompile = s => { s.uniforms.uT = uT; s.vertexShader = 'uniform float uT;varying vec3 vPw;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvPw=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;');
      if (!p.glow) s.fragmentShader = 'varying vec3 vPw;float hh(vec3 q){q=fract(q*.3183+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hh(i),hh(i+vec3(1,0,0)),f.x),mix(hh(i+vec3(0,1,0)),hh(i+vec3(1,1,0)),f.x),f.y),mix(mix(hh(i+vec3(0,0,1)),hh(i+vec3(1,0,1)),f.x),mix(hh(i+vec3(0,1,1)),hh(i+vec3(1,1,1)),f.x),f.y),f.z);}\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb*=.72+.26*vn(vPw*.45)+.2*vn(vPw*vec3(2.3,1.1,2.3))+.16*vn(vPw*vec3(9.,5.,9.));'); // 얼룩과 결
      if (p.sway) s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=instanceMatrix[3][0]*.7+instanceMatrix[3][2]*.4;transformed.x+=sin(uT*1.4+ph)*.025*position.y;transformed.z+=cos(uT*1.1+ph)*.018*position.y;'); }; M.customProgramCacheKey = () => 'prop' + !!p.sway + !!p.glow; return { ...p, i, geo, M, foot }; } catch (e) { console.error('맵 모양 안 됨', i, e); return null; } }).filter(Boolean);
  const rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7 + seed0 % 1000) * 43758.5453; return v - Math.floor(v); };
  return { uT, count: list.length, add(g, s0, s1, spot) { // s0~s1 사이에 놓일 것만
    for (const p of list) { const at = []; for (let k = Math.ceil(s0 / p.every) - 1; k * p.every < s1 + p.every; k++) { const r = (j) => rnd(k * 7 + j, p.i + 3), s = (k + 0.15 + r(1) * 0.7) * p.every; if (s < s0 || s >= s1 || k < 0 || gap?.(s, p)) continue; const o = p.over ? 0 : (k + p.i) % 2 ? 1 : -1, u = p.over ? 0 : p.from + r(2) ** (p.to - p.from > 60 ? 1 : 1.5) * (p.to - p.from), q = spot(s, o, u); if (!q) continue; if (!p.over && !p.y && p.foot > 1.5) { const f = p.foot * p.size[1], hs = [[-f, 0], [f, 0], [0, -f], [0, f]].map(([a, b]) => spot(Math.max(1, s + a), o, Math.max(0.5, u + b))?.[1] ?? q[1]); if (p.foot < 12 && Math.max(...hs) - Math.min(...hs) > p.foot * 1.7) continue; q[1] = Math.min(q[1], ...hs); } // 비탈에서도 바닥이 뜨지 않게 가장 낮은 땅에 맞춘다
      const z = p.size[0] + r(3) * (p.size[1] - p.size[0]); dm.position.set(q[0], q[1] + (p.y ? p.y[0] + r(4) * (p.y[1] - p.y[0]) : p.over ? 0 : -0.1 * z), q[2]); dm.rotation.set(0, p.over ? Math.PI - q[3] : -q[3] - o * Math.PI / 2 + (r(5) - 0.5) * (u > 8 ? 0.9 : 0.12), 0); dm.scale.setScalar(p.over ? 1 : z); dm.updateMatrix(); at.push(dm.matrix.clone()); }
      if (!at.length) continue; const m = new THREE.InstancedMesh(p.geo, p.M, at.length); at.forEach((q, i) => m.setMatrixAt(i, q)); m.computeBoundingSphere(); g.add(m); } } };
}

// ── 하늘 ── 한 번 그려서 파노라마로 구워 둔다
const NOISE = `float h(vec3 q){q=fract(q*.3183+.1);q*=17.;return fract(q.x*q.y*q.z*(q.x+q.y+q.z));}
float n(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
float f5(vec3 q){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(q);q=q*2.03+7.1;a*=.5;}return s;}`;
const PHOTO_U = { sky: 0.6001, forest: 0.6182, luge_alps: 0.582, luge_maple: 0.6001, luge_jungle: 0.2544, luge_oasis: 0.5996, sea: 0.5947, skate_sakura: 0.5811, skate_sunset: 0.6675, skate_starlight: 0.6001, alps: 0.5996, glide_canyon: 0.6001, glide_lagoon: 0.6001, glide_aurora: 0.5986, dusk: 0.6069, swing_blossom: 0.5972, swing_noel: 0.6045, swing_stratus: 0.6006, swing_night: 0.5996 }; // 사진 속 해가 있는 가로 자리(0~1)
export function makeHeaven(renderer, scene, far, K) {
  const S = K.sky, C = c => vec(new THREE.Color(c).toArray()), sun = new V3(...K.sun[2]).normalize(), night = (S.stars || 0) > 0.3, cov = 0.69 - 0.37 * (S.cover ?? 0.4);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMappingExposure = K.exposure ?? 1;
  const frag = `${NOISE}
vec3 sky(vec3 d){vec3 sun=${vec(sun.toArray())};float y=max(d.y,0.),sd=clamp(dot(d,sun),0.,1.);vec3 c=mix(${C(S.low)},${C(S.mid)},1.-exp(-6.*y));c=mix(c,${C(S.high)},smoothstep(.12,.86,y));
${night ? `vec3 w=d*210.;vec3 ce=floor(w);float st=h(ce+3.);vec3 of=fract(w)-.5;c+=vec3(.9,.95,1.1)*step(${num(1 - 0.022 * S.stars)},st)*(1.-smoothstep(.04,.42,length(of)))*smoothstep(.02,.2,d.y)*(.4+1.5*h(ce+9.));float lat=dot(d,normalize(vec3(.55,-.35,.75)));float mw=exp(-11.56*lat*lat);c+=vec3(.035,.044,.08)*mw*smoothstep(.35,.75,f5(d*5.+2.))*smoothstep(.0,.3,d.y)*${num(S.stars)};` : ''}
${S.aurora ? `for(int i=0;i<3;i++){float fi=float(i),az=atan(d.x,-d.z)+fi*.35,wv=.3+fi*.13+.1*sin(az*2.3+fi*2.)+.05*sin(az*6.1+fi);float e=d.y-wv,r=smoothstep(0.,.02,e)*exp(-max(e,0.)*(5.5+fi))*(.45+.75*n(vec3(az*13.,fi*5.,1.)))*(.5+.6*n(vec3(az*2.,fi*3.,4.)));c+=mix(vec3(.08,.95,.48),vec3(.5,.16,.85),smoothstep(.0,.34,e))*r*.75*${num(S.aurora)};}` : ''}
vec3 glow=${C(S.glow)};
float distSun=length(d-sun);
c+=glow*(.18*pow(sd,8.)+.52*exp(-12.*distSun))*${night ? '.12' : '1.'};
${night ? 'c=mix(c,glow*(.86+.45*n(d*320.)),1.-smoothstep(.012,.015,distSun));' : 'c+=glow*(7.*(1.-smoothstep(.005,.008,distSun))+1.4*exp(-48.*distSun));'}
vec3 q=d*${num(S.scale ?? 1.8)}/(.21+y)+vec3(4.,1.,${num(6+sun.x*5)});
float m=f5(q),l=f5(q+sun*.19);
float a=smoothstep(${num(cov)},${num(cov+.14)},m)*smoothstep(.01,.16,y);
float sh=clamp(.42+3.6*(m-l)+.28*y,0.,1.);
vec3 cloud=mix(${C(S.cloudDark)},${C(S.cloudLight)},sh);
cloud+=glow*(1.-a)*pow(sd,14.)*${night ? '.04' : '.72'};
c=mix(c,cloud,a);
return mix(${C(K.haze)},c,smoothstep(0.,.09,y)*${S.cover > .75 ? '.76' : '1.'});}`;
  const V = 'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', old = renderer.toneMapping; renderer.toneMapping = THREE.NoToneMapping;
  const e = new THREE.Scene(), pm = new THREE.PMREMGenerator(renderer); e.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: V, fragmentShader: frag + `varying vec3 p;void main(){vec3 d=normalize(p);vec3 c=sky(d);if(d.y<0.)c=mix(c,${C(K.hemi[1])}*.6,smoothstep(0.,.2,-d.y));gl_FragColor=vec4(c,1.);}` }))); const env = pm.fromScene(e, 0.01); scene.environment = env.texture; scene.environmentIntensity = night ? 0.8 : 0.55;
  const rt = new THREE.WebGLRenderTarget(2048, 768, { colorSpace: THREE.SRGBColorSpace, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter }), q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: frag + 'varying vec2 vU;void main(){float a=vU.x*6.2831853,e=mix(-.12,1.5707,vU.y);gl_FragColor=vec4(sky(vec3(sin(a)*cos(e),sin(e),-cos(a)*cos(e))),1.);}' })); q.frustumCulled = false; const e2 = new THREE.Scene(); e2.add(q);
  renderer.setScissorTest(false); renderer.setRenderTarget(rt); renderer.render(e2, new THREE.Camera()); renderer.setRenderTarget(null); renderer.setScissorTest(true); renderer.toneMapping = old; rt.texture.wrapS = THREE.RepeatWrapping;
  const dome = new THREE.Mesh(new THREE.SphereGeometry(200, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { map: { value: rt.texture } }, vertexShader: V, fragmentShader: 'varying vec3 p;uniform sampler2D map;void main(){vec3 d=normalize(p);float a=atan(d.x,-d.z)/6.2831853;a=a<0.?a+1.:a;float v=(asin(clamp(d.y,-1.,1.))+.12)/1.6907;gl_FragColor=vec4(texture2D(map,vec2(a,clamp(v,.002,.998))).rgb,1.);\n#include <colorspace_fragment>\n}' })); dome.renderOrder = -9; dome.frustumCulled = false; far.add(dome);
  for (const m of [e.children[0], q]) { m.geometry.dispose(); m.material.dispose(); }
  pm.dispose();
  // 진짜 하늘 사진(Poly Haven, CC0)이 있으면 받아서 하늘과 주변 빛을 바꾼다. 사진 속 해가 빛의 방향에 오도록 돌린다
  let dead = false, photo = null, penv = null;
  if (K.photo) new THREE.TextureLoader().load(`sky/${K.photo}.webp?v=1`, t => {
    if (dead) { t.dispose(); return; } photo = t; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.generateMipmaps = false; t.minFilter = THREE.LinearFilter;
    const off = (PHOTO_U[K.photo] ?? 0.6) - Math.atan2(sun.x, -sun.z) / 6.2831853, old = dome.material;
    dome.material = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: { map: { value: t }, off: { value: off } }, vertexShader: V, fragmentShader: (S.aurora ? NOISE : '') + 'varying vec3 p;uniform sampler2D map;uniform float off;void main(){vec3 d=normalize(p);float a=atan(d.x,-d.z)/6.2831853;vec2 uv=vec2(fract(a+off),.5+asin(clamp(d.y,-1.,1.))/3.1415927);vec3 c=texture2D(map,uv).rgb;' + (S.aurora ? `c=pow(c,vec3(2.2));for(int i=0;i<3;i++){float fi=float(i),az=atan(d.x,-d.z)+fi*.35,wv=.3+fi*.13+.1*sin(az*2.3+fi*2.)+.05*sin(az*6.1+fi);float e=d.y-wv,r=smoothstep(0.,.02,e)*exp(-max(e,0.)*(5.5+fi))*(.45+.75*n(vec3(az*13.,fi*5.,1.)))*(.5+.6*n(vec3(az*2.,fi*3.,4.)));c+=mix(vec3(.08,.95,.48),vec3(.5,.16,.85),smoothstep(.0,.34,e))*r*.75*${num(S.aurora)};}c=pow(c,vec3(1./2.2));` : '') + 'gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }); old.dispose();
    const g = new THREE.PMREMGenerator(renderer); t.mapping = THREE.EquirectangularReflectionMapping; penv = g.fromEquirectangular(t); g.dispose(); scene.environment = penv.texture; scene.environmentRotation.set(0, 2 * Math.PI * (off - 0.25), 0);
  });
  return { sun, night, dome, dispose() {
    dead = true; far.remove(dome); dome.geometry.dispose(); dome.material.dispose(); rt.dispose(); env.dispose(); photo?.dispose(); penv?.dispose();
  } };
}
export function lightUp(scene, K, far) { scene.fog = new THREE.Fog(K.haze, K.fog[0], Math.min(K.fog[1], far)); scene.add(new THREE.HemisphereLight(...K.hemi)); }

// ── 날씨 ── 눈 앞 상자 안에서 끝없이 도는 알갱이. 달리면 뒤로 스쳐 지나간다
const W = { snow: [900, 34, [0.5, -1.6, 0.2], 0.075, '#ffffff', 0.9], petal: [420, 34, [0.9, -0.9, 0.3], 0.1, '#ffc4d6', 1.4], leaf: [300, 36, [1, -1.2, 0.4], 0.13, '#d8752a', 1.5], firefly: [170, 40, [0.12, 0.05, 0.1], 0.13, '#ffe58a', 1], rain: [1100, 30, [0.6, -17, 0], 0.05, '#c8dcf0', 0], dust: [420, 36, [2.2, 0.1, 0.4], 0.06, '#f2d7a2', 1] };
export function makeWeather(scene, kind) {
  const w = W[kind]; if (!w) return null; const [n, B, vel, size, color, wob] = w, g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n * 3; i++) p[i] = Math.random() * B; g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const U = { uT: { value: 0 }, uC: { value: new V3() }, uH: { value: 500 }, uA: { value: 1 } }, m = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: kind === 'firefly' ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: U,
    vertexShader: `uniform float uT,uH;uniform vec3 uC;varying float vA,vR;void main(){vec3 q=position+${vec(vel)}*uT;q+=vec3(sin(uT*1.3+position.y*3.),sin(uT*.9+position.x*2.)*.4,cos(uT*1.1+position.x*3.))*${num(wob * 0.35)};q=mod(q-uC,${num(B)})-${num(B / 2)};vec4 v=viewMatrix*vec4(uC+q,1.);gl_Position=projectionMatrix*v;float d=max(-v.z,.1);gl_PointSize=clamp(uH*${num(size)}*(.7+fract(position.x*7.)*.8)/d,1.,uH*.035);vA=smoothstep(${num(B / 2)},${num(B * 0.3)},length(q))*smoothstep(.6,2.2,d)${kind === 'firefly' ? '*(.35+.65*pow(.5+.5*sin(uT*2.2+position.z*9.),2.))' : ''};vR=position.x*9.+uT*${kind === 'petal' || kind === 'leaf' ? '2.' : '0.'};}`,
    fragmentShader: `varying float vA,vR;void main(){vec2 c=gl_PointCoord*2.-1.;float s=sin(vR),o=cos(vR);c=mat2(o,-s,s,o)*c;float r=${kind === 'petal' || kind === 'leaf' ? 'length(c*vec2(1.,1.9))' : kind === 'rain' ? 'length(c*vec2(5.,1.))' : 'length(c)'};float a=${kind === 'firefly' ? 'pow(max(0.,1.-r),2.)*1.6' : `smoothstep(1.,${kind === 'snow' || kind === 'dust' ? '.2' : '.7'},r)`}*vA*${kind === 'rain' ? '.45' : kind === 'dust' ? '.5' : '.92'};if(a<.01)discard;gl_FragColor=vec4(${vec(new THREE.Color(color).toArray())}${kind === 'petal' || kind === 'leaf' ? '*(.75+.35*fract(vR*.159))' : ''},a);\n#include <colorspace_fragment>\n}` })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
  return { at(c, t, h) { U.uC.value.copy(c.position); U.uT.value = t % 2000; U.uH.value = h; } };
}

// ── 실사 결 ── Poly Haven(CC0) 사진에서 밝기 결만 뽑은 회색 그림. 캔버스 색 위에 덧씌워 진짜 아스팔트·벽돌·회벽 결을 낸다
export const DETAIL = {};
export const loadDetail = names => Promise.all(names.map(n => DETAIL[n] ? 0 : new Promise(r => { const i = new Image(); i.onload = () => { DETAIL[n] = i; r(); }; i.onerror = r; i.src = `tex/${n}.webp?v=1`; })));
export const grain = (g, n, x, y, w, h, tile = 512, a = 1) => { const im = DETAIL[n]; if (!im) return; g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = a; for (let yy = y; yy < y + h; yy += tile) for (let xx = x; xx < x + w; xx += tile) g.drawImage(im, xx, yy, tile, tile); g.restore(); };
