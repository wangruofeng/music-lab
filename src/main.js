import { assets } from "./studio/credits.js";
import { challengeGroups, challenges } from "./practice/catalog.js";
import "./studio/capture-view.js";
import { elementById } from "./elements/catalog.js";
import { addPin, pin } from "./elements/boards.js";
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
import { home } from "./home.js";
import { journey, lessonFooter, trailHeader } from "./journey.js";
import { rememberStudy } from "./space/continuity.js";
import { studioSession, icon } from "./studio/ui";
import { toolLinks } from "./studio/catalog";
import { registerMedia, volumeControls } from "./studio/audio";
import { collections, sceneById } from "./sounds/collections.js";
import { soundById } from "./sounds/catalog.js";
import { cardAudio, previewButton, previewUrl } from "./studio/card-audio.js";
import {
  done,
  saved,
  mark,
  visit,
  related,
  studyLink,
  library,
} from "./studio/shelf";
import { mount } from "./studio/index";
import { closeDirectory, mountNavigation } from "./navigation.js";
import { siteSearch } from "./search-view.js";

const main = document.querySelector("main");
// load 不冒泡。渲染前在捕获阶段监听，覆盖懒加载、缓存命中和原位换图。
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const imageSources = new WeakMap();
document.addEventListener(
  "load",
  ({ target }) => {
    if (!(target instanceof HTMLImageElement) || target.closest(".logo"))
      return;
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
const search = siteSearch({ pause, stopCard, closeMenu: closeDirectory });
document
  .querySelector(".libraryLink")
  .insertAdjacentHTML("afterbegin", icon("bookmark"));
function update() {
  const text = "我的空间";
  document.querySelector("#progress").textContent = text;
  const libraryLink = document.querySelector(".libraryLink");
  libraryLink.title = "我的音乐空间 · 已学 " + done.size + " 项";
  libraryLink.setAttribute("aria-label", libraryLink.title);
}
function cards(list, showTip = false) {
  return `<div class="cards">${list
    .map((x) => {
      const card = `<a href="${pathFor(x.id)}" style="--bg:${x.g === 2 ? "#fafafa" : colors[(x.i + x.g) % 6]}"><div>${art(x)}</div><strong>${x.name} ${done.has(x.id) ? icon("check") + '<span class="sr">已学完</span>' : ""}</strong><small>${showTip === true ? x.tip : x.g === 2 && assets[x.i].synthetic ? x.en + " · 合成示范" : x.en}</small></a>`;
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
  const pageId = idForPath(location.pathname);
  const params = new URLSearchParams(location.search);
  // 挑战借用四小节编辑器，收藏、学完和路径仍指向这道题。
  const challenge =
    pageId === "11-1"
      ? challenges.findIndex((c) => c.slug === params.get("challenge"))
      : -1;
  const id = challenge < 0 ? pageId : "17-" + challenge;
  const item = byId.get(id);
  const sound = soundById.get(id);
  const step = sound ? "sounds" : elementById.has(id) ? "elements" : id;
  const trail = journey(step, params);
  if (challenge < 0) rememberStudy(id, trail, params);
  const compare = id === "sound-compare";
  const scene = id === "collections" ? collections[0] : sceneById.get(id);
  const element = elementById.get(id);
  const g =
    element || id === "elements" || id === "boards"
      ? "elements"
      : scene || sound || compare || id === "sounds"
        ? "sounds"
        : (item?.g ??
          (id === "library" ? -2 : groups.findIndex((_, i) => id === "g" + i)));
  document.title =
    (element?.name ||
      (id === "boards" && "我的灵感板") ||
      (id === "elements" && "音乐元素与创作技法") ||
      scene?.name ||
      sound?.name ||
      (compare && "声音对比") ||
      (g === "sounds" && "声音图鉴") ||
      item?.name ||
      groups[g] ||
      (g === -2 ? "我的音乐空间" : "看见音乐，听懂音乐")) + " · Music Lab";
  const current = scene
    ? "collections"
    : compare || id === "boards" || id === "library"
      ? id
      : id === undefined
        ? null
        : g;
  mountNavigation(main, current);
  const page = main.querySelector("article");
  if (id === undefined) {
    document.title = "找不到页面 · Music Lab";
    page.innerHTML =
      '<h1 class="listTitle">找不到页面</h1><a class="link" href="/">返回首页</a>';
    return;
  }
  if (g === "elements") {
    page.innerHTML =
      '<section class="workshop elementLab"><div id="lab">正在打开…</div></section>';
    session = studioSession(page.querySelector("#lab"));
    const current = session;
    import("./elements/views.js")
      .then(({ renderElements }) => {
        if (current.signal.aborted) return;
        renderElements(current, id, stopCard);
        page.insertAdjacentHTML("afterbegin", trailHeader(trail));
        scrollTo(0, restoreTop);
      })
      .catch(current.handle);
    return;
  }
  if (g === "sounds") {
    // 全站搜索只需要档案，进入图鉴时再加载波形和界面。
    page.innerHTML = '<p role="status">正在加载声音图鉴…</p>';
    const view = scene
      ? import("./sounds/scene-view.js")
      : compare
        ? import("./sounds/compare.js")
        : import("./sounds/views.js");
    view
      .then((module) => {
        if (!page.isConnected) return;
        if (scene || compare) {
          session = studioSession(page);
          if (scene) module.renderScene(session, scene);
          else module.renderCompare(session);
        } else detachPlayer = module.renderSounds(page, sound, stopCard);
        page.insertAdjacentHTML("afterbegin", trailHeader(trail));
        scrollTo(0, restoreTop);
      })
      .catch((error) => {
        if (!page.isConnected) return;
        console.error(error);
        page.innerHTML =
          '<p role="alert">声音图鉴加载失败。</p><button>重新加载</button>';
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

    const draw = () => {
      const button = document.querySelector("#done");
      button.setAttribute("aria-pressed", done.has(id));
      button.innerHTML = done.has(id) ? icon("check") + "已学完" : "标记学完";
      const keep = document.querySelector("#keep");
      keep.setAttribute("aria-pressed", saved.has(id));
      keep.innerHTML = icon("bookmark") + (saved.has(id) ? "已收藏" : "收藏");
      update();
    };
    const tasks = challenges.flatMap((c, i) =>
      c.links.includes(id) ? ["17-" + i] : [],
    );
    const recommendations =
      g === 5 ? ["7-1", "7-3", "7-4"] : related(item).slice(0, 5);
    page.innerHTML = `<section class="${item.studio ? "workshop" : ""}">
   ${trailHeader(trail)}
   <div class="sectionHeading"><a href="${groupPath(g)}">${groups[g]}</a><button id="keep"></button></div>
   <h1>${item.name}</h1><small>${item.en}</small><p>${item.tip}</p>
   <h2 class="sr">互动内容</h2><div id="lab"></div>
   ${tasks.length ? `<aside class="more"><strong>动手挑战</strong>${tasks.map(studyLink).join("")}</aside>` : ""}
   ${recommendations.length ? `<aside class="more"><strong>相关学习</strong>${recommendations.map(studyLink).join("")}</aside>` : ""}
   ${lessonFooter(item, trail)}
  </section>`;
    draw();
    if (g === 2 || g === 5) {
      const row = page.querySelector(".sectionHeading");
      row.insertAdjacentHTML(
        "beforeend",
        '<button data-pin>加入灵感板</button><a class="studyLink" href="/boards">查看灵感板</a>',
      );
      row.querySelector("[data-pin]").onclick = (e) =>
        addPin(pin(id), e.currentTarget);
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
      mount(session, byId.get(pageId), restoreTop).catch(session.handle);
      return;
    }
    lab(item);
    if (id === "0-0") {
      page.querySelectorAll(".mix button").forEach((b, i) => {
        if (history.state?.muted?.includes(i)) b.click();
      });
      page.querySelector('[data-id="hint"]').textContent =
        "只留低音，跟着打四拍。再打开鼓组，听听自己有没有抢拍。";
    }
    if (g === 2) {
      instrumentMeta(page, item);
      const heading = page.querySelector(".sectionHeading");
      heading
        .querySelector("#keep")
        .insertAdjacentHTML(
          "beforebegin",
          `<a class="studyLink instrumentCompare" href="${pathFor("sound-compare")}?a=${item.id}">声音对比</a>`,
        );
    }
    if (g === 5) {
      const switchGenre = genreDetail(item);
      document.onkeydown = pageKeys(page, trail ? undefined : switchGenre);
      detachPlayer = registerMedia(page.querySelector("audio"));
    }
    return;
  }
  if (g >= 0) {
    const list = inGroup(g);
    if (g === 17) {
      const filter = new URLSearchParams(location.search).get("group");
      const active = challengeGroups.some(([name]) => name === filter)
        ? filter
        : "";
      const categories = ["", ...challengeGroups.map(([name]) => name)];
      page.innerHTML = `<h1 class="listTitle">创作挑战 · ${list.length}</h1>
      <p>先拆听一个版本，再到工作台改写。每题单独保存，随时可以回来听自己的作品。</p>
      <div class="challengeFilters">${categories.map((name) => `<a href="/challenges${name ? "?group=" + encodeURIComponent(name) : ""}" ${active === name ? 'aria-current="page"' : ""}>${name || "全部"}</a>`).join("")}</div>
      <div class="challengeShelf">${challengeGroups
        .filter(([name]) => !active || active === name)
        .map(
          ([name, ids]) =>
            `<h2>${name}</h2>${cards(
              ids.map((i) => list[i]),
              true,
            )}`,
        )
        .join("")}</div>`;
      return;
    }
    if (g === 2) return instrumentList(page, list, cards);
    if (g === 5) return genreList(page, list, cards);
    page.innerHTML =
      `<h1 class="listTitle">${groups[g]} · ${list.length}</h1>` +
      (g === 16
        ? "<p>选一首原创小曲，点段落找转折，独听一轨，再改一个和弦听听区别。</p>"
        : "") +
      (g === 12
        ? '<div class="tools"><a class="studyLink" href="/challenges">去做创作挑战</a></div>'
        : "") +
      cards(list) +
      (g === 6
        ? "<h2>更多实验工具</h2>" + cards(toolLinks.map((id) => byId.get(id)))
        : "");
    return;
  }
  page.innerHTML = home(cards);
  lab(items[0]);
  page.querySelector("#play").addEventListener("click", stopCard, true);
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
  const muted =
    path.startsWith(pathFor("0-0")) && document.querySelector(".hero")
      ? [...document.querySelectorAll(".hero .mix button")].flatMap((b, i) =>
          b.ariaPressed === "false" ? [i] : [],
        )
      : [];
  history.pushState(muted.length ? { muted } : null, "", path);
  showPage();
}
window.addEventListener("popstate", () => {
  normalizeURL();
  showPage(history.state?.musicBrowse);
});
document.addEventListener("music-navigate", (e) => openPage(e.detail));
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href]");
  if (!e.target.closest("#browse,#directory") || a) closeDirectory();
  if (
    a &&
    !a.target &&
    !a.hasAttribute("download") &&
    a.origin === location.origin &&
    !a.hash &&
    (!a.search ||
      a.pathname === "/challenges" ||
      a.pathname === "/library" ||
      /^\?(goal|day)=\d+$/.test(a.search) ||
      [pathFor("11-1"), pathFor("11-7"), pathFor("11-6"), "/boards"].includes(
        a.pathname,
      ) ||
      a.pathname.startsWith("/elements") ||
      a.pathname === pathFor("sounds") ||
      a.pathname === pathFor("sound-compare")) &&
    idForPath(a.pathname) !== undefined &&
    e.button === 0 &&
    !e.defaultPrevented &&
    !e.metaKey &&
    !e.ctrlKey &&
    !e.shiftKey &&
    !e.altKey
  ) {
    e.preventDefault();
    const target = idForPath(a.pathname);
    if (
      a.closest("article") &&
      new URLSearchParams(location.search).get("goal") === "5" &&
      (soundById.has(target) ||
        elementById.has(target) ||
        ["sounds", "elements", "boards"].includes(target))
    ) {
      const params = new URLSearchParams(a.search);
      params.set("goal", "5");
      openPage(a.pathname + "?" + params);
    } else openPage(a.pathname + a.search);
  }
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape" || e.isComposing || e.defaultPrevented) return;
  if (!document.querySelector("#directory").hidden) {
    closeDirectory(true);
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
