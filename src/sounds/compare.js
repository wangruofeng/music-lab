import { assets } from "../studio/credits.js";
import {addPin,pin} from "../elements/boards.js";
import { pathFor } from "../routes.js";
import { keywords, searchIndex } from "../search.js";
import { loadBuffer, routed, bufferSource } from "../studio/audio.js";
import { familyOf } from "../studio/instruments.js";
import { previewItem, previewUrl } from "../studio/card-audio.js";
import { icon, copy, paintRange, esc } from "../studio/ui.js";
import { soundFields } from "./catalog.js";
import { categories } from "./categories.js";
import { remember } from "./shelf.js";
import { waveform } from "./waveform.js";
import {
  comparePath,
  materials,
  matchedVolumes,
  presets,
  profileOf,
  questionFor,
  readPair,
} from "./explore.js";
import "./sounds.css";
import "./compare.css";

const search = searchIndex(materials, (item) =>
  item.g === 2
    ? [item.name, item.en, "乐器", familyOf(item.i)]
    : soundFields(item),
);
const groupOf = (item) =>
  item.g === 2 ? "乐器 · " + familyOf(item.i) : categories[item.category].name;
const seconds = (t) => t.toFixed(t < 1 ? 2 : 1) + " s";
function panel(item, side) {
  const profile = profileOf(item);
  return `<div class="abPanel" data-side="${side}">
    <div class="abMeta"><b>${side}</b><span>${groupOf(item)}</span>
      <button data-pick="${side}" aria-label="更换 ${side} 的素材">更换</button>
    </div>
    <h2><a href="${pathFor(item.id)}" title="查看${esc(item.name)}详情">${esc(item.name)}</a></h2>
    <small><span lang="en">${esc(item.en)}</span>${item.g===2 && assets[item.i].synthetic?" · 合成示范":""}</small>
    <div class="abTransport"><button data-play="${side}" aria-label="试听 ${side} ${esc(item.name)}" aria-pressed="false">${icon("play")}</button>
      ${waveform(item, profile, side + " " + item.name)}
      <span>${seconds(profile.duration)}</span>
    </div>
    <label>${icon("volume")}<input type="range" min="0" max="100" value="100" data-level="${side}" data-unit="%" aria-label="${side} 音量"><output>100%</output></label>
    <small class="abError" role="status" hidden></small>
  </div>`;
}

export function renderCompare(s) {
  const initial = readPair(location.search);
  let pair = [initial.a, initial.b].map(previewItem);
  let playing = null,
    picking = 0;
  s.html(`<div class="abCompare">
    <a href="${pathFor("sounds")}" class="abBack">${icon("back")} 声音图鉴</a>
    <div class="abTitle"><h1>声音对比</h1><button data-id="copy">复制链接</button></div>
    <div class="abPresets" aria-label="听辨示例">${presets
      .slice(0, 4)
      .map(
        ({ a, b }, i) =>
          `<button data-preset="${i}">${previewItem(a).name} · ${previewItem(b).name}</button>`,
      )
      .join("")}</div>
    <p data-id="invalid" role="status" hidden>链接中的素材无效或重复，已补上可试听的素材。点「更换」重新选择。</p>
    <p class="abQuestion" data-id="question" aria-live="polite"></p>
    <div class="abDecks" data-id="decks"></div>
    <div class="abControls">
      <button data-id="sequence" aria-pressed="false">${icon("play")} 依次试听</button>
      <button data-id="match" title="按整段测量值调低较响的一侧">匹配响度</button>
      <button data-id="reset">${icon("reset")} 恢复音量</button>
    </div>
    <small class="abHint" data-id="hint" role="status"></small>
    <div class="tools"><button data-id="pinPair">保存对比到灵感板</button><a class="studyLink" href="/boards">查看灵感板</a></div>
    <h2>更多对比</h2>
    <div class="abExamples">${presets
      .slice(4)
      .map(
        ({ a, b, question }, i) =>
          `<button data-preset="${i + 4}"><strong>${previewItem(a).name} · ${previewItem(b).name}</strong><span>${question}</span></button>`,
      )
      .join("")}</div>
    <dialog data-id="picker" aria-labelledby="abChoose"><div class="abTitle"><h2 id="abChoose"></h2><button data-id="cancel" aria-label="关闭">${icon("close")}</button></div>
     <input data-id="query" type="search" maxlength="100" placeholder="搜索声音、标签或乐器" aria-label="搜索对比素材">
     <div class="abPresets">${["全部", "声音", "乐器"].map((name, i) => `<button data-filter="${i}">${name}</button>`).join("")}</div>
     <div data-id="choices"></div>
    </dialog>
  </div>`);
  const decks = s.el("decks"),
    picker = s.el("picker"),
    query = s.el("query"),
    choices = s.el("choices");
  const indexOf = (el) =>
    el.closest("[data-side]").dataset.side === "A" ? 0 : 1;
  const level = (i) => decks.children[i].querySelector("[data-level]");
  const hint = "按 A、B 从头试听，Esc 停止。波形按各自时长和峰值缩放。";
  function draw(recovered = false) {
    s.pause();
    s.el("pinPair").textContent="保存对比到灵感板";
    const [a, b] = pair.map((item) => item.id);
    history.replaceState(history.state, "", comparePath(a, b));
    s.el("invalid").hidden = !recovered;
    s.el("question").textContent = questionFor(a, b);
    s.el("hint").textContent = hint;
    for (const button of s.all("[data-preset]")) {
      const p = presets[button.dataset.preset];
      button.ariaPressed = String(p.a === a && p.b === b);
    }
    decks.innerHTML = panel(pair[0], "A") + panel(pair[1], "B");
    [0, 1].forEach((i) => paintRange(level(i)));
  }

  // 每次播放创建独立会话。切换时旧的解码结果、失败和结束回调都不能接管新的一侧。
  async function play(i, offset = 0, sequence = false) {
    const run = s.begin(),
      item = pair[i],
      node = decks.children[i];
    const button = node.querySelector("[data-play]"),
      error = node.querySelector(".abError");
    const seek = node.querySelector("[data-seek]");
    const original = button.ariaLabel;
    button.innerHTML = icon("stop");
    button.ariaLabel = "停止 " + item.name;
    button.ariaPressed = "true";
    error.hidden = true;
    s.el("sequence").ariaPressed = String(sequence);
    if (sequence) s.el("sequence").innerHTML = icon("stop") + " 停止连播";
    playing = { i, sequence };
    run.dispose(() => {
      playing = null;
      button.ariaPressed = "false";
      button.ariaLabel = original;
      button.innerHTML = icon("play");
      s.el("sequence").ariaPressed = "false";
      s.el("sequence").innerHTML = icon("play") + " 依次试听";
      node.style.removeProperty("--played");
      seek.value = 0;
    });
    try {
      const { ctx, bus } = routed(run);
      const buffer = await loadBuffer(previewUrl(item));
      if (!run.valid) return;
      const from = Math.min(offset, Math.max(0, buffer.duration - 0.01));
      bus.gain.value = Number(level(i).value) / 100;
      playing.bus = bus;
      const { source, time } = bufferSource(ctx, bus, buffer, run, {
        offset: from,
      });
      if (item.slug) remember(item.id);
      run.frame(() => {
        const t = ctx.currentTime - time + from;
        seek.value = t;
        node.style.setProperty("--played", (100 * t) / buffer.duration + "%");
      });
      source.onended = () => {
        if (!run.valid) return;
        run.finish();
        if (sequence && i === 0) play(1, 0, true);
      };
    } catch {
      if (!run.valid) return;
      run.finish();
      error.hidden = false;
      error.textContent = "加载失败，点播放重试或更换素材。";
    }
  }
  function updateLevel(i) {
    const input = level(i);
    paintRange(input);
    if (playing?.i === i && playing.bus) {
      const bus = playing.bus;
      bus.gain.setTargetAtTime(
        Number(input.value) / 100,
        bus.context.currentTime,
        0.01,
      );
    }
  }
  function setLevels(values, message) {
    values.forEach((v, i) => {
      level(i).value = v;
      updateLevel(i);
    });
    s.el("hint").textContent = message;
  }
  s.click("match", () =>
    setLevels(
      matchedVolumes(...pair),
      "已按整段响度估算调低较响的一侧。短音效的听感可能有差异。",
    ),
  );
  s.click("reset", () => setLevels([100, 100], hint));
  s.click("copy", (_, b) => copy(location.href, b));
  s.click("sequence", () => (playing?.sequence ? s.pause() : play(0, 0, true)));
  s.on(decks, "input", (e) => {
    if (e.target.matches("[data-level]")) {
      updateLevel(indexOf(e.target));
      s.el("hint").textContent = hint;
    }
    if (e.target.matches("[data-seek]"))
      return play(indexOf(e.target), Number(e.target.value));
  });
  s.on(decks, "click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    const i = indexOf(button);
    if (button.dataset.pick) {
      s.pause();
      picking = i;
      s.$("#abChoose").textContent = "更换 " + button.dataset.pick + " 的素材";
      query.value = "";
      filter = 0;
      list();
      picker.showModal();
      query.focus();
    } else if (button.dataset.play) {
      if (playing?.i === i) s.pause();
      else return play(i);
    }
  });
  s.on(s.root, "click", (e) => {
    const button = e.target.closest("[data-preset]");
    if (!button) return;
    const { a, b } = presets[button.dataset.preset];
    pair = [a, b].map(previewItem);
    draw();
    if (button.closest(".abExamples"))
      s.$(".abQuestion").scrollIntoView({ block: "start" });
  });
  let filter = 0;
  function list() {
    const found = search(keywords(query.value))
      .map((r) => r.item)
      .filter(
        (item) =>
          item !== pair[1 - picking] &&
          (!filter || (filter === 2) === (item.g === 2)),
      );
    for (const b of s.all("[data-filter]"))
      b.ariaPressed = String(+b.dataset.filter === filter);
    choices.innerHTML =
      found
        .map(
          (
            item,
          ) => `<button data-choice="${item.id}" aria-pressed="${item === pair[picking]}">
     <span>${esc(item.name)} <small>${esc(item.en)}</small></span><small>${groupOf(item)}</small></button>`,
        )
        .join("") || "<p>没有其他匹配素材，试试更短的词。</p>";
    choices.scrollTop = 0;
  }
  s.click("cancel", () => picker.close());
  s.on(query, "input", list);
  s.on(picker, "keydown", (e) => {
    e.stopPropagation();
    if (e.target === query && e.key === "Enter" && !e.isComposing)
      choices.querySelector("button")?.click();
  });
  s.on(picker, "click", (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    if (button.hasAttribute("data-filter")) {
      filter = Number(button.dataset.filter);
      list();
    } else if (button.dataset.choice) {
      picker.close();
      pair[picking] = previewItem(button.dataset.choice);
      draw();
      decks.children[picking]
        .querySelector("[data-play]")
        .focus({ preventScroll: true });
    }
  });
  s.on(document, "keydown", (e) => {
    if (
      e.defaultPrevented ||
      e.repeat ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.isComposing ||
      e.target.closest(
        "dialog,input[type=search],textarea,select,[contenteditable]",
      ) ||
      !document.querySelector("#directory").hidden
    )
      return;
    const side = e.key.toUpperCase();
    if (side === "A" || side === "B") {
      e.preventDefault();
      return play(side === "A" ? 0 : 1);
    }
  });
  const saved=new URLSearchParams(location.search).get("levels")?.split(",").map(Number);
  draw(initial.recovered);
  if(!initial.recovered&&saved?.length===2&&saved.every(n=>Number.isInteger(n)&&n>=0&&n<=100))setLevels(saved,"已恢复灵感板中的 A / B 音量。");
  s.click("pinPair",(_,b)=>addPin(pin("sound-compare",{a:pair[0].id,b:pair[1].id,levels:[+level(0).value,+level(1).value]}),b));
}
