import { batches, quickButton, quickPin } from "../studio/browse.js";
import { addPin, pin } from "../elements/boards.js";
import { topics, topicBySlug } from "./topics.js";
import { makeClip } from "./clips.js";
import { carry } from "../studio/transfer.js";
import { bindMaterial, materialActions } from "./actions.js";
import notes from "./notes.json" with { type: "json" };
import { collections } from "./collections.js";
import { waveform, waveformBars } from "./waveform.js";
import { comparePath, suggestions, alternative } from "./explore.js";
import waves from "./waves.json" with { type: "json" };
import { pathFor } from "../routes.js";
import { keywords, searchSounds } from "../search.js";
import { selectControl, escapeHtml as esc } from "../select-control.js";
import { previewButton } from "../studio/card-audio.js";
import { icon, time, saveFile } from "../studio/ui.js";
import { categories } from "./categories.js";
import { sounds, sources, soundIcon, canUse, soundById } from "./catalog.js";
import { favorites, listened, toggleFavorite } from "./shelf.js";
import { selectSounds } from "./video-selection.js";
import "./sounds.css";

function favorite(s) {
  return `<button data-save="${s.id}" aria-label="收藏${s.name}" title="收藏${s.name}" aria-pressed="${favorites.has(s.id)}">${icon("bookmark")}</button>`;
}
function row(s, detail = false, defer = false) {
  const { name, color } = categories[s.category];
  const title = `<strong>${s.name}</strong><small lang="en">${s.en}</small><small class="soundKind">${s.kind} · ${sources[s.source].usage}</small>`;
  const length = waves[s.slug].duration;
  return `<div class="soundRow" data-sound="${s.id}" style="--tone:${color}">
    ${previewButton(s)}
    ${detail ? "" : `<a class="soundName" title="查看${s.name}的听辨提示与用法" href="${pathFor(s.id)}">${title}</a>`}
    ${waveform(s, waves[s.slug], s.name, defer)}
    <span class="soundTime">${length < 1 ? length.toFixed(2) + "s" : time(Math.round(length))}</span>
    ${detail ? "" : `<div class="soundType">${soundIcon(s.category)}${name}</div><div class="soundTags">${s.mood} · ${s.form}<small>${s.use}</small></div>`}
    <div class="soundActions"><button data-loop aria-label="循环${s.name}" title="循环试听" aria-pressed="false">${icon("repeat")}</button>${favorite(s)}${detail ? "" : quickButton(s)}</div>
  </div>`;
}
const sortTabs = [
  ["all", "全部声音"],
  ["saved", "我的收藏"],
  ["recent", "最近试听"],
];
const filters = {
  mood: "情绪",
  form: "形态",
  use: "用途",
  kind: "制作方式",
  texture: "质感",
  space: "空间",
};
const access = [
  ["", "全部使用范围"],
  ["create", "可创作"],
  ["by", "需署名 CC BY"],
  ["original", "可下载原件"],
  ["reference", "仅供试听"],
];
const eligible = {
  create: (s) => canUse(s, "edit"),
  by: (s) => s.source === "by",
  original: (s) => canUse(s, "original"),
  reference: (s) => !canUse(s, "edit"),
};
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
    topic: choices(
      "topic",
      topics.map((t) => t.slug),
    ),
    access: choices(
      "access",
      access.map(([v]) => v),
    ),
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
  const topic = topicBySlug.get(state.topic);
  const results = searchSounds(keywords(state.q))
    .map((r) => r.item)
    .filter((s) => {
      if (order && !order.includes(s.id)) return false;
      if (topic && !topic.ids.includes(s.id)) return false;
      if (state.access && !eligible[state.access](s)) return false;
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
  if (topic && !order && !state.q)
    results.sort((a, b) => topic.ids.indexOf(a.id) - topic.ids.indexOf(b.id));
  if (order && !state.q)
    results.sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
  return results;
}
function topicGuide(topic) {
  if (!topic) return "";
  const [a, b] = topic.ids;
  return `<p>${topic.task}</p><div class="topicActions">
    <a class="studyLink" href="${comparePath(a, b)}">对照试听</a>
    ${topic.effect ? "<button data-demo>试试酒杯混响</button>" : `<a class="studyLink" href="${pathFor(topic.next[0])}">${topic.next[1]}</a>`}
  </div>`;
}

function browse(page, stop) {
  let state = query();
  // 只在波形接近可视区时生成 SVG。搜索与筛选仍覆盖完整目录。
  const observer =
    typeof IntersectionObserver !== "undefined"
      ? new IntersectionObserver(
          (entries) => {
            for (const { target, isIntersecting } of entries)
              if (isIntersecting && target.dataset.bars && target.isConnected) {
                target.insertAdjacentHTML(
                  "afterbegin",
                  waveformBars(waves[target.dataset.bars]),
                );
                delete target.dataset.bars;
                observer.unobserve(target);
              }
          },
          { rootMargin: "500px 0px" },
        )
      : null;
  const select = (key, choices, label) =>
    selectControl(choices, { value: state[key], name: key, label });
  const filter = (k) =>
    select(
      k,
      [
        ["", "全部" + filters[k]],
        ...[...new Set(sounds.map((s) => s[k]))].map((v) => [v, v]),
      ],
      filters[k],
    );
  page.innerHTML = `<div class="soundLibrary">
   <div class="soundHeading"><h1>声音图鉴</h1><a class="studyLink compareLink" href="${pathFor("collections")}">灵感案例</a><a class="studyLink" href="${pathFor("sound-compare")}">声音对比</a><button data-export hidden title="仅导出当前列表中可创作的声音">${icon("download")}导出演示视频</button><button data-random><svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3q2 0 4-3m4-6q2-3 4-3h3m-3-3 3 3-3 3"/></svg>随机试听</button></div>
   <div class="soundTabs">${sortTabs.map(([key, title]) => `<button data-tab="${key}">${title}</button>`).join("")}<button data-topics aria-controls="sound-topics" aria-expanded="false">${icon("grid")} 灵感专题</button></div>
   <div class="topicShelf" id="sound-topics" hidden>
    <div class="topicChoices">${topics.map((t) => `<button data-topic="${t.slug}">${t.name}</button>`).join("")}</div>
    <div class="topicGuide"></div>
   </div>
   <div class="soundControls"><div class="soundCategories">${Object.entries(categories)
     .map(
       ([key, c]) =>
         `<button data-category="${key}" style="--tone:${c.color}">${soundIcon(key)}${c.name}</button>`,
     )
     .join("")}</div>
   <div class="soundFilters">
    <label>${icon("search")}<input aria-label="搜索声音" type="search" maxlength="100" placeholder="搜索声音、场景、质感…" value="${esc(state.q)}"></label>
    ${select("access", access, "使用范围")}${filter("use")}<button data-filters aria-expanded="false">筛选</button>${filter("kind")}${filter("mood")}
    <details class="soundMore"${state.form || state.texture || state.space || state.length ? " open" : ""}>
      <summary>更多筛选<span></span></summary>
      <div>${filter("texture")}${filter("space")}${filter("form")}${select("length", lengths, "时长")}</div>
    </details>
   </div>
   </div><div class="soundSummary"><span role="status"></span><button data-chain aria-pressed="false">连续试听</button><small>点名称看用法，点波形试听</small><button data-clear>清除筛选</button></div>
   <div class="pinStatus" role="status"></div><div class="soundResults"></div></div>`;
  const list = page.querySelector(".soundResults");
  const batch = batches(
    list,
    (item, i) => row(item, false, !!observer && i >= 12),
    () => {
      if (observer)
        list
          .querySelectorAll("[data-bars]")
          .forEach((node) => observer.observe(node));
    },
  );
  const chain = page.querySelector("[data-chain]");
  const filtersButton = page.querySelector("[data-filters]");
  function showFilters(open) {
    filtersButton.ariaExpanded = String(open);
    page.querySelector(".soundLibrary").classList.toggle("filtersOpen", open);
    history.replaceState({ ...history.state, filtersOpen: open }, "");
  }
  showFilters(!!history.state?.filtersOpen);
  list.addEventListener("preview-ended", (e) => {
    if (chain.ariaPressed !== "true") return;
    const index = [...list.children].indexOf(e.target.closest(".soundRow"));
    const next = batch.at(index + 1);
    if (next) {
      next.click();
      next.scrollIntoView({ block: "nearest" });
    }
  });
  const input = page.querySelector("input");
  const random = page.querySelector("[data-random]");
  const topicToggle = page.querySelector("[data-topics]");
  let expanded = !!state.topic;
  function drawTopic() {
    const topic = topicBySlug.get(state.topic);
    topicToggle.ariaExpanded = String(expanded);
    topicToggle.ariaPressed = String(!!topic);
    const shelf = page.querySelector(".topicShelf");
    shelf.hidden = !expanded;
    shelf.querySelector(".topicGuide").innerHTML = topicGuide(topic);
    shelf
      .querySelectorAll("[data-topic]")
      .forEach(
        (b) => (b.ariaPressed = String(b.dataset.topic === state.topic)),
      );
    topicToggle.innerHTML = icon("grid") + " " + (topic?.name ?? "灵感专题");
  }
  const video = page.querySelector("[data-export]");
  const exportable = (rows) => rows.filter((s) => canUse(s, "export"));
  let exporting = false;
  video.onclick = () => {
    stop();
    selectSounds(page, exportable(matching(state)), exportVideo);
  };
  async function exportVideo(rows, cover) {
    const label = video.innerHTML;
    exporting = video.disabled = true;
    video.textContent = "准备导出…";
    try {
      const { renderVideo } = await import("./video.js");
      const file = await renderVideo(rows, cover, (percent) => {
        video.textContent = "导出中 " + percent + "%";
      });
      saveFile("Music-Lab-" + rows.length + ".mp4", file, "video/mp4");
    } catch (error) {
      console.error(error);
      alert("视频导出失败，请使用支持 H.264 和 AAC 编码的新版 Chrome 重试。");
    } finally {
      exporting = false;
      video.innerHTML = label;
      video.disabled = !exportable(matching(state)).length;
    }
  }
  function draw() {
    stop();
    const rows = matching(state);
    drawTopic();
    const params = new URLSearchParams();
    if (new URLSearchParams(location.search).get("goal") === "5")
      params.set("goal", "5");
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
    video.hidden = state.tab !== "saved";
    video.disabled = exporting || video.hidden || !exportable(rows).length;
    random.disabled = !rows.length;
    const extra = ["texture", "space", "form", "length"]
      .map((k) =>
        state[k]
          ? page.querySelector('select[name="' + k + '"] option:checked')
              ?.textContent
          : "",
      )
      .filter(Boolean);
    page.querySelector(".soundMore summary span").textContent = extra.length
      ? " · " + extra.join("、")
      : " · 质感、空间、形态、时长";
    observer?.disconnect();
    const count = Object.keys(state).filter(
      (k) => !["q", "tab", "access", "topic", "use"].includes(k) && state[k],
    ).length;
    filtersButton.textContent = "筛选" + (count ? " · " + count : "");
    page.querySelector(".pinStatus").textContent = "";
    batch.reset(
      rows,
      `<p>${filtered ? "没找到匹配的声音，试试减少筛选条件。" : state.tab === "saved" ? "还没有收藏，点声音右侧的书签即可收藏。" : "试听后，最近听过的声音会出现在这里。"}</p><button data-all>浏览全部声音</button>`,
    );
  }
  function reset(tab) {
    expanded = false;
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
    const { tab, category, save, topic } = button.dataset;
    if (button.dataset.quick)
      return quickPin(button, page.querySelector(".pinStatus"));
    if (button === filtersButton)
      return showFilters(button.ariaExpanded !== "true");
    if (button === chain) {
      const on = chain.ariaPressed !== "true";
      if (on)
        list
          .querySelectorAll("[data-loop][aria-pressed=true]")
          .forEach((b) => b.click());
      chain.ariaPressed = String(on);
      return;
    }
    if (button.hasAttribute("data-loop")) chain.ariaPressed = "false";
    if (button === topicToggle) {
      expanded = !expanded;
      drawTopic();
      return;
    }
    if (topic) {
      state.topic = state.topic === topic ? "" : topic;
      draw();
      return;
    }
    if (button.hasAttribute("data-demo")) {
      const t = topicBySlug.get(state.topic);
      if (t?.effect)
        carry("11-3", makeClip(soundById.get(t.ids[0]), { effect: t.effect }));
      return;
    }
    if (tab) reset(tab);
    if (category) {
      state.category = state.category === category ? "" : category;
      draw();
    }
    if (button.hasAttribute("data-clear")) reset(state.tab);
    if (button.hasAttribute("data-all")) reset("all");
    if (save && state.tab === "saved" && !favorites.has(save)) draw();
    if (button === random) {
      const current = list
        .querySelector("[data-preview][aria-pressed=true]")
        ?.closest(".soundRow");
      const skip = [...list.children].indexOf(current);
      let i = Math.floor(Math.random() * (batch.length - (skip >= 0 ? 1 : 0)));
      if (batch.length > 1 && skip >= 0 && i >= skip) i++;
      const next = batch.at(i);
      stop();
      next.click();
      next.scrollIntoView({ block: "nearest" });
    }
  };
  draw();
  return { batch, close: () => observer?.disconnect() };
}
function recommendations(s) {
  const { similar, pairings } = suggestions(s);
  const list = (title, rows) =>
    `<h2>${title}</h2><div class="soundSuggestions">${rows
      .map(
        ({ item, reason }) =>
          `<div>${previewButton(item)}<div><a href="${pathFor(item.id)}">${item.name}</a><small>${reason}</small></div>
      ${item.g === 5 ? `<a class="studyLink" href="${pathFor(item.id)}">看曲风</a>` : `<a class="studyLink" href="${comparePath(s.id, item.id)}">对比</a>`}</div>`,
      )
      .join("")}</div>`;
  return list("相似声音", similar) + list("适合搭配的曲风", pairings);
}
function detail(page, s) {
  const i = sounds.indexOf(s),
    prev = sounds.at(i - 1),
    next = sounds[(i + 1) % sounds.length];
  const category = categories[s.category].name;
  const { listen, ideas, method } = notes[s.slug];
  const other = canUse(s, "edit") ? null : alternative(s);
  const scenes = collections.filter((c) => c.layers.some((l) => l.id === s.id));
  page.innerHTML = `<div class="soundDetail">
   <div class="soundCrumbs"><a href="/sounds">声音图鉴</a> / <a href="/sounds?category=${s.category}">${category}</a><a class="studyLink compareLink" href="${comparePath(s.id)}">加入对比</a></div>
   <h1>${s.name}</h1><small lang="en">${s.en}</small>
   ${row(s, true)}
   <div class="soundDescriptors">${[...new Set([s.mood, s.form, s.use, s.texture, s.space, ...s.tags])].map((t) => `<a href="/sounds?q=${encodeURIComponent(t)}">${t}</a>`).join("")}</div>
   ${materialActions(s, other)}
   <div class="tools"><button data-pin>加入灵感板</button><a class="studyLink" href="/boards">查看灵感板</a></div>
   <h2>听什么</h2><p>${listen}${s.contrast ? ` <a class="soundPair" href="${comparePath(s.id, "sound:" + s.contrast)}">对照试听</a>` : ""}</p>
   ${method ? `<h2>声音怎么做出来的</h2><p>${esc(method)}</p>` : ""}
   <h2>试着这样用</h2><ul>${ideas.map((v) => `<li>${v}</li>`).join("")}</ul>
   ${scenes.length ? `<h2>在哪些场景里能听到</h2><div class="soundDescriptors">${scenes.map((c) => `<a href="${pathFor(c.id)}">${c.name}</a>`).join("")}</div>` : ""}
   ${recommendations(s)}
   <footer><a rel="prev" href="${pathFor(prev.id)}">${icon("back")} ${prev.name}</a><a rel="next" href="${pathFor(next.id)}">${next.name} ${icon("next")}</a></footer>
  </div>`;
  page.querySelector("[data-pin]").onclick = (e) =>
    addPin(pin(s.id), e.currentTarget);
  bindMaterial(page, s);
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
  const view = sound ? detail(page, sound) : browse(page, stop);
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
    const { batch } = view;
    if (!batch.length) return;
    const active =
      page.querySelector('[data-preview][aria-pressed="true"]') ?? lastPreview;
    const i = [...page.querySelector(".soundResults").children].indexOf(
      active?.closest(".soundRow"),
    );
    const b = batch.at(
      i < 0
        ? step > 0
          ? 0
          : batch.length - 1
        : (i + step + batch.length) % batch.length,
    );
    b.click();
    b.focus({ preventScroll: true });
    b.scrollIntoView({ block: "nearest" });
  }
  document.addEventListener("keydown", shortcut);
  return () => {
    if (sound) view?.();
    else view.close();
    document.removeEventListener("keydown", shortcut);
  };
}
