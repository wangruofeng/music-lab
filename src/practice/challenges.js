import { workshop, assess, guidance } from "./workshops.js";
import { soundById } from "../sounds/catalog.js";
import { issueFor, makeClip } from "../sounds/clips.js";
import { checkProject, defaults, projectScore } from "../studio/project.js";
import { challenges } from "./catalog.js";
import { pathFor } from "../routes.js";
import { read } from "../studio/ui.js";

export const challengeKey = (i) => "practiceProject-" + challenges[i].slug;
export const editorURL = (i) =>
  pathFor("11-1") + "?challenge=" + challenges[i].slug;
export const rainIds = [
  "rain-by-window",
  "tropical-shower",
  "rain-and-birds",
  "car-interior-rain",
  "garden-drizzle",
  "windshield-rain",
  "canopy-rain",
  "garage-rain",
  "tin-roof-rain",
  "cabin-rain",
  "rain-on-car",
  "rain-and-hail",
  "canvas-rain",
  "umbrella-outdoors",
  "freezing-rain",
  "street-puddle",
  "rain-spout",
  "foil-rain",
  "distant-storm",
].map((x) => "sound:" + x);
export const suggested = [
  [
    "element:motif-three-steps",
    "element:motif-repeat-and-leap",
    "element:beat-straight-rock",
  ],
  ["sound:wood-rap", "sound:room-clap", "sound:paper-ball"],
  [
    "sound:windshield-rain",
    "sound:garden-drizzle",
    "element:chords-evening-cycle",
  ],
];
export const questions = [
  "你能哼出最容易记住的一句吗？试着只改变它的节奏，比较两版。",
  "哪一种声音在打重拍？关掉它，你还能数清四拍吗？",
  "闭上眼，雨声更像在窗外还是身边？哪个停顿给了它足够的空间？",
];
export const hints = [
  "在四个小节里分别点亮 C4、D4、E4 的格子。可以重复或换别的音，但总共只用三个不同音高。",
  "到工作台的「声音轨」添加拍掌和纸团，把入场滑杆分别移到第 5、11 格。可以重复添加同一声音。保持常规节奏轨关闭。",
  "在工作台先选择和弦，再写短句。让至少一个小节没有主奏，听一听雨点能否穿过和声。",
];
for (const { slug } of challenges.slice(3)) {
  const [hint, question, materials] = guidance[slug];
  hints.push(hint);
  questions.push(question);
  suggested.push(materials.split(" ").map((x) => "element:" + x));
}
function clip(slug, at, extra = {}) {
  return makeClip(soundById.get("sound:" + slug), { at, ...extra });
}
export function sketch(i, example = false) {
  if (i >= 3) return workshop(challenges[i].slug, example);
  const p = defaults();
  p.drums.flat().forEach((r) => r.fill(false));
  p.notes.forEach((bar) => bar.fill(null));
  const add = (bar, step, n) => (p.notes[bar][step] = n);
  if (i === 0) {
    p.bpm = 102;
    p.enabled = [true, true, false, true];
    p.chords = ["C", "Am", "F", "C"];
    for (const d of p.drums) {
      d[0][0] = d[0][8] = true;
      d[1][4] = d[1][12] = true;
    }
    [
      [0, 60],
      [4, 62],
      [8, 64],
    ].forEach(([t, n]) => add(0, t, n));
    if (example) {
      add(1, 0, 64);
      add(1, 6, 62);
      add(1, 10, 60);
      add(2, 0, 60);
      add(2, 4, 62);
      add(2, 6, 62);
      add(2, 10, 64);
      add(3, 0, 64);
      add(3, 4, 62);
      add(3, 8, 60);
    }
  } else if (i === 1) {
    p.version = 2;
    p.enabled = [false, false, false, false];
    p.bpm = 112;
    p.clips = [clip("wood-rap", 0, { to: 18, tune: -5 })];
    if (example) {
      for (const at of [4, 12, 20, 28])
        p.clips.push(clip("room-clap", at, { from: 10, to: 58, volume: 57 }));
      p.clips.push(
        clip("paper-ball", 10, { to: 10, volume: 46 }),
        clip("wood-rap", 16, { to: 18, tune: -5 }),
        clip("paper-ball", 26, { to: 10, volume: 46 }),
      );
      // 两小节问答后留出回应，后半再来一轮。
      p.clips.forEach((c) => (c.at *= 2));
    }
  } else {
    p.version = 2;
    p.bpm = 76;
    p.voice = 2;
    p.enabled = [true, true, true, false];
    p.clips = [
      clip("windshield-rain", 0, { loop: true, crossfade: true, volume: 32 }),
    ];
    p.chords = example ? ["Am7", "Fmaj7", "C", "G"] : Array(4).fill("Am7");
    if (example) {
      add(0, 0, 64);
      add(0, 6, 67);
      add(0, 10, 69);
      add(1, 2, 69);
      add(1, 6, 65);
      add(1, 12, 64);
      add(3, 0, 67);
      add(3, 6, 62);
      add(3, 12, 60);
    }
  }
  return p;
}
export function draftFor(i) {
  const project = read(challengeKey(i), sketch(i));
  return checkProject(project) ? project : sketch(i);
}
// 根据最终乐器事件核验。静音、零音量、版本错误及被编曲消去的事件不算入任务。
export function evaluate(i, project, unavailable = []) {
  const parts = projectScore(project);
  const events = (n) =>
    project.enabled?.[n] === false
      ? []
      : parts[n].events.filter((e) => e.gain > 0);
  const melody = events(0);
  const bars = (ns) => new Set(ns.map((e) => Math.floor(e.at / 4)));
  const used = (project.clips || []).filter(
    (c, k) =>
      !c.mute && c.volume > 0 && !issueFor(c) && !unavailable.includes(k + 4),
  );
  if (i === 0) {
    const count = new Set(melody.map((n) => n.n)).size;
    return [
      ["旋律恰好使用三个不同音高", count === 3, count + " 个"],
      [
        "四个小节都有主奏",
        bars(melody).size === 4,
        bars(melody).size + " / 4 小节",
      ],
      ["旋律至少八次起音", melody.length >= 8, melody.length + " 次"],
    ];
  }
  if (i === 1) {
    const daily = used.filter((c) =>
      ["everyday", "materials", "human"].includes(
        soundById.get(c.id)?.category,
      ),
    );
    const kinds = new Set(daily.map((c) => c.id)).size,
      steps = new Set(daily.map((c) => c.at)).size;
    return [
      ["三种不同的生活、人体或材质声音", kinds >= 3, kinds + " 种"],
      ["安排至少三个不同入场位置", steps >= 3, steps + " 处"],
      [
        "关闭常规节奏轨或清空鼓点",
        events(3).length === 0,
        events(3).length + " 击",
      ],
    ];
  }
  if (i >= 3) return assess(challenges[i].slug, project, events, used);
  const changes = new Set([...bars(events(1))].map((b) => project.chords[b]))
    .size;
  const count = bars(melody).size;
  return [
    ["启用至少一条雨声", used.some((c) => rainIds.includes(c.id)), ""],
    ["听见两种以上和弦", changes >= 2, changes + " 种"],
    [
      "主奏进入两到三个小节，留出空白",
      count === 2 || count === 3,
      count + " / 4 小节",
    ],
  ];
}
export function report(i, p, unavailable) {
  const rows = evaluate(i, p, unavailable),
    passed = rows.filter((r) => r[1]).length;
  return `<div class="prReport"><strong>${passed === rows.length ? "条件已满足" : "任务条件"} · ${passed} / ${rows.length}</strong>${rows.map(([name, ok, text = ""]) => `<div class="${ok ? "passed" : ""}"><b>${ok ? "✓" : "○"}</b><span>${name}</span><small>${text}</small></div>`).join("")}</div>`;
}
