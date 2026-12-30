// 原创四小节练习「纸飞机」。音高与落点在十套配器中保持一致。
// 每项依次为拍内起点、相对中央 C 的半音数、时值（四分音符为一拍）。
export const motif = [
  [
    [0, 4, 0.78],
    [1, 7, 0.37],
    [1.5, 12, 1.08],
    [3, 11, 0.4],
    [3.5, 7, 0.42],
  ],
  [
    [0, 9, 1.2],
    [1.5, 4, 0.38],
    [2, 0, 0.8],
    [3, 4, 0.7],
  ],
  [
    [0, 5, 0.33],
    [0.5, 9, 0.34],
    [1, 12, 0.8],
    [2, 14, 0.72],
    [3, 9, 0.8],
  ],
  [
    [0, 7, 1],
    [1.5, 2, 0.4],
    [2, 5, 0.44],
    [2.5, 4, 0.36],
    [3, 2, 0.85],
  ],
];
export const trackNames = ["旋律", "和声", "贝斯", "节奏", "点缀"];
export const trackColors = [
  "#287665",
  "#536ab0",
  "#994b2b",
  "#845187",
  "#776127",
];
export const styles = [
  // 标题、参考曲风、BPM、五轨采样、低鼓、军鼓、踩镲、和弦落点、贝斯落点、特征
  [
    "流行",
    0,
    104,
    [0, 9, 11, 24, 13],
    "08a",
    "4c",
    "02468ace",
    "068e",
    "068a",
    "木吉他分两次切入，竖琴在主旋律的空隙里补一句。",
  ],
  [
    "爵士",
    20,
    136,
    [18, 0, 8, 24, 26],
    "08",
    "4c",
    "02468ace",
    "36ad",
    "048c",
    "低音每拍走一步。钢琴避开第一拍，踩镲的后半拍稍晚。",
  ],
  [
    "摇滚",
    1,
    126,
    [10, 10, 11, 24, 0],
    "068a",
    "4c",
    "02468ace",
    "0268ac",
    "02468ace",
    "失真电吉他强调根音与五度，底鼓和贝斯紧贴着推进。",
  ],
  [
    "Lo-Fi",
    12,
    76,
    [2, 0, 11, 29, 13],
    "079",
    "4c",
    "0268ace",
    "09",
    "079",
    "电钢琴和温和的高频。军鼓略迟，留出松弛的间隔。",
  ],
  [
    "古典室内乐",
    null,
    94,
    [6, 1, 7, 9, 13],
    "",
    "",
    "",
    "02468ace",
    "048c",
    "中提琴唱出主题，钢琴拆开和弦。短促拨弦代替鼓组的重音。",
  ],
  [
    "House",
    5,
    124,
    [2, 0, 11, 24, 28],
    "048c",
    "4c",
    "26ae",
    "26ae",
    "26ae",
    "底鼓稳稳落在每一拍，和弦与低音交替落在反拍。",
  ],
  [
    "Funk",
    2,
    110,
    [19, 10, 11, 24, 18],
    "037a",
    "4c",
    "0234678abcef",
    "136bde",
    "03679be",
    "贝斯穿插八度跳进，短吉他切分与铜管相互回应。",
  ],
  [
    "Reggae",
    9,
    80,
    [16, 9, 11, 24, 3],
    "8",
    "8",
    "0268ace",
    "26ae",
    "06ab",
    "底鼓和军鼓在第三拍相遇。木吉他轻轻扫过每个反拍。",
  ],
  [
    "Synthwave",
    63,
    102,
    [28, 6, 11, 29, 28],
    "048c",
    "4c",
    "02468ace",
    "08",
    "02468ace",
    "用八度低音和明亮的合成器分解音做出持续运动。",
  ],
  [
    "Bossa Nova",
    16,
    126,
    [31, 9, 8, 24, 0],
    "068e",
    "3b",
    "02468ace",
    "036ad",
    "08",
    "尼龙弦吉他在低音与偏离正拍的和弦之间交错。",
  ],
].map(
  ([name, genre, bpm, instruments, kick, snare, hat, comp, bass, tip], i) => ({
    name,
    genre,
    bpm,
    instruments,
    kick,
    snare,
    hat,
    comp,
    bass,
    tip,
    i,
  }),
);
export const harmony = {
  C: [48, 52, 55, 60],
  Cmaj7: [48, 52, 55, 59],
  C7: [48, 52, 55, 58],
  Dm: [50, 53, 57, 62],
  Dm7: [50, 53, 57, 60],
  D7: [50, 54, 57, 60],
  Em: [52, 55, 59, 64],
  Em7: [52, 55, 59, 62],
  E7: [52, 56, 59, 62],
  F: [53, 57, 60, 65],
  Fmaj7: [53, 57, 60, 64],
  Fm: [53, 56, 60, 65],
  F7: [53, 57, 60, 63],
  G: [55, 59, 62, 67],
  Gsus4: [55, 60, 62, 67],
  G7: [55, 59, 62, 65],
  Am: [57, 60, 64, 69],
  Am7: [57, 60, 64, 67],
  A7: [57, 61, 64, 67],
  Bdim: [47, 50, 53, 59],
  "B♭": [46, 50, 53, 58],
  "A♭": [44, 48, 51, 56],
  Cm: [48, 51, 55, 60],
};
export const plain = ["C", "Am", "F", "G"],
  rich = ["Cmaj7", "Am7", "Fmaj7", "G7"];
// 每种配器分别校准。偏移以 dB 计，保留同一轨道内部的重音关系。
// 列依次为主奏、和声、低音、鼓组与点缀。
const trims = [
  [0, 3, -1, 0, 2],
  [5, -2, 7, 1, 3],
  [-5, -4, -2, 1, 1],
  [1, 1, 0, -1, 3],
  [4, 0, 12, 4, 3],
  [0, 0, 4, 0, -3],
  [5, 1, 0, 0, 6],
  [7, 5, -2, 1, 9],
  [2, 6, -1, -5, 0],
  [1, 3, 3, -1, -1],
];
const programs = [
  0, 0, 4, 19, 21, 40, 41, 42, 43, 24, 29, 33, 24, 46, 73, 72, 71, 68, 65, 56,
  57, 60, 58, 0, 0, 0, 13, 112, 81, 0,
];
Object.assign(programs, { 68: 110, 80: 107, 81: 105, 82: 73, 83: 111 });
const steps = (str) => Array.from(str, (c) => parseInt(c, 16));
export function arrangement({
  choices = [0, 0, 0, 0, 0],
  changes,
  voicings,
  shift = 0,
  minor = false,
  melody = motif,
  octave = 0,
  lead,
  articulation = 1,
  bars = 4,
} = {}) {
  const adjust = (n) => {
    const key = ((n % 12) + 12) % 12;
    return n + shift - (minor && [4, 9, 11].includes(key) ? 1 : 0);
  };
  return choices.map((sid, r) => {
    const style = styles[sid],
      instrument = r === 0 && lead != null ? lead : style.instruments[r];
    const drums = r === 3 && sid !== 4,
      events = [];
    const progression = changes ?? ([1, 3, 6, 9].includes(sid) ? rich : plain);
    const add = (at, n, len, gain, id = instrument) =>
      events.push({
        at,
        n: n == null ? null : adjust(n),
        len,
        gain,
        id,
        drum: drums ? id : undefined,
      });
    for (let bar = 0; bar < bars; bar++) {
      const start = bar * 4;
      const chord =
        (r === 1 && voicings?.[bar]) ||
        harmony[progression[bar % progression.length]];
      const base = chord[0] > 54 ? chord[0] - 24 : chord[0] - 12;
      const later = (j) =>
        j / 4 + (j % 4 === 2 ? (sid === 1 ? 0.155 : sid === 3 ? 0.085 : 0) : 0);
      if (r === 0) {
        melody[bar % melody.length].forEach(([at, n, len], i) =>
          add(
            start + at,
            60 + n + octave * 12,
            len * articulation,
            (i === 0 ? 0.63 : 0.55) * (instrument === 28 ? 0.65 : 1),
          ),
        );
      } else if (r === 1) {
        steps(style.comp).forEach((j, k) => {
          const at = start + later(j);
          if (sid === 4) {
            add(at, chord[[0, 1, 2, 3, 2, 1, 3, 2][k]] + 12, 0.85, 0.29);
            return;
          }
          const len = [1.28, 0.55, 0.41, 2.1, 0, 0.34, 0.2, 0.24, 2.05, 0.47][
            sid
          ];
          const ns = sid === 2 ? [chord[0], chord[0] + 7] : chord;
          ns.forEach((n, v) => {
            const register =
              sid === 8 ? 12 : [0, 6, 7, 9].includes(sid) ? 12 : 0;
            add(
              at + 0.009 * v,
              n + register,
              len,
              (sid === 2 ? 0.21 : sid === 8 ? 0.105 : 0.175) *
                (k % 2 ? 0.93 : 1),
            );
          });
        });
      } else if (r === 2) {
        steps(style.bass).forEach((j, k) => {
          const note =
            sid === 1
              ? [base, base + chord[1] - chord[0], base + 7, base + 10][k]
              : sid === 6
                ? base + [0, 12, 7, 12, 0, 7, 10][k]
                : sid === 8
                  ? base + 12 * (k % 2)
                  : base + (k % 4 === 2 || (sid === 9 && k) ? 7 : 0);
          add(
            start + later(j),
            note,
            [0.86, 0.89, 0.52, 1.35, 0.7, 0.37, 0.32, 1.44, 0.39, 1.62][sid],
            sid === 8 || sid === 5 ? 0.32 : 0.51,
          );
        });
      } else if (r === 3) {
        if (sid === 4) {
          [0, 1, 2, 3].forEach((k) =>
            add(start + k, base + (k % 2 ? 19 : 12), 0.24, k % 2 ? 0.25 : 0.38),
          );
          continue;
        }
        [style.kick, style.snare, style.hat].forEach((str, d) => {
          steps(str).forEach((j, k) => {
            const id = [instrument, 23, 25][d];
            const power = [
              id === 29 ? 0.56 : 0.89,
              sid === 9 ? 0.18 : 0.56,
              0.44,
            ][d];
            const accents =
              (d === 2 && k % 2 ? 0.63 : 1) *
              (sid === 1 || sid === 3 || sid === 9 ? 0.76 : 1);
            add(
              start + later(j) + (d === 1 && sid === 3 ? 0.043 : 0),
              null,
              [0.88, 0.65, 0.24][d],
              power * accents,
              id,
            );
          });
        });
      } else {
        const points = [5, 8].includes(sid)
          ? [0.25, 0.75, 1.25, 1.75, 2.25, 2.75, 3.25, 3.75]
          : sid === 4
            ? [0, 2, 3]
            : [2.75, 3.25, 3.5];
        points.forEach((at, k) =>
          add(
            start + at,
            chord[[1, 2, 3, 2][(k + bar) % 4]] + (sid === 7 ? 0 : 12),
            sid === 4 ? 1.2 : 0.32,
            sid === 8 ? 0.15 : sid === 7 ? 0.17 : 0.23,
          ),
        );
      }
    }
    return {
      name: trackNames[r],
      style: sid,
      instrument,
      drums,
      program: programs[instrument] ?? (instrument === 31 ? 73 : 0),
      trim: lead != null && r === 0 ? 0 : trims[sid][r],
      events: events.sort((a, b) => a.at - b.at),
    };
  });
}
export function makeMix(size = 5) {
  return Array.from({ length: size }, (_, i) => ({
    volume: [82, 67, 76, 76, 60][i] ?? 75,
    pan: [0, -22, 0, 12, 32][i] ?? 0,
    mute: false,
    solo: false,
  }));
}
export function gainFor(mix, i) {
  const track = mix[i];
  return track.mute || (mix.some((t) => t.solo) && !track.solo)
    ? 0
    : track.volume / 100;
}
