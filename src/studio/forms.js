import { arrangement, harmony } from "./score.js";
// 短篇教学示范，每段是一至四小节。能量线显示编排密度，不是响度计。
export const segments = {
  intro: [
    "前奏",
    "先让伴奏建立调性与拍子，听主旋律进入前留下的空间。",
    2,
    0,
    [1, 4],
    [0, 1],
  ],
  verse: [
    "主歌",
    "保留旋律和低音，鼓组轻一点，给讲述留出位置。",
    4,
    0,
    [0, 2, 3],
    [0, 1, 2, 3],
  ],
  lift: [
    "预副歌",
    "和声逐渐加厚，结尾停在属和弦，等待下一段。",
    2,
    0,
    [0, 1, 2, 3],
    [2, 3],
  ],
  chorus: [
    "副歌",
    "主题抬高，五个声部同时进入。对照主歌听密度变化。",
    4,
    0,
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3],
    12,
  ],
  turn: [
    "间奏",
    "撤掉主旋律，用伴奏的运动连接前后两段。",
    2,
    0,
    [1, 2, 3, 4],
    [0, 3],
  ],
  bridge: [
    "桥段",
    "换低音与配器，让耳朵短暂离开熟悉的段落。",
    2,
    3,
    [0, 1, 4],
    [1, 2],
  ],
  end: ["尾奏", "回到主和弦，逐渐减少发声的乐器。", 2, 0, [0, 1], [3, 0]],
  pulse: ["引入", "规律的底鼓先进入，建立舞步。", 2, 5, [2, 3], [0, 1]],
  build: [
    "蓄势",
    "加入和弦与分解音，最后半拍停顿，给重拍让路。",
    2,
    8,
    [1, 2, 3, 4],
    [2, 3],
  ],
  drop: [
    "重拍释放",
    "低音和主旋律一起回归，找出段落交界处的第一拍。",
    4,
    5,
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3],
  ],
  break: ["抽离", "鼓组暂时抽离，保留铺底和高音细节。", 2, 8, [1, 4], [1, 2]],
  a: [
    "A · 主题",
    "记住开头的上行短句，听它何时再次出现。",
    2,
    4,
    [0, 1, 2],
    [0, 1],
  ],
  b: [
    "B · 对比",
    "换成较高音区与不同落点，听终止感怎样变化。",
    2,
    4,
    [0, 1, 3, 4],
    [2, 3],
    12,
  ],
  c: [
    "C · 插部",
    "旋律移低，织体变薄，为主题返回让出空间。",
    2,
    4,
    [0, 1],
    [1, 3],
    -12,
  ],
  blues1: [
    "I · 起句",
    "从 C7 开始，主和弦维持四小节。",
    4,
    1,
    [0, 1, 2, 3],
    [0, 1, 2, 3],
    0,
    ["C7", "C7", "C7", "C7"],
  ],
  blues2: [
    "IV – I · 回应",
    "F7 两小节，再回到 C7 两小节。",
    4,
    1,
    [0, 1, 2, 3],
    [0, 1, 2, 3],
    0,
    ["F7", "F7", "C7", "C7"],
  ],
  blues3: [
    "V – IV – I – V",
    "G7、F7、C7、G7 各一小节。末尾的属和弦引向下一轮。",
    4,
    1,
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3],
    0,
    ["G7", "F7", "C7", "G7"],
  ],
  head: [
    "主题陈述",
    "先记住主题，跟着低音辨别和弦循环。",
    4,
    1,
    [0, 1, 2, 3],
    [0, 1, 2, 3],
  ],
  solo: [
    "独奏示范",
    "和弦循环不变，换成另一条预先写好的变奏，模拟即兴段的结构位置。",
    4,
    1,
    [0, 1, 2, 3, 4],
    [0, 1, 2, 3],
    0,
    null,
    true,
  ],
  tension: [
    "悬念",
    "低音先建立方向，点缀声部提示画面里的细节。",
    2,
    3,
    [2, 4],
    [1, 3],
  ],
  reveal: [
    "揭晓",
    "在切点引入高声部，比较揭晓前后的配器。",
    2,
    4,
    [0, 1, 2, 3, 4],
    [2, 0],
  ],
  explore: ["探索", "用低密度循环维持环境。", 2, 8, [1, 4], [0, 1]],
  action: [
    "行动",
    "保留原来的和声循环，同时加入低音和节奏。",
    2,
    8,
    [0, 1, 2, 3, 4],
    [0, 1],
  ],
};
export const forms = [
  [
    "流行歌曲",
    "intro verse lift chorus turn bridge chorus end",
    "留意副歌第二次进入前，桥段怎样制造对比。",
    104,
  ],
  [
    "电子舞曲",
    "pulse build drop break build drop",
    "比较抽离低频和全体声部回来的瞬间。",
    124,
  ],
  ["二部曲式 AB", "a b", "两个不同的部分依次呈现，常见反复记号。", 98],
  ["三部曲式 ABA", "a b a", "听完对比段，开头的主题完整返回。", 94],
  ["回旋曲式 ABACA", "a b a c a", "主部重复出现，其间插入不同材料。", 102],
  [
    "十二小节蓝调",
    "blues1 blues2 blues3",
    "四小节一组，重心从主和弦移到下属与属和弦。",
    120,
  ],
  [
    "爵士主题与独奏",
    "head solo head",
    "先记住主题，再听乐手如何在和弦框架中变化。",
    125,
  ],
  ["影视配乐", "tension reveal end", "把第二段开头看成画面揭晓的一刻。", 84],
  [
    "游戏音乐",
    "explore action explore",
    "以相同的和声与速度切换层次，模拟场景联动。",
    110,
  ],
  [
    "副歌开场",
    "chorus verse lift chorus end",
    "先听完整主题，再退到主歌。副歌第二次进入时，哪些声音已经熟悉？",
    108,
  ],
  [
    "对白与揭晓",
    "intro tension break reveal",
    "让开头建立空间。听抽离段如何在揭晓前让出位置。",
    88,
  ],
  [
    "双重蓄势",
    "pulse build drop break build drop end",
    "两次蓄势之间抽掉节拍。试着删去抽离段，比较第二次释放。",
    122,
  ],
];
export function formScore(order) {
  let first = 0;
  return order.map((key, i) => {
    const [
      label,
      tip,
      bars,
      style,
      tracks,
      indices,
      shift = 0,
      changes,
      variation,
    ] = segments[key];
    const phrase = variation
      ? [
          [
            [0, 7, 0.6],
            [0.67, 11, 0.3],
            [1, 14, 0.35],
            [1.5, 12, 0.95],
            [3, 4, 0.75],
          ],
          [
            [0, 0, 0.7],
            [1, 4, 0.7],
            [2, 7, 0.2],
            [2.5, 9, 0.7],
            [3.5, 12, 0.33],
          ],
          [
            [0, 9, 1.4],
            [1.66, 5, 0.24],
            [2, 4, 0.42],
            [3, 9, 0.75],
          ],
          [
            [0, 11, 0.6],
            [1, 7, 0.6],
            [2, 5, 0.24],
            [2.5, 2, 0.75],
            [3.5, -1, 0.25],
          ],
        ]
      : undefined;
    const parts = arrangement({
      choices: Array(5).fill(style),
      changes: changes || undefined,
      melody: phrase,
    });
    const events = [];
    for (let j = 0; j < bars; j++) {
      for (const track of tracks) {
        for (const ev of parts[track].events) {
          const beat = ev.at - indices[j] * 4;
          if (beat < 0 || beat >= 4) continue;
          const at = beat + 4 * j;
          if (key === "build" && at >= bars * 4 - 0.5) continue;
          const n =
            track !== 0
              ? ev.n
              : changes
                ? harmony[changes[j]][
                    events.filter((v) => v.track === 0).length % 3
                  ] + 12
                : ev.n + shift;
          const gain =
            ev.gain *
            (key === "end"
              ? 1 - at / (bars * 4)
              : key === "verse"
                ? 0.76
                : key === "build"
                  ? 0.6 + at / (bars * 10)
                  : 0.93);
          events.push({
            ...ev,
            at,
            n,
            gain,
            track,
            len: Math.min(ev.len, bars * 4 - at),
          });
        }
      }
    }
    const result = {
      key,
      label,
      tip,
      bars,
      i,
      first,
      events,
      tracks,
      density: Math.min(100, Math.round((events.length / bars) * 2.5)),
    };
    first += bars;
    return result;
  });
}
