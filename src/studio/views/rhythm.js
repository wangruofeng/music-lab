import {
  seq,
  btn,
  player,
  range,
  toolbar,
  check,
  select,
  toggle,
  note,
  paintRange,
  read,
  write,
} from "../ui.js";
import {
  phrase,
  sequence,
  samples,
  sampleEvent,
  routed,
  stopSource,
} from "../audio.js";

const durations = [
  ["全音符", 4],
  ["附点二分音符", 3],
  ["二分音符", 2],
  ["附点四分音符", 1.5],
  ["四分音符", 1],
  ["附点八分音符", 0.75],
  ["八分音符", 0.5],
  ["八分三连音", 1 / 3],
  ["十六分音符", 0.25],
];
function timeTable(s) {
  s.html(`<div class="pane">${toolbar(range("speed", "BPM", 30, 240, read("tapSpeed", 96)), btn("tap", "跟拍输入"))}
 <div class="result" data-id="length"></div><div class="times" data-id="table"></div>
 ${note("速度以四分音符为一拍。附点把原时值延长一半，八分三连音把一拍均分成三份。点击一行试听相同时值的间隔。")}</div>`);
  function draw() {
    s.pause();
    const sec = 60 / s.num("speed");
    s.el("length").textContent = "一拍 " + (1000 * sec).toFixed(1) + " ms";
    s.el("table").innerHTML = durations
      .map(
        ([name, len], i) =>
          `<button data-row="${i}"><span>${name}</span><i style="width:${(100 * len) / 4}%"></i><span>${(1000 * len * sec).toFixed(1)} ms</span></button>`,
      )
      .join("");
  }
  s.on("table", "click", (e) => {
    const b = e.target.closest("[data-row]");
    if (!b) return;
    const len = durations[+b.dataset.row][1];
    return phrase(s, sequence([72, 72, 72], len, Math.min(len, 0.4), 26), {
      bpm: s.num("speed"),
    });
  });
  let last = 0;
  s.click("tap", () => {
    const t = performance.now(),
      gap = t - last;
    if (last && gap < 2050) {
      s.el("speed").value = Math.round(60000 / gap);
      paintRange(s.el("speed"));
      draw();
    }
    last = t;
  });
  s.on("speed", "input", draw);
  draw();
}
function tapTempo(s) {
  let stamps = [];
  s.html(`<div class="pane"> <div class="result" data-id="bpm">等待第一拍</div><p data-id="estimate">连续轻敲 4 次以上。停下 3 秒后重新计数。</p>
 ${btn("tap", "点击打拍 · 空格键", "tapPad")}${toolbar(btn("reset", "重新计数"), player("回放速度"))}
 </div>${note("以最近 8 次敲击间隔的平均值估算 BPM，结果可以在时值换算里继续使用。")}`);
  let speed = 0;
  function reset() {
    s.pause();
    stamps = [];
    speed = 0;
    s.el("listen").disabled = true;
    s.el("bpm").textContent = "等待第一拍";
    s.el("estimate").textContent = "连续轻敲 4 次以上。停下 3 秒后重新计数。";
  }
  function tap() {
    const now = performance.now();
    if (now - stamps.at(-1) < 140) return;
    if (now - stamps.at(-1) > 3000) reset();
    s.pause();
    stamps.push(now);
    if (stamps.length > 9) stamps.shift();
    if (stamps.length < 2) {
      s.el("bpm").textContent = "再敲一下";
      return;
    }
    const gap = (now - stamps[0]) / (stamps.length - 1);
    speed = Math.round(60000 / gap);
    s.el("listen").disabled = false;
    s.el("bpm").textContent = speed + " BPM";
    s.el("estimate").textContent =
      "平均每拍 " +
      Math.round(gap) +
      " ms · " +
      (stamps.length - 1) +
      " 个间隔";
    write("tapSpeed", speed);
  }
  s.on("tap", "pointerdown", tap);
  s.click("tap", (e) => {
    if (e.detail === 0) tap();
  });
  s.on(document, "keydown", (e) => {
    if (
      e.code === "Space" &&
      !e.repeat &&
      !e.target.closest("input,textarea,select,button")
    ) {
      e.preventDefault();
      tap();
    }
  });
  s.click("reset", reset);
  s.click("listen", () =>
    s.active()
      ? s.pause()
      : phrase(
          s,
          sequence(
            seq(8, (i) => (i % 4 ? 72 : 79)),
            1,
            0.4,
            26,
          ),
          { bpm: speed, key: "listen" },
        ),
  );
  reset();
}
function rhythm(s, { type }) {
  const isPoly = type === "poly",
    swing = type === "swing",
    compound = type === "compound",
    values = type === "values";
  const buttons = values
    ? ["全音符", "二分音符", "四分音符", "八分音符", "十六分音符"]
    : ["6/8 拍", "3/4 拍", "4/4 三连音"];
  s.html(`<div class="pane">
 ${toolbar(player(), range("bpm", "BPM", 48, 160, 90), check("loop", "循环", true))}
 ${
   isPoly
     ? toolbar(
         select(
           "left",
           "高音",
           [2, 3, 4, 5, 6, 7].map((n) => [n, n + " 下"]),
           3,
         ),
         select(
           "right",
           "低音",
           [2, 3, 4, 5, 6, 7].map((n) => [n, n + " 下"]),
           2,
         ),
       )
     : swing
       ? toolbar(
           range("ratio", "前半拍占比", 50, 75, 66, 1, "%"),
           range("lag", "军鼓延后", 0, 60, 0, 1, " ms"),
           btn("straight", "平直"),
           btn("shuffle", "摇摆"),
         )
       : toolbar(
           select("meter", values ? "时值" : "分组", buttons, values ? 2 : 0),
           values ? btn("fill", "恢复全部") : "",
         )
 }
 <div class="ruler" data-id="ruler"></div><p class="readout" data-id="tip"></p>
 ${note(values ? "点格子将相应音符改为休止，播放时仍会保留它的时间。" : compound ? "6/8 拍按附点四分音符计大拍，其余按四分音符计。深色表示一组的起点。" : isPoly ? "上、下两行共用四拍。听它们在循环开头重合，在中间彼此错开。" : "50% 表示两个音等长，约 67% 接近三连音里的长短配对。军鼓只在第二、第四拍响。")}
 </div>`);
  let rests = new Set(),
    beats = 4,
    rows = [];
  function draw() {
    const bpm = s.num("bpm"),
      ratio = s.el("ratio") ? s.num("ratio") / 100 : 0.5;
    beats = compound ? [2, 3, 4][s.num("meter")] : 4;
    const count = values
      ? 2 ** s.num("meter")
      : compound
        ? beats === 4
          ? 12
          : 6
        : 8;
    function row(n, id, accent = 1) {
      return seq(n, (k) => ({
        at: (k * beats) / n,
        len: Math.min(0.9, (beats / n) * 0.76),
        id,
        n: id === 26 ? (k % accent ? 67 : 72) : null,
        gain: k % accent ? 0.43 : 0.76,
        strong: k % accent === 0,
      }));
    }
    if (values) {
      rows = [row(count, 26)];
      s.el("tip").textContent =
        "每格 " +
        4 / count +
        " 拍 · " +
        Math.round(240000 / bpm / count) +
        " ms";
    } else if (compound) {
      rows = [row(count, 26, count / beats)];
      s.el("tip").textContent = beats + " 组 × " + count / beats + " 个等分";
    } else if (swing) {
      rows = [
        row(8, 25, 2).map((e, i) => ({
          ...e,
          at: Math.floor(i / 2) + (i % 2 ? ratio : 0),
        })),
        [1, 3].map((at) => ({
          at: at + ((s.num("lag") / 1000) * bpm) / 60,
          id: 23,
          n: null,
          len: 0.6,
          gain: 0.57,
        })),
      ];
      s.el("tip").textContent =
        Math.round((60000 / bpm) * ratio) +
        " ms + " +
        Math.round((60000 / bpm) * (1 - ratio)) +
        " ms";
    } else {
      rows = [row(s.num("left"), 26), row(s.num("right"), 24)];
      s.el("tip").textContent = s.num("left") + " 对 " + s.num("right");
    }
    s.el("ruler").innerHTML =
      rows
        .map(
          (events) =>
            `<div class="rulerRow">${events
              .map(({ at, strong }, k) => {
                const width =
                  (((events[k + 1]?.at ?? beats) - at) * 100) / beats;
                return values
                  ? `<button style="width:calc(${width}% - 4px)" data-rest="${k}" aria-label="第 ${k + 1} 格" aria-pressed="${!rests.has(k)}">${rests.has(k) ? "休" : k + 1}</button>`
                  : `<i class="${strong ? "accent" : ""}" style="width:calc(${width}% - 4px);margin-left:${k === 0 ? (at * 100) / beats : 0}%">${k + 1}</i>`;
              })
              .join("")}</div>`,
        )
        .join("") + "<em></em>";
  }
  function play() {
    const events = rows.flat().filter((_, i) => !rests.has(i));
    return phrase(s, events, {
      beats,
      bpm: s.num("bpm"),
      key: "listen",
      repeat: s.el("loop").checked,
      onBeat: (t) => (s.$(".ruler em").style.left = (100 * t) / beats + "%"),
    });
  }
  function update() {
    const playing = s.active();
    s.pause();
    draw();
    if (playing) return play();
  }
  s.click("listen", () => (s.active() ? s.pause() : play()));
  s.on(s.root, "input", (e) => {
    if (e.target === s.el("meter")) rests.clear();
    return update();
  });
  if (swing)
    for (const [key, n] of [
      ["straight", 50],
      ["shuffle", 67],
    ])
      s.click(key, () => {
        s.el("ratio").value = n;
        paintRange(s.el("ratio"));
        return update();
      });
  if (values) {
    s.on("ruler", "click", (e) => {
      const b = e.target.closest("[data-rest]");
      if (!b) return;
      const k = +b.dataset.rest;
      if (rests.has(k)) rests.delete(k);
      else rests.add(k);
      const refreshing = update();
      s.$('[data-rest="' + k + '"]').focus({ preventScroll: true });
      return refreshing;
    });
    s.click("fill", () => {
      rests.clear();
      return update();
    });
  }
  draw();
}
const pads = [
  ["底鼓", 24, "A", 1],
  ["军鼓", 23, "S", 1],
  ["闭合踩镲", 25, "D", 1],
  ["三角铁", 27, "F", 1],
  ["电子底鼓", 29, "J", 1],
  ["低军鼓", 23, "K", 0.74],
  ["高踩镲", 25, "L", 1.3],
  ["木琴", 26, ";", 1],
];
function drums(s) {
  let hits = [],
    recording = false,
    start = 0,
    run,
    bank,
    ctx,
    bus;
  s.html(`<div class="pane"><div class="drumPads">${pads.map(([name, , key], i) => btn("pad" + i, `<b>${name}</b><span>${key}</span>`)).join("")}</div>
 ${toolbar(toggle("record", "开始录制"), player("回放"), btn("clear", "清空"), '<span class="readout" data-id="stats"></span>')}
 </div>${note("录制从第一下开始，最多 30 秒或 128 次敲击。低军鼓和高踩镲来自同一套采样的变调。")}`);
  function draw() {
    s.el("record").setAttribute("aria-pressed", recording);
    s.el("record").textContent = recording ? "停止录制" : "开始录制";
    s.el("listen").disabled = recording || !hits.length;
    s.el("clear").disabled = recording || !hits.length;
    s.el("stats").textContent =
      hits.length + " 次 · " + (hits.at(-1)?.at || 0).toFixed(1) + " 秒";
  }
  function flash(i) {
    const b = s.el("pad" + i);
    b.classList.add("hit");
    setTimeout(() => b.classList.remove("hit"), 115);
  }
  const load = () => samples(pads.map((p) => p[1]));
  function setup() {
    if (run?.valid) return;
    run = s.begin();
    ({ ctx, bus } = routed(run));
    run.dispose(() => {
      recording = false;
      draw();
    });
  }
  async function play(i) {
    if (s.el("listen").ariaPressed === "true") s.pause();
    setup();
    const r = run;
    const [, id, , rate] = pads[i];
    flash(i);
    const now = performance.now();
    if (recording) {
      if (!hits.length) start = now;
      const at = (now - start) / 1000;
      if (at <= 30) hits.push({ at, i });
      if (at >= 30 || hits.length === 128) recording = false;
      draw();
    }
    bank ??= await load();
    if (!r.valid) return;
    const node = sampleEvent(
      ctx,
      bus,
      bank,
      id,
      null,
      ctx.currentTime,
      1.65,
      0.75,
    );
    node.playbackRate.value = rate;
  }
  pads.forEach((_, i) => {
    s.on("pad" + i, "pointerdown", () => play(i));
    s.click("pad" + i, (e) => {
      if (!e.detail) return play(i);
    });
  });
  s.on(document, "keydown", (e) => {
    if (
      e.target.closest("input,textarea,select") ||
      e.repeat ||
      e.ctrlKey ||
      e.altKey ||
      e.metaKey
    )
      return;
    const i = pads.findIndex((p) => p[2] === e.key.toUpperCase());
    if (i >= 0) return play(i);
  });
  s.click("record", () => {
    if (recording) {
      recording = false;
      draw();
      return;
    }
    s.pause();
    setup();
    recording = true;
    hits = [];
    draw();
    run.frame(() => {
      if (recording && hits.length && performance.now() - start >= 30000) {
        recording = false;
        draw();
      }
    });
  });
  s.click("clear", () => {
    s.pause();
    hits = [];
    draw();
  });
  s.click("listen", async () => {
    if (s.el("listen").ariaPressed === "true") {
      s.pause();
      return;
    }
    s.pause();
    const current = s.begin(),
      { ctx, bus } = routed(current);
    const b = s.el("listen"),
      text = b.innerHTML;
    b.ariaPressed = "true";
    b.textContent = "停止";
    current.dispose(() => {
      b.innerHTML = text;
      b.ariaPressed = "false";
    });
    bank ??= await load();
    if (!current.valid) return;
    const t = ctx.currentTime + 0.04;
    const nodes = hits.map(({ at, i }) => {
      const [, id, , rate] = pads[i];
      const node = sampleEvent(ctx, bus, bank, id, null, t + at, 1.65, 0.75);
      node.playbackRate.value = rate;
      return node;
    });
    current.dispose(() => nodes.forEach((n) => stopSource(n, ctx)));
    let k = 0;
    current.frame(() => {
      const d = ctx.currentTime - t;
      while (k < hits.length && hits[k].at <= d) flash(hits[k++].i);
      if (d > hits.at(-1).at + 1.65) current.finish();
    });
  });
  draw();
}
export const views = {
  time: timeTable,
  tap: tapTempo,
  poly: rhythm,
  swing: rhythm,
  compound: rhythm,
  values: rhythm,
  pads: drums,
};
