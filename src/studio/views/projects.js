import { arrangement, harmony, plain, trackColors } from "../score.js";
import { phrase } from "../audio.js";
import {
  btn,
  icon,
  player,
  note,
  toolbar,
  read,
  write,
  saveFile,
  check,
  seq,
  toggle,
  range,
} from "../ui.js";
import { studyLink } from "../shelf.js";

const buildSteps = [
  ["鼓点", "先找底鼓的重音，再听踩镲怎样把一拍分成两份。", "6-2"],
  ["贝斯", "跟着最低的那条线走，试着判断哪里和底鼓一起落下。", "2-11"],
  ["和弦", "木吉他刷出每一小节的和声。注意换和弦那一刻的颜色。", "8-4"],
  ["主旋律", "钢琴带来可以哼唱的主题。遮住屏幕，你能记住第一个音吗？", "8-0"],
  ["弦乐", "中提琴把和弦中的一个音拉长，填补弹拨声衰减后的空隙。", "2-6"],
  [
    "音效",
    "强音镲在段落开头扩散，三角铁在尾部回应。听余响怎样跨过拍子。",
    "2-65",
  ],
  [
    "完整小曲",
    "听前奏、主题、展开和收尾。留意开头的材料是怎样回到最后一段的。",
    "10-0",
  ],
];
const trackNames = buildSteps.slice(0, 6).map(([name]) => name);
function lessonScore() {
  const source = arrangement();
  const common = [source[3], source[2], source[1], source[0]].map((part, i) =>
    part.events.map((e) => ({
      ...e,
      gain: e.gain * [0.78, 0.76, 0.67, 0.78][i],
    })),
  );
  const strings = plain.map((chord, i) => ({
    id: 6,
    n: harmony[chord][1] + 12,
    at: i * 4,
    len: 3.95,
    gain: 0.32,
  }));
  const fx = [
    { id: 65, n: null, at: 0, len: 3, gain: 0.21 },
    { id: 27, n: null, at: 7.5, len: 1.35, gain: 0.2 },
    { id: 27, n: null, at: 14.5, len: 1.5, gain: 0.14 },
  ];
  return [...common, strings, fx];
}
const song = [
  ["前奏", 2, [0, 1], 0],
  ["主题", 4, [0, 1, 2, 3], 0],
  ["展开", 4, [0, 1, 2, 3, 4, 5], 0],
  ["收尾", 2, [1, 2, 3, 4, 5], 2],
];
function buildSong(s) {
  const tracks = lessonScore(),
    colors = [
      trackColors[3],
      trackColors[2],
      trackColors[1],
      trackColors[0],
      trackColors[4],
      "#8d5a54",
    ];
  const enabled = tracks.map(() => true);
  let stage = 0;
  s.html(`<div class="pane songBuilder">
 <div class="songStages">${buildSteps.map(([name], i) => toggle("step" + i, i + 1 + " · " + name)).join("")}</div>
 <div class="sectionHeading"><h3 data-id="heading"></h3><span data-id="lesson"></span></div>
 <p data-id="idea"></p>
 ${toolbar(player(), btn("next", "加入贝斯"), range("tempo", "BPM", 65, 155, 100), check("repeat", "循环", true))}
 <div class="songSheet">${trackNames.map((name, i) => `<div style="--inkLine:${colors[i]}">${toggle("toggle" + i, name)}<div class="songEvents"></div></div>`).join("")}</div>
 <p class="readout" data-id="where" aria-live="off"></p>
 ${note("每步都可以单独试听。按左侧声部名开关声音，最后一步会按段落增减声部。")}</div>
 `);
  function layout() {
    const form = stage === 6 ? song : [["循环", 4, seq(stage + 1), 0]];
    let start = 0;
    const groups = form.map(([label, bars, indices, sourceBar]) => {
      const at = start;
      start += bars * 4;
      return {
        label,
        bars,
        at,
        parts: indices
          .map((i) =>
            tracks[i]
              .filter(
                (e) => e.at >= sourceBar * 4 && e.at < (sourceBar + bars) * 4,
              )
              .map((e) => {
                const offset = e.at - sourceBar * 4;
                return {
                  ...e,
                  k: i,
                  at: at + offset,
                  len: Math.min(e.len, bars * 4 - offset),
                  gain:
                    e.gain *
                    (label === "收尾" ? 1 - (0.83 * offset) / (4 * bars) : 1),
                };
              }),
          )
          .flat(),
      };
    });
    const events = groups.flatMap((g) => g.parts);
    return { events, groups, total: start };
  }
  function paint(t, arr) {
    const group = arr.groups.findLast((g) => g.at <= t) || arr.groups[0];
    s.root.style.setProperty("--playhead", (100 * t) / arr.total + "%");
    s.el("where").textContent =
      group.label +
      " · 第 " +
      (Math.floor(t / 4) + 1) +
      " / " +
      arr.total / 4 +
      " 小节";
  }
  function render() {
    const arr = layout();
    buildSteps.forEach((_, i) =>
      s.el("step" + i).setAttribute("aria-pressed", i === stage),
    );
    const [name, idea, id] = buildSteps[stage];
    s.el("heading").textContent =
      (stage === 6 ? "" : stage > 0 ? "加入" : "先听") + name;
    s.el("lesson").innerHTML = studyLink(id);
    s.el("idea").textContent = idea;
    s.el("next").textContent =
      stage === 6
        ? "从头拆解"
        : stage === 5
          ? "听完整小曲"
          : "加入" + buildSteps[stage + 1][0];
    s.all(".songEvents").forEach((row, i) => {
      const b = s.el("toggle" + i);
      b.disabled = i > stage;
      b.ariaPressed = String(enabled[i] && i <= stage);
      row.classList.toggle("off", !enabled[i]);
      row.innerHTML = arr.events
        .filter((e) => e.k === i)
        .map(
          (e) =>
            `<i style="left:${(e.at / arr.total) * 100}%;width:${(e.len / arr.total) * 100}%;bottom:${e.n == null ? ({ 24: 4, 23: 14, 25: 24 }[e.id] ?? 14) : 4 + (e.n % 24)}px"></i>`,
        )
        .join("");
    });
    const silent = !arr.events.some((e) => enabled[e.k]);
    s.el("listen").disabled = silent;
    if (silent) s.el("where").textContent = "请选择至少一个声部";
    else paint(0, arr);
  }
  function play() {
    const arr = layout();
    if (!s.el("listen").disabled)
      return phrase(
        s,
        arr.events.filter((e) => enabled[e.k]),
        {
          key: "listen",
          beats: arr.total,
          bpm: s.num("tempo"),
          repeat: s.el("repeat").checked,
          onBeat: (t) => paint(t, arr),
          onEnd: () => paint(0, arr),
        },
      );
  }
  function change(i) {
    const resume = s.active();
    s.pause();
    if (i != null) {
      stage = i;
      enabled.fill(true);
      s.el("repeat").checked = i !== 6;
    }
    render();
    if (resume) return play();
  }
  buildSteps.forEach((_, i) => s.click("step" + i, () => change(i)));
  trackNames.forEach((_, i) =>
    s.click("toggle" + i, () => {
      enabled[i] = !enabled[i];
      return change();
    }),
  );
  s.click("next", () => change((stage + 1) % 7));
  s.click("listen", () => (s.active() ? s.pause() : play()));
  s.on("tempo", "change", () => change());
  s.on("repeat", "change", () => change());
  render();
}

const workflowSteps = [
  [
    "创作意图",
    "为谁写，画面或情绪在哪里改变？",
    "给一段 30 秒的出行短片写主题。前半轻快，转到夜景时减少打击乐。",
    "9-2 9-0 15-0",
  ],
  [
    "歌词与旋律",
    "先写一句能说出口的话，把重读的字落到稳定的拍子上。",
    "在四小节里安排两个短句，让结尾留出一拍换气。可以只写器乐。",
    "8-0 4-11 11-1",
  ],
  [
    "编曲与配器",
    "决定哪些乐器先出现，谁来承担旋律。",
    "木吉他铺底，次段加入贝斯和旋律。副歌增加持续音。",
    "10-2 13-5 15-1",
  ],
  [
    "录制与采样",
    "列出要自己录制的声音，以及要使用的音源和许可。",
    "用已有的录音截一段干净起音，保留余音，记下来源。",
    "11-4 6-8 1-10",
  ],
  [
    "编辑",
    "校对音高和节奏，检查循环接缝。",
    "对齐第一个底鼓，修正抢拍的音符，连放两轮检查。",
    "11-1 6-2 6-9",
  ],
  [
    "混音",
    "先调相对音量，再处理声像与空间。",
    "把主旋律留在中间。移开一点伴奏，对比两版混音。",
    "11-0 11-3 1-9",
  ],
  [
    "检查与交付",
    "完整听一遍导出的文件，检查开头、尾音、过载和遗漏的声部。",
    "保留工程 JSON、MIDI 和 WAV，在扬声器和耳机上各听一遍。",
    "15-3 11-1 7-2",
  ],
];
function workflow(s) {
  const key = "studioPlan";
  const plan = read(key, {});
  const steps = workflowSteps.length;
  let active = 0;
  s.html(`<div class="pane" data-pager>
 ${toolbar('<input data-id="title" aria-label="项目名称" placeholder="这段音乐叫什么？" type="text" maxlength="80">', '<span data-id="progress"></span>')}
 <div class="workflow">${workflowSteps.map(([label], i) => toggle("step" + i, i + 1 + " · " + label)).join("")}</div>
 <div class="sectionHeading"><h3 data-id="stage"></h3>${check("ready", "已完成")}</div>
 <p data-id="task"></p><textarea data-id="plan" aria-label="这一步的决定" maxlength="6000"></textarea>
 <div data-id="go" class="tools"></div>
 ${toolbar(btn("prev", "上一步"), btn("next", "下一步"), btn("download", icon("download") + "导出制作单"))}
 ${note("每一步的笔记自动保存在本机。这里导出纯文本制作单，实际音频和工程在对应工具中导出。")}</div>`);
  function draw() {
    const [label, task, example, links] = workflowSteps[active];
    s.el("title").value = typeof plan.title === "string" ? plan.title : "";
    s.el("stage").textContent = label;
    s.el("plan").value =
      typeof plan[active]?.text === "string" ? plan[active].text : "";
    s.el("plan").placeholder = example;
    s.el("task").textContent = task;
    s.el("ready").checked = plan[active]?.ready === true;
    s.el("go").innerHTML = links.split(" ").map(studyLink).join("");
    s.el("next").disabled = active === steps - 1;
    s.el("prev").disabled = !active;
    s.el("progress").textContent =
      "已完成 " +
      workflowSteps.filter((_, i) => plan[i]?.ready === true).length +
      " / " +
      steps;
    workflowSteps.forEach(([name], i) => {
      const b = s.el("step" + i);
      b.ariaPressed = String(i === active);
      b.innerHTML =
        (plan[i]?.ready === true ? icon("check") : "") + (i + 1) + " · " + name;
    });
  }
  function save() {
    plan.title = s.val("title");
    plan[active] = { ready: s.el("ready").checked, text: s.val("plan") };
    write(key, plan);
  }
  s.on("title", "input", save);
  s.on("plan", "input", save);
  s.on("ready", "change", () => {
    save();
    draw();
  });
  s.click("next", () => {
    active++;
    draw();
  });
  s.click("prev", () => {
    active--;
    draw();
  });
  workflowSteps.forEach((_, i) =>
    s.click("step" + i, () => {
      active = i;
      draw();
    }),
  );
  s.click("download", () => {
    const text = [
      plan.title || "未命名作品",
      ...workflowSteps.map(
        ([name, tip], i) =>
          `[${plan[i]?.ready ? "✓" : " "}] ${name}\n${tip}\n${plan[i]?.text || ""}`,
      ),
    ].join("\n\n");
    saveFile("production-plan.txt", text, "text/plain;charset=utf-8");
  });
  active = Math.max(
    0,
    workflowSteps.findIndex((_, i) => !plan[i]?.ready),
  );
  draw();
}
export const views = { buildSong, workflow };
