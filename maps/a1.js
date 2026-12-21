// 요청한 MAPS 규격으로 작성했습니다. 기존 화면에 연결한 실시간 렌더링은 확인하지 못했습니다.
// 길이 단위는 m, 각도는 라디안입니다.

const PI = Math.PI;
const { sin, cos, hypot, atan2 } = Math;
const sides = [-1, 1];

const prop = (build, every, from, to, lo, hi, extra = {}) => ({
  build, every, from, to, size: [lo, hi], ...extra
});

const gate = (build, every) =>
  prop(build, every, 1.5, 1.5, 1, 1, { over: true });

// 소품마다 같은 씨앗으로 나뭇가지와 돌결을 만든다.
const model = (draw, seed = 41) => k => {
  const parts = [];
  let s = seed;
  const R = () => (s = s * 16807 % 2147483647) / 2147483647;

  const B = (w, h, d, c, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) =>
    parts.push(k.box(w, h, d, c, x, y, z, rx, ry, rz));

  const C = (t, b, h, c, x, y, z, n = 8, rx = 0, ry = 0, rz = 0) =>
    parts.push(k.cyl(t, b, h, c, x, y, z, rx, ry, rz, n));

  // 두 점을 잇는 가지와 기둥
  const rod = (a, b, r, c, t = r, n = 6) => {
    const [x, y, z] = a;
    const u = b[0] - x, v = b[1] - y, w = b[2] - z;
    C(t, r, hypot(u, v, w), c,
      x + u / 2, y + v / 2, z + w / 2,
      n, atan2(w, v), 0, -atan2(u, hypot(v, w)));
  };

  // 얇은 잎과 널빤지
  const strip = (a, b, w, h, c) => {
    const [x, y, z] = a;
    const u = b[0] - x, v = b[1] - y, d = b[2] - z;
    B(hypot(u, v, d) * 1.025, h, w, c,
      x + u / 2, y + v / 2, z + d / 2,
      0, -atan2(d, u), atan2(v, hypot(u, d)));
  };

  // 불규칙한 두 겹의 수관과 암석
  const mass = (x, y, z, r, h, d, base, top = base, n = 7) => {
    const phase = R() * 6.28;

    for (const j of sides) {
      const q = k.cyl(
        j > 0 ? .48 * r : r,
        j > 0 ? r : .36 * r,
        h, j > 0 ? top : base,
        x, y + j * h * .5, z, 0, phase, 0, n
      );

      parts.push(q);
      const p = q.getAttribute?.('position');
      if (!p) continue;

      for (let i = 0; i < p.count; i++) {
        const u = (p.getX(i) - x) / r;
        const v = (p.getY(i) - y) / h;
        const w = (p.getZ(i) - z) / r;
        const f = 1 + .13 * sin(7 * u + 4 * w + phase)
          + .09 * cos(9 * w - 3 * u);

        p.setXYZ(
          i,
          x + r * (u * f + .14 * v),
          y + h * (
            v * (1.18 - .28 * hypot(u, w))
            + .19 * sin(5 * u + phase) * cos(4 * w)
          ),
          z + d * w * f
        );
      }

      p.needsUpdate = true;
      q.computeVertexNormals?.();
    }
  };

  draw({ B, C, rod, strip, mass, R });
  return k.merge(parts);
};

const snow = '#edf4f5';
const slate = '#41494b';
const bark = '#49372d';

// ── 겨울 산 ──────────────────────────────────

const snowMarker = model(({ C }) => {
  C(.045, .065, 2.1, '#9e4225', 0, .9, 0);
  for (const y of [1.32, 1.74])
    C(.054, .057, .19, snow, 0, y, 0);
  C(.065, .065, .05, slate, 0, 1.97, 0);
});

const snowBank = model(({ mass, R }) => {
  for (let i = 0; i < 5; i++) {
    const x = i * .73 - 1.46;
    const r = .53 + R() * .53;
    const h = .28 + R() * .49;
    mass(x, h * .32, .18 * sin(i * 2.3),
      r, h, r * .74, '#899ba8', '#d4e1e9');
    mass(x - .05, h * .92, .04,
      r * .94, h * .44, r * .71, '#cbdce8', snow);
  }
}, 83);

// 눈의 무게로 가지가 아래로 처진 전나무
const fir = model(({ C, rod, R }) => {
  C(.06, .28, 9.6, '#51433a', 0, 4.3, 0);

  for (let i = 0; i < 7; i++) {
    const y = 1.45 + i * 1.13;
    const r = 2.02 - .231 * i;

    C(.08, r, 2.15, '#2f504d', 0, y + 1.07, 0, 9, 0, i);
    C(.04, r * .93, 2.03, '#d4e3ed', 0, y + 1.28, 0, 9, 0, i);

    for (let j = 0; j < 5; j++) {
      const a = i * 2 + j * 1.257;
      const l = r * (.88 + R() * .38);
      const x = l * cos(a), z = l * sin(a);
      const v = y + R() * .38;

      rod([0, y + 1, 0], [x, v, z], .37, '#3a5957', .07, 5);
      rod([0, y + 1.25, 0], [x, v + .12, z], .35, snow, .095, 5);
    }
  }
}, 107);

// 돌 기단과 교차하는 통나무, 눈이 쌓인 박공지붕
const cabin = model(({ B, C }) => {
  B(7, 2.3, 5.9, '#716d67', 0, -.73, 0);
  B(6.75, 3, 5.6, '#563626', 0, 1.86, 0);

  for (let i = 0; i < 12; i++) {
    for (const j of sides) {
      C(.15, .15, 7.34,
        i % 3 ? '#855539' : '#926344',
        0, .55 + i * .25, j * 2.83, 6, 0, 0, PI / 2);

      C(.15, .15, 6.24, '#74492f',
        3.37 * j, .55 + i * .25, 0, 6, PI / 2);
    }
  }

  for (let i = 0; i < 10; i++)
    B(6.8 - i * .66, .227, 5.62,
      '#805239', 0, 3.44 + i * .218, 0);

  for (const j of sides) {
    for (const [y, c, h] of [[4.17, bark, .24], [4.47, snow, .39]])
      B(4.96, h, 7.54, c, j * 2.04, y, 0, 0, 0, -j * .57);

    for (const face of [0, 1]) {
      const pane = (w, h, c, u, v, d) =>
        face
          ? B(.12, h, w, c, j * d, v, u)
          : B(w, h, .12, c, j * 2 + u, v, d);

      const z = face ? 3.5 : 2.97;

      pane(1.52, 1.55, bark, 0, 2, z);
      pane(1.23, 1.25, '#ffcd83', 0, 2, z + .08);
      pane(.09, 1.3, bark, 0, 2, z + .16);
      pane(1.3, .08, bark, 0, 2, z + .16);
      pane(1.68, .14, snow, 0, 1.23, z + .18);
    }
  }

  B(1.24, 2.42, .19, '#412b22', 0, 1.58, 3);
  B(.68, .65, .08, '#ffc278', 0, 2.16, 3.12);
  B(.66, 2.3, .77, '#806456', 1.8, 5.36, -1.45);
  B(.9, .23, .95, snow, 1.8, 6.5, -1.45);

  for (let i = 0; i < 3; i++)
    B(2.2, .16, .43, '#938478',
      0, .34 - i * .15, 3.27 + i * .41);
});

// 절벽을 따라 두 단으로 꺾이는 폭포
const falls = ice => model(({ mass, rod, C, B, R }) => {
  const rock = ice ? '#566572' : '#495147';
  const cap = ice ? snow : '#65783e';

  for (let i = -3; i <= 3; i++) {
    const x = i * 3.7;
    const h = (Math.abs(i) > 1 ? 20 : 16) + R() * 4;

    mass(x, h * .39, -2.8, 4, h * .68, 3.9,
      rock, ice ? '#7e9099' : '#606454', 6);

    mass(x, h * .94, -2.6, 4.1, 1.64, 3.7,
      rock, cap, 6);
  }

  mass(0, 3.1, 1, 7, 5, 2.6, rock, rock);

  const pal = ice
    ? ['#8dbecd', '#b2d8e5', '#d6edf1', '#f6fcff']
    : ['#649e9b', '#99cacc', '#cce8e5', '#f0f5ed'];

  for (let i = 0; i < 13; i++) {
    const x = (i - 6) * .68;
    const y = 17 + R() * 1.25;
    const z = 1.18 + .42 * cos(i * 2);
    const a = [x, y, z];
    const b = [x * 1.09, 7.4, 3 + z * .55];

    B(.82, y - 6, 2.6, pal[0],
      x, (y + 6) / 2, z - 1.15, .16);

    rod(a, b, .52, pal[i % 3], .4, 5);
    rod(b, [x * 1.26, -.5, 5 + R()],
      .46, pal[1 + i % 3], .65, 5);

    if (ice) {
      const h = 2 + R() * 7;
      C(.29, .012, h, pal[2 + i % 2],
        x + .2, y - h / 2, z + .44, 5);
    } else {
      rod([x, y, z + .51],
        [b[0], 7.52, b[2] + .43],
        .07, pal[3], .15, 4);
    }
  }

  for (let i = 0; i < 5; i++)
    mass(i * 2.4 - 4.8, .35, 5.6,
      2, 1 + R(), 1.6, pal[1], pal[3], 6);
}, ice ? 113 : 251);

// 눈 덮인 목조 보행교
const snowBridge = model(({ B, C }) => {
  for (const j of sides) {
    B(1.45, 8, 2.6, '#787a78', j * 5, 2.86, 0);

    for (const z of sides) {
      if (j > 0) {
        B(13, .51, .36, bark, 0, 6.88, z);
        B(13, .18, .23, '#79533a', 0, 8.28, z);
        B(13, .19, .27, snow, 0, 8.46, z);
      }

      B(4.8, .36, .32, bark,
        j * 3.36, 5.6, z, 0, 0, -j * .59);

      for (let i = 0; i < 6; i++)
        B(.12, 1.17, .12, bark,
          j * (i + .5), 7.68, z);
    }
  }

  B(13, .27, 2.44, '#98704f', 0, 7, 0);

  for (let i = 0; i < 17; i++)
    C(.056, .01, .18 + .06 * (i % 5),
      '#ccdfec', i * .7 - 5.6, 6.57, 1.12, 5);
});

// ── 단풍과 벚꽃 ─────────────────────────────

// 그늘진 아랫잎과 햇빛을 받는 윗잎
const bloom = spring => model(({ rod, mass, R }) => {
  const p = spring
    ? ['#996f72', '#c79697', '#e2b6b4', '#f6dad5', '#fff1e9']
    : ['#6b3022', '#993824', '#bf4b25', '#cf6928', '#e99439'];

  const wood = spring ? '#523d39' : '#4f4032';

  rod([0, -.48, 0], [-.32, 2.13, .12],
    .37, wood, .24, 8);

  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const r = i === 6 ? .46 : 1.9 + R() * .93;
    const y = 3.65 + i * .38;

    const elbow = [
      cos(a) * r * .5 - .14,
      y - 1.24,
      sin(a) * r * .46
    ];

    const tip = [r * cos(a), y, r * sin(a)];

    rod([-.3, 1.96, .1], elbow, .2, wood, .11);
    rod(elbow, tip, .12, wood, .046);

    for (let j = 0; j < 4; j++) {
      const b = a + j * 2.4;
      const u = j === 0 ? 0 : .7 + R() * .65;
      const l = (i + j) % 3;

      mass(
        tip[0] + u * cos(b),
        y + R() * .76 + (j === 0 ? .65 : 0),
        tip[2] + u * sin(b),
        1.18 + R() * .39,
        .59 + R() * .41,
        1.13,
        p[l], p[l + 2], 6
      );
    }
  }
}, spring ? 319 : 79);

const stoneLamp = model(({ C, B }) => {
  const c = '#939088', d = '#696b63';

  C(.42, .55, .48, d, 0, .07, 0);
  C(.29, .46, .18, c, 0, .38, 0);
  C(.15, .22, .87, c, 0, .87, 0);
  C(.51, .23, .22, d, 0, 1.38, 0);
  C(.51, .51, .11, c, 0, 1.54, 0);

  B(.49, .56, .49, '#f2bc73', 0, 1.86, 0);

  for (const x of sides)
    for (const z of sides)
      B(.115, .64, .115, d, x * .275, 1.88, z * .275);

  C(.51, .72, .15, d, 0, 2.24, 0);
  C(.14, .52, .27, c, 0, 2.45, 0);
  C(.12, .19, .15, d, 0, 2.66, 0);
  C(.015, .135, .21, c, 0, 2.84, 0);
});

// 이끼가 낀 낮은 돌담
const oldWall = model(({ B, mass, R }) => {
  for (let j = 0; j < 3; j++) {
    for (let i = 0; i < 7; i++) {
      const x = i * .79 - 2.37 + (j % 2) * .24;
      const c = ['#77776b', '#8e8878', '#686d61', '#99917f'][i + j & 3];

      B(.76 + .08 * R(), .37, .62 + .13 * R(),
        c, x, j * .36 + .08, R() * .09,
        .04 * R(), .09 * R(), .045 * R());
    }
  }

  for (let i = 0; i < 5; i++)
    mass(i * 1.12 - 2.24, .97, 0,
      .75, .16, .46, '#525e39', '#737b43', 5);
}, 177);

// 양끝이 들린 기와 처마와 용마루
function eave(B, y, w, d) {
  for (let i = -3; i <= 3; i++) {
    const x = i * w / 7;
    const v = y + .036 * i * i * w / 10;
    const a = i * .05;

    for (const j of sides) {
      B(w / 7 + .05, .22, d * .545, '#3a4243',
        x, v, j * d * .248, j * .36, 0, a);

      B(w / 7 + .055, .12, .16, '#76817e',
        x, v - d * .092, j * d * .501, 0, 0, a);
    }

    B(w / 7 + .06, .25, .32, '#626963',
      x, v + d * .091 + .09, 0, 0, 0, a);
  }
}

// 오래된 산사의 일주문
const templeGate = model(({ B, C }) => {
  for (const j of sides) {
    const x = 4.78 * j;

    C(.62, .77, 1.7, '#949086', x, -.05, 0);
    C(.35, .42, 6, '#853728', x, 3.69, 0, 12);

    for (let i = 0; i < 4; i++)
      B(1.16 + i * .5, .26, 1.02 + i * .44,
        i % 2 ? '#28584e' : '#81432c',
        x, 5.95 + i * .26, 0);

    B(2.6, .24, .35, '#954530',
      j * 3.99, 5.47, 0, 0, 0, j * .67);
  }

  B(12, .48, .63, '#893226', 0, 5.98, 0);
  B(12.6, .19, .7, '#be945c', 0, 6.3, 0);
  B(13, .52, 1.23, '#274e47', 0, 6.64, 0);

  for (let i = -10; i <= 10; i++)
    B(.18, .18, 3.53, '#99523a',
      i * .59, 6.94 + .003 * i * i, 0);

  eave(B, 7.42, 14, 4.4);
});

// 산등성이 위 삼층 목탑
const pagoda = model(({ B, C }) => {
  B(9, 3.4, 9, '#928b7a', 0, -.55, 0);

  for (let i = 0; i < 3; i++) {
    const y = 1.12 + 4.55 * i;
    const w = 8.9 - i * 1.45;

    B(w * .62, 3.96, w * .62, '#603329', 0, y + 1.98, 0);

    for (const j of sides)
      for (const l of sides)
        C(.18, .22, 3.85, '#9e4431',
          j * w * .32, y + 1.89, l * w * .32, 6);

    for (let j = -1; j <= 1; j++)
      B(.68, 1.7, .12, '#e2b16e',
        j * w * .16, y + 1.95, w * .314);

    B(w * .79, .39, w * .79, '#385548', 0, y + 3.36, 0);
    eave(B, y + 4.25, w, w);
  }

  C(.05, .2, 4, '#675335', 0, 16.3, 0);

  for (let i = 0; i < 5; i++)
    C(.49 - i * .067, .56 - i * .067, .18,
      '#b19359', 0, 15.52 + i * .48, 0);
});

// ── 정글 유적 ───────────────────────────────

// 뿌리가 파고든 석축
const ruin = model(({ B, rod, mass, R }) => {
  for (let i = 0; i < 5; i++) {
    const x = i * .88 - 1.76;
    const h = [2, 4, 5, 3, 1][i];

    for (let j = 0; j < h; j++)
      B(.91, .54, .92,
        ['#756f59', '#837f69', '#676b55'][(i + j) % 3],
        x + .08 * R(), j * .53 + .18, 0,
        .08 * R(), .15 * R(), .055 * R());

    mass(x, h * .53, .02, .64, .17, .59,
      '#41512d', '#78853b', 5);
  }

  for (let j = 0; j < 4; j++)
    rod([0, 2.7, 0], [j * .4 - 1, .01, .78],
      .08, '#544b32', .025);
}, 137);

const jungleGate = model(({ B, rod, mass, R }) => {
  for (const j of sides) {
    for (let i = 0; i < 8; i++) {
      const w = i === 0 ? 2.6 : i > 5 ? 2.1 + (i - 5) * .65 : 1.92;

      B(w, .98, 2.72,
        i % 2 ? '#776e53' : '#887e62',
        j * 5.47, i * .94 - .4, 0, 0, .035 * i * j);

      B(w + .14, .16, 2.88, '#565945',
        j * 5.47, i * .94, 0);
    }

    for (let i = 0; i < 4; i++)
      B(.25, 4.7, .35, '#9b8967',
        j * 5.47 + i * .45 - .68, 2.52, 1.36);
  }

  B(14, 1.18, 3.07, '#8a805f', 0, 7.17, 0);
  B(14.6, .35, 3.52, '#53543c', 0, 7.87, 0);

  for (let i = -6; i <= 6; i++) {
    B(.63, .63, .27, '#aea17b',
      i, 7.21, 1.54, 0, 0, .785);

    mass(i, 8.21, .42, 1.19, .48 + R(), 1.45,
      '#34472b', '#61733b', 6);

    const h = R() * (Math.abs(i) > 4 ? 5 : 1.8);

    rod([i, 8.2, 1.6], [i - .2, 8 - h, 1.81],
      .07, '#40522a', .025, 5);
  }
}, 149);

// 넓은 기단과 중앙 계단을 가진 석조 신전
const pyramid = model(({ B, mass }) => {
  for (let i = 0; i < 8; i++) {
    const w = 31 - i * 2.87;
    const y = i * 2.08;
    const c = ['#82795e', '#92886c', '#756f58'][i % 3];

    B(w, 2.36, w, c, 0, y, 0);
    B(w + .64, .33, w + .64, '#595844', 0, y + .88, 0);
    B(w + .38, .22, w + .38, '#a19470', 0, y + 1.14, 0);

    for (const j of sides)
      B(1.48, 2.35, w + .41, '#726e54',
        j * (w * .5 - 1.13), y, 0);
  }

  for (let i = 0; i < 42; i++)
    B(4.63, .44, 1.18,
      i % 2 ? '#afa280' : '#9d9071',
      0, i * .38 - .25, 16.32 - i * .29);

  for (const j of sides) {
    B(.69, 20.6, .95, '#b4a57e',
      j * 2.59, 7.68, 10.37, -.65);

    mass(j * 10, 3.16, 13, 3.2, 3.09, 2.32,
      '#39462d', '#58672f');
  }

  B(9.4, 5.6, 8.9, '#8c8061', 0, 18.39, 0);

  for (let i = -1; i <= 1; i++)
    B(1.62, 4.13, .29, '#302f25',
      i * 2.98, 17.9, 4.42);

  for (let i = 0; i < 5; i++)
    B(10.5 - i * 1.42, .72, 10.5 - i * 1.42,
      i % 2 ? '#5d6541' : '#9e905f',
      0, 21.29 + i * .69, 0);

  for (let i = -4; i <= 4; i++)
    B(.47, .64, .44, '#514c37', i, 20.83, 4.56);
}, 347);

// 잎자루부터 끝까지 휘어지는 열대 식물
const leaves = palm => model(({ rod, C, strip, R }) => {
  const point = t => [
    1.63 * t * t,
    10.8 * t - .4,
    .64 * sin(3 * t)
  ];

  if (palm) {
    for (let i = 0; i < 13; i++) {
      const t = i / 13;
      const r = .265 - .133 * t;

      rod(point(t), point(t + 1 / 13),
        r, i % 2 ? '#73543e' : '#80634a', r - .01, 8);

      const [x, y, z] = point(t);
      C(r + .018, r + .027, .072, '#463c30', x, y, z, 8);
    }
  }

  const [x, y, z] = palm ? point(1) : [0, .05, 0];

  for (let i = 0; i < 13; i++) {
    const a = i * 2.4;
    const l = palm ? 3.35 + R() * .98 : .83 + R() * .74;
    const v = palm ? 2.3 - i * .29 : 2.12 - i * .125;

    const c = (palm
      ? ['#303f2c', '#50562e', '#666533', '#3d492b']
      : ['#285435', '#50753c', '#779547', '#396942'])[i % 4];

    const pt = t => [
      x + l * t * cos(a),
      y + v * t + (palm ? 5 : 2.3) * t * (1 - t),
      z + l * t * sin(a)
    ];

    for (let j = 0; j < 6; j++) {
      const t = (j + .5) / 6;

      strip(
        pt(j / 6), pt((j + 1) / 6),
        (.08 + sin(PI * t) ** .8) * (palm ? .78 : .54),
        .046, c
      );
    }

    if (!palm)
      rod(pt(0), pt(1 / 3), .045, '#889b53', .014, 5);
  }
}, palm ? 191 : 223);

// 판근이 발달한 열대 거목
const jungleTree = model(({ rod, mass, R }) => {
  const wood = '#514a37';

  rod([0, -1, 0], [.42, 7.4, -.36],
    1.05, wood, .62, 10);

  rod([.42, 7.4, -.36], [-.24, 15.8, .48],
    .66, '#615743', .29, 9);

  for (let i = 0; i < 7; i++) {
    const a = i * 2.4;
    const x = cos(a), z = sin(a);

    rod([x * 2.67, -.22, z * 2.67],
      [0, 3.7 + R(), 0], .46, wood, .23);

    const y = 11.4 + R() * 4;
    const p = [x * 4.1, y + 2.4, z * 4.1];

    rod([.12, y - 2.35, 0], p, .32, wood, .11);

    mass(p[0], p[1], p[2], 3.7, 2.1, 3.5,
      '#274534', '#49653a');

    mass(p[0] * .75, p[1] + 1.34, p[2] * .75,
      3.9, 2, 3.4, '#35513a', '#617a43');

    rod(p, [p[0] + .48, y - 4.2 - R() * 3, p[2] + .24],
      .044, '#485937', .021, 5);
  }

  mass(0, 18.3, .1, 4.6, 2.8, 4.8,
    '#34563a', '#688248');
}, 421);

// ── 벚꽃 바닷마을 ──────────────────────────

const house = model(({ B }) => {
  B(7.5, 3.34, 6.4, '#817c70', 0, -1.13, 0);
  B(7.22, 5.34, 6.1, '#e4d6bf', 0, 3.11, 0);

  for (const j of sides) {
    B(8.21, .26, 3.92, '#4d606a',
      0, 6.19, j * 1.75, j * .39);

    if (j > 0)
      for (let i = 0; i < 6; i++)
        B(7.18, .24, 5.91 - i * .97,
          '#e0d1b7', 0, 5.78 + i * .21, 0);

    for (const y of [1.95, 4.48]) {
      for (let i = -1; i <= 1; i++) {
        B(1.48, 1.63, .16, '#faf1dc',
          i * 2.24, y, j * 3.06);

        B(1.25, 1.39, .17, '#455a63',
          i * 2.24, y, j * 3.11);

        B(.08, 1.45, .19, '#f5e9cf',
          i * 2.24, y, j * 3.17);

        B(.16, 1.42, 1.85, '#59717a',
          j * 3.62, y, i * 1.87);
      }
    }
  }

  B(7.74, .25, 6.69, '#526872', 0, 3.21, 0);
  B(7.92, .15, .21, '#354858', 0, 6.96, 0);
  B(1.24, 2.38, .27, '#655042', 0, 1.68, 3.22);
  B(6.74, .19, 1.12, '#807d73', 0, 3.25, 3.49);

  for (let i = -12; i <= 12; i++)
    B(.036, .94, .048, slate,
      i * .27, 3.77, 3.98);

  B(6.74, .065, .08, slate, 0, 4.23, 3.98);
});

// 백색 등탑과 구리빛 지붕, 원형 난간
const lighthouse = model(({ C, B, mass }) => {
  const white = '#f2efe3';
  const red = '#a03d2f';
  const iron = '#303b40';

  mass(0, -1, 0, 8, 4.6, 7, '#535964', '#8d8983');

  C(3.28, 3.95, 3, '#a99f8e', 0, 3, 0, 16);
  C(1.96, 3.19, 15.6, white, 0, 12.19, 0, 20);

  for (let i = 0; i < 4; i++)
    B(.56, 1.18, .28, iron,
      0, 6.2 + i * 3.2, 3.06 - i * .25, .08);

  C(2.96, 1.97, 1.17, red, 0, 20.44, 0, 20);
  C(3, 3, .23, iron, 0, 21.13, 0, 20);
  C(1.61, 1.68, 1, white, 0, 21.72, 0, 16);
  C(1.45, 1.45, 2.23, '#ffe5a1', 0, 23.29, 0, 16);

  for (let i = 0; i < 16; i++) {
    const a = i * PI / 8;
    const u = sin(a), v = cos(a);

    C(.041, .041, 1.05, iron,
      u * 2.78, 21.72, v * 2.78, 5);

    B(1.12, .067, .063, iron,
      2.73 * sin(a + PI / 16), 22.25,
      2.73 * cos(a + PI / 16), 0, a + PI / 16);

    if (i % 2 === 0)
      C(.078, .078, 2.43, iron,
        u * 1.47, 23.32, v * 1.47, 6);
  }

  C(1.92, 1.92, .32, red, 0, 24.54, 0, 16);
  C(.35, 1.96, 1.35, red, 0, 25.35, 0, 16);
  C(.052, .13, 1.23, iron, 0, 26.55, 0);
});

// 해안의 흰 난간과 해변의 밧줄 울타리
const fence = beach => model(({ B, C, rod }) => {
  const c = beach ? '#927352' : '#e7e5da';

  for (const x of [-2, 0, 2]) {
    C(.093, .115, 1.57, c, x, .54, 0);

    C(.103, .11, .16,
      beach ? '#604a35' : '#477887', x, 1.12, 0);

    for (const j of sides)
      for (const y of [.72, 1.16])
        rod([x, y, 0], [x + j, y - (beach ? .21 : .02), 0],
          beach ? .033 : .052, beach ? '#c5a576' : c);
  }
});

// 바다를 내려다보는 아치형 보행교
const walk = model(({ B, rod }) => {
  const c = '#477778';

  for (const j of sides) {
    B(1.1, 8.1, 2.9, '#c0b9a9', j * 5.96, 2.22, 0);

    for (let i = -7; i < 7; i++) {
      const p = x => [x, 9.42 - .06 * x * x, j * 1.24];

      rod(p(i), p(i + 1), .156, c, .156, 8);
      rod([i, 6.33, j * 1.24], p(i), .036, c);
    }

    B(14, .42, .23, c, 0, 6.23, j * 1.24);
    B(14, .1, .13, '#edede2', 0, 7.55, j * 1.24);
  }

  B(14, .25, 2.5, '#b7aca0', 0, 6.45, 0);
});

// 바닷바람에 몸을 기울인 소나무
const coastPine = model(({ rod, mass, R }) => {
  const wood = '#584a3e';

  rod([0, -.6, 0], [.42, 2.72, -.29], .27, wood, .19);
  rod([.42, 2.72, -.29], [1.88, 4.92, -.56], .2, wood, .1);
  rod([1.88, 4.92, -.56], [2.47, 6.1, -.33], .11, wood, .053);

  for (let i = 0; i < 9; i++) {
    const a = i * 2.4;
    const x = 1.56 + 2.03 * cos(a);
    const z = 1.48 * sin(a);
    const y = 3.46 + i * .32;

    rod([.6 + i * .15, y - 1.12, -.3],
      [x, y, z], .11, wood, .046);

    mass(x, y + .18, z,
      1.6 + R() * .45, .53 + R() * .29, 1.26,
      '#274438', '#48654a');
  }
}, 367);

// ── 노을 해변 ───────────────────────────────

const beachGrass = model(({ strip, R }) => {
  for (let i = 0; i < 24; i++) {
    const a = i * 2.4;
    const l = .36 + R() * .52;
    const y = .43 + R() * .82;
    const c = ['#a3935b', '#867f47', '#d3b978'][i % 3];

    const p = [cos(a) * l * .51, y * .88, sin(a) * l * .51];

    strip([0, -.08, 0], p, .065, .018, c);
    strip(p, [cos(a) * l, y, sin(a) * l], .036, .012, c);
  }
}, 277);

// 파도에 깎여 가운데가 열린 사암 절벽
const seaArch = model(({ mass, R }) => {
  for (const j of sides) {
    for (let i = 0; i < 6; i++) {
      const x = j * (9 - i * .63) + R();
      const y = i * 3.71;

      mass(x, y, 0, 5.32, 4.72, 5.17,
        '#715040', '#a16b4d');

      mass(x, y + 1.07, .27, 5.47, 1.13, 5.41,
        '#90573d', '#bf8961');
    }

    mass(j * 13, .8, 2, 6.36, 6.21, 5.38,
      '#64453b', '#986246');
  }

  mass(-.25, 19.46, 0, 9.65, 4.59, 4.81,
    '#895238', '#b87c54');

  mass(-1, 22.52, 0, 8.62, 2.15, 4.51,
    '#b17950', '#d79969');
}, 459);

const parasol = model(({ C, rod }) => {
  C(.05, .058, 2.94, '#845c3d', 0, 1.34, 0);
  C(.08, 2.19, .88, '#c59964', 0, 2.38, 0, 18);
  C(.056, 1.49, .69, '#debc83', 0, 2.56, 0, 18);

  for (let i = 0; i < 18; i++) {
    const a = i * PI / 9;

    rod([0, 2.8, 0],
      [2.15 * cos(a), 1.9, 2.15 * sin(a)],
      .038, '#69492f', .024);

    C(.32, .24, .26,
      i % 3 ? '#a37544' : '#b48e59',
      1.94 * cos(a), 1.9, 1.94 * sin(a), 6);
  }
});

// 해안의 목조 전망대
const lookout = model(({ B, C, rod }) => {
  const wood = '#80573b';

  for (const x of sides) {
    for (const z of sides) {
      const a = x * 1.67, b = z * 1.36;

      C(.11, .15, 6.62, wood, a, 2.79, b);
      B(.25, .26, .25, '#d1b48b', a, 4.39, b);

      rod([a, .42, b], [-a, 3.03, b], .071, wood);
    }

    B(4.3, .19, .18, wood, 0, 3.09, x * 1.4);
    B(4.2, .13, .12, '#ba9670', 0, 4.23, x * 1.5);
    B(.13, .13, 3.1, '#ba9670', x * 1.98, 4.23, 0);

    B(4.86, .21, 2.34, '#8b513c',
      0, 6.43, x * 1.05, x * .38);
  }

  B(4.37, .23, 3.39, '#a9845c', 0, 3.21, 0);

  for (let i = -6; i <= 6; i++)
    B(.053, 1.05, .054, wood, i * .31, 3.76, 1.5);

  for (let i = 0; i < 10; i++)
    B(.94, .105, .28, '#b38d62',
      1.32, .16 + i * .32, 3.83 - i * .251);

  for (const j of sides)
    rod([1.32 + j * .49, .03, 4.05],
      [1.32 + j * .49, 3.26, 1.57], .074, wood);
});

// ── 해변 전구와 산길 등불 ───────────────────

const festoon = night => model(({ C, rod }) => {
  const wire = night ? '#353341' : '#5d4336';

  for (const j of sides) {
    C(.098, .184, 9.76, wire, j * 5.94, 3.92, 0, 10);
    C(.25, .34, 1.67, '#77746c', j * 5.94, -.03, 0);
  }

  const p = i => [i * .7425, 6.65 + .031 * i * i, 0];

  for (let i = -8; i < 8; i++) {
    rod(p(i), p(i + 1), .033, wire, .033, 5);

    const [x, y] = p(i);
    if (night && i % 2 === 0) continue;

    C(.041, .041, .27, wire, x, y - .12, 0, 5);

    if (night) {
      C(.31, .31, .57, '#f29745', x, y - .65, 0, 8);

      for (const j of sides) {
        C(j > 0 ? .18 : .31, j > 0 ? .31 : .18,
          .16, '#ffd380', x, y - .65 + j * .36, 0, 7);

        C(.16, .16, .07, '#784331',
          x, y - .65 + j * .46, 0, 6);
      }
    } else {
      C(.083, .128, .18, '#ffdfa1', x, y - .34, 0, 8);
    }
  }
});

// ── 별밤 산길 ───────────────────────────────

const lantern = model(({ C }) => {
  C(.46, .39, .69, '#e98239', 0, .82, 0, 14);
  C(.39, .24, .44, '#ffc259', 0, .26, 0, 14);
  C(.37, .46, .15, '#da6732', 0, 1.24, 0, 14);
  C(.25, .25, .041, '#783e29', 0, .045, 0, 14);
  C(.045, .113, .23, '#fff2ad', 0, .07, 0, 10);
});

// 서로 다른 높이로 올라가는 먼 풍등
const lanterns = model(({ C, R }) => {
  for (let i = 0; i < 9; i++) {
    const x = (R() - .5) * 10;
    const y = R() * 12;
    const z = (R() - .5) * 6;
    const r = .18 + R() * .21;

    C(r, r * .84, r * 1.73,
      i % 3 ? '#e88a43' : '#f2aa5e', x, y, z, 8);

    C(r * .84, r * .53, r * .91,
      '#ffcf7a', x, y - r * 1.31, z, 8);

    C(r * .2, r * .35, r * .52,
      '#fff0b6', x, y - r * 1.71, z, 6);
  }
}, 503);

const pathLight = model(({ B, C }) => {
  C(.086, .13, 1.43, '#463739', 0, .52, 0);
  C(.31, .16, .11, '#8a5440', 0, 1.24, 0);

  B(.41, .68, .41, '#ffc774', 0, 1.62, 0);

  for (const i of sides)
    for (const j of sides)
      B(.048, .73, .048, '#513437',
        i * .21, 1.62, j * .21);

  C(.071, .56, .27, '#473d40',
    0, 2.11, 0, 4, 0, PI / 4);
});

// 달빛에 윤곽이 드러나는 석회암 봉우리
const spires = model(({ mass, R }) => {
  for (let i = -2; i <= 2; i++) {
    const h = 20 + 17 * R();
    const x = i * 5;

    mass(x, h * .33, 0, 6, h * .82, 5.8,
      '#212837', '#354359');

    mass(x, h * .87, 0, 4.2, h * .38, 4.2,
      '#37445b', '#46546d');

    mass(x, h * .99, 0, 4.63, 1.49, 4.37,
      '#182533', '#243848');
  }
}, 541);

// 보름달과 비스듬히 이어진 은하수의 별무리
const moon = model(({ C, B, R }) => {
  const r = 6.2;

  for (let i = 0; i < 12; i++) {
    const a = PI * (i / 12 - .5);
    const b = a + PI / 12;

    C(r * cos(b), r * cos(a), r * (sin(b) - sin(a)),
      i < 4 ? '#e2decd' : '#fff4d8',
      0, r * (sin(a) + sin(b)) / 2, 0, 18);
  }

  for (let i = 0; i < 92; i++) {
    const x = R() * 62 - 31;
    const y = x * .42 + 12 + 9 * (R() + R() - 1);
    const w = .058 + R() ** 4 * .21;

    if (hypot(x, y) > 6.7)
      B(w, w, w,
        ['#859bd2', '#debfa0', '#f6f2e7'][i % 3],
        x, y, -2 - R() * 6);
  }
}, 571);

// 산중의 불이 켜진 누각
const nightPavilion = model(({ B, C }) => {
  B(7.42, 2.8, 6.4, '#484653', 0, -.51, 0);
  B(7.82, .32, 6.74, '#65534b', 0, 1, 0);

  for (const j of sides) {
    for (const l of sides) {
      C(.145, .19, 3.97, '#703c32',
        j * 3.17, 3.12, l * 2.57, 8);

      B(.51, .24, .64, '#94633e',
        j * 3.17, 4.93, l * 2.57);
    }

    B(6.82, .24, .26, '#774536', 0, 4.86, j * 2.65);
    B(.24, .24, 5.56, '#774536', j * 3.17, 4.86, 0);

    for (let i = -3; i <= 3; i++)
      B(.76, 2.87, .12,
        i % 2 ? '#bd7540' : '#e5a45c',
        i * .83, 2.96, j * 2.5);

    for (let i = -4; i <= 4; i++)
      B(.074, 3.21, .15, '#493332',
        i * .815, 2.94, j * 2.61);

    B(6.74, .093, .19, '#493332', 0, 3.39, j * 2.64);
  }

  B(7.42, .43, 6.24, '#364a44', 0, 5.16, 0);
  eave(B, 5.96, 9.1, 7.7);
});

// ── 맵 설정 ─────────────────────────────────

export const MAPS = {

  // 한겨울의 맑은 고산 지대
  luge_alps: { photo: 'luge_alps',
    name: '눈꽃산',

    exposure: 0.93,
    haze: '#90959d',
    fog: [24, 201],

    hemi: ['#e6f1ff', '#aabdd0', 2.22],
    sun: ['#fff7ef', 0.78, [-7.85, 4.1, -5.61]],

    sky: {
      low: '#d7e4ed',
      mid: '#91accc',
      high: '#426f9e',
      cloudDark: '#b5c6d9',
      cloudLight: '#fafbfa',
      scale: 2.8,
      cover: 0.66,
      glow: '#fff2d9',
      stars: 0,
      aurora: 0
    },

    tree: [.67, .78, .84],
    treeMix: .25,
    weather: 'snow',

    ground: [.85, .92, 1.04],
    soil: [.78, .86, .97],
    road: '#a8b9c5',
    line: null,
    edge: '#e6edf0',

    ridges: [
      ['#b2c6d9', '#d7e4ed'],
      ['#829bac', '#c0d1dc']
    ],

    sea: null,
    hills: 1.29,
    bush: [.68, .8, .91],
    snowy: .94,
    cover: '#e1ebf1',

    props: [
      prop(snowMarker, 8, 1.65, 2.12, .84, 1.08),
      prop(snowBank, 11, 2.45, 4.4, .72, 1.17),
      prop(fir, 16, 4.5, 13.5, .74, 1.26),
      prop(cabin, 93, 10, 17, .87, 1.13),
      prop(falls(true), 178, 25, 41, .93, 1.27),
      gate(snowBridge, 146)
    ]
  },

  // 늦가을 오후의 오래된 산사
  luge_maple: { photo: 'luge_maple',
    name: '단풍사',

    exposure: 1.04,
    haze: '#d9ded9',
    fog: [22, 178],

    hemi: ['#dde2f3', '#946548', 1.64],
    sun: ['#ffc077', 3.18, [7.42, 1.58, -6.36]],

    sky: {
      low: '#e2cfb0',
      mid: '#afc5ce',
      high: '#6089a9',
      cloudDark: '#b5aaa1',
      cloudLight: '#f8ead4',
      scale: 2.4,
      cover: 0.2,
      glow: '#ffdfaa',
      stars: 0,
      aurora: 0
    },

    tree: [1.32, .76, .37],
    treeMix: .62,
    bloom: [[1.5, .26, .07], [1.75, .62, .08], [1.15, .12, .06]], bloomMix: .82, // 실제 나무 그림에 입히는 단풍빛
    weather: 'leaf',

    ground: [1.07, .75, .43],
    soil: [1.03, .81, .58],
    road: '#887c6d',
    line: null,
    edge: '#b9a589',

    ridges: [
      ['#b5aa91', '#e2cfb0'],
      ['#807957', '#bbaa83']
    ],

    sea: null,
    hills: 1.08,
    bush: [1.04, .73, .38],
    snowy: .08,
    cover: '#ac7944',

    props: [
      prop(stoneLamp, 10, 1.85, 2.65, .82, 1.07),
      prop(oldWall, 19, 3.1, 5.1, .83, 1.12),
      prop(pagoda, 156, 19, 35, 1.03, 1.37),
      gate(templeGate, 119)
    ]
  },

  // 비가 갠 열대 밀림과 거대한 석조 유적
  luge_jungle: { photo: 'luge_jungle',
    name: '정글신전',

    exposure: 1.07,
    haze: '#747579',
    fog: [12, 136],

    hemi: ['#d6eae7', '#536b49', 2.36],
    sun: ['#d6f0ff', 0.41, [-6.14, 10.31, 2.46]],

    sky: {
      low: '#b9cec0',
      mid: '#829e9f',
      high: '#546f79',
      cloudDark: '#829d99',
      cloudLight: '#edf2e9',
      scale: 1.45,
      cover: 0.91,
      glow: '#fff3d5',
      stars: 0,
      aurora: 0
    },

    tree: [.67, 1.04, .77],
    treeMix: .4,
    weather: 'dust',

    ground: [.66, 1.02, .67],
    soil: [.89, .77, .57],
    road: '#777366',
    line: null,
    edge: '#a49a78',

    ridges: [
      ['#81a69e', '#b9cec0'],
      ['#426f5b', '#91afa0']
    ],

    sea: null,
    hills: 1.32,
    bush: [.68, 1.12, .76],
    snowy: .03,
    cover: '#627843',

    props: [
      prop(leaves(false), 7, 2.7, 4.7, .72, 1.21, {
        sway: true
      }),

      prop(ruin, 16, 3.1, 6.6, .72, 1.15),
      prop(jungleTree, 35, 12, 20, .82, 1.19),
      prop(falls(false), 133, 24, 37, .92, 1.21),
      prop(pyramid, 209, 32, 45, 1.02, 1.27),
      gate(jungleGate, 121)
    ]
  },

  // 봄 아침의 푸른 바다와 언덕 마을
  skate_sakura: { photo: 'skate_sakura',
    name: '벚꽃바다',

    exposure: 1.02,
    haze: '#6a6f7d',
    fog: [34, 223],

    hemi: ['#f8e6ef', '#aba096', 1.91],
    sun: ['#ffe3c5', 1.24, [-6.42, 7.31, -3.21]],

    sky: {
      low: '#d7e5ed',
      mid: '#bfbed9',
      high: '#697fb0',
      cloudDark: '#b2c8d9',
      cloudLight: '#fffaf3',
      scale: 1.65,
      cover: 0.32,
      glow: '#fff1dc',
      stars: 0,
      aurora: 0
    },

    tree: [.93, 1.02, .88],
    treeMix: .5,
    bloom: [[2.1, 1.28, 1.5], [2.2, 1.6, 1.72]], bloomMix: .85,
    weather: 'petal',

    ground: [.91, 1.05, .82],
    soil: [1.07, .99, .89],
    road: '#777e84',
    line: '#e3b953',
    edge: '#eef0eb',

    ridges: [
      ['#a6c3d2', '#d7e5ed'],
      ['#759e9b', '#b0cbd0']
    ],

    sea: '#448fb6',
    hills: .69,
    bush: [.89, 1.09, .88],
    snowy: .035,
    cover: '#f2ded7',

    props: [
      prop(fence(false), 8, 1.9, 2.3, .94, 1.02),
      prop(house, 42, 11, 21, .81, 1.12),
      prop(lighthouse, 212, 24, 40, .96, 1.23),
      gate(walk, 165)
    ]
  },

  // 해가 수평선으로 내려가는 따뜻한 해변
  skate_sunset: { photo: 'skate_sunset',
    name: '노을해변',

    exposure: 1.08,
    haze: '#796355',
    fog: [30, 213],

    hemi: ['#dec2d6', '#965e51', 1.61],
    sun: ['#ff9956', 1.64, [4.03, 1.31, -10.07]],

    sky: {
      low: '#edbb91',
      mid: '#bc7378',
      high: '#434571',
      cloudDark: '#976b6a',
      cloudLight: '#ffdaad',
      scale: 3.2,
      cover: 0.47,
      glow: '#ffce83',
      stars: .025,
      aurora: 0
    },

    tree: null,
    treeMix: 0,
    weather: null,

    ground: [1.1, .92, .64],
    soil: [1.19, 1.01, .73],
    road: '#726c68',
    line: '#dfb258',
    edge: '#e6d7c1',

    ridges: [
      ['#bc8e80', '#edbb91'],
      ['#806765', '#c1947c']
    ],

    sea: '#617f87',
    hills: .24,
    bush: [.96, .85, .49],
    snowy: .83,
    cover: '#d9bb8c',

    props: [
      prop(fence(true), 9, 1.9, 2.4, .9, 1.04),

      prop(beachGrass, 7, 2.2, 4.8, .7, 1.17, {
        sway: true
      }),

      prop(leaves(true), 17, 6.5, 13, .76, 1.24),
      prop(parasol, 39, 6.2, 12.5, .84, 1.09),
      prop(lookout, 103, 10, 19, .88, 1.14),
      prop(seaArch, 221, 30, 45, .98, 1.22),

      {
        ...gate(festoon(false), 132),
        glow: true
      }
    ]
  },

  // 보름달 아래 풍등이 떠오르는 산악 도로
  skate_starlight: { photo: 'skate_starlight',
    name: '별빛등길',

    exposure: 1.17,
    haze: '#5b6066',
    fog: [25, 188],

    hemi: ['#829bdc', '#4a4053', 1.42],
    sun: ['#c8dcff', 1.12, [-1.76, 8.66, -5.28]],

    sky: {
      low: '#394966',
      mid: '#182946',
      high: '#070f24',
      cloudDark: '#202c47',
      cloudLight: '#5e7191',
      scale: 2.1,
      cover: 0.045,
      glow: '#d3e2ff',
      stars: 1,
      aurora: .075
    },

    tree: [.46, .59, .76],
    treeMix: .39,
    weather: 'firefly',

    ground: [.45, .59, .79],
    soil: [.52, .59, .76],
    road: '#50596a',
    line: '#d9aa5c',
    edge: '#b5c6db',

    ridges: [
      ['#344561', '#394966'],
      ['#1e3049', '#35445e']
    ],

    sea: null,
    hills: 1.17,
    bush: [.46, .65, .77],
    snowy: 0,
    cover: '#35425b',

    props: [
      prop(pathLight, 8, 1.85, 2.52, .87, 1.08, {
        glow: true
      }),

      prop(lantern, 17, 4.5, 13, .66, 1.04, {
        y: [3.6, 10.5],
        glow: true,
        sway: true
      }),

      prop(lanterns, 64, 17, 31, .8, 1.21, {
        y: [9, 21],
        glow: true,
        sway: true
      }),

      prop(nightPavilion, 107, 12, 23, .91, 1.19),
      prop(spires, 146, 28, 43, .94, 1.24),

      // 间隔이 안개 거리보다 길어 한 장면에 한 달만 보이게 한다.
      prop(moon, 250, 39, 46, .94, 1.04, {
        y: [26, 32],
        glow: true
      }),

      {
        ...gate(festoon(true), 96),
        glow: true
      }
    ]
  }
};
