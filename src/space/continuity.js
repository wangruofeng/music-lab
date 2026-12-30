import { read, write } from "../studio/ui.js";
import { byId } from "../data.js";
import { pathFor } from "../routes.js";
import { challenges } from "../practice/catalog.js";
import { course } from "../studio/guide.js";
import { journey } from "../journey.js";

export function rememberStudy(id, trail, params) {
  if (!byId.has(id) || ["11-1", "11-6", "11-7", "13-1"].includes(id)) return;
  const query = trail
    ? trail.goal != null
      ? "goal=" + trail.goal
      : "day=" + params.get("day")
    : "";
  write("musicLastStudy", { id, query });
}

export function lastStudy(done) {
  const { id, query } = read("musicLastStudy", {});
  if (!byId.has(id)) return;
  if (id === "13-1") {
    const day = Number(new URLSearchParams(query).get("day"));
    if (Number.isInteger(day) && day >= 1 && day <= course.length) {
      const days = read("musicDays", []);
      const next = days.includes(day - 1)
        ? course.map((_, i) => i + 1).find((n) => !days.includes(n - 1))
        : day;
      if (next)
        return [
          pathFor(id) + "?day=" + next,
          "继续学习 · 30 天音乐通识",
          "第 " + next + " 天",
        ];
    }
    return;
  }
  const params = new URLSearchParams(query);
  const trail = journey(id, params);
  if (done.has(id)) {
    if (trail?.next)
      return [trail.next.href, "继续学习 · " + trail.title, trail.next.name];
    return;
  }
  const suffix = trail ? "?" + params : "";
  return [
    pathFor(id) + suffix,
    trail ? "上次学习 · " + trail.title : "上次学习",
    byId.get(id).name,
  ];
}

export function latestEdit(recent) {
  const edit = read("musicLastEdit", {});
  if (edit.key === "boards") {
    const boards = read("musicBoards", {}).boards;
    const board = boards?.[edit.index];
    if (typeof board?.name === "string")
      return [
        "/boards?resume=" + edit.index,
        "继续创作 · 灵感板",
        board.name || "未命名主题",
      ];
  }
  if (edit.key === "take" && typeof edit.id === "string")
    return [
      pathFor("11-6") + "?take=" + encodeURIComponent(edit.id),
      "继续创作 · 灵感速记",
      String(edit.title || "我的录音"),
    ];
  const drafts = [
    ["11-7", "musicSongDraft"],
    ["11-1", "studioDraft"],
    ...challenges.map((c, i) => ["17-" + i, "practiceProject-" + c.slug]),
  ].filter(([, key]) => read(key, null));
  const previous = recent.find((r) => drafts.some(([id]) => id === r));
  const active =
    drafts.find(([, key]) => key === edit.key) ??
    drafts.find(([id]) => id === previous) ??
    drafts[0];
  if (!active) return;
  const [id, key] = active,
    title = byId.get(id).name;
  if (id === "11-7")
    return [
      pathFor(id),
      "继续创作 · 整曲",
      String(read(key, {}).title || title),
    ];
  const params = new URLSearchParams();
  if (id.startsWith("17-"))
    params.set("challenge", challenges[byId.get(id).i].slug);
  if (
    edit.key === key &&
    edit.query &&
    journey(id, new URLSearchParams(edit.query))
  ) {
    const origin = new URLSearchParams(edit.query);
    for (const k of ["day", "goal"])
      if (origin.has(k)) params.set(k, origin.get(k));
  }
  params.set("resume", "1");
  const pos = read("musicView:" + key, {});
  const bar =
    Number.isInteger(pos.bar) && pos.bar >= 0 && pos.bar < 4
      ? " · 第 " + (pos.bar + 1) + " 小节"
      : "";
  return [
    pathFor("11-1") + "?" + params,
    "继续创作 · " + (id === "11-1" ? "四小节" : "挑战") + bar,
    typeof pos.title === "string" && pos.title ? pos.title : title,
  ];
}
