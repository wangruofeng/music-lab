import { inGroup } from "../../data.js";
import {
  btn,
  toolbar,
  check,
  select,
  toggle,
  range,
  note,
  peaks,
  paintRange,
  observe,
  icon,
  copy,
  esc,
} from "../ui.js";
import {
  arrangement,
  makeMix,
  trackNames,
  trackColors,
  styles,
  gainFor,
  rich,
  plain,
  motif,
} from "../score.js";
import { transport, transportUI, exportUI, roomIR } from "../transport.js";
import { studyLink } from "../shelf.js";
import { carry } from "../transfer.js";

const styleNames = styles.map((x) => x.name);
const stages = [
  [3, "先听节奏", "跟着最稳定的重音数四拍。节奏提供了其他声部可以对齐的位置。"],
  [
    2,
    "加入贝斯",
    "注意最低的那个音。它有时和重音一起响，有时在两次重音之间接话。",
  ],
  [1, "加入和声", "每四拍换一次和弦。试着数到四，听下一拍的色彩有没有变化。"],
  [0, "加入旋律", "跟着最高处那条容易记住的线哼唱，再单独听一次旋律。"],
  [4, "完整编曲", "留意新加入的短音。把点缀轨静音，听乐句末尾空出了什么。"],
];
function theme() {
  return `<div class="themeBars" aria-label="主旋律与和弦，点击跳转到对应小节">${motif
    .map(
      (bar, i) => `<button data-id="theme${i}" aria-label="第 ${i + 1} 小节">
 <span></span>${bar.map(([at, n, len]) => `<i style="left:${at * 25}%;bottom:${6 + 2.25 * n}px;width:${len * 25}%"></i>`).join("")}</button>`,
    )
    .join("")}<b></b></div>`;
}
export function trackRow(i, name, { channel = false, blend = false } = {}) {
  return `<div class="stem" style="--track:${trackColors[i]}" data-row="${i}">
 <div class="stemName"><strong>${name}</strong><span data-id="source${i}" class="dim"></span></div>
 ${blend ? select("style" + i, name + "风格", styleNames) : ""}
 <button type="button" data-id="wave${i}" class="waveform" aria-label="${name}音轨，点击定位"><canvas></canvas><i></i></button>
 <div class="tools strip">${toggle("mute" + i, "静音")}${toggle("solo" + i, "独听")}</div>
 ${range("vol" + i, "音量", 0, 100, 75)}
 ${channel ? range("pan" + i, "声像", -100, 100, 0) + `<meter min="0" max="1" aria-label="${name}电平" value="0"></meter>` : ""}
 </div>`;
}
export function wireStrips(s, mix, control) {
  function sync() {
    mix.forEach((track, i) => {
      const row = s.$('[data-row="' + i + '"]');
      row.classList.toggle("quiet", gainFor(mix, i) === 0);
      for (const key of ["mute", "solo"]) {
        const b = s.el(key + i);
        b.setAttribute("aria-pressed", track[key]);
        b.setAttribute(
          "aria-label",
          row.querySelector("strong").textContent + b.textContent,
        );
      }
      for (const [key, field] of [
        ["vol", "volume"],
        ["pan", "pan"],
      ]) {
        const input = s.el(key + i);
        if (!input) continue;
        input.value = track[field];
        paintRange(input);
        input.setAttribute(
          "aria-label",
          row.querySelector("strong").textContent +
            input.parentElement.firstElementChild.textContent,
        );
      }
    });
    control.mix();
  }
  mix.forEach((_, i) => {
    for (const key of ["mute", "solo"])
      s.click(key + i, () => {
        mix[i][key] = !mix[i][key];
        sync();
      });
    for (const [key, field] of [
      ["vol", "volume"],
      ["pan", "pan"],
    ])
      if (s.el(key + i))
        s.on(key + i, "input", (e, input) => {
          mix[i][field] = +input.value;
          sync();
        });
    s.click("wave" + i, (e, b) => {
      const rect = b.getBoundingClientRect();
      control.seekTo(e.detail ? (e.clientX - rect.left) / rect.width : 0);
    });
  });
  sync();
  return sync;
}
export function renderRows(s, buffers) {
  buffers.forEach((buf, i) =>
    peaks(s.el("wave" + i).querySelector("canvas"), buf, trackColors[i], 42),
  );
}
export function cursor(s, at) {
  const x = ((at / 16) * 100).toFixed(2) + "%";
  s.root.style.setProperty("--position", x);
}
function arrange(s, item) {
  const mixer = item.type === "mixer",
    blend = item.type === "blend",
    main = item.type === "arrange",
    stems = item.type === "stems";
  const mix = makeMix(),
    choices = [0, 0, 0, 0, 0],
    instruments = inGroup(2);
  let chosen = 0,
    wet = null;
  if (blend) choices.splice(0, 5, 1, 9, 6, 5, 8);
  s.html(`<div class="pane musicDeck">
 ${blend ? "" : `<div class="styleOptions">${styles.map((style, i) => toggle("pick" + i, style.name, i === chosen)).join("")}</div>`}
 ${main ? toolbar(check("lock", "锁定速度"), select("only", "切换范围", ["全部声部", ...trackNames])) : ""}
 <p data-id="tip"></p>
 ${main ? theme() : ""}
 ${stems ? `<div class="layerGuide">${toolbar(...stages.map(([, name], i) => toggle("layer" + i, i + 1 + " · " + name, i === 4)))}<p data-id="cue" aria-live="polite"></p></div>` : ""}
 ${transportUI(styles[0].bpm)}
 ${mixer ? toolbar(btn("remember", "记住当前混音"), toggle("recall", "试听记忆版"), '<small data-id="snapshot">可在播放中来回比较</small>') : ""}
 <div class="stems ${mixer ? "mixer" : ""} ${blend ? "blend" : ""}">${trackNames.map((name, i) => trackRow(i, name, { channel: mixer, blend })).join("")}</div>
 ${toolbar(btn("resetMix", icon("reset") + "恢复混音"), mixer ? range("room", "空间混响", 0, 60, 14, 1, "%") : check("leadOnly", "只听主旋律"))}
 </div>
 ${blend ? `<h3>编曲描述</h3><p data-id="brief"></p>${toolbar(btn("copy", "复制编曲描述"), btn("send", "带到提示词生成器"))}` : ""}
 ${exportUI()}
 ${stems || mixer ? toolbar(select("trackSelect", "独立音轨", trackNames), btn("singleTrack", icon("download") + "导出单轨 WAV"), "<small>不受静音、独听、音量、声像和空间混响影响</small>") : ""}
 ${note("《纸飞机》是为实验编写的四小节主题。WAV 保留实际音色，MIDI 保留音符、速度、声部音量与声像，听感取决于导入软件的音源。")}
 <details><summary>乐器与素材来源</summary><p>五条轨道由本地单音采样变调、编排并分别渲染。节奏轨可混用底鼓、军鼓和踩镲。点击下方乐器查看原始采样、作者和许可。</p><div class="tools" data-id="credits"></div></details>`);
  const score = () => arrangement({ choices });
  function describe() {
    const parts = score();
    if (main) {
      const chords = [1, 3, 6, 9].includes(choices[1]) ? rich : plain;
      chords.forEach((name, i) => {
        const button = s.el("theme" + i);
        button.querySelector("span").textContent = name;
        button.setAttribute("aria-label", `第 ${i + 1} 小节，${name} 和弦`);
      });
    }
    const caption = blend
      ? choices
          .map(
            (id, i) =>
              trackNames[i] +
              "用" +
              styles[id].name +
              "的" +
              (parts[i].drums ? "鼓组" : instruments[parts[i].instrument].name),
          )
          .join("，") + "。"
      : styles[chosen].tip;
    s.el("tip").innerHTML = blend
      ? "每一行可独立选择曲风，所有声部共用同一拍速。"
      : esc(caption) +
        (styles[chosen].genre != null
          ? " " + studyLink("5-" + styles[chosen].genre)
          : "");
    if (blend)
      s.el("brief").textContent =
        `4/4 拍，${s.num("tempo")} BPM，四小节主题。${caption}保持旋律的节奏与轮廓，用配器制造对比。`;
    parts.forEach((p, i) => {
      const info = s.el("source" + i);
      info.textContent =
        (main && s.num("only") ? styles[p.style].name + " · " : "") +
        (p.drums ? "鼓组" : instruments[p.instrument].name);
      if (blend) s.el("style" + i).value = p.style;
    });
    s.el("credits").innerHTML = [
      ...new Set(parts.flatMap((p) => p.events.map((e) => e.id))),
    ]
      .map((id) => studyLink("2-" + id))
      .join("");
  }
  function fx(ctx, dest) {
    const input = ctx.createGain(),
      verb = ctx.createConvolver(),
      send = ctx.createGain();
    verb.buffer = roomIR(ctx, 1.7);
    send.gain.value = s.num("room") / 100;
    input.connect(dest);
    input.connect(verb).connect(send).connect(dest);
    if (ctx instanceof AudioContext) wet = send.gain;
    return input;
  }
  const meterData = new Float32Array(256);
  const meters = s.all("meter");
  const control = transport(s, {
    getScore: score,
    getMix: () => mix,
    monitor: mixer,
    fx: mixer ? fx : null,
    name: "paper-plane",
    ready: (buffers) => renderRows(s, buffers),
    paint: (at, channels) => {
      cursor(s, at);
      meters.forEach((meter, i) => {
        if (!channels[i]) {
          meter.value = 0;
          return;
        }
        channels[i].meter.getFloatTimeDomainData(meterData);
        meter.value = Math.min(1, Math.max(...meterData.map(Math.abs)) * 3);
      });
    },
  });
  const sync = wireStrips(s, mix, control);
  if (main)
    motif.forEach((_, i) => s.click("theme" + i, () => control.seekTo(i / 4)));
  if (stems) {
    function guide() {
      const stage = stages.findIndex((_, i) =>
        stages.every(([track], k) => gainFor(mix, track) > 0 === k <= i),
      );
      stages.forEach((_, i) =>
        s.el("layer" + i).setAttribute("aria-pressed", i === stage),
      );
      s.el("cue").textContent =
        stage >= 0
          ? stages[stage][2]
          : "自由拆解中。选择任意一步可恢复对应的编曲层次。";
    }
    stages.forEach((_, i) =>
      s.click("layer" + i, () => {
        stages.forEach(([r], k) => {
          mix[r].mute = k > i;
          mix[r].solo = false;
          if (!mix[r].volume) mix[r].volume = makeMix()[r].volume;
        });
        s.el("leadOnly").checked = false;
        sync();
        guide();
      }),
    );
    s.on(s.root, "click", guide);
    s.on(s.root, "input", guide);
    guide();
  }
  observe(s, s.$(".stems"), () => {
    if (control.buffers) renderRows(s, control.buffers);
  });
  function change() {
    describe();
    control.rebuild();
  }
  if (mixer) {
    s.on("room", "input", () => {
      if (wet)
        wet.setTargetAtTime(s.num("room") / 100, wet.context.currentTime, 0.02);
    });
    let reference, edited;
    const snapshot = () => ({ mix: structuredClone(mix), room: s.num("room") });
    function load(snapshot) {
      mix.splice(0, mix.length, ...structuredClone(snapshot.mix));
      s.el("room").value = snapshot.room;
      s.el("room").dispatchEvent(new Event("input", { bubbles: true }));
      sync();
    }
    function updateMode() {
      s.el("recall").disabled = !reference;
      s.el("recall").setAttribute("aria-pressed", !!edited);
      s.el("recall").textContent = edited ? "返回调整版" : "试听记忆版";
      s.el("snapshot").textContent = edited
        ? "正在试听记忆版"
        : reference
          ? "混音已记住，试着移动推子再比较。"
          : "可在播放中来回比较";
      s.el("remember").disabled = !!edited;
      s.el("resetMix").disabled = !!edited;
      s.el("room").disabled = !!edited;
      s.all(".stems .strip button,.stems input").forEach(
        (b) => (b.disabled = !!edited),
      );
    }
    s.click("remember", () => {
      reference = snapshot();
      updateMode();
    });
    s.click("recall", () => {
      if (edited) {
        load(edited);
        edited = null;
      } else {
        edited = snapshot();
        load(reference);
      }
      updateMode();
    });
    updateMode();
  }
  if (blend) {
    s.click("copy", (e, b) => copy(s.el("brief").textContent, b));
    s.click("send", () =>
      carry("15-0", { kind: "blend", choices, bpm: s.num("tempo") }),
    );
    choices.forEach((_, i) =>
      s.on("style" + i, "change", () => {
        choices[i] = s.num("style" + i);
        change();
      }),
    );
    s.on("tempo", "input", describe);
  } else {
    function highlight() {
      styles.forEach((style, k) =>
        s.el("pick" + k).setAttribute("aria-pressed", k === chosen),
      );
    }
    if (main)
      s.on("only", "change", () => {
        const which = s.num("only");
        chosen = which
          ? choices[which - 1]
          : choices.every((id) => id === choices[0])
            ? choices[0]
            : -1;
        highlight();
        if (chosen < 0) {
          s.el("tip").textContent =
            "当前为混合编曲。选择一种曲风可统一全部声部。";
          score().forEach(
            (p, i) =>
              (s.el("source" + i).textContent =
                styles[p.style].name +
                " · " +
                (p.drums ? "鼓组" : instruments[p.instrument].name)),
          );
          return;
        }
        describe();
      });
    styles.forEach((style, i) =>
      s.click("pick" + i, () => {
        chosen = i;
        const which = main ? s.num("only") : 0;
        if (which) choices[which - 1] = i;
        else {
          choices.fill(i);
          if (!main || !s.el("lock").checked) {
            s.el("tempo").value = style.bpm;
            paintRange(s.el("tempo"));
          }
        }
        highlight();
        change();
      }),
    );
  }
  if (!mixer) {
    s.on("leadOnly", "change", () => {
      mix.forEach((t, i) => {
        t.solo = i === 0 && s.el("leadOnly").checked;
        if (t.solo) t.mute = false;
      });
      sync();
    });
    s.on(s.$(".stems"), "click", () => {
      s.el("leadOnly").checked =
        mix[0].solo && !mix[0].mute && !mix.slice(1).some((t) => t.solo);
    });
  }
  s.click("resetMix", () => {
    mix.splice(0, mix.length, ...makeMix());
    sync();
    if (mixer) {
      s.el("room").value = 14;
      s.el("room").dispatchEvent(new Event("input", { bubbles: true }));
    } else s.el("leadOnly").checked = false;
  });
  describe();
}
export const views = {
  arrange,
  stems: arrange,
  blend: arrange,
  mixer: arrange,
};
