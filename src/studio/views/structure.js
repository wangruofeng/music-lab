import { carry } from "../transfer.js";
import { fromForm } from "../../song/form-draft.js";
import {
  toolbar,
  btn,
  player,
  check,
  range,
  select,
  note,
  read,
  write,
  paintRange,
  time,
} from "../ui.js";
import { phrase } from "../audio.js";
import { segments, forms, formScore } from "../forms.js";
import { trackNames, trackColors } from "../score.js";
function structure(s, { type }) {
  const edit = type === "sections",
    simple = type === "timeline";
  let order = forms[0][1].split(" "),
    section = 0,
    index = 0,
    score = [],
    bars = 0;
  if (edit) {
    const stored = read("formOrder", order);
    if (
      stored.length > 0 &&
      stored.length <= 16 &&
      stored.every((k) => typeof k === "string" && Object.hasOwn(segments, k))
    )
      order = stored;
  }
  s.html(`<div class="pane">
 ${
   simple
     ? ""
     : toolbar(
         select(
           "preset",
           "示例",
           forms.map((x) => x[0]),
         ),
         edit ? btn("load", "套用结构") : "",
       )
 }
 <p data-id="intro"></p>
 ${toolbar(btn("toSong", "带到作品编排"), edit ? btn("compareOrder", "听改动前的顺序") : "")}
 ${note("按段落顺序、长度和速度创建可编辑副本。旋律与鼓组落到十六分网格，伴奏重新生成，省略第五轨点缀。确认后才会新建整曲。")}
 ${toolbar(player(), btn("start", "从头开始"), check("cycle", "循环当前段"), range("tempo", "BPM", 50, 180, 104))}
 <div class="sectionHeading"><strong data-id="position"></strong><span data-id="duration"></span></div>
 <div class="scrollBox arrangementBox"><div data-id="sequence"></div></div>
 <p data-id="details" class="readout"></p>
 ${note("横向宽度代表小节数，折线按每小节的音符数量估计编排密度。色带表示该声部在哪一段出现。")}
 ${
   edit
     ? `<h3>编辑结构</h3><div class="tools">${select(
         "addType",
         "选择段落",
         Object.entries(segments).map(([k, v]) => [k, v[0]]),
         "verse",
       )}${btn("add", "插入到后面")}</div>
 ${toolbar(btn("prev", "左移"), btn("next", "右移"), btn("repeat", "复制段落"), btn("remove", "移除"), btn("undo", "撤销"))}
 ${note("点段落标题后用按钮移动，也可直接拖动。上限 16 段，顺序保存在当前浏览器。")}`
     : ""
 }
 </div>${edit ? "" : note("示例为压缩篇幅的原创教学段落，实际作品的长度、顺序和乐器可以不同。")}`);
  let undo = [];
  s.click("toSong", () =>
    carry("11-7", { type: "form", song: fromForm(order, s.num("tempo")) }),
  );
  if (edit)
    s.click("compareOrder", () => {
      if (s.el("compareOrder").ariaPressed === "true") return s.pause();
      const before = undo.at(-1);
      if (!before) return;
      const parts = formScore(before.order);
      return phrase(
        s,
        parts.flatMap((p) =>
          p.events.map((e) => ({ ...e, at: e.at + p.first * 4 })),
        ),
        {
          key: "compareOrder",
          bpm: before.tempo,
          beats: parts.reduce((n, p) => n + p.bars * 4, 0),
        },
      );
    });
  function draw() {
    s.pause();
    score = formScore(order);
    bars = score.reduce((n, row) => n + row.bars, 0);
    const html = score
      .map(
        (d, i) =>
          `<button type="button" draggable="${edit}" data-index="${i}" aria-pressed="${i === section}" style="flex:${d.bars}"><strong>${d.label}</strong><small>${d.bars} 小节</small></button>`,
      )
      .join("");
    const points = score.map((d) => [
      ((d.first + d.bars / 2) / bars) * 880,
      85 - d.density * 0.75,
    ]);
    s.el("sequence").style.minWidth = Math.max(510, bars * 42) + "px";
    s.el("sequence").innerHTML = `<div class="partsLine">${html}</div>
   <svg viewBox="0 0 880 96" aria-label="编排密度"><path d="M0 94 L${points.map(([x, y]) => x + " " + y).join(" L")} L880 94Z" fill="#dcece4"/>
   <polyline fill="none" stroke="#23715d" stroke-width="2" points="${points.map((p) => p.join(",")).join(" ")}"/>${points.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="#23715d"/>`).join("")}</svg>
   ${trackNames.map((name, r) => `<div class="partsLine" style="--track:${trackColors[r]}">${score.map((d) => `<div style="flex:${d.bars}" class="${d.tracks.includes(r) ? "withPart" : ""}">${d.tracks.includes(r) ? name : ""}</div>`).join("")}</div>`).join("")}<i class="linePlay"></i>`;
    s.el("intro").textContent = edit
      ? "排列自己的段落。每个段落来自一个独立编写的主题片段。"
      : forms[index][2];
    if (edit) {
      write("formOrder", order);
      s.el("compareOrder").disabled = s.el("undo").disabled = !undo.length;
    }
    choose(Math.min(section, order.length - 1));
  }
  function choose(i) {
    section = i;
    const d = score[i];
    s.all("[data-index]").forEach((el, j) =>
      el.setAttribute("aria-pressed", j === i),
    );
    s.el("details").textContent = d.label + " · " + d.tip;
    update(d.first);
    if (edit) {
      s.el("prev").disabled = i === 0;
      s.el("next").disabled = i === score.length - 1;
      s.el("repeat").disabled = s.el("add").disabled = order.length >= 16;
      s.el("remove").disabled = order.length <= 1;
    }
  }
  function update(at) {
    const seconds = 240 / s.num("tempo");
    const line = s.$(".linePlay");
    line.style.left = (at / bars) * 100 + "%";
    s.el("position").textContent =
      score[section].label +
      " · 第 " +
      (Math.floor(at) + 1) +
      " / " +
      bars +
      " 小节";
    s.el("duration").textContent =
      time(at * seconds) + " / " + time(bars * seconds);
    const wrap = s.$(".arrangementBox");
    const x = line.offsetLeft;
    if (x < wrap.scrollLeft || x > wrap.scrollLeft + wrap.clientWidth - 12)
      wrap.scrollLeft = Math.max(0, x - 12);
  }
  function listen() {
    const from = score[section].first,
      cycle = s.el("cycle").checked;
    const batch = cycle ? [score[section]] : score.slice(section);
    return phrase(
      s,
      batch.flatMap((d) =>
        d.events.map((e) => ({ ...e, at: e.at + (d.first - from) * 4 })),
      ),
      {
        beats: (cycle ? batch[0].bars : bars - from) * 4,
        bpm: s.num("tempo"),
        key: "listen",
        repeat: cycle,
        onBeat: (t) => {
          const at = from + t / 4;
          const now = score.findIndex(
            (d) => at >= d.first && at < d.first + d.bars,
          );
          if (now >= 0 && now !== section) choose(now);
          update(at);
        },
        onEnd: () => choose(0),
      },
    );
  }
  function jump(i) {
    const active = s.active();
    s.pause();
    choose(i);
    if (active) return listen();
  }
  s.on("sequence", "click", (e) => {
    const b = e.target.closest("button");
    if (b) return jump(+b.dataset.index);
  });
  s.click("listen", () => (s.active() ? s.pause() : listen()));
  s.click("start", () => jump(0));
  s.on("tempo", "input", () => {
    s.pause();
    choose(section);
  });
  s.on("cycle", "change", () => jump(section));
  function remember() {
    if (edit) {
      undo.push({ order: [...order], section, tempo: s.num("tempo") });
      if (undo.length > 20) undo.shift();
    }
  }
  function preset() {
    remember();
    index = s.num("preset");
    order = forms[index][1].split(" ");
    section = 0;
    s.el("tempo").value = forms[index][3];
    paintRange(s.el("tempo"));
    draw();
  }
  if (edit) {
    s.click("load", preset);
    function move(from, to) {
      if (to < 0 || to >= order.length || from === to) return;
      remember();
      const [k] = order.splice(from, 1);
      order.splice(to, 0, k);
      section = to;
      draw();
    }
    s.click("prev", () => move(section, section - 1));
    s.click("next", () => move(section, section + 1));
    s.click("remove", () => {
      remember();
      order.splice(section, 1);
      draw();
    });
    s.click("undo", () => {
      if (!undo.length) return;
      const old = undo.pop();
      ({ order, section } = old);
      s.el("tempo").value = old.tempo;
      paintRange(s.el("tempo"));
      draw();
    });
    for (const k of ["repeat", "add"])
      s.click(k, () => {
        remember();
        order.splice(
          section + 1,
          0,
          k === "repeat" ? order[section] : s.val("addType"),
        );
        section++;
        draw();
      });
    let drag = -1;
    s.on("sequence", "dragstart", (e) => {
      const b = e.target.closest("button");
      if (b) {
        drag = +b.dataset.index;
        e.dataTransfer.setData("text/plain", b.textContent);
      }
    });
    s.on("sequence", "dragover", (e) => {
      if (drag !== -1) e.preventDefault();
    });
    s.on("sequence", "drop", (e) => {
      if (drag === -1) return;
      e.preventDefault();
      const b = e.target.closest("button");
      if (b) move(drag, +b.dataset.index);
      drag = -1;
    });
    s.on("sequence", "dragend", () => (drag = -1));
  } else if (!simple) s.on("preset", "change", preset);
  draw();
}
export const views = {
  timeline: structure,
  forms: structure,
  sections: structure,
};
