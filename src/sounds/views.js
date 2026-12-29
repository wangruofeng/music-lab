import waves from "./waves.json" with { type: "json" };
import { pathFor } from "../routes.js";
import { keywords, searchSounds } from "../search.js";
import { selectControl, escapeHtml as esc } from "../select-control.js";
import { previewButton } from "../studio/card-audio.js";
import { icon, time, pick } from "../studio/ui.js";
import { categories } from "./categories.js";
import { sounds, sources, soundIcon } from "./catalog.js";
import { favorites, listened, toggleFavorite } from "./shelf.js";
import "./sounds.css";

function favorite(s) {
  return `<button data-save="${s.id}" aria-label="收藏${s.name}" title="收藏${s.name}" aria-pressed="${favorites.has(s.id)}">${icon("bookmark")}</button>`;
}
function waveform(s) {
  const bars = waves[s.slug].wave
    .map((v, i) => {
      const h = Math.max(4, v);
      return `M${i * 3 + 1} ${50 - h / 2}v${h}`;
    })
    .join("");
  const svg = `<svg viewBox="0 0 384 100" preserveAspectRatio="none" aria-hidden="true"><path d="${bars}" stroke="currentColor" stroke-width="2" /></svg>`;
  return `<div class="soundWave">${svg}${svg}<input data-seek type="range" aria-label="${s.name}播放位置（秒）" value="0" min="0" max="${waves[s.slug].duration}" step="0.01"></div>`;
}
function row(s, detail = false) {
  const { name, color } = categories[s.category];
  const title = `<strong>${s.name}</strong><small lang="en">${s.en}</small>`;
  return `<div class="soundRow" data-sound="${s.id}" style="--tone:${color}">
    ${previewButton(s)}
    ${detail ? "" : `<a class="soundName" title="查看${s.name}的听辨提示与用法" href="${pathFor(s.id)}">${title}</a>`}
    ${waveform(s)}
    <span class="soundTime">${time(Math.round(waves[s.slug].duration))}</span>
    ${detail ? "" : `<div class="soundType">${soundIcon(s.category)}${name}</div><div class="soundTags">${s.mood} · ${s.form}<small>${s.use}</small></div>`}
    <div class="soundActions"><button data-loop aria-label="循环${s.name}" title="循环试听" aria-pressed="false">${icon("repeat")}</button>${favorite(s)}</div>
  </div>`;
}
const sortTabs = [
  ["all", "全部声音"],
  ["saved", "我的收藏"],
  ["recent", "最近试听"],
];
const filters = { mood: "情绪", form: "形态", use: "用途" };
const lengths = [
  ["", "全部时长"],
  ["short", "5 秒以内"],
  ["medium", "5～10 秒"],
  ["long", "10 秒以上"],
];
function query() {
  const params = new URLSearchParams(location.search);
  const choices = (key, values) =>
    values.find((v) => v === params.get(key)) || "";
  return {
    tab:
      choices(
        "tab",
        sortTabs.map(([key]) => key),
      ) || "all",
    q: (params.get("q") || "").slice(0, 100),
    category: choices("category", Object.keys(categories)),
    length: choices(
      "length",
      lengths.map(([v]) => v),
    ),
    ...Object.fromEntries(
      Object.keys(filters).map((k) => [
        k,
        choices(
          k,
          sounds.map((s) => s[k]),
        ),
      ]),
    ),
  };
}
function matching(state) {
  const order =
    state.tab === "saved"
      ? [...favorites].reverse()
      : state.tab === "recent"
        ? listened
        : null;
  const results = searchSounds(keywords(state.q))
    .map((r) => r.item)
    .filter((s) => {
      if (order && !order.includes(s.id)) return false;
      if (state.category && s.category !== state.category) return false;
      if (Object.keys(filters).some((k) => state[k] && s[k] !== state[k]))
        return false;
      const length =
        waves[s.slug].duration <= 5
          ? "short"
          : waves[s.slug].duration <= 10
            ? "medium"
            : "long";
      return !state.length || state.length === length;
    });
  if (order && !state.q)
    results.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return results;
}
function browse(page, stop) {
  let state = query();
  const select = (key, choices, label) =>
    selectControl(choices, { value: state[key], name: key, label });
  page.innerHTML = `<div class="soundLibrary">
   <div class="soundHeading"><h1>声音图鉴</h1><button data-random><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3"/></svg>随机试听</button></div>
   <div class="soundTabs">${sortTabs.map(([key, title]) => `<button data-tab="${key}">${title}</button>`).join("")}</div>
   <div class="soundCategories">${Object.entries(categories)
     .map(
       ([key, c]) =>
         `<button data-category="${key}" style="--tone:${c.color}">${soundIcon(key)}${c.name}</button>`,
     )
     .join("")}</div>
   <div class="soundFilters">
    <label>${icon("search")}<input aria-label="搜索声音" type="search" maxlength="100" placeholder="搜索声音、场景、质感…" value="${esc(state.q)}"></label>
    ${Object.entries(filters)
      .map(([k, label]) =>
        select(
          k,
          [
            ["", "全部" + label],
            ...[...new Set(sounds.map((s) => s[k]))].map((v) => [v, v]),
          ],
          label,
        ),
      )
      .join("")}
    ${select("length", lengths, "时长")}
   </div>
   <div class="soundSummary"><span role="status"></span><small>点名称看用法，点波形试听</small><button data-clear>清除筛选</button></div>
   <div class="soundResults"></div></div>`;
  const list = page.querySelector(".soundResults");
  const input = page.querySelector("input");
  const random = page.querySelector("[data-random]");
  function draw() {
    stop();
    const rows = matching(state);
    const params = new URLSearchParams();
    for (const [k, v] of Object.entries(state))
      if (v && !(k === "tab" && v === "all")) params.set(k, v);
    history.replaceState(
      history.state,
      "",
      pathFor("sounds") + (params.size ? "?" + params : ""),
    );
    for (const b of page.querySelectorAll("[data-tab]"))
      b.ariaPressed = String(state.tab === b.dataset.tab);
    for (const b of page.querySelectorAll("[data-category]"))
      b.ariaPressed = String(state.category === b.dataset.category);
    const filtered = Object.entries(state).some(([k, v]) => k !== "tab" && v);
    page.querySelector("[data-clear]").hidden = !filtered;
    page.querySelector("[role=status]").textContent = rows.length + " 条声音";
    random.disabled = !rows.length;
    list.innerHTML = rows.length
      ? rows.map((s) => row(s)).join("")
      : `<p>${filtered ? "没找到匹配的声音，试试减少筛选条件。" : state.tab === "saved" ? "还没有收藏，点声音右侧的书签即可收藏。" : "试听后，最近听过的声音会出现在这里。"}</p><button data-all>浏览全部声音</button>`;
  }
  function reset(tab) {
    state = { tab, q: "", category: "" };
    input.value = "";
    for (const el of page.querySelectorAll("select")) el.value = "";
    draw();
  }
  input.oninput = (e) => {
    if (!e.isComposing && input.value !== state.q) {
      state.q = input.value;
      draw();
    }
  };
  input.oncompositionend = () => {
    state.q = input.value;
    draw();
  };
  page.querySelector(".soundFilters").onchange = ({ target }) => {
    if (target.name) {
      state[target.name] = target.value;
      draw();
    }
  };
  page.querySelector(".soundLibrary").onclick = (e) => {
    const button = e.target.closest("button");
    if (!button) return;
    const { tab, category, save } = button.dataset;
    if (tab) reset(tab);
    if (category) {
      state.category = state.category === category ? "" : category;
      draw();
    }
    if (button.hasAttribute("data-clear")) reset(state.tab);
    if (button.hasAttribute("data-all")) reset("all");
    if (save && state.tab === "saved" && !favorites.has(save)) draw();
    if (button === random) {
      const buttons = [...list.querySelectorAll("[data-preview]")];
      const next =
        pick(buttons.filter((b) => b.ariaPressed !== "true")) || buttons[0];
      stop();
      next.click();
      next.scrollIntoView({ block: "nearest" });
    }
  };
  draw();
}
function detail(page, s) {
  const i = sounds.indexOf(s),
    prev = sounds.at(i - 1),
    next = sounds[(i + 1) % sounds.length];
  const category = categories[s.category].name;
  page.innerHTML = `<div class="soundDetail">
   <div class="soundCrumbs"><a href="/sounds">声音图鉴</a> / <a href="/sounds?category=${s.category}">${category}</a></div>
   <h1>${s.name}</h1><small lang="en">${s.en}</small>
   ${row(s, true)}
   <div class="soundDescriptors">${[s.mood, s.form, s.use, ...s.tags].map((t) => `<a href="/sounds?q=${encodeURIComponent(t)}">${t}</a>`).join("")}</div>
   <h2>听什么</h2><p>${s.listen}</p>
   <h2>试着这样用</h2><ul>${s.ideas.map((v) => `<li>${v}</li>`).join("")}</ul>
   <details><summary>素材来源</summary><p>${sources[s.source]}</p></details>
   <footer><a rel="prev" href="${pathFor(prev.id)}">${icon("back")} ${prev.name}</a><a rel="next" href="${pathFor(next.id)}">${next.name} ${icon("next")}</a></footer>
  </div>`;
}
export function renderSounds(page, sound, stop) {
  let lastPreview;
  page.addEventListener(
    "click",
    (e) => {
      const preview = e.target.closest("[data-preview]");
      if (preview) lastPreview = preview;
      const b = e.target.closest("[data-save]");
      if (!b) return;
      toggleFavorite(b.dataset.save);
      b.ariaPressed = String(favorites.has(b.dataset.save));
    },
    true,
  );
  if (sound) detail(page, sound);
  else browse(page, stop);
  function shortcut(e) {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.repeat ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.shiftKey ||
      e.target.closest("input,select,textarea,dialog,summary") ||
      !document.querySelector("#directory").hidden
    )
      return;
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    e.preventDefault();
    if (sound)
      return page.querySelector(step < 0 ? "[rel=prev]" : "[rel=next]").click();
    const buttons = [...page.querySelectorAll("[data-preview]")];
    if (!buttons.length) return;
    const i = buttons.indexOf(
      page.querySelector('[data-preview][aria-pressed="true"]') ?? lastPreview,
    );
    const b =
      buttons[
        i < 0
          ? step > 0
            ? 0
            : buttons.length - 1
          : (i + step + buttons.length) % buttons.length
      ];
    b.click();
    b.focus({ preventScroll: true });
    b.scrollIntoView({ block: "nearest" });
  }
  document.addEventListener("keydown", shortcut);
  return () => document.removeEventListener("keydown", shortcut);
}
