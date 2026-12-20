// 박자에 맞춘 표적 순서. 노래 소리는 mymusic.js가 파일에서 읽는다
export const LEAD_IN = 3;

// ── 표적 순서 ──  0 왼손 위, 1 오른손 위, 2 왼손 옆, 3 오른손 옆, 4 왼발, 5 오른발
const KEY = { a: [0], b: [1], c: [2], d: [3], l: [4], r: [5], A: [0, 1], C: [2, 3], X: [0, 3], Y: [1, 2], L: [3, 4], R: [2, 5], '.': [] };
const PAT = { // 한 마디 8칸. 7~8살 기준이라 쉬움은 한 마디에 한두 번
  easy: {
    intro: ['........', '........'],
    a: ['c.......', 'd.......', 'c...d...', 'C.......', 'a.......', 'b.......', 'a...b...', 'A.......'],
    b: ['c...d...', 'l.......', 'c...d...', 'r.......', 'a...b...', 'l.......', 'a...b...', 'r.......'],
    end: ['A.......'],
  },
  normal: {
    intro: ['........', 'c...d...'],
    a: ['c...d...', 'a...b...', 'c...d...', 'l...r...', 'a...b...', 'c...d...', 'C...A...', 'l...r...'],
    b: ['c.d.c...', 'l...b...', 'd.c.d...', 'r...a...', 'a.b.a...', 'l...C...', 'b.a.b...', 'r...A...'],
    end: ['A.......'],
  },
  hard: {
    intro: ['........', 'c.d.C...'],
    a: ['c.d.a.b.', 'c.d.l...', 'a.b.c.d.', 'a.b.r...', 'c.b.c.b.', 'd.a.l...', 'a.d.a.d.', 'b.c.r...'],
    b: ['A...c.d.', 'L...a.b.', 'C...d.c.', 'R...b.a.', 'X...Y...', 'l.b.a.b.', 'Y...X...', 'r.a.A...'],
    end: ['A.......'],
  },
};
const GAP = { easy: 0.8, normal: 0.4, hard: 0.2 }, SAME = { easy: 1.4, normal: 0.8, hard: 0.4 };
function thin(list, level) { // 너무 붙은 표적은 뺀다: 전체 간격과 같은 쪽 손발의 간격
  const last = {}; let prev = -9; const out = [], by = new Map(); for (const n of list) by.set(n.t, (by.get(n.t) || []).concat(n));
  for (const [t, ns] of by) { if (t - prev < GAP[level] - 0.02 || ns.some(n => t - (last[(n.lane > 3 ? 'f' : 'h') + n.lane % 2] ?? -9) < SAME[level] - 0.02)) continue; prev = t; for (const n of ns) { last[(n.lane > 3 ? 'f' : 'h') + n.lane % 2] = t; out.push(n); } }
  return out;
}
function bars(list, level) { // list: [구간 종류, 구간 안 순서, 칸 번호(0~8)를 시각으로 바꾸는 함수]
  const out = [];
  for (const [kind, k, at] of list) { const p = PAT[level][kind]; [...p[k % p.length]].forEach((c, i) => { const ls = KEY[c]; for (const lane of ls) out.push({ t: at(i), lane, pair: ls.length > 1 ? ls : null }); }); }
  return thin(out, level);
}
export function chart(song, level) {
  const list = [], b = song.beats; let bar = 0; // 찾아낸 박자 네 개를 한 마디로 본다
  for (let i = song.down; i + 4 < b.length; i += 4, bar++) { const kind = song.loud(b[i], b[i + 4]); if (!kind) continue; const j = i; list.push([kind, bar, x => { const q = j + (x >> 1); return song.pre + (x % 2 ? (b[q] + b[q + 1]) / 2 : b[q]); }]); }
  return bars(list, level).filter(n => n.t > song.pre + 0.3 && n.t < song.len - 3);
}
