import { dayIndex, dayURL } from "../../journey.js";
import { directory } from "../../navigation.js";
import { pathFor } from "../../routes.js";
import { byId, groups, items, inGroup } from "../../data.js";
import { highlight, keywords, searchIndex } from "../../search.js";
import { bindDictionary } from "../../search-view.js";
import { terms, course, promptTerms } from "../guide.js";
import { trackStatus, studyLink, related, done } from "../shelf.js";
import {
  toolbar,
  toggle,
  btn,
  icon,
  link,
  select,
  seq,
  read,
  write,
  note,
} from "../ui.js";

function route(s) {
  const completed = new Set(
    read("musicDays", []).filter(
      (n) => Number.isInteger(n) && n >= 0 && n < course.length,
    ),
  );
  const pending = () => course.findIndex((day, n) => !completed.has(n));
  let current =
    dayIndex(new URLSearchParams(location.search)) ?? Math.max(0, pending());
  s.html(`<div class="pane" data-pager><div class="sectionHeading"><strong data-id="summary"></strong>${btn("today", "定位未完成")}</div>
 <div class="calendar">${course.map(([name], i) => `<button data-day="${i}" title="${name}" aria-label="第 ${i + 1} 天 ${name}">${i + 1}</button>`).join("")}</div>
 <div class="dayCard" data-id="day"></div>
 ${toolbar(btn("prev", "前一天"), toggle("finish", "完成今天"), btn("next", "下一天"))}
 </div>${note("只有点击完成才会记入计划。每天的练习和单个条目的学习进度分别保存，你可以按自己的节奏安排。")}`);
  function draw() {
    const url = new URL(location.href);
    if (url.searchParams.has("day") || current !== Math.max(0, pending())) {
      url.searchParams.set("day", current + 1);
      history.replaceState(history.state, "", url);
    }
    const [title, links, goal] = course[current];
    write("musicLastStudy", { id: "13-1", query: "day=" + (current + 1) });
    s.el("summary").textContent =
      "已完成 " + completed.size + " / " + course.length + " 天";
    s.el("today").disabled = pending() < 0;
    s.all("[data-day]").forEach((b, i) => {
      b.setAttribute("aria-pressed", i === current);
      b.classList.toggle("finished", completed.has(i));
      b.innerHTML = i + 1 + (completed.has(i) ? icon("check") : "");
    });
    s.el("day").innerHTML =
      `<div class="result">第 ${current + 1} 天 · ${title}</div><p>${goal}</p>
  <div class="lessons">${links
    .split(" ")
    .map(
      (id) =>
        `<a href="${dayURL(id, current)}"><span>${byId.get(id).name}</span><small>${trackStatus(id)}</small></a>`,
    )
    .join("")}</div>`;
    s.el("prev").disabled = current === 0;
    s.el("next").disabled = current === course.length - 1;
    s.el("finish").setAttribute("aria-pressed", completed.has(current));
    s.el("finish").innerHTML = completed.has(current)
      ? icon("check") + "已完成"
      : "完成今天";
  }
  s.on(s.$(".calendar"), "click", (e) => {
    const day = e.target.closest("[data-day]");
    if (day) {
      current = +day.dataset.day;
      draw();
    }
  });
  s.click("today", () => {
    current = Math.max(0, pending());
    draw();
  });
  s.click("next", () => {
    current++;
    draw();
  });
  s.click("prev", () => {
    current--;
    draw();
  });
  s.click("finish", () => {
    if (completed.has(current)) completed.delete(current);
    else completed.add(current);
    write("musicDays", [...completed]);
    draw();
  });
  draw();
}
function glossary(s) {
  const pool = [
    ...terms,
    ...promptTerms.map(([, zh, en, body, id]) => [zh, en, body, id]),
    ...items.map((x) => [x.name, x.en, x.tip, x.id]),
  ];
  const dictionary = [
    ...new Map(pool.reverse().map((row) => [row[0], row])).values(),
  ].sort((a, b) => a[0].localeCompare(b[0], "zh"));
  const find = searchIndex(dictionary, (row) => row.slice(0, 3));
  let limit = 20;
  s.html(
    toolbar(
      '<input type="search" data-id="query" placeholder="例如 ADSR、行板、Jazz" aria-label="查词">',
      select(
        "group",
        "栏目",
        [["", "全部"], ...groups.map((g, i) => [i, g])],
        "",
      ),
      '<span data-id="amount" role="status"></span>',
    ) +
      '<div class="dictionary"></div>' +
      toolbar(btn("more", "再显示 20 个")),
  );
  function show() {
    const q = keywords(s.val("query")),
      g = s.val("group");
    const subset = find(q).filter(
      ({ item }) => !g || byId.get(item[3])?.g === +g,
    );
    count(subset.length);
    s.el("more").hidden = limit >= subset.length;
    s.$(".dictionary").innerHTML = subset
      .slice(0, limit)
      .map(
        ({ item: [zh, en, body, id] }) =>
          `<div><div><strong>${highlight(zh, q)}</strong><br><small>${highlight(en, q)}</small></div><div>${highlight(body, q)}</div>${studyLink(id)}</div>`,
      )
      .join("");
  }
  const count = bindDictionary(s, "query", () => {
    limit = 20;
    show();
  });
  s.click("more", () => {
    limit += 20;
    show();
  });
  show();
}
function knowledge(s) {
  let mode = 1,
    current = byId.get("2-0"),
    history = [];
  s.html(`<div class="pane">${toolbar(toggle("mode0", "分类"), toggle("mode1", "关系", true), toggle("mode2", "进度"))}
 <div class="knowledgeView"></div></div>`);
  const view = s.$(".knowledgeView");
  function graph() {
    const near = related(current),
      reverse = items
        .filter((x) => related(x).includes(current.id))
        .map((x) => x.id);
    const ids = [...new Set([...near, ...reverse])].filter(
      (id) => id !== current.id,
    );
    const around = ids.slice(0, 8);
    const points = around.map((id, i) => {
      const a = (i * Math.PI * 2) / around.length;
      return { id, x: 50 + 35 * Math.sin(a), y: 50 - 37 * Math.cos(a) };
    });
    view.innerHTML =
      toolbar(
        select("category", "栏目", groups, current.g),
        select(
          "topic",
          "知识点",
          inGroup(current.g).map((x) => [x.id, x.name]),
          current.id,
        ),
        btn("last", "上个节点"),
      ) +
      `<div class="mindMap"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${points.map((p) => `<path d="M50 50L${p.x} ${p.y}" stroke="#a5bcb2" stroke-width=".4" fill="none"/>`).join("")}</svg>
   <a class="hub" href="${pathFor(current.id)}">${current.name}</a>
   ${points.map(({ id, x, y }) => `<button data-hop="${id}" style="left:${x}%;top:${y}%">${byId.get(id).name}</button>`).join("")}
   </div><p><strong>${current.name} · ${trackStatus(current.id)}</strong>　${current.tip}</p>
   ${toolbar(link(current.id, "打开条目"), ...ids.slice(8).map((id) => btn("to-" + id, byId.get(id).name)))}` +
      note(
        "点外围节点继续探索，点中心进入课程。连线表示适合关联学习，也包括引用该条目的课程。",
      );
    s.el("last").disabled = !history.length;
    s.el("category").onchange = () => go(inGroup(s.num("category"))[0].id);
    s.el("topic").onchange = () => go(s.val("topic"));
    s.el("last").onclick = () => {
      current = history.pop();
      graph();
    };
  }
  function go(id) {
    history.push(current);
    current = byId.get(id);
    mode = 1;
    draw();
  }
  function listMode() {
    const selected = s.num("status");
    const matches = items.filter(
      (x) =>
        trackStatus(x.id) === ["已学完", "学习中", "未开始"][selected] &&
        (!s.val("cat") || s.num("cat") === x.g),
    );
    s.$(".lessons").innerHTML =
      matches
        .map(
          (x) =>
            `<a href="${pathFor(x.id)}"><span>${x.name}</span><small>${groups[x.g]}</small></a>`,
        )
        .join("") || note("当前条件下没有条目。");
  }
  function draw() {
    seq(3).forEach((k) =>
      s.el("mode" + k).setAttribute("aria-pressed", k === mode),
    );
    if (mode === 1) return graph();
    if (mode === 0) {
      view.innerHTML = directory({ progress: done });
      return;
    }
    view.innerHTML =
      toolbar(
        select("status", "学习状态", ["已学完", "学习中", "未开始"], 1),
        select(
          "cat",
          "栏目",
          [["", "全部"], ...groups.map((g, i) => [i, g])],
          "",
        ),
      ) + '<div class="lessons"></div>';
    s.el("status").onchange = s.el("cat").onchange = listMode;
    listMode();
  }
  seq(3).forEach((i) =>
    s.click("mode" + i, () => {
      mode = i;
      draw();
    }),
  );
  s.on(view, "click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const id =
      b.dataset.hop ||
      ((b.dataset.id || "").startsWith("to-") ? b.dataset.id.slice(3) : null);
    if (id) go(id);
  });
  draw();
}
export const views = { course: route, glossary, knowledge };
