
// 기존 화면과 분리된 맵 모듈. 실제 화면 연결 전 단계.
// 삼각형 수는 바위 한 개를 320개로 가정해 점검했다.

const pi = Math.PI;
const tau = 2 * pi;
const { sin, cos, hypot, atan2 } = Math;
const sides = [-1, 1];

const prop = (build, every, from, to, min, max, extra = {}) =>
  ({ build, every, from, to, size: [min, max], ...extra });

const face = (wall, glass, trim, kind) =>
  ({ wall, glass, trim, kind });

// 조각을 모으고 두 점 사이에 기둥을 놓는다.
function shape(draw) {
  return k => {
    const p = [];

    const b = (w, h, d, col, x, y, z, rx = 0, ry = 0, rz = 0) =>
      p.push(k.box(w, h, d, col, x, y, z, rx, ry, rz));

    const c = (t, r, h, col, x, y, z, n = 8, rx = 0, ry = 0, rz = 0) =>
      p.push(k.cyl(t, r, h, col, x, y, z, rx, ry, rz, n));

    const rock = (col, x, y, z, u, v, w) =>
      p.push(k.rock(1, col, x, y, z, u, v, w));

    function rod(a, e, r, t, col, n = 6) {
      const [x, y, z] = e.map((v, i) => v - a[i]);
      c(
        t, r, hypot(x, y, z), col,
        a[0] + x / 2, a[1] + y / 2, a[2] + z / 2,
        n, atan2(z, y), 0, -atan2(x, hypot(y, z))
      );
    }

    // 반지름과 높이를 따라 서로 다른 재질을 이어 붙인다.
    function stack(x, y, z, n, rows, turn = 0) {
      let [r, h] = rows[0];
      for (const [t, u, col] of rows.slice(1)) {
        c(t, r, u - h, col, x, y + (u + h) / 2, z, n, 0, turn);
        r = t;
        h = u;
      }
    }

    draw({ b, c, rod, rock, stack });
    return k.merge(p);
  };
}

// ── 벚꽃도성 ──

// 오래된 벚나무의 갈라진 줄기와 겹겹의 꽃송이
const cherry = shape(({ rod, c, rock }) => {
  const fork = [-.26, 2.9, .04];
  const wood = '#503936';

  rod([.1, -.4, 0], fork, .34, .24, wood, 9);

  for (let i = 0; i < 8; i++) {
    const a = i * 2.4;
    const r = 1.1 + .86 * sin(1.72 * i + .4);
    const h = 5.6 + .86 * cos(i * 1.84);
    const x = r * cos(a) * 1.55;
    const z = r * sin(a) * .53;
    const q = [x * .74, h - 1.24, z * .57];

    rod(fork, q, .155, .09, wood);
    rod(q, [x, h, z], .1, .042, '#74524a');

    if (i % 5 === 0) {
      rock('#cd9199', x, h - .17, z, 1.51, 1.33, .91);
    }

    for (let j = 0; j < 2; j++) {
      const u = x + .73 * cos(a + 2 * j);
      const v = h + .52 * sin(4 * i + j);
      const w = z + .31 * sin(a + 2 * j);
      const s = .97 + .19 * cos(j * 4 + i);

      c(s, .49 * s, .63 * s, '#dda8ae', u, v, w, 5, 0, a);
      c(
        .42 * s, s, .59 * s,
        j === 1 ? '#f9e7dc' : '#f2d0cf',
        u, v + .61 * s, w, 5, 0, a
      );
    }
  }
});

// 목재 등주와 한 쌍의 비단등
const lantern = shape(({ b, c, stack }) => {
  c(.095, .16, 6.7, '#503933', 0, 3.35, 0);
  b(2.46, .15, .17, '#623e31', 0, 6.38, 0);

  for (const s of sides) {
    stack(s * .94, 4.68, 0, 10, [
      [.025, 0],
      [.08, .41, '#ad4429'],
      [.24, .5, '#55392a'],
      [.4, .72, '#ae6240'],
      [.4, 1.23, '#d86238'],
      [.23, 1.46, '#bd4225'],
      [.22, 1.55, '#452c24'],
      [.035, 1.7, '#916444']
    ]);
  }
});

// 돌 기단과 회벽, 둥근 기와의 반복
const wall = shape(({ b, c }) => {
  b(6.6, 2, .56, '#d7c4a3', 0, 1, 0);
  b(6.7, .64, .72, '#80766c', 0, .32, 0);

  for (const x of [-3, 0, 3]) {
    b(.2, 2.1, .67, '#684836', x, 1.05, 0);
  }

  for (const s of sides) {
    b(6.9, .14, .72, '#3c454a', 0, 2.16, .31 * s, .43 * s);
  }

  for (let j = -13; j <= 13; j++) {
    for (const s of sides) {
      c(
        .062, .073, .73, '#596166',
        j * .245, 2.23, .32 * s, 5, -s * 1.14
      );
    }
  }

  b(7, .16, .23, '#788080', 0, 2.4, 0);
});

// 네 귀퉁이가 들린 겹처마
function roof({ c, rod }, x, y, r, h) {
  const layers = [
    [.94, .76, -.37, .41, '#693e30'],
    [1, .94, .02, .25, '#25323a'],
    [.59, 1, .24, h * .29, '#52616a'],
    [.17, .59, .23 + h * .29, h * .71, '#3c4950']
  ];

  for (const [u, v, a, d, col] of layers) {
    c(
      u * r * Math.SQRT2, v * r * Math.SQRT2, d,
      col, x, y + a + d / 2, 0, 4, 0, pi / 4
    );
  }

  for (const s of sides) {
    for (const t of sides) {
      rod(
        [x + s * r * .56, y + h * .31, t * r * .56],
        [x + s * r * 1.06, y + h * .25, t * r * 1.06],
        .26, .15, '#748084', 5
      );
    }
  }
}

// 층마다 지붕과 몸체가 좁아지는 칠층 목탑
const pagoda = shape(o => {
  const { b, c, stack } = o;

  b(24, 8, 24, '#93867b', 0, 4, 0);

  let y = 8;

  for (let i = 0; i < 7; i++) {
    const r = 14 - i * 1.13;
    const h = 9.6 - i * .63;

    b(r * 1.08, h, r * 1.08, '#683526', 0, y + h / 2, 0);
    b(r * 1.1, h * .44, r * 1.1, '#cfaa7a', 0, y + h * .53, 0);
    b(r * 1.41, .54, r * 1.41, '#403437', 0, y + .47, 0);

    for (const s of sides) {
      for (const t of sides) {
        b(
          .74, h * .87, .74, '#a45134',
          s * r * .56, y + h * .43, t * r * .56
        );
      }
    }

    y += h;
    roof(o, 0, y, r, h * .69);
  }

  stack(0, y + 3, 0, 10, [
    [1.9, 0],
    [1.1, 2, '#b88d4c'],
    [.34, 4, '#80603b'],
    [.09, 16, '#483f31']
  ]);

  for (let i = 0; i < 6; i++) {
    c(
      1.48 - i * .15, 1.7 - i * .16, .49,
      '#bd955a', 0, y + 7 + i * 1.32, 0
    );
  }
});

// 성벽 위의 이층 누각
const hall = shape(o => {
  const { b, c } = o;

  c(28, 34, 17, '#81786e', 0, 8.5, 0, 4, 0, pi / 4);
  b(41, 1.3, 41, '#c9b99f', 0, 17, 0);

  for (let i = 0; i < 2; i++) {
    const y = 17.6 + 12 * i;
    const r = 16 - 4 * i;

    b(2 * r + 2, .84, 2 * r + 2, '#593f32', 0, y, 0);
    b(1.46 * r, 8, 1.46 * r, '#403430', 0, y + 4, 0);

    for (const s of sides) {
      for (let j = -2; j <= 2; j++) {
        c(
          .43, .52, 8, '#9c4833',
          j * r * .47, y + 4, s * r * .94
        );

        if (Math.abs(j) < 2) {
          c(
            .43, .52, 8, '#95412d',
            s * r * .94, y + 4, j * r * .47
          );
        }
      }

      b(r * 2, .25, .26, '#af7954', 0, y + 1.94, s * r);
    }

    b(2 * r + 1, 1.3, 2 * r + 1, '#396059', 0, y + 7.62, 0);
    roof(o, 0, y + 8.4, r * 1.22, 7.4);
  }

  b(7, .68, 1, '#848782', 0, 45.55, 0);
});

// 봄바람을 타고 오르는 종이등
const paper = shape(({ stack }) => {
  for (const [x, y, z] of [
    [-3, 2, .4], [0, 0, -.5], [1.4, 5.4, 1], [4, 2.8, -.6]
  ]) {
    stack(x, y, z, 8, [
      [.31, 0],
      [.35, .08, '#bb6239'],
      [.57, .75, '#ffe3a2'],
      [.53, 1.42, '#ffb879'],
      [.38, 1.61, '#e88858']
    ]);
  }
});

// ── 눈꽃마을 ──

const snow = '#e2edf4';
const iron = '#263442';
const brass = '#bc9456';
const light = '#ffe3a1';

// 주철 가로등의 유리와 황동 테두리
const gas = shape(({ rod, stack }) => {
  stack(0, 0, 0, 10, [
    [.44, 0],
    [.36, .28, iron],
    [.21, 1.3, '#394452'],
    [.105, 1.56, iron],
    [.084, 5.18, iron],
    [.32, 5.36, brass]
  ]);

  stack(0, 5.36, 0, 6, [
    [.32, 0],
    [.53, .91, light],
    [.66, 1, iron],
    [.18, 1.41, snow],
    [.04, 1.65, iron]
  ]);

  for (let i = 0; i < 6; i++) {
    const a = tau * i / 6;
    rod(
      [.32 * sin(a), 5.36, .32 * cos(a)],
      [.53 * sin(a), 6.27, .53 * cos(a)],
      .034, .026, iron, 5
    );
  }
});

// 난간 아래에 바람으로 쌓인 눈
const drift = shape(({ rock, b }) => {
  for (let i = 0; i < 4; i++) {
    rock(
      i % 2 ? snow : '#c9dae7',
      i * 1.7 - 2.55, .1, .21 * cos(i * 4),
      1.75, .6 + .24 * sin(i * 3.8), .89
    );
  }

  for (const x of [-1.4, 1.4]) {
    b(.14, 1.43, .14, iron, x, .71, 0);
  }

  b(3.08, .14, .18, iron, 0, 1.39, 0);
  b(3.09, .12, .2, snow, 0, 1.5, 0);
});

// 눈이 내려앉은 대형 전나무와 작은 장식등
const spruce = shape(({ c, rod, b }) => {
  c(.3, 1.13, 39, '#554134', 0, 19.5, 0);

  for (let i = 0; i < 9; i++) {
    const r = 10.1 - i * 1.03;
    const y = 3.4 + 4.04 * i;
    const a = i * 2.4;

    c(
      .14, r, 10 - i * .42,
      i % 2 ? '#1b403a' : '#244b42',
      0, y + 5 - i * .21, 0, 9, 0, a
    );

    for (let j = 0; j < 5; j++) {
      const t = a + 1.257 * j;
      const x = sin(t) * r;
      const z = cos(t) * r;
      const v = y + .6 * sin(i + j * 7);

      rod(
        [x * .41, y + 4.1, z * .41],
        [x * 1.14, v, z * 1.14],
        r * .255, .19,
        j % 3 ? '#afc5cf' : '#dce6e9', 4
      );

      b(
        .39, .46, .39,
        j % 3 ? '#ffdc89' : '#ae4536',
        x * 1.13, v - .31, z * 1.13, 0, t
      );
    }
  }

  for (let i = 0; i < 4; i++) {
    b(
      .29, i % 2 ? 2.22 : 3.6, .34,
      light, 0, 42.48, 0, 0, 0, pi * i / 4
    );
  }
});

// 세 방향에서 보이는 시계판과 석조 첨탑
const clock = shape(({ b, c }) => {
  const stone = '#a68c72';
  const slate = '#354858';

  b(15, 64, 15, stone, 0, 32, 0);

  for (const y of [9, 35, 53, 62, 66, 81, 84]) {
    b(18, 1, 18, '#d8c9ac', 0, y, 0);
  }

  for (const i of sides) {
    for (const j of sides) {
      b(1.6, 84, 1.6, '#c3af93', i * 7.6, 42, j * 7.6);
      c(.09, 1.35, 9, slate, i * 7.6, 88.5, j * 7.6, 6);
    }
  }

  b(16, 18, 16, '#62554a', 0, 74, 0);

  for (const a of [-pi / 2, 0, pi / 2]) {
    const S = sin(a);
    const C = cos(a);

    for (let j = -2; j <= 2; j++) {
      b(
        .83, 14, .24, slate,
        7.54 * S + j * 2.36 * C,
        44,
        7.54 * C - j * 2.36 * S,
        0, a
      );
    }

    for (const [r, d, col] of [
      [6.85, 8.2, brass],
      [6.22, 8.55, light]
    ]) {
      c(r, r, .48, col, S * d, 73.7, C * d, 20, pi / 2, 0, -a);
    }

    function hand(t, r, h, w, d) {
      const x = sin(t) * r;
      b(
        w, h, .18, iron,
        S * d + C * x, 73.7 + r * cos(t), C * d - S * x,
        0, a, -t
      );
    }

    for (let i = 0; i < 12; i++) {
      hand(i * pi / 6, 5.48, i % 3 ? .74 : 1.25, .31, 8.84);
    }

    hand(-.97, 1.48, 3.65, .59, 9.05);
    hand(1.047, 2.2, 5.21, .36, 9.26);
  }

  c(4.3, 12.1, 16, slate, 0, 92, 0, 4, 0, pi / 4);
  c(4.68, 5.12, 1, snow, 0, 99.8, 0);
  c(2.49, 2.49, 4, brass, 0, 102, 0);
  c(.07, 3.8, 13, '#426062', 0, 110.5, 0);
});

// 녹청이 밴 구리 돔과 설경
const dome = shape(({ c, stack, b }) => {
  b(29, 39, 29, '#ab9789', 0, 19.5, 0);
  b(31, 1.2, 31, snow, 0, 39, 0);

  stack(0, 39, 0, 16, [
    [15, 0],
    [13, 3, '#526775'],
    [12, 11, '#7b8585'],
    [14, 12, snow],
    [13.4, 16, '#476b70'],
    [11.1, 21, '#638283'],
    [7, 25, '#a2babd'],
    [2.3, 27, snow],
    [2.1, 31, light],
    [.1, 39, '#876d45']
  ]);

  for (let i = 0; i < 16; i++) {
    c(
      .51, .6, 8.5, '#e0d4bf',
      12.7 * sin(i * pi / 8), 46, 12.7 * cos(i * pi / 8), 6
    );
  }
});

// 거리 위 높은 곳에 늘어진 눈꽃 조명
const festoon = shape(({ b, c, rod }) => {
  for (const s of sides) {
    c(.13, .33, 56, iron, 11 * s, 28, 0, 8);
  }

  const at = x => [x, 50 + 6 * (x / 11) ** 2, 0];

  for (let j = -10; j <= 10; j += 2) {
    rod(at(j - 1), at(j + 1), .056, .056, '#786954', 4);
    const [x, y] = at(j);
    b(.29, .36, .28, light, x, y - .19, 0);
  }

  for (const x of [-7, 0, 7]) {
    const h = at(x)[1] - 2.58;

    b(.053, 1, .05, brass, x, h + 2.13, 0);

    for (let j = 0; j < 6; j++) {
      const a = j * pi / 3;

      b(
        .105, 1.78, .11, light,
        x + .89 * sin(a), h + .89 * cos(a), 0, 0, 0, -a
      );

      for (const s of sides) {
        const t = a + s * .86;

        b(
          .089, .66, .09, light,
          x + 1.08 * sin(a) + .31 * sin(t),
          h + 1.08 * cos(a) + .31 * cos(t),
          0, 0, 0, -t
        );
      }
    }
  }
});

// ── 구름도시 ──

const shell = '#e5eeef';
const ice = '#9bc3d0';
const steel = '#537889';
const deep = '#254c60';

// 중앙이 열린 지름 71미터의 공중 건물
const halo = shape(({ b }) => {
  for (let i = 0; i < 26; i++) {
    const a = i * tau / 26;

    function part(r, y, w, h, d, col) {
      b(w, h, d, col, r * sin(a), y, r * cos(a), 0, a);
    }

    part(29.5, 4, 8.53, 7.5, 10, i % 4 ? steel : '#678fa0');
    part(29.5, .32, 8.94, 1.03, 12, shell);
    part(29.5, 8.18, 8.96, .74, 12, shell);
    part(29.5, 4.3, 8.69, .32, 10.75, ice);
    part(34.68, 4.4, .44, 7.1, .6, shell);
    part(29, -.58, 1.28, 1.1, 9, '#8daab3');
  }
});

// 공중 정원의 수목과 외벽을 타고 내려오는 덩굴
const garden = shape(({ c, stack, rod }) => {
  stack(0, 0, 0, 18, [
    [2, 0],
    [8, 1.7, deep],
    [12, 5, steel],
    [16, 5.7, shell],
    [14, 6.4, '#89a7ae'],
    [14, 9.2, '#426c78'],
    [16, 9.77, shell],
    [15, 10.32, '#547552']
  ]);

  for (let j = 0; j < 8; j++) {
    const a = j * 2.4;
    const x = 10 * sin(a);
    const z = 10 * cos(a);
    const h = 13.1 + 1.37 * cos(7 * j);

    c(.15, .31, h - 10, '#625942', x, (h + 10) / 2, z, 5);
    c(3.18, 1.16, 2.4, '#365f4a', x, h + .67, z, 7, 0, a);
    c(
      1.13, 3.18, 1.49,
      j % 2 ? '#75945e' : '#60815b',
      x, h + 2.615, z, 7, 0, a
    );

    rod(
      [14.2 * sin(a), 10.65, 14.2 * cos(a)],
      [16.14 * sin(a), 9.65, 16.14 * cos(a)],
      1.4, .8, '#5c8154', 5
    );

    rod(
      [16.14 * sin(a), 9.71, 16.14 * cos(a)],
      [16.3 * sin(a), 5.8 + 2 * cos(j), 16.3 * cos(a)],
      .77, .12, '#466946', 5
    );
  }
});

// 건물 아래로 겹쳐지는 낮은 구름층
const cloud = shape(({ rock }) => {
  for (const [x, y, z, r, h, d, col] of [
    [-22, 0, 1, 32, 7, 19, '#cfdeea'],
    [8, 1, -5, 39, 11, 22, '#e3edf2'],
    [-6, 7, 1, 23, 15, 17, '#f6f6f1'],
    [28, 4, 0, 19, 8, 14, '#f0f5f6']
  ]) {
    rock(col, x, y, z, r, h, d);
  }
});

// 높이가 서로 다른 세 개의 유리 탑
const spire = shape(({ b, c }) => {
  for (let i = 0; i < 3; i++) {
    const h = 158 - i * 29;
    const x = i * 12 - 12;

    b(
      12.36, h, 20,
      [steel, '#7099a7', '#608393'][i],
      x, h / 2, 0
    );

    for (const s of sides) {
      b(.67, h + 5, 21, shell, x + 5.83 * s, (h + 5) / 2, 0);
      b(.43, h, .4, ice, x, h / 2, s * 10.1);
    }

    for (let j = 1; j * 5 < h; j++) {
      b(
        12.41, .52, 20.48,
        j % 5 ? ice : shell, x, j * 5, 0
      );
    }

    b(12.6, 1.2, 21, shell, x, h, 0);
  }

  c(.1, .86, 23, ice, -12, 169.5, 0);
});

// 얇은 금속 날개 안에 숨긴 보행등
const blade = shape(({ b, c }) => {
  c(.079, .25, 8.5, steel, 0, 4.25, 0, 8);

  for (const s of sides) {
    b(.12, 4.8, .28, shell, .47 * s, 8.5, 0, 0, 0, -.19 * s);
    b(
      .074, 4.56, .09, '#cefbff',
      .47 * s, 8.5, .18, 0, 0, -.19 * s
    );
  }
});

// 줄타기 경로보다 높은 유리 연결 통로
const bridge = shape(({ b }) => {
  for (const s of sides) {
    b(.82, 58, 2.1, steel, 11.87 * s, 29, 0);
    b(.38, 58, 2.4, shell, 11.38 * s, 29, 0);
    b(25, .56, 4.92, shell, 0, 58 + s * 2.11, 0);
  }

  b(24, 3.88, 4, steel, 0, 58, 0);

  for (let j = -7; j <= 7; j++) {
    b(.14, 4.05, 4.31, ice, 1.55 * j, 58, 0);
    b(.83, .12, 4.26, '#d8f8f8', j * 1.55 + .64, 57.02, 0);
  }
});

// ── 붉은협곡 ──

const rust = '#a85337';
const ochre = '#bd7048';
const sand = '#d89763';
const umber = '#804433';

// 침식으로 가운데가 뚫린 사암 아치
const arch = shape(({ stack, rod }) => {
  for (const s of sides) {
    const x = 18 * s;

    stack(x, 0, 0, 9, [
      [14, -15],
      [11, 3, umber],
      [7.9, 10, rust],
      [6.9, 11.3, sand],
      [5.7, 20, ochre],
      [6.4, 25, rust]
    ], .27 * s);

    rod(
      [x + 4 * s, -6, -2],
      [x + 6 * s, 17, -1],
      9, 3.7, ochre, 7
    );
  }

  function point(i) {
    const a = i * pi / 14;
    return [
      18 * cos(a),
      23 + 14 * sin(a) + 1.4 * sin(2 * a),
      1.3 * sin(a * 3)
    ];
  }

  for (let i = 0; i < 14; i++) {
    const p = point(i);
    const q = point(i + 1);
    const r = 5.2 + 1.2 * cos(i * .51) + .39 * sin(i * 7);

    const ext = f => p.map((v, j) => v + (q[j] - v) * f);

    rod(
      ext(-.35), ext(1.35), r, r * .96,
      [rust, '#b56441', '#b15a39'][i % 3], 8
    );

    const top = v => [v[0], v[1] + r * .74, v[2]];

    rod(
      top(ext(-.32)), top(ext(1.32)),
      r * .41, r * .44, ochre, 6
    );
  }
});

// 높이와 폭이 다른 퇴적암 절벽
const mesa = shape(({ stack }) => {
  for (const [x, z, h, r] of [
    [0, 0, 1, 1],
    [-34, -4, .73, .56],
    [25, 16, .86, .39],
    [12, 27, .52, .48]
  ]) {
    const rows = [
      [51, -45],
      [43, 8, umber],
      [31, 27, rust],
      [28, 29, sand],
      [26, 37, ochre],
      [23, 40, umber],
      [21, 65, rust],
      [22.3, 68, ochre],
      [21.2, 70, sand],
      [21, 74, '#ab593c'],
      [19, 75, '#e0a572']
    ];

    stack(
      x, 0, z, 9,
      rows.map(([u, y, col]) => [u * r, y * h, col]),
      x * .14
    );
  }
});

// 단단한 윗돌이 남은 바위 기둥
const hoodoo = shape(({ stack }) => {
  for (const [x, z, h] of [
    [0, 0, 1], [4, -1, .61], [-3, -3, .47]
  ]) {
    const rows = [
      [5, -6],
      [4, 1, rust],
      [2.4, 6, ochre],
      [1.57, 13, rust],
      [2.09, 14, sand],
      [1.32, 18, ochre],
      [2.61, 19, umber],
      [2.26, 21, rust],
      [1.7, 21.4, sand]
    ];

    stack(
      x, 0, z, 7,
      rows.map(([u, y, col]) => [u * h, y * h, col]),
      h * 7
    );
  }
});

// 열기구의 곡면과 세로 솔기, 바구니 줄
const balloon = shape(({ stack, b, rod, c }) => {
  const rows = [
    [1.7, 4],
    [2.2, 6, '#6f4632'],
    [4.46, 9, '#b2472a'],
    [6.43, 11.9, '#cf6938'],
    [7.4, 14.7, '#e1ad69'],
    [7.68, 16.1, '#f3e1b8'],
    [7.48, 18.3, '#b9502e'],
    [6.52, 20.7, '#b04829'],
    [4.71, 22.51, '#df8642'],
    [2.68, 23.5, '#f3d3a1'],
    [.23, 23.86, '#9d482c']
  ];

  stack(0, 0, 0, 20, rows);

  for (let i = 0; i < 5; i++) {
    const a = tau * i / 5;
    const at = ([r, h]) => [r * sin(a), h, r * cos(a)];

    for (let j = 2; j < rows.length; j++) {
      rod(
        at(rows[j - 1]), at(rows[j]),
        .055, .05, '#8c482f', 3
      );
    }
  }

  for (const s of sides) {
    for (const t of sides) {
      rod(
        [s * .84, 1, t * .7],
        [s * 1.17, 4.15, t * 1.17],
        .047, .04, '#4e3c30', 4
      );
    }
  }

  b(1.9, 1.15, 1.54, '#996236', 0, .575, 0);
  b(2, .19, 1.65, '#623d29', 0, 1.14, 0);
  c(.5, .32, .72, '#ec9941', 0, 3.61, 0, 7);
});

// 세로 능선이 있는 사막 선인장
const cactus = shape(({ c, rod }) => {
  const sage = '#62704a';

  c(.245, .33, 5.9, sage, 0, 2.65, 0, 10);
  c(.06, .245, .23, '#778258', 0, 5.715, 0, 10);

  for (const s of sides) {
    const h = 2.35 + s * .59;

    rod([0, h, 0], [s * .88, h + .15, .18], .24, .21, sage);
    rod(
      [s * .8, h + .12, .18],
      [s * 1.06, h + .62, .18],
      .22, .19, sage
    );

    c(.14, .21, 1.6, sage, s * 1.06, h + 1.36, .18);
    c(.034, .14, .16, '#90925d', s * 1.06, h + 2.24, .18);
  }

  for (let i = 0; i < 10; i++) {
    const a = i * tau / 10;

    rod(
      [.329 * sin(a), 0, .329 * cos(a)],
      [.25 * sin(a), 5.58, .25 * cos(a)],
      .028, .02, '#87905a', 4
    );
  }
});

// 사암 파편과 방사형으로 자라는 용설란
const scree = shape(({ rock, rod }) => {
  rock(ochre, 0, .37, 0, 2.4, 1.7, 1.37);
  rock(rust, 1.8, .16, .52, 1.63, 1.27, 1);
  rock(sand, -1.63, .09, .29, 1.26, .93, 1.18);

  for (let i = 0; i < 23; i++) {
    const a = i * 2.4;
    const r = .42 + .69 * i / 23;

    rod(
      [-.6, 0, 1.38],
      [r * sin(a) - .6, 1.57 - i * .045, 1.38 + r * cos(a)],
      .14, .008,
      i % 3 ? '#7e854e' : '#a4a36a', 4
    );
  }
});

// ── 산호섬 ──

// 바다 쪽으로 굽은 야자나무
const palm = shape(({ b, c, rod }) => {
  const trunk = i => [2.63 * sin(i * .28), i * 1.9, .045 * i * i];

  for (let i = -1; i < 7; i++) {
    const a = trunk(i);
    const d = trunk(i + 1);

    rod(
      a, d,
      .32 - i * .017, .309 - i * .017,
      i % 2 ? '#846c51' : '#947b5d', 8
    );

    c(
      .34 - i * .017, .33 - i * .017,
      .092, '#594e3d', ...a, 7
    );
  }

  const [x, y, z] = trunk(7);

  // 잎의 폭을 유지하며 끝으로 갈수록 아래로 휜다.
  function leaf(a, d, w, col) {
    const [u, v, f] = d.map((n, j) => n - a[j]);
    const rx = atan2(-v, f);
    const ry = atan2(u, hypot(v, f));

    b(
      w, .073, hypot(u, v, f) + .09, col,
      a[0] + u / 2, a[1] + v / 2, a[2] + f / 2,
      rx, ry, atan2(-sin(rx) * sin(ry), cos(rx))
    );
  }

  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;
    const r = 5.35 - i * .19;
    const col = ['#315e38', '#4d753b', '#708740'][i % 3];

    const at = (t, w = 0) => [
      x + sin(a) * r * t + w * cos(a),
      y + t * (2.8 + i * .37) - 5 * t * t,
      z + cos(a) * r * t - w * sin(a)
    ];

    for (let j = 0; j < 4; j++) {
      leaf(
        at(j / 4), at((j + 1) / 4),
        [.33, .64, .48, .17][j], col
      );
    }

    for (const s of sides) {
      for (const t of [.27, .49, .66]) {
        const tip = at(t + .22, s * (.66 - .33 * t));
        tip[1] -= .4;
        leaf(at(t), tip, .17, col);
      }
    }
  }

  for (const s of sides) {
    c(.17, .12, .4, '#827432', x + .22 * s, y - .27, z + .17, 5);
  }
});

// 얕은 물가의 석회암과 가지산호
const reef = shape(({ rock, rod }) => {
  rock('#afa083', 0, .06, 0, 2.17, 1.68, 1.5);
  rock('#d4bf99', -1.65, .23, .19, 1.28, .98, 1.38);
  rock('#dbcca6', 1.61, .2, .17, 1.32, 1.01, 1.05);

  for (let i = 0; i < 5; i++) {
    const x = (i - 2) * .75;
    const col = ['#b96750', '#c69262', '#cd795e'][i % 3];
    const q = [x, 1.36 + .29 * sin(i * 4), 1.18];

    rod([x * .84, .11, 1], q, .15, .085, col);

    for (const s of sides) {
      const m = [x + s * .32, q[1] + .21, q[2] + s * .16];

      rod(q, m, .1, .08, col);
      rod(m, [m[0] + s * .08, m[1] + .45, m[2] - .06], .083, .04, col);
    }
  }
});

// 수직 절벽 위로 숲이 우거진 작은 섬
const stackIsland = shape(({ stack, rod }) => {
  for (const [x, z, h] of [
    [0, 0, 1],
    [-11, 3, .53],
    [7, 6, .68]
  ]) {
    const rows = [
      [15, -22],
      [11, 2, '#544e45'],
      [12, 4, '#958873'],
      [9, 23, '#676657'],
      [7, 31, '#52614b'],
      [8, 32, '#274e39'],
      [5, 36, '#426846'],
      [1, 37, '#668249']
    ];

    stack(
      x, 0, z, 9,
      rows.map(([r, y, col]) => [r * h, y * h, col]),
      h * 4
    );
  }

  for (let i = 0; i < 12; i++) {
    const a = i * 2.4;

    rod(
      [9 * sin(a), 5, 9 * cos(a)],
      [6 * sin(a + .15), 28 + 5 * sin(i * 7), 6 * cos(a + .15)],
      3.1, .7,
      i % 2 ? '#536044' : '#3a6246', 6
    );
  }
});

// 숲이 덮인 화산 사면과 정상의 옅은 수증기
const volcano = shape(({ stack, rod, c, rock }) => {
  stack(0, 0, 0, 17, [
    [96, -67],
    [83, 0, '#234b3c'],
    [60, 24, '#355c3e'],
    [34, 58, '#485c42'],
    [22, 79, '#594f45'],
    [14, 90, '#746054'],
    [12, 92, '#997660']
  ]);

  c(10.7, 10.8, .25, '#514c49', 0, 92.08, 0, 17);

  for (let i = 0; i < 17; i++) {
    const a = i * tau / 17;
    const h = 53 + 15 * sin(i * 7.5);
    const r = 79 - h * .74;
    const pt = (d, y, t) => [d * sin(t), y, d * cos(t)];
    const knee = pt(r, h, a);

    rod(
      pt(78, -6, a + .13), knee,
      19, 7, i % 2 ? '#355338' : '#436341', 6
    );

    rod(
      knee, pt(11, 90 + 2.1 * cos(i * 3), a - .1),
      7.1, 1.45, i % 2 ? '#66584b' : '#4f5042', 5
    );
  }

  rock('#bfc6bd', 1, 94, 0, 5, 7, 4);
  rock('#d8dcd2', 6, 101, 0, 9, 8, 6);
});

// 야자잎을 엮은 지붕과 물가의 나무 기둥
const hut = shape(({ b, c, stack }) => {
  b(7, .32, 5.6, '#896646', 0, 2.46, 0);

  for (const s of sides) {
    for (const x of [-3, 0, 3]) {
      c(.1, .18, 9.6, '#69543b', x, 1, s * 2.2);
      b(.118, .14, 4.8, '#ad8454', x, 5.62, 0);
    }
  }

  b(4.1, 2.78, 2.74, '#66503b', 0, 4, -.74);

  for (let j = -8; j <= 8; j++) {
    b(.088, 2.77, .13, '#af8a5d', j * .24, 4, .67);
  }

  stack(0, 5.31, 0, 12, [
    [5, 0],
    [4.8, .42, '#765235'],
    [3.62, 1.08, '#a67948'],
    [3.75, 1.16, '#825d39'],
    [2.32, 2.17, '#ba915c'],
    [.26, 4.1, '#b18750']
  ]);
});

// 서로 다른 날갯짓으로 활공하는 바닷새
const flock = shape(({ rod }) => {
  for (let i = 0; i < 5; i++) {
    const x = i * 3.1 - 6;
    const y = .74 * sin(i * 4);
    const z = 2.45 * Math.abs(i - 2);

    rod([x - .57, y, z], [x + .44, y, z], .032, .14, '#e9ece7');
    rod([x + .44, y, z], [x + .67, y, z], .132, .025, '#c0985d');

    for (const s of sides) {
      const elbow = [x + .06, y + .35 * sin(i * 2 + .8), z + s * .64];

      rod([x, y, z], elbow, .14, .086, '#f5f5ed', 4);
      rod(
        elbow,
        [x - .26, elbow[1] - .22, z + s * 1.19],
        .089, .014, '#63717a', 4
      );
    }
  }
});

export const MAPS = {
  // 따뜻한 봄 아침, 연분홍 꽃잎과 청회색 기와
  swing_blossom: { photo: 'swing_blossom',
    name: '벚꽃도성',

    exposure: 1.01,
    haze: '#dae5ed',
    fog: [42, 445],

    hemi: ['#fff1e3', '#bea293', 1.89],
    sun: ['#ffdda9', 2.62, [-0.73, 0.52, -0.63]],

    sky: {
      low: '#eed9c8',
      mid: '#b9d4e1',
      high: '#638fba',
      cloudDark: '#cbbfc2',
      cloudLight: '#fff6ec',
      scale: 2.15,
      cover: 0.41,
      glow: '#ffe4ba',
      stars: 0,
      aurora: 0
    },

    tree: [.95, .87, .69],
    treeMix: 1,
    bloom: [[2.1, 1.28, 1.5], [2.2, 1.6, 1.72]], bloomMix: .9,
    weather: 'petal',

    faces: [
      face('#e4d6bc', '#8f7971', '#624437', 'stone'),
      face('#bc9473', '#786c61', '#573831', 'grid'),
      face('#dbc3a6', '#8d9692', '#814635', 'grid'),
      face('#96614c', '#777b7b', '#553831', 'brick'),
      face('#d4c5ae', '#64797b', '#645149', 'stone'),
      face('#bfb1a0', '#819299', '#443e3c', 'grid')
    ],

    lit: .12,
    tall: .4,
    road: '#807973',
    walk: '#bda995',
    water: '#628c90',
    grass: '#87945a',
    roof: '#414b51',

    skyline: [
      '#d0bdb2',
      '#a49993',
      'rgba(255,224,173,.31)'
    ],

    props: [
      prop(lantern, 18, .89, 1.32, .91, 1.12),
      prop(wall, 13, 4.38, 4.54, .86, 1.03),

      prop(paper, 24, 2.52, 3.1, .64, 1.03, {
        y: [16, 45],
        glow: true,
        sway: true
      }),

      prop(hall, 144, 164, 190, 1.11, 1.46),
      prop(pagoda, 224, 86, 94, 1.03, 1.36)
    ]
  },

  // 해가 진 직후의 푸른 눈과 따뜻한 창빛
  swing_noel: { photo: 'swing_noel',
    name: '눈꽃마을',

    exposure: 1.12,
    haze: '#786776',
    fog: [29, 332],

    hemi: ['#c3d6ff', '#b5b8c4', 1.76],
    sun: ['#ffdac5', 0.38, [0.53, 0.2, 0.83]],

    sky: {
      low: '#a1adc4',
      mid: '#526a91',
      high: '#182e50',
      cloudDark: '#52637c',
      cloudLight: '#c6cada',
      scale: 1.2,
      cover: 0.89,
      glow: '#eccbb8',
      stars: .13,
      aurora: 0
    },

    tree: [.65, .8, .95],
    treeMix: .42,
    weather: 'snow',

    faces: [
      face('#916450', '#8290a2', '#d8cebf', 'brick'),
      face('#b5a59a', '#698096', '#e7d9c2', 'stone'),
      face('#7a8491', '#58718a', '#c9cfce', 'stone'),
      face('#a06f5f', '#627086', '#cebaa4', 'brick'),
      face('#c3b395', '#576a80', '#ebe2ce', 'stone'),
      face('#82736e', '#718299', '#afa699', 'brick')
    ],

    lit: .69,
    tall: .46,
    road: '#505b69',
    walk: '#becbd5',
    water: '#364f69',
    grass: '#c9d7e3',
    roof: '#dee7ed',

    skyline: [
      '#8897b0',
      '#566982',
      'rgba(255,207,140,.79)'
    ],

    props: [
      prop(drift, 11, 2, 2.45, .74, 1.07),
      prop(gas, 19, 3.85, 4.45, .94, 1.09),

      prop(festoon, 126, 0, 0, 1, 1, {
        over: true
      }),

      prop(spruce, 105, 85, 91, .98, 1.26),
      prop(dome, 183, 163, 184, .93, 1.27),
      prop(clock, 245, 93, 97, .96, 1.13)
    ]
  },

  // 한낮의 높은 태양, 유리 외벽과 발아래 구름
  swing_stratus: { photo: 'swing_stratus',
    name: '구름도시',

    exposure: 0.96,
    haze: '#8e9397',
    fog: [107, 596],

    hemi: ['#e7f6ff', '#b2cfdb', 1.7],
    sun: ['#fff7e9', 1.55, [0.63, 0.89, 0.36]],

    sky: {
      low: '#e0eff4',
      mid: '#78b9dc',
      high: '#286ba8',
      cloudDark: '#aac8dc',
      cloudLight: '#fffef9',
      scale: 1.08,
      cover: 0.58,
      glow: '#fffceb',
      stars: 0,
      aurora: 0
    },

    tree: [.73, 1, .92],
    treeMix: .28,
    weather: null,

    faces: [
      face('#bed5db', '#7aafc0', '#dce9ea', 'glass'),
      face('#c8d4d5', '#6491a7', '#f3f2ec', 'strip'),
      face('#71909e', '#497891', '#acc8d2', 'glass'),
      face('#b8d1d7', '#608ba1', '#f0f4f2', 'grid'),
      face('#96adba', '#8ab9cc', '#d5e6ec', 'glass'),
      face('#e5e7e4', '#4b7586', '#c7d3d5', 'strip')
    ],

    lit: .035,
    tall: .68,
    road: '#738792',
    walk: '#d7dddb',
    water: '#549eae',
    grass: '#649064',
    roof: '#c9d8de',

    skyline: [
      '#bdd7e1',
      '#90b4c6',
      'rgba(222,248,255,.52)'
    ],

    props: [
      prop(blade, 14, 1.6, 2.1, .86, 1.21),

      prop(bridge, 179, 0, 0, 1, 1, {
        over: true
      }),

      prop(garden, 89, 60, 72, .78, 1.11, {
        y: [53, 68]
      }),

      prop(cloud, 69, 74, 146, .85, 1.43, {
        y: [9, 19]
      }),

      prop(halo, 228, 89, 118, .94, 1.28, {
        y: [86, 107]
      }),

      prop(spire, 196, 166, 190, .83, 1.23)
    ]
  },

  // 건조한 오후의 사암 절벽과 청록색 강
  glide_canyon: { photo: 'glide_canyon',
    name: '붉은협곡',

    exposure: 1.04,
    haze: '#b0a58b',
    fog: [45, 426],

    hemi: ['#eee0d8', '#cb8766', 1.49],
    sun: ['#ffca89', 3.46, [-0.93, 0.12, 0.34]],

    sky: {
      low: '#efd1ac',
      mid: '#aebfc4',
      high: '#426e95',
      cloudDark: '#cba995',
      cloudLight: '#ffebce',
      scale: 3.7,
      cover: 0.085,
      glow: '#ffcb86',
      stars: 0,
      aurora: 0
    },

    tree: null,
    treeMix: 0,
    weather: 'dust',

    alp: [1.68, .78, .43],
    grass: [2.1, .92, .85],
    rock: [1.71, .68, .4],
    snow: 0,
    water: '#407c7c',

    ranges: [
      ['#ad8277', '#d7a48b', '#efd1ac'],
      ['#995d4d', '#ce855e', '#e7b48d'],
      ['#833f30', '#bf6542', '#d69369']
    ],

    props: [
      prop(scree, 9, 23, 34, .64, 1.29),
      prop(cactus, 21, 23, 38, .56, 1.15),
      prop(hoodoo, 64, 36, 59, .69, 1.4),
      prop(arch, 211, 52, 78, .82, 1.28),

      prop(balloon, 193, 43, 92, .82, 1.27, {
        y: [22, 53],
        sway: true
      }),

      prop(mesa, 132, 118, 164, .72, 1.31)
    ]
  },

  // 바닷바람이 맑은 열대의 오전
  glide_lagoon: { photo: 'glide_lagoon',
    name: '산호섬',

    exposure: 0.96,
    haze: '#c2c7c3',
    fog: [77, 526],

    hemi: ['#e3fbff', '#94cfc2', 1.73],
    sun: ['#fff5db', 3.14, [0.72, 0.83, -0.51]],

    sky: {
      low: '#c7e7e3',
      mid: '#62b8d3',
      high: '#205f9a',
      cloudDark: '#9ebec9',
      cloudLight: '#fffdf2',
      scale: 1.3,
      cover: 0.48,
      glow: '#fff1c7',
      stars: 0,
      aurora: 0
    },

    tree: null,
    treeMix: 0,
    weather: null,

    alp: [.81, 1.14, .95],
    grass: [.84, 1.18, .91],
    rock: [1.26, 1.15, .95],
    snow: 0,
    water: '#169c9e',

    ranges: [
      ['#708f9b', '#9ab7ba', '#c7e7e3'],
      ['#43777b', '#72988a', '#a8d5d1'],
      ['#265c50', '#5d8557', '#78b9b2']
    ],

    props: [
      prop(reef, 12, 22, 29, .67, 1.14),
      prop(palm, 15, 29, 52, .7, 1.28),
      prop(hut, 91, 36, 45, .79, 1.1),

      prop(flock, 116, 32, 63, .86, 1.28, {
        y: [16, 32],
        sway: true
      }),

      prop(stackIsland, 103, 62, 92, .62, 1.38),
      prop(volcano, 250, 153, 166, .81, 1.08)
    ]
  }
};
