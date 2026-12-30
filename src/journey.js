import { challengeGroups, challenges } from "./practice/catalog.js";
import { byId, inGroup } from "./data.js";
import { pathFor, groupPath } from "./routes.js";
import { goals } from "./space/paths.js";
import { course } from "./studio/guide.js";

export const goalURL = (id, goal) => pathFor(id) + "?goal=" + goal;
export const dayURL = (id, day) => pathFor(id) + "?day=" + (day + 1);
export function goalIndex(params) {
  const key = params.get("goal");
  if (key != null && /^\d+$/.test(key) && goals[+key]) return +key;
}
export function dayIndex(params) {
  const key = params.get("day");
  if (key && /^\d+$/.test(key) && course[key - 1]) return key - 1;
}

// 路径跟随当前地址，普通书签和搜索结果始终可以自由浏览。
export function journey(id, params) {
  const goal = goalIndex(params),
    day = dayIndex(params);
  let steps, title, back, href;
  if (goal != null) {
    [title, steps] = goals[goal];
    back = goalURL("library", goal);
    href = (key) => goalURL(key, goal);
  } else if (day != null) {
    const [name, ids] = course[day];
    title = `第 ${day + 1} 天 · ${name}`;
    steps = ids.split(" ").map((key) => [key]);
    back = dayURL("13-1", day);
    href = (key) => dayURL(key, day);
  } else return;
  const index = steps.findIndex(([key]) => key === id);
  if (index < 0) return;
  const step = (i) => {
    const key = steps[i]?.[0];
    if (!key) return;
    const source = byId.get(id);
    const bring =
      i !== index + 1
        ? ""
        : source?.g === 17 && key === "11-1"
          ? challenges[source.i].slug
          : id === "11-1" && key === "11-7"
            ? "workbench"
            : "";
    return {
      href: href(key) + (bring ? "&bring=" + bring : ""),
      name:
        byId.get(key)?.name ??
        { sounds: "声音图鉴", elements: "音乐元素", boards: "我的灵感板" }[key],
    };
  };
  return {
    goal,
    title,
    back,
    action: steps[index][1],
    position: index + 1,
    total: steps.length,
    prev: step(index - 1),
    next: step(index + 1),
  };
}

export function trailHeader(trail) {
  if (!trail) return "";
  return `<aside class="trail"><a href="${trail.back}">${trail.title} · ${trail.position} / ${trail.total}</a>
    ${trail.action ? `<span>${trail.action}</span>` : ""}
    <a href="${trail.next?.href ?? trail.back}">${trail.next ? "下一步 · " + trail.next.name : "返回查看进度"}</a></aside>`;
}

export function lessonFooter(item, trail) {
  const group =
    item.g === 17 && challengeGroups.find(([, ids]) => ids.includes(item.i));
  const list = group
    ? group[1].map((i) => byId.get("17-" + i))
    : inGroup(item.g);
  const i = list.indexOf(item);
  const neighbor = (x) => x && { name: x.name, href: pathFor(x.id) };
  const prev = trail ? trail.prev : neighbor(list[i - 1]);
  const next = trail ? trail.next : neighbor(list[i + 1]);
  const arrow = (target, rel, label, key) =>
    `<a rel="${rel}" aria-keyshortcuts="${key}" href="${target.href}" title="${target.name}">${label} · ${target.name}</a>`;
  const end = trail
    ? [trail.back, "返回查看进度"]
    : item.id === "11-7"
      ? ["/library?tab=projects", "查看我的作品"]
      : [groupPath(item.g), "返回本栏目"];
  return `<footer class="lessonFooter">${prev ? arrow(prev, "prev", "上一步", "ArrowLeft") : "<span></span>"}
    <button id="done"></button>
    ${next ? arrow(next, "next", "下一步", "ArrowRight") : `<a href="${end[0]}">${end[1]}</a>`}</footer>`;
}
