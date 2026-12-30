import { groups, inGroup } from "./data.js";
import { elements } from "./elements/catalog.js";
import { collections } from "./sounds/collections.js";
import { sounds } from "./sounds/catalog.js";
import { groupPath, pathFor } from "./routes.js";
import { icon } from "./studio/ui.js";

// 数字是课程栏目，字符串是独立页面。学习地图只展示有学习进度的栏目。
export const sections = [
  ["学习音乐", [0, 1, 3, 4, 8, 9, 10]],
  ["探索音乐", [2, 5, 7, 16, 14]],
  [
    "素材与灵感",
    ["sounds", "collections", "sound-compare", "elements", "boards"],
  ],
  ["练习与挑战", [12, 17, 13, "13-1"]],
  ["音乐创作", [11, "11-6", "11-1", "11-7", 15]],
  ["工具与个人空间", [6, "library", "projects"]],
];

const entries = new Map([
  [-1, { name: "探索", href: groupPath(-1) }],
  [
    "sounds",
    { name: "声音图鉴", href: pathFor("sounds"), count: sounds.length },
  ],
  [
    "elements",
    { name: "音乐元素", href: pathFor("elements"), count: elements.length },
  ],
  [
    "collections",
    {
      name: "声音场景案例",
      href: pathFor("collections"),
      count: collections.length,
    },
  ],
  ["sound-compare", { name: "声音对比", href: pathFor("sound-compare") }],
  ["library", { name: "我的音乐空间", href: pathFor("library") }],
  ["projects", { name: "我的作品", href: "/library?tab=projects" }],
  ...[
    ["13-1", "30 天音乐通识"],
    ["11-6", "灵感速记"],
    ["11-1", "旋律与鼓点工作台"],
    ["11-7", "作品编排"],
  ].map(([id, name]) => [id, { name, href: pathFor(id) }]),
  ["boards", { name: "我的灵感板", href: pathFor("boards") }],
  ...groups.map((name, g) => [
    g,
    { name, href: groupPath(g), count: inGroup(g).length },
  ]),
]);

function link(key, current, detail = "") {
  const { name, href } = entries.get(key);
  const active = key === current ? ' aria-current="location"' : "";
  return `<a href="${href}"${active}>${name}${detail}</a>`;
}

export function directory({ current, progress } = {}) {
  const columns = sections.map(([title, keys]) => {
    const links = keys.map((key) => {
      let { count } = entries.get(key);
      if (progress) {
        if (typeof key !== "number") return "";
        const learned = inGroup(key).filter(({ id }) =>
          progress.has(id),
        ).length;
        count = `${learned} / ${count}`;
      }
      return link(key, current, count == null ? "" : `<small>${count}</small>`);
    });
    if (!links.some(Boolean)) return "";
    return `<div><h3>${title}</h3>${links.join("")}</div>`;
  });
  return `<div class="directory">${columns.join("")}</div>`;
}

// 按实际宽度收起末尾的快捷入口，始终留出当前位置和探索的空间。
const shortcuts = [-1, 6, 0, 16, "sounds", "elements", 12, 17, 11, 2, 5, 13];
function fitLinks(nav) {
  const links = [...nav.children];
  for (const a of links) a.hidden = false;
  const gap = parseFloat(getComputedStyle(nav).columnGap);
  const widths = links.map((a) => a.getBoundingClientRect().width + gap);
  const active = links.indexOf(nav.querySelector("[aria-current]"));
  let space = nav.clientWidth + gap - (widths[active] ?? 0);
  for (const [i, a] of links.entries()) {
    if (i === active) continue;
    space -= widths[i];
    a.hidden = space < 0;
  }
}

let observer;
export function mountNavigation(main, current) {
  observer?.disconnect();
  const keys = [...shortcuts];
  if (entries.has(current) && !keys.includes(current)) keys.push(current);
  main.innerHTML = `<div class="navBar">
    <nav aria-label="常用栏目">${keys.map((key) => link(key, current)).join("")}</nav>
    <button id="browse" aria-expanded="false" aria-controls="directory">${icon("grid")}目录</button>
    <div hidden id="directory" role="navigation" aria-label="全部栏目">${directory({ current })}</div>
  </div><article></article>`;
  const nav = main.querySelector("nav");
  const button = main.querySelector("#browse");
  const panel = main.querySelector("#directory");
  button.onclick = () => {
    if (!panel.hidden) return closeDirectory();
    panel.hidden = false;
    button.setAttribute("aria-expanded", "true");
    const active = panel.querySelector("[aria-current]");
    panel.scrollTop = active
      ? active.offsetTop - (panel.clientHeight - active.offsetHeight) / 2
      : 0;
  };
  nav.onkeydown = (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    const step =
      event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const links = [...nav.querySelectorAll("a:not([hidden])")];
    links[links.indexOf(event.target) + step]?.focus();
  };
  button.onkeydown = (event) => {
    if (event.key !== "ArrowDown") return;
    event.preventDefault();
    if (panel.hidden) button.click();
    (panel.querySelector("[aria-current]") || panel.querySelector("a")).focus();
  };
  nav.parentElement.onfocusout = ({ relatedTarget }) => {
    if (
      relatedTarget &&
      relatedTarget !== button &&
      !panel.contains(relatedTarget)
    )
      closeDirectory();
  };
  // 新页面插入后立即收起放不下的链接，避免首帧撑宽页面。
  fitLinks(nav);
  observer = new ResizeObserver(() => fitLinks(nav));
  observer.observe(nav);
}

export function closeDirectory(restoreFocus = false) {
  const panel = document.querySelector("#directory");
  if (!panel || panel.hidden) return;
  const button = document.querySelector("#browse");
  panel.hidden = true;
  button.setAttribute("aria-expanded", "false");
  if (restoreFocus) button.focus({ preventScroll: true });
}
