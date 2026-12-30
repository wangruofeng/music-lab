import { elementById } from "../elements/catalog.js";
import { harmony } from "../studio/score.js";
import { pitch } from "../studio/music.js";

export const levels = ["入门", "进阶", "挑战"];
export const kit = ["底鼓", "军鼓", "踩镲"];
const tunes = [
  "1232 1321 3212 2123 3132 2313",
  "135321 154352 234531 534213 315432 425314",
  "13586532 62357168 85432651 35642178 72536431 43218564",
];
const lows = [
  "1514 1451 1541 1145 4151 5514",
  "1654 6251 4516 1365 2415 6531",
  "13565321 16452531 15342465 41526354 62143515 15362541",
];
const palette = [0, 60, 62, 64, 65, 67, 69, 71, 72];
const bassKeys = [0, 36, 38, 40, 41, 43, 45, 47, 48];
const chords = [
  "C G F C|C F G C|C Am F G|Am F C G|C G Am F|F G Am C",
  "Dm G C Am|Am Em F G|Em Am Dm G|F Dm G C|C Em F G|Dm Am Em F",
  "Dm7 G7 Cmaj7 Am7|Cmaj7 A7 Dm7 G7|Em7 A7 Dm7 G7|Am7 Dm7 G7 Cmaj7|Fmaj7 Em7 Dm7 Cmaj7|Am7 Em7 Fmaj7 G7",
];
const beats = [
  ["08/4c", "04/8c", "048/c", "08/6c", "0a/4c", "082/4c"],
  [
    "08/4c/26ae",
    "068/4c/048c",
    "0a/4c/26ae",
    "08a/4c/02468ace",
    "048c/4c/26ae",
    "06c/48/02468ace",
  ],
  [
    "broken-pavement",
    "funk-pockets",
    "two-step",
    "kick-dialogue",
    "galloping-kick",
    "shifting-threes",
  ].map((slug) => elementById.get("element:beat-" + slug).pattern),
];
export const timbres = [
  [
    ["钢琴", 0],
    ["长笛", 14],
    ["小提琴", 5],
    ["木琴", 26],
  ],
  [
    ["三角钢琴", 0],
    ["电钢琴", 2],
    ["木吉他", 9],
    ["竖琴", 13],
  ],
  [
    ["钢琴短奏", 0, 0.25],
    ["钢琴连奏", 0, 0.98],
    ["小提琴短奏", 5, 0.25],
    ["小提琴连奏", 5, 0.98],
  ],
];
export const mixes = [
  ["偏左", 7, [-85], "戴上耳机，比较两耳收到的音量。"],
  ["偏右", 7, [85], "右侧的声音明显靠前。"],
  ["变暗", 6, [520, 1], "低通滤波削弱高频，留意敲击的边缘。"],
  ["回声", 2, [330, 40, 54], "每个音后约三分之一秒又响起一个副本。"],
  ["混响", 1, [2.4, 68], "音与音之间有连成一片的空间余响。"],
  ["失真", 4, [18, 78], "听琴音里新增的粗糙颗粒和谐波。"],
  ["高频增强", 0, [3500, 16, 1], "比较敲击瞬间的明亮程度。"],
  ["合唱", 5, [1.7, 10, 72], "很短的延时来回变化，像两件乐器一起演奏。"],
];
export const materials = [
  [
    "木材",
    "wood-rap",
    "hammer-plank",
    "wood-clatter",
    "听短促的空响与很快衰减的尾音。",
  ],
  [
    "玻璃",
    "wineglass-ring",
    "empty-bottles",
    "glass-shatter",
    "留意碰撞后清亮的振动或碎裂声。",
  ],
  [
    "纸张",
    "paper-ball",
    "slow-rip",
    "scissors-paper",
    "找连续的细碎摩擦和纤维撕开的声音。",
  ],
  [
    "金属",
    "hammer-metal",
    "palm-on-pipe",
    "metal-rustle",
    "比较敲击的硬边和金属振动的余响。",
  ],
];
export function drumGrid(pattern) {
  const rows = pattern.split("/"),
    size = rows.some((row) => /[13579bdf]/.test(row)) ? 16 : 8;
  return rows.flatMap((row) =>
    Array.from({ length: size }, (_, i) =>
      row.includes(((i * 16) / size).toString(16)),
    ),
  );
}
export function questions(kind, level) {
  const multiple = (pool, options) =>
    pool.map((v) => ({ target: [v], options }));
  let group;
  switch (kind) {
    case "melody":
    case "sing":
    case "bass": {
      const low = kind === "bass",
        scale = low ? bassKeys : palette;
      const choices = scale.slice(1, 1 + (low ? [5, 6, 6] : [3, 5, 8])[level]);
      group = (low ? lows : tunes)[level]
        .split(" ")
        .map((seq) => ({
          target: [...seq].map((n) => scale[n]),
          options: choices,
        }));
      break;
    }
    case "drums":
      group = beats[level].map((pattern) => ({
        target: drumGrid(pattern),
        width:
          pattern.split("/").length === 2 ? 8 : drumGrid(pattern).length / 3,
      }));
      break;
    case "progression": {
      const lines = chords[level].split("|").map((row) => row.split(" "));
      group = lines.map((target) => ({
        target,
        options: [...new Set(lines.flat())],
      }));
      break;
    }
    case "timbre":
    case "material":
      group = multiple([0, 1, 2, 3], [0, 1, 2, 3]);
      break;
    case "mix": {
      const ids = [
        [0, 1, 2, 3],
        [2, 3, 4, 5],
        [2, 3, 4, 5, 6, 7],
      ][level];
      group = multiple(ids, ids);
      break;
    }
    default:
      throw new Error("未找到练习");
  }
  return group.map((q, i) => ({
    ...q,
    level,
    kind,
    id: kind + "-" + level + "-" + i,
  }));
}
export function label(q, value) {
  if (value == null) return "—";
  switch (q.kind) {
    case "material":
      return materials[value][0];
    case "mix":
      return mixes[value][0];
    case "timbre":
      return timbres[q.level][value][0];
    case "drums":
      return value ? "敲击" : "休止";
    case "progression":
      return value;
    default:
      return pitch(value);
  }
}
export function scoreAnswer(q, answer) {
  const wrong = [],
    drum = q.kind === "drums";
  let hits = 0;
  q.target.forEach((v, i) => {
    if (answer[i] !== v) wrong.push(i);
    else if (!drum || v) hits++;
  });
  // 鼓点只统计实际落点的并集。全部留空不能靠大片休止拿分。
  const total = hits + wrong.length;
  return { hits, total, wrong, perfect: wrong.length === 0 };
}
export function position(q, i) {
  if (q.kind === "drums") {
    const t = ((i % q.width) * 4) / q.width;
    return (
      kit[Math.floor(i / q.width)] +
      " · 第 " +
      (Math.floor(t) + 1) +
      " 拍" +
      ["", "后 ¼ 拍", "后半拍", "后 ¾ 拍"][Math.round((t % 1) * 4)]
    );
  }
  return "第 " + (i + 1) + (q.kind === "progression" ? " 个和弦" : " 个音");
}
export function eventsFor(q, values = q.target, solo = false) {
  const events = [];
  const put = (id, n, at, len, gain = 0.48) =>
    events.push({ id, n, at, len, gain });
  let span = values.length;
  switch (q.kind) {
    case "drums":
      span = 4;
      values.forEach((v, i) => {
        if (v)
          put(
            [24, 23, 25][Math.floor(i / q.width)],
            null,
            ((i % q.width) * 4) / q.width,
            0.28,
            i >= q.width * 2 ? 0.23 : 0.56,
          );
      });
      break;
    case "progression":
      span = 8;
      values.forEach((v, i) => {
        if (v) for (const n of harmony[v]) put(0, n, i * 2, 1.74, 0.23);
      });
      break;
    case "bass":
      values.forEach((n, i) => {
        if (n != null) put(11, n, i, 0.87, 0.74);
        if (!solo) {
          put(9, [64, 67, 72, 67][i % 4], i + 0.25, 0.66, 0.22);
          put(25, null, i + 0.5, 0.25, 0.14);
        }
      });
      break;
    case "timbre":
    case "mix": {
      const [, id, len] =
        q.kind === "timbre" ? timbres[q.level][values[0]] : ["", 0, 0.48];
      [60, 67, 64, 69].forEach((n, i) => put(id, n, i, len ?? 0.78));
      span = q.kind === "mix" ? 5.5 : 4;
      break;
    }
    default:
      values.forEach((n, i) => {
        if (n != null) put(0, n, i, 0.84);
      });
  }
  return { events, span };
}
// 每拍忽略起音和换气的边缘。取稳定段音高中位数，另记首次唱准相对拍点的偏移。
export function singingResult(target, frames) {
  return target.map((note, i) => {
    const samples = frames.filter((f) => f.beat >= i && f.beat < i + 1);
    const middle = samples
      .filter((f) => f.beat >= i + 0.16 && f.beat < i + 0.87)
      .map((f) => f.midi)
      .sort((a, b) => a - b);
    if (middle.length < 3) return null;
    const value = middle[Math.floor(middle.length / 2)];
    const cents = Math.round((value - note) * 100);
    const first = samples.find((f) => Math.abs(f.midi - value) < 0.55);
    const late = !first || first.beat - i > 0.38;
    const stable =
      middle.filter((v) => Math.abs(v - note) <= 0.5).length >=
      middle.length * 0.55;
    return {
      cents,
      late,
      stable,
      midi: Math.round(value),
      ok: Math.abs(cents) <= 50 && stable && !late,
    };
  });
}
