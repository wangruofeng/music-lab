import { defaults, projectScore } from "../studio/project.js";

// 每行一小节。按四分音符放置，空位用 null 表示。所有修改均能在工作台手动完成。
function draft(bpm, lines, chords = "C Am F G", enabled = "1111") {
  const p = defaults();
  p.bpm = bpm;
  p.chords = chords.split(" ");
  p.enabled = [...enabled].map((x) => x === "1");
  p.notes = lines.map((notes) =>
    Array.from({ length: 16 }, (_, k) => notes[k / 4] ?? null),
  );
  p.drums.forEach((bar) => bar.forEach((row) => row.fill(false)));
  return p;
}
function beat(p, b, k, ...steps) {
  for (const step of steps) p.drums[b][k][step] = true;
}
function pulse(p, start = 0) {
  for (let i = start; i < 4; i++) {
    beat(p, i, 0, 0, 8);
    beat(p, i, 1, 4, 12);
  }
}
const air = [
  [64, 67],
  [69, 64],
  [65, 69],
  [67, 62],
];
const theme = [
  [60, 64, 67],
  [69, 67, 64],
  [65, 69, 67],
  [62, 67, 60],
];
export function workshop(slug, example) {
  let p;
  switch (slug) {
    case "answer-phrase":
      p = draft(
        94,
        [
          [60, 62, 67],
          example ? [69, 65, 62] : [],
          [62, 64, 69],
          example ? [67, 64, 60] : [],
        ],
        "C Dm F C",
        "1100",
      );
      break;
    case "melody-arch":
      p = draft(
        86,
        [
          [60, 62],
          [64, 67],
          [69, 65],
          [64, 62, example ? 60 : 67],
        ],
        "C Em F C",
        "1100",
      );
      break;
    case "offbeat-hats":
      p = draft(122, [[], [], [], []], "Am Am F G", "0111");
      for (let i = 0; i < 4; i++) {
        beat(p, i, 0, 0, 4, 8, 12);
        if (example) beat(p, i, 2, 2, 6, 10, 14);
      }
      break;
    case "snare-fill":
      p = draft(106, air);
      pulse(p);
      if (example) beat(p, 3, 1, 13, 14, 15);
      break;
    case "home-chord":
      p = draft(
        92,
        [
          [64, 67, 72],
          [69, 65],
          [67, 62],
          [64, 60],
        ],
        "C F G G",
        "1110",
      );
      if (example) p.chords[3] = "C";
      break;
    case "seventh-color":
      p = draft(
        78,
        [
          [67, 64],
          [69, 72],
          [65, 69],
          [67, 71],
        ],
        "C Am Dm G",
        "1110",
      );
      p.voice = 2;
      if (example) p.chords = ["Cmaj7", "Am7", "Dm", "G"];
      break;
    case "pedal-note":
      p = draft(96, [[60], [], [], []], "C Am F C", "1100");
      if (example) for (const bar of p.notes) bar[0] = 60;
      break;
    case "pluck":
      p = draft(115, theme);
      pulse(p);
      if (example) {
        p.voice = 9;
        p.gate = 42;
      }
      break;
    case "high-wood":
      p = draft(88, [[67, 69], [72], [69, 67], [71, 67]], "C Am F G", "1100");
      p.notes[0][4] = p.notes[2][4] = null;
      p.notes[0][8] = 69;
      p.notes[2][8] = 67;
      if (example) {
        p.voice = 26;
        p.notes[3][4] = null;
        p.notes[3][10] = 67;
      }
      break;
    case "long-short":
      p = draft(84, [[60], [64], [65], [67]], "C Am F G", "1100");
      p.gate = 40;
      if (example) {
        p.voice = 2;
        p.gate = 105;
        p.notes[1][2] = 67;
        p.notes[3][2] = 62;
      }
      break;
    case "night-walk":
      p = draft(102, [[52, 55], [57], [53, 52], [50]], "Am Em F Dm", "1001");
      beat(p, 0, 0, 0);
      beat(p, 2, 0, 0);
      if (example) p.bpm = 68;
      break;
    case "suspense":
      p = draft(
        83,
        [[64, 65, 64], [65, 64, 65], [64, 65, 64], example ? [] : [65, 64]],
        "Am F Dm Am",
        "1010",
      );
      break;
    case "title-sting":
      p = draft(120, [[60, 67], [], [], []], "C C C C", "1000");
      if (example) p.notes[0][8] = 72;
      break;
    case "narration":
      p = draft(90, air, "C Am F C", "1100");
      if (example) {
        p.notes[1].fill(null);
        p.notes[2].fill(null);
      }
      break;
    case "cut-point":
      p = draft(120, [[], [], [], []], "C C C C", "0001");
      pulse(p);
      if (example) p.drums[1][1][12] = false;
      break;
    case "late-drums":
      p = draft(108, theme);
      if (example) pulse(p, 2);
      break;
    case "denser-hook":
      p = draft(112, air);
      pulse(p);
      if (example) {
        p.notes[2][8] = 72;
        p.notes[2][10] = 69;
        p.notes[3][8] = 64;
        p.notes[3][14] = 67;
      }
      break;
    case "theme-variation":
      p = draft(98, theme, "C Am F C");
      pulse(p);
      if (example) {
        p.notes[2][8] = 72;
        p.notes[3][4] = 64;
      }
      break;
    default:
      throw new Error("未知挑战 " + slug);
  }
  return p;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const shape = (events) => events.map((e) => [e.at, e.n]);
const span = (notes) => notes.at(-1)?.n - notes[0]?.n;
const distinct = (values) => new Set(values).size;
const four = [0, 1, 2, 3];
const bar = (e) => Math.floor(e.at / 4);
const count = (label, value, target) => [label, value >= target, String(value)];
export function assess(slug, p, events, clips) {
  const m = events(0),
    h = events(1),
    drums = events(3);
  const notes = four.map((i) => m.filter((e) => bar(e) === i));
  const hits = (i, id) =>
    drums
      .filter((e) => bar(e) === i && e.id === id)
      .map((e) => Math.round(4 * (e.at - i * 4)));
  const chordBars = [...new Set(h.map(bar))];
  const chords = chordBars.map((i) => p.chords[i]);
  const allChords = [
    "四小节都有和声",
    chordBars.length === 4,
    chordBars.length + " / 4",
  ];
  const tones = m.map((e) => e.n);
  const allNotes = ["每小节都有主奏", notes.every((ns) => ns.length > 0)];
  const original = () => shape(projectScore(workshop(slug, false))[0].events);
  const voice = (label, ...ids) => [
    label,
    m.length > 0 && m.every((e) => ids.includes(e.id)),
  ];
  const others = [...h, ...events(2), ...drums];
  switch (slug) {
    case "answer-phrase":
      return [
        ["第一、三小节以较高音结束", [0, 2].every((i) => span(notes[i]) > 0)],
        ["第二、四小节以较低音结束", [1, 3].every((i) => span(notes[i]) < 0)],
        ["每句至少三个音", notes.every((ns) => ns.length >= 3)],
      ];
    case "melody-arch":
      return [
        allNotes,
        [
          "最高音只在中间两小节",
          Math.max(
            ...notes
              .slice(1, 3)
              .flat()
              .map((e) => e.n),
          ) > Math.max(...[...notes[0], ...notes[3]].map((e) => e.n)),
        ],
        ["最后回到开头的音高", tones.length > 1 && tones[0] === tones.at(-1)],
      ];
    case "offbeat-hats":
      return [
        [
          "每小节四个正拍都有底鼓",
          four.every((i) =>
            [0, 4, 8, 12].every((k) => hits(i, 24).includes(k)),
          ),
        ],
        [
          "每小节的踩镲只放在第 3、7、11、15 格",
          four.every((i) => same(hits(i, 25), [2, 6, 10, 14])),
        ],
      ];
    case "snare-fill":
      return [
        [
          "前三小节底鼓与军鼓的落点一致",
          [24, 23].every(
            (id) =>
              hits(0, id).length &&
              [1, 2].every((b) => same(hits(0, id), hits(b, id))),
          ),
        ],
        [
          "末小节最后一拍连续四次军鼓",
          [12, 13, 14, 15].every((k) => hits(3, 23).includes(k)),
        ],
        [
          "前三小节最后一拍各只响一次军鼓",
          [0, 1, 2].every(
            (i) => hits(i, 23).filter((k) => k >= 12).length === 1,
          ),
        ],
      ];
    case "home-chord":
      return [
        ["保留主奏的音高与落点", same(shape(m), original())],
        ["前三小节仍是 C、F、G", same(chords.slice(0, 3), ["C", "F", "G"])],
        ["末小节用 C 大三和弦", chords[3] === "C"],
      ];
    case "seventh-color":
      return [
        allChords,
        [
          "保留 C、Am、Dm、G 的根音与三和弦性质",
          chords.every((c, i) =>
            [
              ["C", "Cmaj7", "C7"],
              ["Am", "Am7"],
              ["Dm", "Dm7"],
              ["G", "G7"],
            ][i].includes(c),
          ),
        ],
        count(
          "至少两种七和弦",
          distinct(chords.filter((c) => c.endsWith("7"))),
          2,
        ),
      ];
    case "pedal-note":
      return [
        ["每小节只有一次主奏起音", notes.every((ns) => ns.length === 1)],
        ["主奏始终是同一音高", distinct(tones) === 1],
        allChords,
        count("至少三种和弦", distinct(chords), 3),
      ];
    case "pluck":
      return [
        ["保留旋律音高和落点", same(shape(m), original())],
        voice("木吉他、尤克里里或竖琴主奏", 9, 12, 13),
        ["音长不超过 55%", p.gate <= 55, p.gate + "%"],
      ];
    case "high-wood":
      return [
        voice("木琴主奏", 26),
        [
          "所有主奏音都在 G4 或以上",
          tones.length > 0 && Math.min(...tones) >= 67,
        ],
        [
          "至少六个音，起音间隔至少两拍",
          m.length >= 6 && m.every((e, i) => !i || e.at - m[i - 1].at >= 2),
        ],
      ];
    case "long-short":
      return [
        voice("电钢琴主奏", 2),
        ["音长设为 95% 或更高", p.gate >= 95, p.gate + "%"],
        [
          "同时听见短于一拍和长于一拍的音",
          m.some((e) => e.len < 1) && m.some((e) => e.len > 1),
        ],
      ];
    case "night-walk":
      return [
        ["速度 60 到 76 BPM", p.bpm >= 60 && p.bpm <= 76, p.bpm + " BPM"],
        ["每小节主奏低于 C4", allNotes[1] && Math.max(...tones) < 60],
        [
          "只用主奏和 2 到 4 次底鼓",
          !clips.length &&
            !h.length &&
            !events(2).length &&
            drums.length >= 2 &&
            drums.length <= 4 &&
            drums.every((e) => e.id === 24),
        ],
      ];
    case "suspense":
      return [
        [
          "前三小节各有至少三次主奏起音",
          notes.slice(0, 3).every((ns) => ns.length >= 3),
        ],
        [
          "两个相邻半音交替出现",
          distinct(tones) === 2 &&
            tones.every((n, i) => !i || Math.abs(n - tones[i - 1]) === 1),
        ],
        [
          "第四小节主奏退出，低音继续",
          !notes[3].length && events(2).some((e) => bar(e) === 3),
        ],
      ];
    case "title-sting":
      return [
        ["主奏正好三个音", m.length === 3],
        [
          "最后一音高于前面所有音",
          tones.length > 1 && tones.at(-1) > Math.max(...tones.slice(0, -1)),
        ],
        [
          "仅主奏，音符在三秒内结束",
          m.length > 0 &&
            !others.length &&
            !clips.length &&
            m.every((e) => ((e.at + e.len) * 60) / p.bpm <= 3),
        ],
      ];
    case "narration":
      return [
        [
          "首尾各有至少两个主奏音",
          notes[0].length >= 2 && notes[3].length >= 2,
        ],
        ["中间两小节没有主奏", !m.some((e) => e.at < 12 && e.at + e.len > 4)],
        ["中间两小节都有和声", chordBars.includes(1) && chordBars.includes(2)],
      ];
    case "cut-point":
      return [
        [
          "只用鼓组，前三小节都有鼓点",
          !m.length &&
            !h.length &&
            !events(2).length &&
            !clips.length &&
            [0, 1, 2].every((i) => drums.some((e) => bar(e) === i)),
        ],
        [
          "第二小节第四拍留空",
          !drums.some((e) => e.at < 8 && e.at + e.len > 7),
        ],
        ["第三小节第一格有底鼓", hits(2, 24).includes(0)],
      ];
    case "late-drums":
      return [
        [
          "前两小节都有主奏，鼓组休止",
          notes[0].length > 0 &&
            notes[1].length > 0 &&
            !drums.some((e) => e.at < 8),
        ],
        ["第三小节第一拍落底鼓", hits(2, 24).includes(0)],
        [
          "后两小节各有至少四次鼓击",
          [2, 3].every((i) => drums.filter((e) => bar(e) === i).length >= 4),
        ],
      ];
    case "denser-hook":
      return [
        ["四小节都能听见主奏", allNotes[1]],
        [
          "开头两小节保留原动机",
          same(
            shape(m.filter((e) => e.at < 8)),
            original().filter(([at]) => at < 8),
          ),
        ],
        [
          "后半段起音至少是前半段的两倍",
          m.length > 0 &&
            m.filter((e) => e.at >= 8).length >=
              2 * m.filter((e) => e.at < 8).length,
        ],
      ];
    case "theme-variation": {
      const base = original();
      return [
        allNotes,
        [
          "前两小节和主题一致",
          same(
            shape(m.filter((e) => e.at < 8)),
            base.filter(([at]) => at < 8),
          ),
        ],
        [
          "后两小节各改动至少一个音或落点",
          [2, 3].every(
            (i) =>
              notes[i].length > 0 &&
              !same(
                shape(notes[i]),
                base.filter(([at]) => Math.floor(at / 4) === i),
              ),
          ),
        ],
      ];
    }
    default:
      throw new Error("未知挑战 " + slug);
  }
}

// 操作提示、听感复盘与可拆解的素材，按永久地址关联。
export const guidance = {
  "answer-phrase": [
    "在第 2、4 小节的第 1、5、9 格写三个逐渐走低的音。",
    "把第三句唱完再停下，你期待怎样的回答？",
    "motif-three-steps motif-falling-leaves",
  ],
  "melody-arch": [
    "听开头的 C4，再把最后一小节第 9 格换回这个音。",
    "最高音出现时，是否像走到了山顶？",
    "motif-arch-shape motif-valley-shape",
  ],
  "offbeat-hats": [
    "第一小节的踩镲点亮第 3、7、11、15 格，再连续三次复制到下一小节。",
    "只听底鼓再加踩镲，哪一版更想让你迈步？",
    "beat-four-on-the-floor comp-upbeat-chops",
  ],
  "snare-fill": [
    "在第四小节已有军鼓后面补上第 14、15、16 格。",
    "过门接回第一拍时，有没有冲过头？",
    "fill-last-four fill-two-beat-roll",
  ],
  "home-chord": [
    "第四个和弦先选 G 听一遍，再换成 C，保留上方的旋律。",
    "哪一版像句号，哪一版更想接着唱？",
    "chords-tonic-reply chords-bright-cycle",
  ],
  "seventh-color": [
    "从 Cmaj7 和 Am7 开始。保留原来的和弦根音，换两处试试。",
    "在哪个位置最容易听到新加入的音？",
    "chords-evening-cycle chords-jazz-cadence",
  ],
  "pedal-note": [
    "把第一小节的 C4 放到其余三个小节的开头，和弦保持变化。",
    "同一个 C 在不同和弦上听起来一样稳定吗？",
    "comp-whole-chord chords-tonic-reply",
  ],
  pluck: [
    "将主奏换成木吉他，把音长降到 55% 以下，保留所有音符。",
    "短音之间的空隙里，还能听到哪些乐器？",
    "comp-upbeat-chops motif-three-steps",
  ],
  "high-wood": [
    "选择木琴。末小节删除第 5 格的 G4，在第 11 格重新放入 G4。",
    "两个音之间能听见木头的余响吗？",
    "motif-arch-shape comp-half-chords",
  ],
  "long-short": [
    "音色选电钢琴，音长推到 100%。在第二小节第 3 格补一个 G4。",
    "同一套音长设置下，为什么有的音会先结束？",
    "comp-half-chords comp-block-quarters",
  ],
  "night-walk": [
    "把速度降到 68 BPM 左右。保留低音旋律和两次稀疏的底鼓。",
    "把脚步再放慢一点，画面是安静还是紧张？",
    "bass-held-root beat-half-time",
  ],
  suspense: [
    "听 E4 和 F4 的交替。清空第 4 小节的主奏，保持贝斯开启。",
    "最后留下的低音有让悬念解除吗？",
    "bass-held-root arrange-peel-away",
  ],
  "title-sting": [
    "在第一小节第 9 格落到 C5。只用主奏，注意三秒限制按音符结束时间计算。",
    "画面标志出现时，你会让哪一音对准它？",
    "motif-three-steps arrange-lead-first",
  ],
  narration: [
    "依次清空第 2 和第 3 小节。清空只删旋律和鼓点，保留和弦。",
    "在中间念一句旁白，首尾的旋律会抢字吗？",
    "arrange-peel-away comp-whole-chord",
  ],
  "cut-point": [
    "删掉第二小节第 13 格的军鼓，检查第三小节的第一格。",
    "切画面时，空拍和底鼓哪一个更适合对齐剪辑点？",
    "turn-beat-of-silence turn-half-beat-cut",
  ],
  "late-drums": [
    "第三小节第 1、9 格放底鼓，第 5、13 格放军鼓。第四小节再做一次，保留原旋律。",
    "鼓进来之前，你能不能一直拍出相同的速度？",
    "arrange-layer-by-layer beat-four-on-the-floor",
  ],
  "denser-hook": [
    "给第三和第四小节各补两个音，保留前两小节。",
    "增加的音是让副歌更有力量，还是挤掉了呼吸？",
    "beat-double-time motif-arch-shape",
  ],
  "theme-variation": [
    "试把第 3 小节第 9 格换成 C5，第 4 小节第 5 格换成 E4。达标后点「编排主题与变奏」，确认新建八小节作品。",
    "第二段的哪一拍开始让你听出新意？",
    "arrange-foreground-swap motif-three-steps",
  ],
};
