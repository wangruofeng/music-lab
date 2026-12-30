import {elementById} from "./elements/catalog.js";
import {addPin,pin} from "./elements/boards.js";
import { canonicalURL, groupPath, idForPath, pathFor } from "./routes.js";
import { instrumentList, instrumentMeta } from "./studio/views/orchestra";
import { genreList, genreDetail } from "./genre-view";
import "./range-control.css";
import "./style.css";
import "./select-control.css";
import "./studio/studio.css";
import { groups, items, byId, inGroup } from "./data";
import { art, colors } from "./art";
import { lab, stop, disposeLab } from "./lab";
import { studioSession, icon } from "./studio/ui";
import { toolLinks } from "./studio/catalog";
import { registerMedia, volumeControls } from "./studio/audio";
import { collections, sceneById } from "./sounds/collections.js";
import { soundById } from "./sounds/catalog.js";
import { cardAudio, previewButton, previewUrl } from "./studio/card-audio.js";
import {
  done,
  saved,
  recent,
  mark,
  visit,
  related,
  studyLink,
  library,
  directory,
} from "./studio/shelf";
import { mount } from "./studio/index";
import { siteSearch } from "./search-view.js";

const main = document.querySelector("main");
// load 不冒泡。渲染前在捕获阶段监听，覆盖懒加载、缓存命中和原位换图。
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const imageSources = new WeakMap();
document.addEventListener(
  "load",
  ({ target }) => {
    if (!(target instanceof HTMLImageElement) || target.closest(".logo")) return;
    const src = target.currentSrc;
    if (!src || imageSources.get(target) === src) return;
    imageSources.set(target, src);
    if (!reducedMotion.matches)
      target.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 280,
        easing: "ease-out",
      });
  },
  true,
);

let session, detachPlayer;
volumeControls();
const stopCard = cardAudio(document.body, pause);
const search = siteSearch({ pause, stopCard, closeMenu: () => menu(false) });
document
  .querySelector(".libraryLink")
  .insertAdjacentHTML("afterbegin", icon("bookmark"));
function update() {
  const text = "已学 " + done.size + " / " + items.length;
  document.querySelector("#progress").textContent = text;
  const libraryLink = document.querySelector(".libraryLink");
  libraryLink.title = "我的音乐空间 · " + text;
  libraryLink.setAttribute("aria-label", "我的音乐空间，学习和收藏，" + text);
}
function cards(list) {
  return `<div class="cards">${list
    .map((x) => {
      const card = `<a href="${pathFor(x.id)}" style="--bg:${x.g === 2 ? "#fafafa" : colors[(x.i + x.g) % 6]}"><div>${art(x)}</div><strong>${x.name} ${done.has(x.id) ? icon("check") + '<span class="sr">已学完</span>' : ""}</strong><small>${x.en}</small></a>`;
      return previewUrl(x)
        ? `<div class="auditionCard">${card}${previewButton(x)}</div>`
        : card;
    })
    .join("")}</div>`;
}
function pause() {
  stopCard();
  session?.interrupt();
  stop();
}
function dispose() {
  stopCard();
  session?.close();
  session = null;
  disposeLab();
  detachPlayer?.();
  detachPlayer = null;
  document.onkeydown = null;
}
function navigation(g) {
  const order = [-1, 0, 2, "sounds", "elements", 3, 5, 7, 16, 11, 12, 6, 13];
  if (!order.includes(g) && g >= 0) order.splice(2, 0, g);
  return `<div class="navBar"><nav aria-label="栏目">${order.map((n) => `<a ${g === n ? 'class="active" aria-current="page"' : ""} href="${typeof n==="string" ? pathFor(n) : groupPath(n)}">${n==="elements"?"音乐元素":n === "sounds" ? "声音图鉴" : groups[n] || "探索"}</a>`).join("")}</nav>
 <button id="browse" aria-expanded="false" aria-controls="directory">${icon("grid")}目录</button></div>
 <div hidden id="directory">${directory()}</div><article></article>`;
}
function menu(open, focus = false) {
  const b = document.querySelector("#browse");
  b.setAttribute("aria-expanded", open);
  document.querySelector("#directory").hidden = !open;
  if (focus) b.focus();
}
function pageKeys(page, switchGenre) {
  return (e) => {
    const step = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0;
    if (
      !step ||
      e.defaultPrevented ||
      e.isComposing ||
      e.keyCode === 229 ||
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.target.isContentEditable ||
      e.target.closest?.(
        "input, select, textarea, audio, video, dialog, [role=slider]",
      ) ||
      !main.querySelector("#directory").hidden
    )
      return;
    e.preventDefault();
    if (e.repeat) return;
    const direction = step < 0 ? "prev" : "next";
    // 日期与制作步骤在对应控件获得焦点时优先翻页。
    const pager = e.target.closest?.("[data-pager]");
    if (pager && e.target.closest("button")) {
      pager.querySelector(`[data-id="${direction}"]`).click();
      pager
        .querySelector(
          '.calendar [aria-pressed="true"], .workflow [aria-pressed="true"]',
        )
        ?.focus({ preventScroll: true });
      return;
    }
    if (switchGenre) return switchGenre(step);
    page.querySelector(`footer a[rel="${direction}"]`)?.click();
  };
}
function render(restoreTop = 0) {
  dispose();
  update();
  const id = idForPath(location.pathname);
  const item = byId.get(id);
  const sound = soundById.get(id);
  const compare = id === "sound-compare";
  const scene = id === "collections" ? collections[0] : sceneById.get(id);
  const element=elementById.get(id);
  const g = element||id==="elements"||id==="boards"?"elements":scene || sound || compare || id === "sounds" ? "sounds" : item?.g ?? (id === "library" ? -2 : groups.findIndex((_, i) => id === "g" + i));
  document.title =
    (element?.name || (id==="boards"&&"我的灵感板") || (id==="elements"&&"音乐元素与创作技法") || scene?.name || sound?.name || (compare && "声音对比") || (g === "sounds" && "声音图鉴") || item?.name ||
      groups[g] ||
      (g === -2 ? "我的音乐空间" : "看见音乐，听懂音乐")) + " · Music Lab";
  main.innerHTML = navigation(g);
  const active = main.querySelector(".active");
  if (active)
    active.parentElement.scrollLeft =
      active.offsetLeft -
      (active.parentElement.clientWidth - active.offsetWidth) / 2;
  document.querySelector("#browse").onclick = (e) =>
    menu(e.currentTarget.getAttribute("aria-expanded") !== "true");
  const page = main.querySelector("article");
  if (id === undefined) {
    document.title = "找不到页面 · Music Lab";
    page.innerHTML = '<h1 class="listTitle">找不到页面</h1><a class="link" href="/">返回首页</a>';
    return;
  }
  if(g==="elements"){
    page.innerHTML='<section class="workshop elementLab"><div id="lab">正在打开…</div></section>';
    session=studioSession(page.querySelector("#lab"));
    const current=session;
    import("./elements/views.js").then(({renderElements})=>{
      if(current.signal.aborted)return;
      renderElements(current,id,stopCard);
      scrollTo(0,restoreTop);
    }).catch(current.handle);
    return;
  }
  if (g === "sounds") {
    // 全站搜索只需要档案，进入图鉴时再加载波形和界面。
    page.innerHTML = '<p role="status">正在加载声音图鉴…</p>';
    const view = scene ? import("./sounds/scene-view.js") : compare ? import("./sounds/compare.js") : import("./sounds/views.js");
    view.then((module) => {
      if (!page.isConnected) return;
      if (scene || compare) {
        session = studioSession(page);
        if (scene) module.renderScene(session, scene);
        else module.renderCompare(session);
      } else detachPlayer = module.renderSounds(page, sound, stopCard);
      scrollTo(0, restoreTop);
    }).catch((error) => {
      if (!page.isConnected) return;
      console.error(error);
      page.innerHTML = '<p role="alert">声音图鉴加载失败。</p><button>重新加载</button>';
      page.querySelector("button").onclick = () => location.reload();
    });
    return;
  }
  if (g === -2) {
    session = studioSession(page);
    library(session, cards);
    return;
  }
  if (item) {
    visit(id);
    const pos = items.indexOf(item);
    const draw = () => {
      const button = document.querySelector("#done");
      button.setAttribute("aria-pressed", done.has(id));
      button.innerHTML = done.has(id) ? icon("check") + "已学完" : "标记学完";
      const keep = document.querySelector("#keep");
      keep.setAttribute("aria-pressed", saved.has(id));
      keep.innerHTML = icon("bookmark") + (saved.has(id) ? "已收藏" : "收藏");
      update();
    };
    const recommendations =
      g === 5 ? ["7-1", "7-3", "7-4"] : related(item).slice(0, 5);
    page.innerHTML = `<section class="${item.studio ? "workshop" : ""}">
   <div class="sectionHeading"><a href="${groupPath(g)}">${groups[g]}</a><button id="keep"></button></div>
   <h1>${item.name}</h1><small>${item.en}</small><p>${item.tip}</p>
   <h2 class="sr">互动内容</h2><div id="lab"></div>
   ${recommendations.length ? `<aside class="more"><strong>相关学习</strong>${recommendations.map(studyLink).join("")}</aside>` : ""}
   <footer>${pos ? `<a rel="prev" aria-keyshortcuts="ArrowLeft" href="${pathFor(items[pos - 1].id)}" title="${items[pos - 1].name}">上一项</a>` : "<span></span>"}<button id="done"></button>${pos + 1 < items.length ? `<a rel="next" aria-keyshortcuts="ArrowRight" href="${pathFor(items[pos + 1].id)}" title="${items[pos + 1].name}">下一项</a>` : "<span></span>"}</footer>
  </section>`;
    draw();
    if(g===2||g===5){
      const row=page.querySelector(".sectionHeading");
      row.insertAdjacentHTML("beforeend",'<button data-pin>加入灵感板</button><a class="studyLink" href="/boards">查看灵感板</a>');
      row.querySelector("[data-pin]").onclick=e=>addPin(pin(id),e.currentTarget);
    }
    document.querySelector("#done").onclick = () => {
      mark(id);
      draw();
    };
    document.querySelector("#keep").onclick = () => {
      mark(id, saved);
      draw();
    };
    if (g !== 5) document.onkeydown = pageKeys(page);
    if (item.studio) {
      session = studioSession(document.querySelector("#lab"));
      try {
        mount(session, item);
      } catch (error) {
        console.error(error);
        session.handle(error);
      }
      return;
    }
    lab(item);
    if (g === 2) {
      instrumentMeta(page, item);
      const heading = page.querySelector(".sectionHeading");
      heading.querySelector("#keep").insertAdjacentHTML("beforebegin",
        `<a class="studyLink instrumentCompare" href="${pathFor("sound-compare")}?a=${item.id}">声音对比</a>`);
    }
    if (g === 5) {
      document.onkeydown = pageKeys(page, genreDetail(item));
      detachPlayer = registerMedia(page.querySelector("audio"));
    }
    return;
  }
  if (g >= 0) {
    const list = inGroup(g);
    if (g === 2) return instrumentList(page, list, cards);
    if (g === 5) return genreList(page, list, cards);
    page.innerHTML =
      `<h1 class="listTitle">${groups[g]} · ${list.length}</h1>` +
      (g === 16 ? "<p>选一首原创小曲，点段落找转折，独听一轨，再改一个和弦听听区别。</p>" : "") +
      (g === 12 ? '<div class="tools"><a class="studyLink" href="/challenges">去做创作挑战</a></div>' : "")+
      (g === 17 ? '<p>先拆听参考，再打开起始工程。工作台会核对任务条件，你可以随时回到这里听自己的版本。</p>' : "")+
      cards(list) +
      (g === 6
        ? "<h2>更多实验工具</h2>" + cards(toolLinks.map((id) => byId.get(id)))
        : "");
    return;
  }
  const resume = recent.find((id) => !done.has(id));
  page.innerHTML =
    `<div class="hero"><div><small>音乐入门 · 第一课</small><h1>一首音乐，有几层？</h1><p>先听完整的四个声部，再关掉鼓组或低音。<br>你还能跟着音乐打拍子吗？</p><a class="link" href="${pathFor("0-0")}">从第一课开始</a></div><div id="lab"></div></div>
 <div class="shortcuts"><a href="/library">我的音乐空间</a><a href="/studio/arranger">作品编排</a><a href="/studio/recorder">灵感速记</a><a href="/challenges">创作挑战</a><a href="/elements">音乐元素与创作技法</a><a href="/boards">我的灵感板</a>${resume ? `<a href="${pathFor(resume)}">继续学习 · ${byId.get(resume).name}</a>` : ""}${["0-10", "13-1", "13-0", "13-2", "15-0"].map(studyLink).join("")}</div>` +
    [
      [16, [0, 1, 3, 5, 7]],
      [7],
      [2, [0, 5, 9, 18, 23]],
      [5, [20, 61, 12, 47, 16]],
      [11, [7, 1, 6, 0, 4]],
      [8],
      [6, [0, 2, 7, 8, 11]],
      [12, [0, 6, 7, 8, 13]],
      [17],
      [0, [1, 2, 3, 4, 5]],
    ]
      .map(
        ([n, ids]) =>
          `<h2>${groups[n]}<a href="${groupPath(n)}">查看全部</a></h2>` +
          cards(ids ? ids.map((i) => byId.get(n + "-" + i)) : inGroup(n)),
      )
      .join("") +
    "<h2>全部栏目</h2>" +
    directory();
  lab(items[0]);
}
// 返回长列表时回到刚才的卡片。只记录当前历史项，直接打开链接仍从页首开始。
history.scrollRestoration = "manual";
function normalizeURL() {
  const url = canonicalURL(location);
  if (url) history.replaceState(history.state, "", url);
}
function showPage(previous) {
  search.close();
  render(previous?.top);
  scrollTo(0, previous?.top ?? 0);
  if (previous?.search) search.open(previous.search);
}
function openPage(path) {
  if (path === location.pathname + location.search) {
    search.close();
    return;
  }
  const musicBrowse = { top: scrollY, search: search.snapshot(path) };
  history.replaceState({ ...history.state, musicBrowse }, "");
  history.pushState(null, "", path);
  showPage();
}
window.addEventListener("popstate", () => {
  normalizeURL();
  showPage(history.state?.musicBrowse);
});
document.addEventListener("music-navigate", (e) => openPage(e.detail));
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!e.target.closest("#browse,#directory") || a) menu(false);
  if (
    a &&
    !a.target &&
    !a.hasAttribute("download") &&
    a.origin === location.origin &&
    !a.hash &&
    (!a.search || (a.pathname === pathFor("11-1") && new URLSearchParams(a.search).has("section")) || a.pathname.startsWith("/elements") || a.pathname === pathFor("sounds") || a.pathname === pathFor("sound-compare")) &&
    idForPath(a.pathname) !== undefined &&
    e.button === 0 &&
    !e.defaultPrevented &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.altKey
  ) {
    e.preventDefault();
    openPage(a.pathname + a.search);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || e.isComposing || e.defaultPrevented) return;
  if (!document.querySelector("#directory").hidden) {
    menu(false, true);
    return;
  }
  if (e.target.matches('input[type="search"]')) {
    e.preventDefault();
    if (e.target.value) {
      e.target.value = "";
      e.target.dispatchEvent(new Event("input", { bubbles: true }));
    } else e.target.blur();
    return;
  }
  pause();
});
document.addEventListener("progress-merged", () => render());
document.addEventListener("storage-unavailable", () => {
  if (document.querySelector("#memoryHint")) return;
  document
    .querySelector("header")
    .insertAdjacentHTML(
      "afterend",
      '<p id="memoryHint" role="status">本地存储不可用，本次更改仅保留到页面关闭。</p>',
    );
});
window.onpagehide = pause;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) pause();
});
normalizeURL();
render();
