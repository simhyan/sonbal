// 줄타기 새 맵 둘: 맑은 한낮의 벽돌 도시, 해 질 녘 황금빛 유리 도시
const P = Math.PI;

// 옥상 물탱크: 벽돌 기둥 위에 나무통. 기둥은 건물 속에 묻히고 낮은 건물 위로만 솟는다
const tank = (k, brick, wood, cap) => {
  const H = 56, p = [
    k.box(9.5, H, 9.5, brick, 0, H / 2, 0),
    k.box(10.3, 0.9, 10.3, '#cfc4b0', 0, H + 0.45, 0), // 돌 난간
    k.cyl(3.3, 3.1, 5.6, wood, 0, H + 6.6, 0, 0, 0, 0, 14),
    k.cone(3.9, 2.6, cap, 0, H + 10.7, 0, 0, 0, 0, 14),
    k.ring(3.32, 0.09, '#3a3532', 0, H + 5.2, 0, P / 2, 0, 0),
    k.ring(3.25, 0.09, '#3a3532', 0, H + 7.6, 0, P / 2, 0, 0),
    k.box(0.14, 6.5, 0.14, '#3a3532', 3.45, H + 4, 0), // 사다리
  ];
  for (const [x, z] of [[-2.1, -2.1], [2.1, -2.1], [-2.1, 2.1], [2.1, 2.1]]) p.push(k.box(0.28, 3.2, 0.28, '#3f3a37', x, H + 2.4, z));
  p.push(k.box(5.2, 0.2, 0.2, '#3f3a37', 0, H + 2.2, -2.1), k.box(5.2, 0.2, 0.2, '#3f3a37', 0, H + 2.2, 2.1), k.box(0.2, 0.2, 5.2, '#3f3a37', -2.1, H + 2.2, 0), k.box(0.2, 0.2, 5.2, '#3f3a37', 2.1, H + 2.2, 0));
  return k.merge(p);
};

// 타워 크레인: 격자 기둥과 긴 팔, 무게추, 늘어진 갈고리 줄
const crane = (k, col, dark) => {
  const H = 96, p = [];
  for (const [x, z] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) p.push(k.box(0.3, H, 0.3, col, x, H / 2, z));
  for (let y = 3; y < H; y += 6) p.push(k.box(2.4, 0.2, 0.2, col, 0, y, -1.1), k.box(2.4, 0.2, 0.2, col, 0, y, 1.1), k.box(0.2, 0.2, 2.4, col, -1.1, y, 0), k.box(0.2, 0.2, 2.4, col, 1.1, y, 0), k.box(3.3, 0.16, 0.16, col, 0, y + 3, 1.1, 0, 0, 0.72), k.box(0.16, 0.16, 3.3, col, 1.1, y + 3, 0, 0.72, 0, 0));
  p.push(
    k.box(3.4, 2.6, 3.4, dark, 0, H + 1.3, 0), k.box(2, 2, 2.2, '#dfe6ea', 1.6, H + 1.2, 2.2), // 돌림판과 운전실
    k.box(62, 0.3, 0.3, col, 27, H + 3, -0.8), k.box(62, 0.3, 0.3, col, 27, H + 3, 0.8), k.box(62, 0.3, 0.3, col, 27, H + 4.7, 0),
    k.box(20, 0.3, 0.3, col, -12, H + 3, -0.8), k.box(20, 0.3, 0.3, col, -12, H + 3, 0.8), k.box(6, 3, 2.6, '#6c6c70', -19, H + 1.6, 0), // 무게추
    k.box(0.3, 11, 0.3, col, 0, H + 8, 0), k.box(40, 0.12, 0.12, dark, 19.5, H + 9, 0, 0, 0, -0.208), k.box(21, 0.12, 0.12, dark, -10, H + 9, 0, 0, 0, 0.41),
    k.box(0.1, 34, 0.1, dark, 41, H - 14, 0), k.box(1.4, 1.2, 1.4, dark, 41, H - 31.5, 0), k.box(1.6, 1, 1.8, dark, 41, H + 2.4, 0),
  );
  for (let x = -1; x < 58; x += 3.4) p.push(k.box(0.16, 2.3, 0.16, col, x, H + 3.85, 0.4, 0.42, 0, 0.5), k.box(0.16, 2.3, 0.16, col, x + 1.7, H + 3.85, -0.4, -0.42, 0, -0.5));
  return k.merge(p);
};

// 새 떼: 날개를 조금씩 다르게 편 작은 새 열두어 마리
const birds = (k, col) => {
  const p = [];
  for (let i = 0; i < 13; i++) {
    const a = i * 2.4, x = Math.cos(a) * (2 + i * 0.75), z = Math.sin(a * 1.3) * (2 + i * 0.6), y = Math.sin(i * 1.7) * 2.2, f = 0.25 + 0.4 * Math.abs(Math.sin(i * 2.1));
    p.push(k.box(0.75, 0.05, 0.3, col, x - 0.33, y + f * 0.2, z, 0, 0, -f), k.box(0.75, 0.05, 0.3, col, x + 0.33, y + f * 0.2, z, 0, 0, f), k.box(0.16, 0.12, 0.5, col, x, y, z));
  }
  return k.merge(p);
};

// 멀리 솟은 층층 첨탑 건물: 위로 갈수록 좁아지고 꼭대기에 바늘 탑
const spire = (k, wall, win, tip) => {
  const p = []; let y = 0;
  for (const [w, h] of [[46, 70], [36, 60], [28, 54], [20, 40], [13, 26], [7, 14]]) {
    p.push(k.box(w, h, w, wall, 0, y + h / 2, 0));
    for (let i = 0; i < 4; i++) { const a = i * P / 2; for (let x = -w / 2 + 3; x < w / 2 - 1; x += 4.5) p.push(k.box(1.5, h - 5, 0.4, win, Math.cos(a) * (w / 2 + 0.05) + Math.sin(a) * x, y + h / 2, Math.sin(a) * (w / 2 + 0.05) - Math.cos(a) * x, 0, -a + P / 2, 0)); }
    y += h;
  }
  p.push(k.cyl(0.5, 3.2, 30, tip, 0, y + 15, 0, 0, 0, 0, 8), k.cyl(0.12, 0.4, 24, tip, 0, y + 42, 0, 0, 0, 0, 6));
  return k.merge(p);
};

// 길가 수레: 줄무늬 파라솔을 편 간식 수레
const cart = (k, a, b) => {
  const p = [k.box(2.2, 1.1, 1.2, '#c9ced2', 0, 1.05, 0), k.box(2.3, 0.1, 1.3, '#8d9499', 0, 1.65, 0), k.cyl(0.42, 0.42, 0.12, '#1c1c1f', -0.8, 0.42, 0.66, P / 2, 0, 0, 10), k.cyl(0.42, 0.42, 0.12, '#1c1c1f', -0.8, 0.42, -0.66, P / 2, 0, 0, 10), k.box(0.1, 0.5, 0.1, '#55595e', 0.9, 0.25, 0), k.cyl(0.04, 0.04, 2.6, '#e9e9e9', 0.2, 2.9, 0, 0, 0, 0, 6)];
  for (let i = 0; i < 8; i++) p.push(k.cone(1.75, 0.75, i % 2 ? a : b, 0.2, 4.05, 0, 0, i * P / 4, 0, 3));
  return k.merge(p);
};

// 소화전과 우체통, 신문 상자
const kerb = k => k.merge([
  k.cyl(0.2, 0.24, 0.75, '#c8392b', 0, 0.4, 0, 0, 0, 0, 8), k.ball(0.22, '#c8392b', 0, 0.82, 0), k.cyl(0.09, 0.09, 0.6, '#c8392b', 0, 0.55, 0, 0, 0, P / 2, 6),
  k.box(0.62, 1.15, 0.6, '#27518f', 1.7, 0.72, 0), k.cyl(0.31, 0.31, 0.6, '#27518f', 1.7, 1.3, 0, P / 2, 0, 0, 10), k.box(0.08, 0.15, 0.08, '#1c1c1f', 1.45, 0.08, 0.22), k.box(0.08, 0.15, 0.08, '#1c1c1f', 1.95, 0.08, -0.22),
  k.box(0.5, 0.95, 0.45, '#d9a31a', 3.1, 0.6, 0), k.box(0.42, 0.4, 0.05, '#e8eef2', 3.1, 0.78, 0.24),
]);

export const MAPS = {
  // ── 한낮 마천루 ── 뭉게구름 뜬 파란 하늘, 붉은 벽돌 건물과 옥상 물탱크, 노란 택시가 달리는 곧은 큰길, 단풍 든 가로수
  swing_day: { photo: 'sea',
    name: '한낮 마천루',
    exposure: 1.02,
    haze: '#b7cde6',
    fog: [110, 620],
    hemi: ['#cfe2ff', '#8d8176', 1.55],
    sun: ['#fff1d6', 2.5, [0.46, 0.62, -0.63]],
    sky: { low: '#bcd6f2', mid: '#6fa6e6', high: '#2a60c0', cloudDark: '#9fb0c8', cloudLight: '#ffffff', scale: 2.2, cover: 0.5, glow: '#fff6dc', stars: 0, aurora: 0 },
    tree: [1.15, 1.0, 0.6],
    treeMix: 0.9,
    bloom: [[1.0, 0.5, 0.1], [0.95, 0.33, 0.08], [1.0, 0.72, 0.15]], // 주황·붉은·노란 단풍
    bloomMix: 0.8,
    weather: null,
    faces: [
      { wall: '#8f4a35', glass: '#2b3a47', trim: '#d9c7a6', kind: 'brick' },
      { wall: '#cdbb98', glass: '#30475a', trim: '#f0e6cf', kind: 'stone' },
      { wall: '#6b3f30', glass: '#27323d', trim: '#c9a57c', kind: 'brick' },
      { wall: '#e2ddd0', glass: '#3a5266', trim: '#ffffff', kind: 'grid' },
      { wall: '#b3764f', glass: '#2f404d', trim: '#ecd6b0', kind: 'brick' },
      { wall: '#6d98b0', glass: '#3d7691', trim: '#d4e4ec', kind: 'glass' },
    ],
    lit: 0.05,
    tall: 1.1,
    road: '#3c3e43',
    walk: '#b5afa4',
    water: '#3f6f8f',
    grass: '#5f8a3c',
    roof: '#6d6259',
    skyline: ['#9fb3cc', '#8aa0bd', 'rgba(255,255,255,0.22)'],
    cars: ['#f2c21a', '#f2c21a', '#f4f4f2', '#f2c21a', '#2a2e36', '#f2c21a', '#b9bec4', '#c8452f'], // 노란 택시가 절반
    props: [
      { every: 44, from: 9, to: 17, size: [0.58, 1.0], city: 1, build: k => tank(k, '#8a4b37', '#7d5236', '#4f4038') },
      { every: 36, from: 52, to: 58, size: [0.9, 1.5], city: 2, build: k => tank(k, '#b9a78a', '#6f4a33', '#473a34') },
      { every: 300, from: 30, to: 100, size: [0.9, 1.25], city: 1, build: k => crane(k, '#e3ad1c', '#3a3d42') },
      { every: 520, from: 170, to: 230, size: [0.95, 1.2], build: k => spire(k, '#b8ad9b', '#5d7186', '#d7dde2') },
      { every: 150, from: 0, to: 9, size: [0.9, 1.4], y: [26, 62], build: k => birds(k, '#3b3f46') },
      { every: 64, from: 0.6, to: 2.6, size: [1, 1], build: k => cart(k, '#d8402f', '#f6f1e6') },
      { every: 47, from: 0.3, to: 1.2, size: [1, 1], build: kerb },
    ],
  },

  // ── 황금 노을 ── 낮게 걸린 해가 유리 벽마다 번지는 주황빛 도시. 공사 크레인과 새 떼가 하늘에 걸린다
  swing_gold: { photo: 'skate_sunset',
    name: '황금 노을',
    exposure: 1.08,
    haze: '#dd9457',
    fog: [70, 600],
    hemi: ['#ffc98a', '#7a4a34', 1.5],
    sun: ['#ff9a3c', 2.5, [0.2, 0.17, -0.96]], // 가는 길 앞쪽에 낮게 걸린 해
    sky: { low: '#ffb35a', mid: '#f08a4a', high: '#6a4a78', cloudDark: '#8a4a4a', cloudLight: '#ffd28a', scale: 2.4, cover: 0.45, glow: '#ffc060', stars: 0, aurora: 0 },
    tree: [1.3, 0.9, 0.5],
    treeMix: 0.8,
    weather: null,
    faces: [
      { wall: '#5a3c33', glass: '#e08a3a', trim: '#f2c58a', kind: 'glass' },
      { wall: '#3f3540', glass: '#d6742f', trim: '#8a6a5a', kind: 'grid' },
      { wall: '#6d4a3a', glass: '#f0a04a', trim: '#c99a6a', kind: 'strip' },
      { wall: '#8a4630', glass: '#c46a2c', trim: '#e6b98a', kind: 'brick' },
      { wall: '#b98a63', glass: '#a85a2a', trim: '#f0d2a0', kind: 'stone' },
      { wall: '#2f2c3a', glass: '#ffb04f', trim: '#d9a36a', kind: 'glass' },
    ],
    lit: 0.14,
    tall: 1.45,
    road: '#3a2f2c',
    walk: '#8f6f58',
    water: '#8f5236',
    grass: '#6b6a2f',
    roof: '#5a4238',
    skyline: ['#b9683f', '#9a5236', 'rgba(255,214,140,0.6)'],
    cars: ['#f2c21a', '#2a2e36', '#f2c21a', '#e8e2d2', '#c8452f', '#f2c21a', '#b9bec4', '#2f6fb0'],
    props: [
      { every: 170, from: 30, to: 110, size: [1.1, 1.6], city: 1, build: k => crane(k, '#f0b63a', '#4a332a') },
      { every: 230, from: 120, to: 170, size: [1.3, 1.8], city: 1, build: k => crane(k, '#e8823a', '#4a332a') },
      { every: 440, from: 170, to: 230, size: [1.1, 1.4], glow: true, build: k => spire(k, '#c9773f', '#ffc56e', '#fff0c4') },
      { every: 90, from: 0, to: 10, size: [0.9, 1.5], y: [34, 86], build: k => birds(k, '#3a2a24') },
      { every: 110, from: 20, to: 60, size: [1.2, 2], y: [95, 150], build: k => birds(k, '#3a2a24') },
      { every: 50, from: 9, to: 17, size: [0.8, 1.35], city: 1, build: k => tank(k, '#7a4532', '#6a432e', '#3f302b') },
      { every: 70, from: 0.6, to: 2.6, size: [1, 1], build: k => cart(k, '#e8a12a', '#7a3a26') },
    ],
  },
};
