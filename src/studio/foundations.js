import { compareLesson, lessons } from "./compare-lessons.js";
import { inGroup } from "../data.js";
import { colors } from "../art.js";
import { samples, sampleEvent, routed, stopSource } from "./audio.js";
import { freq, pitch } from "./music.js";
import { arrangement } from "./score.js";
import {
  seq,
  icon,
  btn,
  select,
  check,
  range,
  toolbar,
  listening,
  paintRange,
  read,
  write,
  clamp,
} from "./ui.js";
import { keyboard } from "./keys.js";
import { carry } from "./transfer.js";
const drumNames = ["底鼓", "军鼓", "踩镲"];
const bankIds = [24, 23, 25];
const validPattern = (pattern) =>
  Array.isArray(pattern) &&
  pattern.length === 3 &&
  pattern.every((r) => typeof r === "string" && /^[0-9a-f]{0,16}$/.test(r));
const templates = [0, 1, 2, 3, 4, 5, 7, 9, 16, 17, 18].map(
  (i) => inGroup(5)[i],
);
export function gridLab(s, item) {
  const { g, i, type } = item,
    beat = type === "beat",
    mix = type === "mix",
    kit = g === 6 && i === 2;
  const patterns = read("musicPatterns", {});
  const stash = patterns[item.id];
  const tracks = mix ? ["旋律", "和弦", "低音", "鼓组"] : drumNames;
  let styles = mix ? arrangement().slice(0, 4) : [];
  const pair = lessons[item.id];
  const [speed, ...basePattern] =
    g === 5
      ? type.split(" ")
      : [
          mix ? 96 : 100,
          "08a",
          "4c",
          g === 4 && i === 6 ? "0123456789abcdef" : "02468ace",
        ];
  const defaultPattern = pair?.values[1].pattern ?? basePattern;
  const available = !mix && !beat && validPattern(stash?.pattern);
  let pattern = available ? [...stash.pattern] : [...defaultPattern];
  const bpm =
    available && Number.isFinite(stash.bpm) ? clamp(stash.bpm, 45, 190) : speed;
  function cells(row) {
    return seq(16, (k) =>
      mix
        ? "<i></i>"
        : `<button data-column="${k}" aria-label="${tracks[row]} 第 ${k + 1} 格" aria-pressed="${pattern[row].includes(k.toString(16))}"></button>`,
    ).join("");
  }
  s.html(`<div class="row">
 <button id="play" data-id="listen">${icon("play")}播放</button>
 ${beat ? select("meter", "拍号", ["2/4", "3/4", "4/4", "6/8"], g === 4 && i >= 2 && i <= 4 ? i - 2 : 2) : ""}
 <label>BPM<input id="speed" data-id="speed" type="range" min="45" max="190" value="${bpm}" data-unit=""><output>${bpm}</output></label></div>
 ${kit ? toolbar(select("preset", "预设", [["", "自定义"], ...templates.map((x) => [x.i, x.name])], ""), btn("clear", "清空鼓点")) : ""}
 ${
   beat
     ? '<div id="dots"></div>'
     : `<div class="gridScroller ${mix ? "mixDemo" : "editGrid"}">
 ${tracks.map((name, r) => `<div class="track ${mix ? "mix" : ""}" style="--t:${colors[r]}">${mix ? `<button aria-pressed="true">${name}</button>` : `<span>${name}</span>`}${cells(r)}</div>`).join("")}</div>`
 }
 <small data-id="hint">${mix ? "点击声部名称开关音轨，比较叠加前后的声音。" : beat ? "第一拍更突出，跟着亮点打拍子。" : (g === 5 ? "简化节奏示例。" : "") + "点击格子编辑，每四格为一拍。"}</small>
 ${!mix && !beat ? `<div class="gridBottom">${btn("reset", "恢复原样")}${btn("sendGrid", "带到工作台")}<small>在本机保存修改</small></div>` : ""}`);
  const rows = s.all(".track"),
    panel = s.$(".gridScroller");
  let restorePattern,
    accent = 0,
    beatCount = 4,
    isSix = false,
    bar = -1,
    last = -1,
    channels = [];
  function renderBar(n) {
    if (n === bar) return;
    bar = n;
    styles.forEach(({ events }, r) => {
      const steps = events
        .filter((e) => Math.floor(e.at / 4) === n)
        .map((e) => Math.floor((e.at % 4) * 4));
      for (let j = 0; j < 16; j++)
        rows[r].children[j + 1].classList.toggle("on", steps.includes(j));
    });
  }
  function drawGrid() {
    if (restorePattern) {
      s.all(".compareChange").forEach((cell) =>
        cell.classList.remove("compareChange"),
      );
      s.el("hint").textContent = "点击格子编辑，每四格为一拍。";
    }
    rows.forEach((row, r) =>
      [...row.querySelectorAll("[data-column]")].forEach((b, k) =>
        b.setAttribute("aria-pressed", pattern[r].includes(k.toString(16))),
      ),
    );
  }
  function save() {
    if (mix || beat) return;
    patterns[item.id] = { pattern, bpm: s.num("speed") };
    if (restorePattern) restorePattern.hidden = true;
    write("musicPatterns", patterns);
  }
  if (mix) {
    renderBar(0);
    if (item.id === "0-1" || item.id === "0-7")
      rows.forEach(
        (row, r) => (row.firstElementChild.ariaPressed = String(r === 0)),
      );
    rows.forEach((row, r) => {
      const b = row.querySelector("button");
      s.click(b, () => {
        const enabled = b.getAttribute("aria-pressed") !== "true";
        b.setAttribute("aria-pressed", enabled);
        if (channels[r])
          channels[r].gain.setTargetAtTime(
            enabled ? 1 : 0,
            channels[r].context.currentTime,
            0.01,
          );
      });
    });
  } else if (beat) {
    const meter = () => {
      s.pause();
      isSix = s.num("meter") === 3;
      accent = 0;
      beatCount = [2, 3, 4, 6][s.num("meter")];
      s.$("#dots").innerHTML = seq(
        beatCount,
        (k) => `<b class="${isSix && k === 3 ? "six" : ""}">${k + 1}</b>`,
      ).join("");
      s.el("hint").textContent = isSix
        ? "以附点四分音符计大拍，六个亮点分为两组。"
        : "第一拍更突出，跟着亮点打拍子。";
    };
    s.on("meter", "change", meter);
    meter();
  } else {
    if (pair) {
      restorePattern = document.createElement("button");
      restorePattern.textContent = "取回我的节奏";
      restorePattern.hidden = true;
      s.el("reset").after(restorePattern);
      s.click(restorePattern, () => {
        const saved = patterns[item.id];
        if (!validPattern(saved?.pattern)) return;
        pattern = [...saved.pattern];
        s.el("speed").value = saved.bpm;
        paintRange(s.el("speed"));
        drawGrid();
        restorePattern.hidden = true;
      });
    }
    s.on(panel, "click", (e) => {
      const b = e.target.closest("[data-column]");
      if (!b) return;
      const r = rows.indexOf(b.parentElement),
        key = (+b.dataset.column).toString(16);
      pattern[r] = pattern[r].includes(key)
        ? pattern[r].replace(key, "")
        : pattern[r] + key;
      if (kit) s.el("preset").value = "";
      drawGrid();
      save();
    });
    s.on("speed", "change", () => {
      if (restorePattern && !restorePattern.hidden) return;
      save();
    });
    s.click("sendGrid", () =>
      carry("11-1", {
        type: "pattern",
        pattern,
        bpm: s.num("speed"),
        name: item.name,
      }),
    );
    s.click("reset", () => {
      pattern = [...defaultPattern];
      s.el("speed").value = speed;
      paintRange(s.el("speed"));
      if (kit) s.el("preset").value = "";
      drawGrid();
      save();
    });
    if (kit) {
      s.on("preset", "change", () => {
        if (!s.val("preset")) return;
        const [tempo, ...p] = inGroup(5)[s.num("preset")].type.split(" ");
        pattern = p;
        s.el("speed").value = tempo;
        paintRange(s.el("speed"));
        drawGrid();
        save();
      });
      s.click("clear", () => {
        pattern = ["", "", ""];
        s.el("preset").value = "";
        drawGrid();
        save();
      });
    }
  }
  compareLesson(s, item, {
    apply(values) {
      if (values.mix) {
        styles = arrangement({ lead: values.lead }).slice(0, 4);
        rows.forEach(
          (row, r) =>
            (row.firstElementChild.ariaPressed = String(values.mix[r] === "1")),
        );
      }
      if (values.pattern) {
        pattern = [...values.pattern];
        drawGrid();
        rows.forEach((row, r) =>
          row.querySelectorAll("[data-column]").forEach((cell, k) => {
            const key = k.toString(16);
            cell.classList.toggle(
              "compareChange",
              pair.values[0].pattern[r].includes(key) !==
                pair.values[1].pattern[r].includes(key),
            );
          }),
        );
        restorePattern.hidden = !validPattern(patterns[item.id]?.pattern);
        s.el("hint").textContent =
          "描边是两版不同的格子。试听不覆盖草稿，手动编辑后保存。";
      }
      if (values.accent != null) {
        s.el("meter").value = 2;
        s.el("meter").dispatchEvent(new Event("change"));
        accent = values.accent;
        s.el("hint").textContent =
          accent === "gap"
            ? "第四拍只亮灯，不发声。"
            : accent === "steady"
              ? "四拍等强。"
              : "第 " + (accent + 1) + " 拍更突出。";
      }
    },
  });
  function highlight(k) {
    if (last === k) return;
    last = k;
    s.all(".now").forEach((el) => el.classList.remove("now"));
    if (beat) {
      s.all("#dots b")[k % beatCount].classList.add("now");
      return;
    }
    if (mix) renderBar(Math.floor(k / 16) % 4);
    for (const row of rows) row.children[(k % 16) + 1].classList.add("now");
  }
  s.click("listen", async () => {
    if (s.active()) {
      s.pause();
      return;
    }
    document.querySelector(".record audio")?.pause();
    const run = s.begin();
    s.tell("");
    listening(s, run);
    const { ctx, bus } = routed(run);
    const bank = await samples(
      mix ? styles.flatMap((t) => t.events) : beat ? [26] : bankIds,
    );
    if (!run.valid) return;
    const live = new Set(),
      queue = [];
    channels = rows.map((row) => {
      const gain = ctx.createGain();
      gain.gain.value =
        mix && row.firstElementChild.ariaPressed === "false" ? 0 : 1;
      gain.connect(bus);
      return gain;
    });
    let k = 0,
      next = ctx.currentTime + 0.04;
    function hit(dest, id, n, t, d, gain) {
      const node = sampleEvent(ctx, dest, bank, id, n, t, d, gain);
      live.add(node);
      node.onended = () => live.delete(node);
    }
    function schedule() {
      if (next < ctx.currentTime - 0.1) next = ctx.currentTime + 0.01;
      while (next < ctx.currentTime + 0.11) {
        const quarter = 60 / s.num("speed"),
          unit = beat ? (isSix ? quarter / 3 : quarter) : quarter / 4;
        if (beat) {
          const slot = k % beatCount;
          if (!(accent === "gap" && slot === 3))
            hit(
              bus,
              26,
              slot === accent ? 79 : isSix && slot === 3 ? 76 : 72,
              next,
              0.16,
              slot === accent ? 0.65 : 0.42,
            );
        } else if (mix) {
          styles.forEach((track, r) => {
            for (const e of track.events)
              if (Math.floor(e.at * 4) === k % 64)
                hit(
                  channels[r],
                  e.id,
                  e.n,
                  next + ((e.at * 4) % 1) * unit,
                  e.len * quarter,
                  e.gain * [0.82, 0.67, 0.76, 0.76][r],
                );
          });
        } else
          pattern.forEach((row, r) => {
            if (row.includes((k % 16).toString(16)))
              hit(
                bus,
                bankIds[r],
                null,
                next,
                [0.55, 0.42, 0.19][r],
                [0.8, 0.59, 0.44][r],
              );
          });
        queue.push([next, k++]);
        next += unit;
      }
    }
    schedule();
    const timer = setInterval(schedule, 32);
    run.frame(() => {
      while (queue.length && queue[0][0] <= ctx.currentTime)
        highlight(queue.shift()[1]);
    });
    run.dispose(() => {
      clearInterval(timer);
      channels = [];
      live.forEach((node) => stopSource(node, ctx));
      last = -1;
      s.all(".now").forEach((el) => el.classList.remove("now"));
    });
  });
}
export function pianoLab(s) {
  const shortcuts = "awsedftgyhujk";
  const choices = [0, 2, 9, 13, 37, 79];
  s.html(`<div data-id="keys"></div>${toolbar(
    select("octave", "起始音", ["C3", "C4", "C5"], 1),
    select(
      "voice",
      "音色",
      choices.map((id) => inGroup(2)[id].name),
    ),
    check("sustain", "延音", true),
    range("power", "力度", 1, 100, 60),
  )}
 <p class="pianoHint" data-id="read" role="status">点击琴键或按 A S D F G H J K 弹白键</p>`);
  const playing = new Map();
  let run, ctx, bus;
  function draw() {
    s.pause();
    const root = 48 + s.num("octave") * 12;
    s.el("keys").innerHTML = keyboard(root, root + 12);
    s.all("[data-key]").forEach((key, k) => {
      const command = shortcuts[k].toUpperCase();
      key.setAttribute("aria-label", command + " " + pitch(+key.dataset.key));
      key.setAttribute("aria-keyshortcuts", command);
      key.removeAttribute("aria-pressed");
      key.insertAdjacentHTML(
        "afterbegin",
        `<span aria-hidden="true">${command} </span>`,
      );
    });
  }
  function release(key) {
    const node = playing.get(key);
    if (!node) return;
    key.classList.remove("playing");
    if (!node.source) {
      node.early = true;
      return;
    }
    playing.delete(key);
    if (node.source && !s.el("sustain").checked) {
      node.env.gain.setTargetAtTime(0, ctx.currentTime, 0.025);
      node.source.stop(ctx.currentTime + 0.11);
    }
  }
  async function strike(key, short = false) {
    if (playing.has(key)) return;
    if (!run?.valid) {
      run = s.begin();
      s.tell("");
      ({ ctx, bus } = routed(run));
      run.dispose(() => {
        for (const k of playing.keys()) k.classList.remove("playing");
        playing.clear();
      });
    }
    const state = {};
    playing.set(key, state);
    const n = +key.dataset.key,
      id = choices[s.num("voice")];
    s.el("read").textContent = pitch(n) + " · " + freq(n).toFixed(2) + " Hz";
    key.classList.add("playing");
    const bank = await samples([{ id, n }]);
    if (playing.get(key) !== state || !run.valid) return;
    const env = ctx.createGain();
    env.connect(bus);
    const src = sampleEvent(
      ctx,
      env,
      bank,
      id,
      n,
      ctx.currentTime,
      2.95,
      s.num("power") * 0.007,
    );
    Object.assign(state, { env, source: src });
    src.onended = () => {
      if (playing.get(key) === state) release(key);
    };
    if (short || state.early)
      setTimeout(() => {
        if (playing.get(key) === state) release(key);
      }, 240);
  }
  s.on("octave", "change", draw);
  s.on("voice", "change", () => s.pause());
  s.on("keys", "pointerdown", (e) => {
    const key = e.target.closest("[data-key]");
    if (!key) return;
    key.setPointerCapture(e.pointerId);
    return strike(key);
  });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"])
    s.on("keys", type, (e) => release(e.target.closest("[data-key]")));
  s.on("keys", "click", (e) => {
    if (!e.detail && e.target.closest("[data-key]"))
      return strike(e.target.closest("[data-key]"), true);
  });
  for (const event of ["keydown", "keyup"])
    s.on(document, event, (e) => {
      if (
        e.target.closest("input,textarea,select") ||
        e.repeat ||
        e.ctrlKey ||
        e.altKey ||
        e.metaKey ||
        e.isComposing ||
        s.root.closest("[hidden]")
      )
        return;
      const index =
        e.key.length === 1 ? shortcuts.indexOf(e.key.toLowerCase()) : -1;
      if (index < 0) return;
      const key = s.all("[data-key]")[index];
      if (event === "keydown") return strike(key);
      release(key);
    });
  s.on(window, "blur", () => s.pause());
  draw();
}
