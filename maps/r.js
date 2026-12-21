// 눈 고갯길: 눈 쌓인 산 찻길을 달리는 랠리. 노란 두 줄 중앙선, 붉은 돌로 쌓은 옹벽, 길가에 줄지어 선 구경꾼, 잎 진 나무와 전나무
const { sin, cos, hypot, atan2 } = Math, sides = [-1, 1];
const prop = (build, every, from, to, lo, hi, extra = {}) => ({ build, every, from, to, size: [lo, hi], ...extra });
const gate = (build, every) => prop(build, every, 1.5, 1.5, 1, 1, { over: true });
const model = (draw, seed = 41) => k => {
  const parts = []; let s = seed; const R = () => (s = s * 16807 % 2147483647) / 2147483647;
  const B = (w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => parts.push(k.box(w, h, d, c, x, y, z, rx, ry, rz));
  const C = (t, b, h, c, x, y, z, n = 8, rx = 0, ry = 0, rz = 0) => parts.push(k.cyl(t, b, h, c, x, y, z, rx, ry, rz, n));
  const S = (r, c, x, y, z, sx = 1, sy = 1, sz = 1) => parts.push(k.ball(r, c, x, y, z, sx, sy, sz));
  const rod = (a, b, r, c, t = r, n = 6) => { const [x, y, z] = a, u = b[0] - x, v = b[1] - y, w = b[2] - z; C(t, r, hypot(u, v, w), c, x + u / 2, y + v / 2, z + w / 2, n, atan2(w, v), 0, -atan2(u, hypot(v, w))); };
  draw({ B, C, S, rod, R }); return k.merge(parts);
};
const snow = '#eef3f6', bark = '#3e3229';

// 붉은 사암 덩이를 엇갈려 쌓은 옹벽, 위에는 눈
const wall = model(({ B, R }) => {
  for (let j = 0; j < 6; j++) for (let i = 0; i < 9; i++) {
    const x = i * .72 - 2.9 + (j % 2) * .36, c = ['#9a5a3a', '#b36d45', '#8a4f34', '#c07c50', '#a7633f'][(i * 3 + j * 2) % 5];
    B(.7 + .06 * R(), .4, .55 + .1 * R(), c, x, j * .41 + .2, R() * .06, 0, .05 * (R() - .5), .03 * (R() - .5));
  }
  B(6.6, .2, .75, snow, 0, 2.58, .02); for (let i = 0; i < 6; i++) B(.9 + R(), .14, .5, snow, i * 1.1 - 2.8, 2.72, .05 * R());
}, 61);
// 구경꾼: 겨울옷 입은 사람 서넛
const crowd = model(({ B, C, S, R }) => {
  const coat = ['#c8322a', '#1d4f9a', '#e0b11e', '#2f2f35', '#2e7d4f', '#e9e9ea', '#7a3d8f'];
  for (let i = 0; i < 4; i++) {
    const x = i * .78 - 1.2 + (R() - .5) * .3, z = (R() - .5) * .6, h = .92 + R() * .14, c = coat[R() * coat.length | 0];
    for (const j of sides) C(.075, .085, .8 * h, '#25262b', x + j * .1, .4 * h, z, 6);
    C(.2, .17, .72 * h, c, x, 1.15 * h, z, 8); S(.12, '#e2b897', x, 1.68 * h, z); C(.13, .13, .12, coat[(i + 2) % 7], x, 1.79 * h, z, 8);
    if (R() < .5) for (const j of sides) C(.04, .04, .55, c, x + j * .26, 1.55 * h, z, 5, 0, 0, j * 2.6); // 두 팔 번쩍
  }
}, 211);
// 잎 진 나무: 가는 가지 끝에 눈
const bare = model(({ C, rod, R }) => {
  C(.09, .2, 3.2, bark, 0, 1.6, 0, 7);
  const br = (a, d, len, r, n) => { const b = [a[0] + d[0] * len, a[1] + d[1] * len, a[2] + d[2] * len]; rod(a, b, r, bark, r * .6, 5); if (n <= 0) return; for (let i = 0; i < 3; i++) { const q = [d[0] + (R() - .5) * 1.4, d[1] + R() * .5, d[2] + (R() - .5) * 1.4], l = hypot(...q); br(b, q.map(x => x / l), len * (.55 + R() * .2), r * .6, n - 1); } };
  for (let i = 0; i < 4; i++) { const a = i * 1.6 + R(); br([0, 2.6 + i * .4, 0], [cos(a) * .6, .8, sin(a) * .6], 1.6, .09, 2); }
}, 307);
// 눈 얹힌 전나무
const fir = model(({ C, rod, R }) => {
  C(.07, .25, 9, '#4a3d34', 0, 4.2, 0);
  for (let i = 0; i < 7; i++) { const y = 1.4 + i * 1.08, r = 1.9 - .22 * i; C(.08, r, 2, '#24392f', 0, y + 1, 0, 9, 0, i); C(.03, r * .55, .9, '#cfdbe2', 0, y + 1.62, 0, 7, 0, i + .3); }
}, 113);
// 눈 더미
const bank = model(({ S, R }) => { for (let i = 0; i < 5; i++) { const r = .5 + R() * .5; S(r, i % 2 ? snow : '#dfe8ef', i * .7 - 1.4, r * .2, R() * .3, 1, .45 + R() * .2, .8); } }, 83);
// 빨강·흰 눈 막대
const marker = model(({ C }) => { C(.04, .05, 1.8, '#d22a20', 0, .9, 0, 6); for (const y of [.5, 1.1, 1.6]) C(.052, .052, .18, '#f4f4f4', 0, y, 0, 6); }, 5);
// 랠리 아치: 두 기둥과 가로 현수막, 위에 깃발
const arch = model(({ B, C }) => {
  for (const j of sides) { C(.16, .16, 6.4, '#2a2c31', j * 5.6, 3.2, 0, 8); B(.6, 2.4, .1, j > 0 ? '#e33b2b' : '#1a5ad1', j * 5.6, 3.4, .25); }
  B(11.8, 1.1, .2, '#f2c315', 0, 6.1, 0); B(11.8, .2, .22, '#16181c', 0, 5.48, 0); B(11.8, .2, .22, '#16181c', 0, 6.72, 0);
  for (let i = 0; i < 10; i++) B(.5, .5, .21, i % 2 ? '#16181c' : '#f4f4f4', i * 1.1 - 5, 6.1, .01);
});

export const MAPS = {
  // 흐린 겨울 낮, 눈 쌓인 산허리를 도는 찻길
  luge_rally: { photo: 'luge_alps', name: '눈 고갯길',
    exposure: 1, haze: '#9aa2ab', fog: [26, 210],
    hemi: ['#e6eef8', '#8e8a80', 2.1], sun: ['#fff4e6', 1.1, [-5.2, 5.4, -7.4]],
    sky: { low: '#d8dfe6', mid: '#a5b6c8', high: '#5f7c9c', cloudDark: '#a9b4c0', cloudLight: '#f4f6f8', scale: 2.2, cover: .72, glow: '#fff1da', stars: 0, aurora: 0 },
    tree: [.7, .78, .8], treeMix: .3, weather: 'snow',
    ground: [.9, .95, 1.03], soil: [.8, .82, .86], road: '#5c6066', line: '#e9c12c', edge: '#eef1f3',
    ridges: [['#aebdcc', '#d8dfe6'], ['#7d8f9f', '#b9c6d2']],
    sea: null, hills: 1.25, bush: [.7, .78, .86], snowy: .9, cover: '#e4ebf0',
    props: [
      prop(marker, 9, 1.6, 2, .9, 1.05),
      prop(wall, 13, 2.2, 2.6, .95, 1.08),
      prop(crowd, 17, 3.6, 6.5, .95, 1.08),
      prop(bank, 12, 2.4, 5, .7, 1.2),
      prop(bare, 15, 6, 16, .8, 1.3),
      prop(fir, 13, 8, 30, .8, 1.3),
      gate(arch, 150),
    ] },
};
