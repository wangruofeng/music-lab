import { assets } from "./studio/credits.js";
import { elementById } from "./elements/catalog.js";
import { pathFor } from "./routes.js";
import { art, colors } from "./art.js";
import { byId, groups } from "./data.js";
import { done, recent } from "./studio/shelf.js";
import { icon, btn, note } from "./studio/ui.js";
import { sceneById } from "./sounds/collections.js";
import { soundIcon, soundById } from "./sounds/catalog.js";
import { previewButton, previewUrl } from "./studio/card-audio.js";
import { policy } from "./sounds/rights.js";
import { alternatives, highlight, keywords, searchCatalog } from "./search.js";
import "./search.css";

const ideas = [
  ["爵士", 20],
  ["电子", 63],
  ["拉丁", 16],
  ["摇滚", 47],
];
const scopes = [
  "全部",
  "入口",
  "学习",
  "创作",
  "练习",
  "乐器",
  "声音",
  "案例",
  "曲风",
  "工具",
  "元素",
];
function scopeOf({ g, id, page }) {
  if (page) return "入口";
  if (elementById.has(id)) return "元素";
  if (sceneById.has(id)) return "案例";
  if (soundById.has(id)) return "声音";
  return (
    {
      2: "乐器",
      5: "曲风",
      6: "工具",
      11: "创作",
      12: "练习",
      15: "创作",
      16: "案例",
      17: "练习",
    }[g] ?? "学习"
  );
}

const musicMarks = {
  page: "M4 6h16M4 12h16M4 18h10",
  beat: "M4 10v4m4-8v12m4-9v6m4-9v12m4-8v4",
  chords: "M4 8h9M4 12h9M4 16h9M17 6h3m-3 4h3m-3 4h3",
  motif: "M3 16h4m1-5h4m1-4h4m0 6h4",
  bass: "M3 12c3-11 6-11 9 0s6 11 9 0",
  comp: "M3 16h5m-1-5h5m-1-4h5m0 9h5",
  fill: "M4 11v2m5-4v6m4-7v8m4-10v12m3-13v14",
  arrange: "M4 7h6m4 0h6M8 12h12M4 17h11",
  turn: "M3 7c10 0 8 10 18 10M3 17c10 0 8-10 18-10",
};

function musicMark(family) {
  const path = musicMarks[family] ?? "M3 12h3l3-7 5 14 3-7h4";
  return `<svg class="musicMark" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}

function result({ item, detail }, words) {
  const { id, name, en, g, i } = item;
  const preview = elementById.has(id) || previewUrl(item);
  const sound = soundById.has(id);
  const scene = sceneById.has(id);
  const element = elementById.has(id);
  const group = item.page
    ? "入口"
    : element
      ? item.category
      : scene
        ? "灵感案例"
        : sound
          ? "声音图鉴"
          : groups[g];
  const sub =
    (sound
      ? policy(item.source).usage + " · "
      : g === 2 && assets[i].synthetic
        ? "合成示范 · "
        : "") + (detail === group ? en : detail || en);
  return `<div class="searchRow">
    <a href="${item.href ?? pathFor(id)}">
      <span class="searchArt" style="--bg:${item.page || element || scene || sound ? "#f3f6f4" : colors[(i + g) % colors.length]}">${item.page ? musicMark("page") : element || scene ? musicMark(elementById.get(id)?.family) : sound ? soundIcon(item.category) : art(item)}</span>
      <span class="searchText">
        <strong>${highlight(name, words)}${done.has(id) ? icon("check") + '<span class="sr">已学完</span>' : ""}</strong>
        <small>${highlight(sub, words)}</small>
      </span>
      <span class="searchGroup">${highlight(group, words)}</span>
      ${icon("enter")}
    </a>
    ${preview ? previewButton(item) : ""}
  </div>`;
}

export function bindDictionary(s, key, refresh) {
  const input = s.el(key);
  input.autocomplete = "off";
  input.spellcheck = false;
  s.$(".dictionary").insertAdjacentHTML(
    "afterend",
    `<div data-id="noWords" hidden>${note("没有匹配的词条。")}${btn("resetQuery", "清除筛选")}</div>`,
  );
  s.click("resetQuery", () => {
    input.value = s.el("group").value = "";
    input.focus();
    refresh();
  });
  s.on(key, "input", (e) => {
    if (!e.isComposing) refresh();
  });
  s.on(key, "compositionend", refresh);
  s.on("group", "change", refresh);
  return (count) => {
    s.el("amount").textContent = count + " 个词条";
    s.el("noWords").hidden = !!count;
  };
}

export function siteSearch({ pause, stopCard, closeMenu }) {
  const trigger = document.querySelector("#openSearch");
  const dialog = document.querySelector("#siteSearch");
  const input = dialog.querySelector("input");
  const clear = dialog.querySelector("#clearSearch");
  const body = dialog.querySelector(".searchBody");
  const filters = dialog.querySelector(".searchFilters");
  const suggestions = dialog.querySelector(".searchIdeas");
  const results = dialog.querySelector("#searchResults");
  const status = dialog.querySelector("[role=status]");
  const summary = dialog.querySelector(".searchSummary");
  const audition = dialog.querySelector(".searchAudition");
  const mac = /Mac|iPhone|iPad/.test(navigator.platform);
  trigger.insertAdjacentHTML("afterbegin", icon("search"));
  trigger.querySelector("kbd").textContent = mac ? "⌘ K" : "Ctrl K";
  if (mac) audition.querySelector("kbd").textContent = "⌥";
  input.insertAdjacentHTML("beforebegin", icon("search"));
  clear.innerHTML = icon("close");
  suggestions.innerHTML = `<h3>探索曲风</h3><div>${ideas
    .map(
      ([name, i]) =>
        `<button type="button" data-query="${name}" aria-label="搜索${name}">
      <img src="/genres/${i}-sm.webp" alt="" loading="lazy" />
      <span>${name}</span>
    </button>`,
    )
    .join("")}</div>`;

  let words, matches, links, selected, scope, query;
  function select(index, scroll = false) {
    links[selected]?.parentElement.classList.remove("isSelected");
    selected = index;
    const link = links[index];
    audition.hidden = !link?.nextElementSibling;
    if (!link) return;
    link.parentElement.classList.add("isSelected");
    if (scroll) {
      link.scrollIntoView({ block: "nearest" });
      status.textContent = `${index + 1} / ${links.length}，${link.innerText}`;
    }
  }
  function list() {
    stopCard();
    const filtered =
      scope === "全部"
        ? matches
        : matches.filter(({ item }) => scopeOf(item) === scope);
    for (const b of filters.children)
      b.setAttribute("aria-pressed", b.dataset.scope === scope);
    const title = recent.length ? "最近浏览" : "快捷入口";
    suggestions.hidden = !!words.length;
    results.innerHTML =
      (words.length ? "" : `<h3>${title}</h3>`) +
      filtered.map((row) => result(row, words)).join("");
    if (!filtered.length) {
      results.innerHTML = `<div class="searchEmpty">${icon("search")}
        <strong>没有找到相关内容</strong>
        <p>换个短一点的词，或试试英文名。</p>
        <div>${alternatives(query)
          .map((q) => `<button type="button" data-query="${q}">${q}</button>`)
          .join("")}</div>
      </div>`;
    }
    links = [...results.querySelectorAll("a")];
    dialog.querySelector(".searchFooter").hidden = !links.length;
    body.scrollTop = 0;
    select(words.length && links.length ? 0 : -1);
    summary.textContent = words.length ? `${filtered.length} 条结果` : "";
    status.textContent = words.length
      ? summary.textContent +
        (links.length ? "，首项 " + filtered[0].item.name : "")
      : title;
  }
  function search(preferred = "全部") {
    query = input.value;
    words = keywords(query);
    clear.hidden = !query;
    matches = words.length
      ? searchCatalog(words)
      : (recent.length
          ? recent.slice(0, 4)
          : ["6-0", "11-0", "7-3", "13-2"]
        ).map((id) => ({ item: byId.get(id) }));
    const counts = new Map([["全部", matches.length]]);
    for (const { item } of matches) {
      const key = scopeOf(item);
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    scope = counts.has(preferred) ? preferred : "全部";
    filters.hidden = !words.length || counts.size <= 2;
    filters.innerHTML = filters.hidden
      ? ""
      : scopes
          .filter((key) => counts.has(key))
          .map(
            (key) =>
              `<button type="button" data-scope="${key}">${key}<span>${counts.get(key)}</span></button>`,
          )
          .join("");
    filters.scrollLeft = 0;
    list();
  }
  function setQuery(value) {
    input.value = value;
    search();
    input.focus();
  }
  // 手机软键盘弹出时，列表只占可见区域，底部结果仍能滚到。
  function fitViewport() {
    const viewport = window.visualViewport;
    if (viewport && viewport.scale === 1)
      dialog.style.setProperty("--viewport-height", viewport.height + "px");
  }
  function open(previous) {
    closeMenu();
    pause();
    input.value = previous?.query || "";
    fitViewport();
    window.visualViewport?.addEventListener("resize", fitViewport);
    dialog.showModal();
    search(previous?.scope);
    if (previous) {
      select(
        links.findIndex(
          (link) => link.pathname + link.search === previous.path,
        ),
      );
      body.scrollTop = previous.top;
      filters
        .querySelector('[aria-pressed="true"]')
        ?.scrollIntoView({ block: "nearest", inline: "nearest" });
    }
  }
  function close() {
    if (!dialog.open) return;
    stopCard();
    window.visualViewport?.removeEventListener("resize", fitViewport);
    dialog.close();
    // WebKit 触屏点取消后，焦点可能短暂留在已关闭的 dialog。
    if (dialog.contains(document.activeElement))
      trigger.focus({ preventScroll: true });
    input.value = "";
    results.replaceChildren();
    links = [];
  }
  trigger.onclick = () => open();
  clear.onclick = () => setQuery("");
  dialog.querySelector("#closeSearch").onclick = close;
  dialog.oncancel = (event) => {
    event.preventDefault();
    close();
  };
  dialog.addEventListener("click", (event) => {
    const button = event.target.closest("[data-query], [data-scope]");
    if (button?.dataset.query) setQuery(button.dataset.query);
    if (button?.dataset.scope) {
      scope = button.dataset.scope;
      list();
      if (event.detail && matchMedia("(pointer: fine)").matches)
        input.focus({ preventScroll: true });
    }
    if (event.target === dialog) {
      const rect = dialog.getBoundingClientRect();
      if (
        event.clientX < rect.left ||
        event.clientX > rect.right ||
        event.clientY < rect.top ||
        event.clientY > rect.bottom
      )
        close();
    }
  });
  // 有的输入法只在 compositionend 时提交文字，有的还会补发 input。
  function updateQuery(event) {
    if (dialog.open && !event.isComposing && input.value !== query) search();
  }
  input.addEventListener("input", updateQuery);
  input.addEventListener("compositionend", updateQuery);
  dialog.addEventListener("keydown", (e) => {
    if (!dialog.open) return;
    // 实验页的琴键、击鼓和切换曲风快捷键在搜索中不响应。
    e.stopPropagation();
    if (e.isComposing || e.keyCode === 229) return;
    if (e.key === "Escape") {
      e.preventDefault();
      close();
    } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
      e.preventDefault();
      input.select();
    } else if (links.length && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
      if (e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const row = e.target.closest(".searchRow");
      const from = row ? links.indexOf(row.querySelector("a")) : selected;
      const next = e.key === "ArrowDown" ? from + 1 : Math.max(from, 0) - 1;
      input.focus({ preventScroll: true });
      select((next + links.length) % links.length, true);
    } else if (e.target === input && e.key === "Enter" && links[selected]) {
      e.preventDefault();
      if (e.repeat) return;
      if (e.altKey) links[selected].nextElementSibling?.click();
      else links[selected].click();
    }
  });
  dialog.addEventListener("keyup", (e) => e.stopPropagation());
  document.addEventListener("keydown", (e) => {
    if (
      e.defaultPrevented ||
      e.isComposing ||
      e.altKey ||
      e.shiftKey ||
      e.target.isContentEditable ||
      e.target.closest("input,textarea,select")
    )
      return;
    const shortcut =
      e.metaKey || e.ctrlKey ? e.key.toLowerCase() === "k" : e.key === "/";
    if (shortcut) {
      e.preventDefault();
      open();
    }
  });
  return {
    open,
    close,
    snapshot: (path) =>
      dialog.open
        ? { query: input.value, scope, top: body.scrollTop, path }
        : null,
  };
}
