import { genres } from "./genres";
import { items } from "./data";
import { stop } from "./lab";
import "./genres.css";

const fields = {
  family: "分类",
  mood: "情绪",
  speed: "实验速度 (BPM)",
  era: "年代",
  region: "地区",
  scene: "场景",
};
const selected = {};
function value(item, key) {
  if (key !== "speed") return genres[item.i][key];
  const speed = parseInt(item.type);
  return !speed
    ? "自由速度"
    : speed < 100
      ? "慢速"
      : speed < 130
        ? "中速"
        : "快速";
}

export function genreList(page, list, cards) {
  page.innerHTML = `<div class="genreHeading"><h1 class="listTitle">曲风百科 <small class="matches" role="status"></small></h1><button class="filterToggle" aria-controls="filters" aria-expanded="false">筛选</button></div>
    <div id="filters">
    <form class="genreFilters">${Object.entries(fields)
      .map(([key, label]) => {
        const values =
          key === "speed"
            ? ["慢速", "中速", "快速", "自由速度"]
            : [...new Set(list.map((item) => value(item, key)))].sort();
        return `<label>${label}<span class="select-control"><select name="${key}"><option value="">全部</option>${values.map((v) => `<option ${selected[key] === v ? "selected" : ""}>${v}</option>`).join("")}</select></span></label>`;
      })
      .join("")}<button type="reset">重置</button></form>
    </div><div id="results"></div>`;
  const form = page.querySelector("form");
  function update() {
    const found = list.filter((item) =>
      Object.entries(selected).every(([k, v]) => !v || value(item, k) === v),
    );
    const count = Object.values(selected).filter(Boolean).length;
    page.querySelector(".matches").textContent = found.length + " 种";
    toggle.textContent =
      (toggle.getAttribute("aria-expanded") === "true" ? "收起" : "筛选") +
      (count ? " · " + count : "");
    form.querySelector("button").disabled = !count;
    page.querySelector("#results").innerHTML = found.length
      ? cards(found)
      : '<p>没有符合条件的曲风。 <button type="button">清空筛选</button></p>';
    if (!found.length)
      page.querySelector("#results button").onclick = () => form.reset();
  }
  const toggle = page.querySelector(".filterToggle");
  toggle.onclick = () => {
    const expanded = toggle.getAttribute("aria-expanded") !== "true";
    toggle.setAttribute("aria-expanded", expanded);
    page.querySelector("#filters").classList.toggle("open", expanded);
    toggle.textContent = toggle.textContent.replace(
      /^(筛选|收起)/,
      expanded ? "收起" : "筛选",
    );
  };
  const speeds = form.elements.speed;
  for (const opt of speeds.options) {
    const range = { 慢速: "<100", 中速: "100–129", 快速: "≥130" }[opt.value];
    if (range) {
      opt.value = opt.text;
      opt.text += " " + range;
    }
  }
  speeds.setAttribute("aria-label", "实验速度（BPM）");
  form.onchange = () => {
    Object.assign(selected, Object.fromEntries(new FormData(form)));
    update();
  };
  form.onreset = (e) => {
    e.preventDefault();
    for (const input of form.querySelectorAll("select")) input.value = "";
    form.onchange();
  };
  update();
}

let resumeGenre;
export function genreDetail(item) {
  const d = genres[item.i],
    base = "/genres/" + item.i;
  const link = (x) => `<a href="#${x.id}">${x.name}</a>`;
  const byId = (id) => link(items.find((x) => x.id === id));
  const instruments = d.instruments
    .split(" ")
    .map((name) => link(items.find((x) => x.g === 2 && x.name === name)));
  const lab = document.querySelector("#lab");
  lab.insertAdjacentHTML(
    "beforebegin",
    `<div class="record">
    <a href="${base}.webp" target="_blank" rel="noopener"><img src="${base}.webp" alt="查看${item.name}高清氛围图（新窗口）"></a>
    <div><strong>曲风试听</strong> · ${d.mood} / ${d.scene}
    <audio controls preload="metadata" aria-label="${item.name}原创试听" src="${base}.mp3"></audio>
    <label><input type="checkbox"> 循环播放</label> <small class="keyboardHint">方向键切换曲风</small>
    <small role="status"></small>
    <p>${d.listen}</p></div></div>
    <dl class="facts">
      <dt>分类</dt><dd>${d.family} · ${d.bpm === "自由速度" ? d.bpm : d.bpm + " BPM（常见参考）"}</dd>
      <dt>常用乐器</dt><dd>${instruments.join(" ")}</dd>
      <dt>发展背景</dt><dd>${d.era} · ${d.region}。 ${d.history}</dd>
      <dt>代表音乐人</dt><dd>${d.artist}</dd>
    </dl>
    <h2>${item.type === "wave" ? "音色实验" : "节奏实验"}</h2>
    <p>下方为独立的简化演示，调整参数不会改变上方录音。</p>`,
  );
  lab.insertAdjacentHTML(
    "afterend",
    `<dl class="facts">
    <dt>相关知识</dt><dd>${byId("3-" + d.theory)} ${byId(item.type === "wave" ? "1-0" : "4-" + d.rhythm)}</dd>
    <dt>对比听听</dt><dd>${d.related
      .split(" ")
      .map((i) => byId("5-" + i))
      .join(" ")}</dd>
    </dl><small>氛围图由 OpenAI Image 生成，纯音乐示例由 Sound 生成，均用于教学演示。年代与地区仅列部分发展线索。<a class="link" href="https://musicmap.info/" target="_blank" rel="noopener">探索曲风历史 ↗</a></small>`,
  );
  const box = document.querySelector(".record"),
    audio = box.querySelector("audio");
  box.querySelector("input").onchange = (e) => (audio.loop = e.target.checked);
  audio.onplay = () => stop(true);
  const resume = resumeGenre?.id === item.id;
  if (resume) {
    audio.loop = box.querySelector("input").checked = resumeGenre.loop;
    audio.play().catch(() => {}); // 浏览器限制自动播放时仍可手动播放
  }
  resumeGenre = undefined;

  const tracks = items.filter((x) => x.g === item.g);
  const index = tracks.indexOf(item);
  document.onkeydown = (e) => {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.target.isContentEditable ||
      e.target.closest?.("input, select, textarea, [role=slider]")
    )
      return;
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    if (e.repeat) return;
    const next = tracks[(index + step + tracks.length) % tracks.length];
    if (!audio.paused) resumeGenre = { id: next.id, loop: audio.loop };
    location.hash = next.id;
  };
  audio.onerror = () =>
    (box.querySelector("[role=status]").innerHTML =
      '<button type="button">加载失败，重试</button>');
  box.querySelector("[role=status]").onclick = () => {
    box.querySelector("[role=status]").textContent = "";
    audio.load();
  };
}
