import { drills, challenges } from "../practice/catalog.js";
import { elements } from "../elements/catalog.js";
import { pieces } from "./dissection/pieces.js";
import { favorites, listened, mergeSounds } from "../sounds/shelf.js";
import { sounds, soundById } from "../sounds/catalog.js";
import { groupPath, pathFor } from "../routes.js";
import { byId, items, groups, inGroup } from "../data.js";
import { read, write, saveFile, icon, link } from "./ui.js";
import { genres } from "../genres.js";

const valid = (list) =>
  Array.isArray(list) ? [...new Set(list.filter((id) => byId.has(id)))] : [];
export const done = new Set(valid(read("musicProgress", [])));
export const saved = new Set(valid(read("musicSaved", [])));
export const recent = valid(read("musicRecent", []));
export const started = (id) => recent.includes(id);
export function visit(id) {
  const index = recent.indexOf(id);
  if (index !== -1) recent.splice(index, 1);
  recent.unshift(id);
  write("musicRecent", recent);
}
export function trackStatus(id) {
  return done.has(id) ? "已学完" : started(id) ? "学习中" : "未开始";
}
export function mark(id, collection = done) {
  if (collection.has(id)) collection.delete(id);
  else collection.add(id);
  write(collection === done ? "musicProgress" : "musicSaved", [...collection]);
}
export function studyLink(id) {
  const item = byId.get(id);
  return item ? link(id, item.name) : "";
}
const curated = {
  ...Object.fromEntries(drills.map((d, i) => ["12-" + (6 + i), d.links])),
  ...Object.fromEntries(
    challenges.map((c, i) => ["17-" + i, [...c.links, "11-1"]]),
  ),
  ...Object.fromEntries(
    pieces.map((p, i) => ["16-" + i, [...p.links, "10-0", "7-2"]]),
  ),
  "0-10": ["16-0", "0-0", "7-2", "10-2", "11-5"],
  "1-13": ["1-0", "1-12", "11-3"],
  "1-14": ["1-10", "13-5", "3-19"],
  "3-19": ["3-15", "6-0", "13-5", "1-14"],
  "4-13": ["6-13", "6-2", "4-11"],
  "11-5": ["11-1", "11-4", "11-0", "15-3"],
  "13-6": ["1-12", "13-4", "13-5"],
  "0-0": ["7-2", "10-0", "11-0"],
  "0-1": ["8-0", "11-1"],
  "0-2": ["4-11", "12-4"],
  "0-3": ["8-1", "8-4"],
  "0-4": ["13-4", "6-6", "1-11"],
  "0-5": ["6-7", "6-9"],
  "0-6": ["11-3", "6-0"],
  "0-7": ["7-2", "11-0"],
  "0-8": ["8-0", "14-2"],
  "0-9": ["13-4", "7-0"],
  "1-0": ["3-15", "6-8"],
  "1-1": ["1-10", "11-3"],
  "1-6": ["1-11", "11-2"],
  "1-9": ["11-0", "1-10"],
  "2-0": ["3-1", "3-15", "8-1", "14-0"],
  "2-5": ["13-4", "14-4", "14-6"],
  "2-9": ["6-10", "5-16", "5-43"],
  "3-6": ["3-18", "12-1", "6-12"],
  "3-11": ["8-1", "6-11"],
  "3-12": ["8-1", "12-2"],
  "3-13": ["8-4", "5-20"],
  "3-14": ["8-1", "6-11"],
  "3-15": ["3-16", "3-17", "6-0"],
  "4-10": ["3-16", "14-1", "14-10"],
  "4-11": ["5-20", "5-12"],
  "4-12": ["12-4", "4-8"],
  "6-0": ["3-15", "3-17", "8-0"],
  "6-1": ["4-10", "6-7", "6-9"],
  "6-2": ["4-11", "11-1", "7-2"],
  "6-3": ["8-1", "6-11"],
  "6-4": ["8-2", "8-3"],
  "6-5": ["1-10", "11-2"],
  "6-6": ["13-5", "12-3"],
  "6-7": ["6-1", "6-9"],
  "6-8": ["1-0", "3-15"],
  "6-9": ["3-16", "11-3"],
  "6-10": ["2-9", "6-8"],
  "6-11": ["8-1", "6-3"],
  "6-12": ["8-3", "8-4"],
  "6-13": ["6-2", "12-4"],
  "7-0": ["7-2", "15-1", "9-1"],
  "7-1": ["7-3", "7-4"],
  "7-2": ["11-0", "10-0"],
  "7-3": ["13-3", "7-1"],
  "7-4": ["7-1", "12-3"],
  "8-0": ["11-1", "3-18"],
  "8-1": ["3-14", "8-4", "12-2"],
  "8-2": ["8-3", "12-5"],
  "8-3": ["8-2", "6-12"],
  "8-4": ["9-1", "10-2"],
  "9-0": ["9-1", "9-2"],
  "9-1": ["8-4", "7-0"],
  "9-2": ["15-0", "10-0"],
  "10-0": ["10-1", "10-2"],
  "10-1": ["14-3", "14-6"],
  "10-2": ["11-7", "11-1", "11-0"],
  "11-0": ["11-3", "1-9"],
  "11-6": ["11-4", "11-1", "12-13", "6-8"],
  "11-7": ["11-1", "10-2", "11-6", "11-5"],
  "11-1": ["11-7", "11-6", "8-4", "10-2"],
  "11-2": ["1-11", "1-10"],
  "11-3": ["1-10", "11-0"],
  "11-4": ["11-6", "15-3", "1-10"],
  "12-0": ["1-0", "3-6"],
  "12-1": ["3-18", "3-6"],
  "12-2": ["8-1", "6-11"],
  "12-3": ["6-6", "13-4"],
  "12-4": ["6-7", "6-2"],
  "12-5": ["8-2", "3-8"],
  "13-0": ["13-1", "13-2"],
  "13-1": ["13-0", "13-2"],
  "13-2": ["13-0", "15-4"],
  "13-3": ["7-3", "7-1"],
  "13-4": ["13-5", "6-6"],
  "13-5": ["13-4", "12-3"],
  "15-0": ["15-4", "9-2"],
  "15-1": ["7-0", "15-0"],
  "15-2": ["7-4", "15-4"],
  "15-3": ["1-10", "11-4"],
  "15-4": ["13-2", "15-0"],
};
export function related(item) {
  const { id, g, i } = item;
  let links =
    curated[id] ??
    {
      1: ["1-10", "11-2", "1-11"],
      2: ["6-6", "13-5", "12-3"],
      3: i < 7 ? ["3-15", "3-18", "6-0"] : ["8-2", "8-3", "12-5"],
      4: ["6-2", "4-10", "12-4"],
      14: ["8-0", "13-4", "10-1"],
    }[g] ??
    [];
  if (g === 5) {
    const d = genres[i];
    links = [
      ...d.related.split(" ").map((x) => "5-" + x),
      ...d.instruments
        .split(" ")
        .map((n) => inGroup(2).find((x) => x.name === n)?.id),
      "3-" + d.theory,
      "4-" + d.rhythm,
      "7-1",
      "7-3",
    ];
  }
  if (g === 2 && [0, 9, 5, 16, 19, 23].includes(i)) links = ["13-6", ...links];
  if (g === 2)
    links = links.concat(
      inGroup(5)
        .filter((x) => genres[x.i].instruments.split(" ").includes(item.name))
        .map((x) => x.id),
    );
  return valid(links).filter((x) => x !== id);
}
export const sections = [
  ["从听到懂", [0, 1, 3, 4]],
  ["乐器与曲风", [2, 5, 7, 14, 16]],
  ["写作与编曲", [8, 9, 10, 11]],
  ["练习与工具", [6, 12, 17, 13, 15]],
];
export function directory() {
  return `<div class="directory">${sections.map(([name, numbers]) => `<div><h3>${name}</h3>${numbers.map((n) => `<a href="${groupPath(n)}">${groups[n]} <small>${inGroup(n).length}</small></a>`).join("")}${numbers.includes(2) ? `<a href="${pathFor("sounds")}">声音图鉴 <small>${sounds.length}</small></a><a href="/elements">音乐元素与创作技法 <small>${elements.length}</small></a><a href="/boards">我的灵感板</a>` : ""}</div>`).join("")}</div>`;
}
let libraryTab,
  spaceMessage = "";
function restored(data) {
  for (const [set, values] of [
    [done, data.musicProgress],
    [saved, data.musicSaved],
    [favorites, data.soundFavorites?.filter((id) => soundById.has(id))],
  ]) {
    set.clear();
    for (const value of values ?? []) set.add(value);
  }
  recent.splice(0, recent.length, ...(data.musicRecent ?? []));
  listened.splice(
    0,
    listened.length,
    ...(data.soundHistory?.filter((id) => soundById.has(id)) ?? []),
  );
  libraryTab = undefined;
  spaceMessage = "恢复完成，记录和原件已保存在这个浏览器。";
  document.dispatchEvent(new Event("progress-merged"));
}
export function library(s, cards) {
  const order = recent.filter((id) => !done.has(id));
  const sources = [
    ["收藏", [...saved].reverse()],
    ["继续学习", order],
    ["已学完", [...done].reverse()],
    ["最近浏览", recent],
  ];
  const current = sources.findIndex(([, ids]) => ids.length > 0);
  s.html(`<div class="musicSpace workshop" data-id="musicSpace"><h1>我的音乐空间</h1></div><div class="sectionHeading"><h2>我的学习</h2><div class="tools"><a class="studyLink" href="/boards">我的灵感板</a><a class="studyLink" href="/sounds?tab=saved">声音收藏 · ${favorites.size}</a>${studyLink("13-1")}${studyLink("13-0")}</div></div>
 <p>已完成 ${done.size} / ${items.length} 项，收藏 ${saved.size} 项。学习记录保存在这个浏览器。</p>
 <div class="tools">${sources.map(([title, ids], i) => `<button data-id="tab${i}">${title} · ${ids.length}</button>`).join("")}</div>
 <div id="shelf"></div>
 <details class="storageTools"><summary>学习记录备份</summary>
 <p>导出学习进度、收藏、浏览记录、声音收藏、试听历史与通识计划。导入时合并记录，保留本机已完成的内容。需要作品、练习与录音时，请使用页首的「备份与迁移」。</p>
 <div class="tools"><button data-id="export">${icon("download")}导出 JSON</button><label class="fileButton">导入 JSON<input type="file" data-id="import" accept=".json,application/json"></label></div></details>`);
  import("../space/view.js")
    .then(({ mountSpace }) => {
      if (s.signal.aborted) return;
      mountSpace(s, restored, spaceMessage);
      spaceMessage = "";
    })
    .catch(s.handle);
  function change(i) {
    const ids = sources[i][1];
    s.all("[data-id^=tab]").forEach((b, j) =>
      b.setAttribute("aria-pressed", i === j),
    );
    s.$("#shelf").innerHTML = ids.length
      ? cards(ids.map((id) => byId.get(id)))
      : `<p>这里还没有记录。打开一个条目就可以收藏，或从 ${studyLink("0-0")} 开始。</p>`;
  }
  sources.forEach((_, i) =>
    s.click("tab" + i, () => {
      libraryTab = i;
      change(i);
    }),
  );
  change(libraryTab ?? Math.max(0, current));
  s.click("export", () =>
    saveFile(
      "music-lab-progress.json",
      JSON.stringify(
        {
          format: "music-lab-v1",
          saved: [...saved],
          soundFavorites: [...favorites],
          soundHistory: listened,
          done: [...done],
          recent,
          days: read("musicDays", []),
        },
        null,
        2,
      ),
      "application/json",
    ),
  );
  s.on("import", "change", async (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 1e6)
      throw new Error("文件过大，请选择 Music Lab 的进度备份。");
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw new Error("无法读取 JSON 备份。");
    }
    if (s.signal.aborted) return;
    if (
      data?.format !== "music-lab-v1" ||
      !["saved", "done", "recent", "days"].every((k) => Array.isArray(data[k]))
    )
      throw new Error("文件格式不符，请选择导出的学习记录。");
    mergeSounds(data);
    valid(data.done).forEach((id) => done.add(id));
    valid(data.saved).forEach((id) => saved.add(id));
    recent.push(...valid(data.recent).filter((id) => !recent.includes(id)));
    write("musicProgress", [...done]);
    write("musicSaved", [...saved]);
    write("musicRecent", recent);
    write("musicDays", [
      ...new Set([
        ...read("musicDays", []),
        ...data.days.filter((n) => Number.isInteger(n) && n >= 0 && n < 30),
      ]),
    ]);
    document.dispatchEvent(new Event("progress-merged"));
  });
}
