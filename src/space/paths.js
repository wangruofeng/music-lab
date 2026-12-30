import { byId, items } from "../data.js";
import { drills } from "../practice/catalog.js";

// 每一步给出可以当场做的动作。路径只读取完成状态，不自动替人标记学完。
export const goals = [
  [
    "听懂音乐",
    [
      ["0-0", "分别关掉低音和鼓，听哪一层在稳住拍子。"],
      ["0-8", "用三个鼓点做一个循环，再挪动其中一个，听听哪一拍变了。"],
      ["10-0", "先判断主歌在哪里结束，再看段落标记。"],
      ["16-0", "从副歌开始，拆听前两小节的重复。"],
      ["16-9", "独听低音和节拍，再把喜欢的四小节带到工作台。"],
    ],
  ],
  [
    "系统学乐理",
    [
      ["3-0", "把听到的音和键盘位置对应起来。"],
      ["3-6", "比较两个音之间的距离。"],
      ["3-7", "沿音阶上行，听清半音在哪里。"],
      ["3-11", "拆开根音、三音和五音，再合起来听。"],
      ["8-4", "换掉最后一个和弦，听收束感的变化。"],
    ],
  ],
  [
    "练听音",
    [
      ["12-0", "闭眼比较两次发声，先判断方向。"],
      ["12-1", "用熟悉的间隔作参照，比较音程。"],
      ["12-2", "先听明暗，再辨和弦类型。"],
      ["12-6", "把短句放慢，逐音写出旋律。"],
      ["12-7", "先写底鼓，再补军鼓和踩镲。"],
    ],
  ],
  [
    "学习编曲",
    [
      ["7-2", "单独听鼓和低音，辨认它们如何配合。"],
      ["11-1", "写四小节，用不同音色对照同一旋律。"],
      ["17-0", "只用三个音，通过节奏写出变化。"],
      ["10-2", "安排主歌和副歌，比较两次进入的顺序。"],
      ["11-7", "复制一段做变奏，保存版本再导出整曲。"],
    ],
  ],
  [
    "AI 创作辅助",
    [
      ["9-2", "先确定画面、情绪和音乐的用途。"],
      ["15-2", "听一个片段，用自己的话记下音色和节奏。"],
      ["15-4", "为你的听感挑出具体的声音描述。"],
      ["15-1", "分开挑选不同声部的曲风。"],
      ["15-0", "比较中英两版提示词，删掉相互矛盾的要求。"],
    ],
  ],
  [
    "寻找灵感",
    [
      ["sounds", "先收藏两条质感相反的声音。"],
      ["elements", "挑一个节奏型，试听后加入灵感板。"],
      ["boards", "将声音和节奏放进同一块板，写下用途。"],
      ["17-1", "将生活声音编成一小节鼓组。"],
      ["11-6", "录下自己的灵感，回听并校对。"],
    ],
  ],
];
export const training = items.flatMap((item) => {
  const drill = item.g === 12 && item.i >= 6 ? drills[item.i - 6] : null;
  if (!drill && !item.type?.endsWith("Quiz") && item.id !== "3-17") return [];
  const key = drill
    ? "musicPractice-" + drill.slug
    : item.id === "3-17"
      ? "sight-reading"
      : "musicQuiz-" + item.type;
  return [{ key, id: item.id, name: item.name, drill }];
});
export function performance(data) {
  const rows = training.map((t) => {
    const r = data[t.key];
    return {
      ...t,
      total: r?.attempts ?? r?.total ?? 0,
      correct: r?.correct ?? r?.hits ?? 0,
      wrong: r?.wrong?.length ?? 0,
    };
  });
  const sum = (k) => rows.reduce((acc, r) => acc + r[k], 0);
  return {
    rows,
    total: sum("total"),
    correct: sum("correct"),
    wrong: sum("wrong"),
  };
}
export function assessment({ total, correct }) {
  return total < 5
    ? "尚未评估"
    : Math.round((100 * correct) / total) + "% 答对";
}
export function route(data, stats = performance(data)) {
  const goal = data.musicGoal ?? 0;
  const [name, steps] = goals[goal];
  const done = new Set(data.musicProgress);
  const recent = new Set(data.musicRecent);
  const pins = data.musicBoards?.boards.some(
    (b) =>
      b.rows.some((r) => r.id.startsWith("sound:")) &&
      b.rows.some((r) => r.id.startsWith("element:beat-")) &&
      typeof b.notes === "string" &&
      b.notes.trim(),
  );
  const reached = (id) =>
    id === "sounds"
      ? data.soundFavorites?.length >= 2
      : id === "elements"
        ? data.musicBoards?.boards.some((b) =>
            b.rows.some((r) => r.id.startsWith("element:beat-")),
          )
        : id === "boards"
          ? pins
          : done.has(id);
  const path = steps.map(([id, action]) => ({
    id,
    action,
    name:
      byId.get(id)?.name ??
      { sounds: "声音图鉴", elements: "音乐元素", boards: "我的灵感板" }[id],
    done: !!reached(id),
  }));
  const review = stats.rows
    .filter(
      (r) =>
        r.wrong > 0 &&
        ((goal === 2 && r.id.startsWith("12-")) ||
          path.some((x) => x.id === r.id)),
    )
    .sort((a, b) => b.wrong - a.wrong)[0];
  const next = path.find((x) => !x.done);
  let suggestion = next ?? path.at(-1);
  let reason = next
    ? `目标「${name}」中，前 ${path.indexOf(next)} 步已有记录。${recent.has(next.id) ? "你打开过这一项，还没有标记学完。" : "这是下一步。"}`
    : "这条路径已有完整记录。用最后一步再做一次独立练习。";
  if (next === path[0]) reason = `你选择了「${name}」，从这一步开始。`;
  if (goal === 5 && next?.id === "sounds")
    reason = `当前收藏了 ${data.soundFavorites?.length ?? 0} 条声音，先挑两条作对比。`;
  if (review) {
    suggestion = { ...review, action: "打开待复习题，重听后再答一次。" };
    reason = `${review.name}还有 ${review.wrong} 道错题，是这条路径中待复习最多的一项。`;
  }
  return { name, path, suggestion, reason };
}
