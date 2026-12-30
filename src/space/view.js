import { goalIndex, goalURL } from "../journey.js";
import { pathFor } from "../routes.js";
import { items } from "../data.js";
import { challenges } from "../practice/catalog.js";
import { listTakes } from "../capture/store.js";
import { soundById } from "../sounds/catalog.js";
import { carry } from "../studio/transfer.js";
import {
  btn,
  esc,
  icon,
  link,
  storageEntries,
  toggle,
  toolbar,
  write,
} from "../studio/ui.js";
import { barCount, example } from "../song/model.js";
import { goals, route, assessment, performance } from "./paths.js";
import { descriptor } from "./schema.js";
import { issues } from "./references.js";
import { bindBackup, backupPanel, size } from "./backup-view.js";
import "./space.css";

const row = (name, detail, action) =>
  `<div class="spaceRow"><div><strong>${esc(name)}</strong><small>${esc(detail)}</small></div>${action}</div>`;
const open = (type, index, text = "打开") =>
  `<button data-open-space="${type}" data-index="${index}">${text}</button>`;
const review = (r) => open("review", r.id, "错题重练");
const go = (id, text, goal) =>
  `<a class="studyLink" href="${goalURL(id, goal)}">${esc(text)}</a>`;
function overview(data, stats) {
  const goal = data.musicGoal ?? 0;
  const { path, suggestion, reason } = route(data, stats);
  return `<div class="spaceNext"><div><small>下一步</small><h3>${esc(suggestion.name)}</h3><p>${esc(suggestion.action)}</p><small>${esc(reason)}</small></div>${suggestion.wrong ? review(suggestion) : go(suggestion.id, "去体验", goal)}</div>
 <ol class="spacePath">${path.map(({ id, name, done, action }, i) => `<li><a href="${goalURL(id, goal)}" title="${esc(action)}" class="${done ? "finished" : id === suggestion.id ? "current" : ""}"><b>${done ? icon("check") : i + 1}</b>${esc(name)}</a></li>`).join("")}</ol>
 <small>学习条目以手动标记为准，寻找灵感按声音收藏、节奏型和板上笔记判断。</small>`;
}
function practice(data, stats) {
  const scores = data.musicRhythmScores;
  const rows = stats.rows.toSorted(
    (a, b) => b.wrong - a.wrong || b.total - a.total,
  );
  return `<p>以下按整题统计。每项答满 5 题后显示答对比例，错题可直接重练。标记学完不会改变答题结果。</p>
 ${rows.map((r) => row(r.name, `${r.correct} / ${r.total} 题答对 · ${assessment(r)}${r.wrong ? " · 待复习 " + r.wrong + " 题" : ""}`, r.wrong ? review(r) : link(r.id, r.total ? "继续练" : "开始练"))).join("")}
 ${row("节奏模仿", scores ? "各级最佳 · " + scores.join(" / ") + " 分" : "尚未评估", link("12-4", "去跟拍"))}`;
}
function isExample(song) {
  const score = (s) =>
    JSON.stringify(s, (k, v) => (k === "id" ? undefined : v));
  return song && score(song) === score(example());
}
function creations(data, takes, unavailable) {
  const song = data.musicSongDraft,
    boards = data.musicBoards?.boards ?? [],
    versions = data.musicSongVersions ?? [],
    copies = data.studioProjects ?? [];
  const missing = issues(data, takes);
  const info = (s) =>
    s.sections.length +
    " 段 · " +
    s.sections.reduce((sum, b) => sum + barCount(b), 0) +
    " 小节 · " +
    s.bpm +
    " BPM";
  const draft = data.studioDraft;
  return `${unavailable ? "<p class='warning'>浏览器无法读取速记原件，请检查本机存储权限。</p>" : missing.length ? `<p class="warning">有 ${missing.length} 个素材引用需要检查 · ${missing.map(esc).join("、")}。请打开对应工程，替换或关闭缺失素材。</p>` : ""}
 <h3>作品与版本</h3>
 ${row(song?.title ?? "还没有整曲", song ? (isExample(song) ? "教学示例 · " : "当前作品 · ") + info(song) : "把四小节片段编成一首歌。", link("11-7", "作品编排"))}
 ${versions.map((v, i) => row(v.label, v.song.title + " · " + info(v.song), open("version", i, "查看版本"))).join("")}
 ${row("四小节草稿", draft ? draft.bpm + " BPM · " + (draft.clips?.length ?? 0) + " 条采样" : "从旋律或鼓点开始。", link("11-1", "工作台"))}
 ${copies.map((p, i) => row(p.title, p.data.bpm + " BPM · 独立副本", open("project", i, "载入副本"))).join("")}
 ${challenges.map((c, i) => (data["practiceProject-" + c.slug] || data["challengeNote-" + c.slug] ? row(c.name, "挑战草稿与复盘", data["practiceProject-" + c.slug] ? `<a class="studyLink" href="${pathFor("11-1")}?challenge=${c.slug}&amp;resume=1">继续挑战</a>` : link("17-" + i, "继续挑战")) : "")).join("")}
 ${data.studioPlan ? row(data.studioPlan.title || "制作单", "制作笔记", link("11-5", "继续制作")) : ""}
 ${data.musicBrief || data.musicBriefEdits ? row("音乐提示词", "中英草稿", link("15-0", "继续编辑")) : ""}
 <div class="sectionHeading"><h3>灵感板 · ${boards.length}</h3>${link("boards", "管理灵感板")}</div>
 ${boards.map((b, i) => row(b.name, b.rows.length + " 项素材 · " + b.bpm + " BPM", open("board", i))).join("")}
 <div class="sectionHeading"><h3>录音与 MIDI · ${takes.length}</h3>${link("11-6", "管理速记")}</div>
 <p>本机原件共 ${size(takes.reduce((n, t) => n + t.size, 0))}。可在灵感速记下载或删除。</p>
 ${takes.map((t, i) => row(t.name || "未命名", new Date(t.updated).toLocaleString("zh-CN") + " · " + size(t.size), open("take", i))).join("")}`;
}
function favorites(data) {
  const sounds = (data.soundFavorites ?? [])
    .map((id) => soundById.get(id))
    .filter(Boolean);
  return `<div class="sectionHeading"><h3>收藏的声音 · ${sounds.length}</h3><a class="studyLink" href="/sounds?tab=saved">管理声音收藏</a></div>
 ${toolbar(...sounds.toReversed().map((x) => link(x.id, x.name)))}
 <h3>最近试听</h3>${toolbar(
   ...(data.soundHistory ?? [])
     .map((id) => soundById.get(id))
     .filter(Boolean)
     .map((x) => link(x.id, x.name)),
 )}`;
}
export function mountSpace(s, after, message) {
  const host = s.el("musicSpace");
  let data = {},
    invalid = false;
  try {
    for (const [key, text] of storageEntries((k) => !!descriptor(k))) {
      try {
        const value = JSON.parse(text);
        if (descriptor(key).test(value)) data[key] = value;
        else invalid = true;
      } catch {
        invalid = true;
      }
    }
  } catch {
    invalid = true;
  }
  const params = new URLSearchParams(location.search);
  const selected = goalIndex(params);
  const savedGoal = data.musicGoal;
  // 带参数的链接只预览路径，用户点选目标后才持久化。
  if (selected != null) data.musicGoal = selected;
  const stats = performance(data),
    done = data.musicProgress?.length ?? 0;
  let takes = [],
    unavailable = false,
    tab = 0;
  const versions = data.musicSongVersions?.length ?? 0;
  const projects =
    (data.studioProjects?.length ?? 0) +
    Number(!!data.studioDraft) +
    Number(!!data.musicSongDraft && !isExample(data.musicSongDraft)) +
    challenges.filter((c) => data["practiceProject-" + c.slug]).length;
  host.innerHTML = `<div class="sectionHeading"><h1>我的音乐空间</h1><button data-id="backupToggle" aria-expanded="false">${icon("download")}备份与迁移</button></div>
 ${message ? '<p role="status">' + esc(message) + "</p>" : ""}
 ${invalid ? "<p class='warning'>部分本机记录无法读取，已保留原数据。</p>" : ""}
 ${backupPanel()}
 <div class="spaceStats">
 ${toggle("space0", `当前目标<strong data-id="goalProgress"></strong><small>通识计划 · ${data.musicDays?.length ?? 0} / 30 天</small><progress data-id="goalMeter" aria-label="当前路径进度"></progress>`, true)}
 ${toggle("space1", `练习表现<strong>${assessment(stats)}</strong><small>${stats.correct} / ${stats.total} 题答对 · ${stats.wrong} 题待复习</small>`)}
 ${toggle("space2", `创作经历<strong>${projects} 份工程</strong><small data-id="takeStats">${versions} 个版本 · ${data.musicBoards?.boards.length ?? 0} 块灵感板</small>`)}
 </div>
 <section data-id="learning"><div class="sectionHeading"><h2>我的学习路径</h2>${link("13-1", "30 天音乐通识")}</div>
 ${toolbar(...goals.map(([name], i) => toggle("goal" + i, name, (data.musicGoal ?? 0) === i)))}
 ${selected != null && selected !== savedGoal ? '<p data-id="previewGoal">正在预览这条路径。点击上方目标即可设为长期目标。</p>' : ""}
 <div data-id="path"></div><details class="soundShelf"><summary>全站探索记录 · ${done} / ${items.length}</summary><p>包含乐器、曲风和工具等全部学习条目。可按兴趣选学，通识计划单独记录。</p></details></section>
 <section data-id="practice" hidden><h2>练习记录</h2>${practice(data, stats)}</section>
 <section data-id="creations" hidden></section>
 <details class="soundShelf"><summary>声音收藏与试听 · ${data.soundFavorites?.length ?? 0} 条收藏</summary>${favorites(data)}</details>`;
  const draw = () => {
    const { name, path } = route(data, stats);
    const count = path.filter((x) => x.done).length;
    s.el("goalProgress").textContent =
      name + " · " + count + " / " + path.length;
    s.el("goalMeter").max = path.length;
    s.el("goalMeter").value = count;
    s.el("path").innerHTML = overview(data, stats);
  };
  draw();
  goals.forEach((_, i) =>
    s.click("goal" + i, () => {
      data.musicGoal = i;
      write("musicGoal", i);
      s.el("previewGoal")?.remove();
      write("musicLastStudy", {});
      history.replaceState(history.state, "", goalURL("library", i));
      goals.forEach((_, j) => (s.el("goal" + j).ariaPressed = String(i === j)));
      draw();
    }),
  );
  const archive = () =>
    (s.el("creations").innerHTML = creations(data, takes, unavailable));
  const panels = ["learning", "practice", "creations"];
  panels.forEach((_, i) =>
    s.click("space" + i, () => {
      tab = i;
      const tabURL = [
        data.musicGoal == null
          ? "/library"
          : goalURL("library", data.musicGoal),
        "/library?tab=practice",
        "/library?tab=projects",
      ];
      history.replaceState(history.state, "", tabURL[i]);
      panels.forEach((key, j) => {
        s.el(key).hidden = i !== j;
        s.el("space" + j).ariaPressed = String(i === j);
      });
      if (tab === 2) archive();
    }),
  );
  if (params.get("tab") === "projects") s.el("space2").click();
  if (params.get("tab") === "practice") s.el("space1").click();
  listTakes()
    .then((rows) => {
      if (s.signal.aborted) return;
      takes = rows.sort((a, b) => b.updated - a.updated);
      s.el("takeStats").textContent += " · " + takes.length + " 份速记";
      if (tab === 2) archive();
    })
    .catch(() => {
      unavailable = true;
      if (!s.signal.aborted && tab === 2) archive();
    });
  s.on(host, "click", (e) => {
    const b = e.target.closest("[data-open-space]");
    if (!b) return;
    const { openSpace: type, index } = b.dataset;
    if (type === "review") return carry(index, { type: "review" });
    if (type === "take") return carry("11-6", { type, id: takes[index].id });
    if (type === "board") return carry("boards", { type, index: +index });
    if (type === "version")
      return carry("11-7", { type, version: data.musicSongVersions[index] });
    if (type === "project")
      return carry("11-1", {
        type,
        name: data.studioProjects[index].title,
        project: data.studioProjects[index].data,
      });
  });
  bindBackup(s, after);
}
