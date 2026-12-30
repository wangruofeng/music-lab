import { byId, inGroup } from "../data.js";
import { checkProject, voices } from "../studio/project.js";
import { checkSong } from "../song/model.js";
import { validRow, moodWords } from "../elements/boards.js";
import { challenges } from "../practice/catalog.js";
import { questions } from "../practice/questions.js";
import { segments } from "../studio/forms.js";
import { training, goals } from "./paths.js";

const obj = (x) => x !== null && typeof x === "object" && !Array.isArray(x);
const int = (v, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  Number.isSafeInteger(v) && v >= min && v <= max;
const str = (v) => typeof v === "string";
const list = (x, test) => Array.isArray(x) && x.every(test);
const textArray = (x) => list(x, str);
const board = (b) =>
  obj(b) &&
  str(b.name) &&
  str(b.notes) &&
  (b.noDrums == null || typeof b.noDrums === "boolean") &&
  int(b.bpm, 190, 45) &&
  int(b.shift, 12, -12) &&
  list(
    b.rows,
    (r) => validRow(r) && str(r.id) && (r.version == null || str(r.version)),
  ) &&
  list(b.moods, (m) => str(m) && Object.hasOwn(moodWords, m));
const soundId = (id) => str(id) && /^sound:[a-z0-9-]+$/.test(id);
const limits = {
  "7-4": inGroup(5).length,
  "12-3": inGroup(2).length,
  "12-0": 2,
  "12-1": 13,
  "12-2": 14,
  "12-5": 13,
};
const note = (n) =>
  obj(n) &&
  int(n.n, 127) &&
  Number.isFinite(n.at) &&
  n.at >= 0 &&
  Number.isFinite(n.len) &&
  n.len > 0 &&
  Number.isFinite(n.gain) &&
  n.gain >= 0 &&
  n.gain <= 1 &&
  [n.freeAt, n.freeLen].every((v) => v == null || Number.isFinite(v));
export function validTake(t) {
  return (
    obj(t) &&
    str(t.id) &&
    /^[a-f0-9]{32}$/.test(t.id) &&
    str(t.name) &&
    int(t.updated) &&
    int(t.size, Number.MAX_SAFE_INTEGER, 1) &&
    ["audio", "mic", "midi"].includes(t.type) &&
    str(t.ext) &&
    /^[a-z0-9]{1,8}$/i.test(t.ext) &&
    voices.includes(t.voice) &&
    int(t.bpm, 190, 45) &&
    list(
      t.tracks,
      (x) =>
        obj(x) &&
        str(x.name) &&
        typeof x.drums === "boolean" &&
        list(x.raw, note) &&
        list(x.notes, note) &&
        [undefined, 0, 0.25, 0.5, 1].includes(x.grid),
    ) &&
    int(t.track, t.tracks.length - 1)
  );
}
const rules = new Map();
function rule(key, label, test, mode = "pick") {
  rules.set(key, { key, label, test, mode });
}
rule("musicGoal", "学习目标", (x) => int(x, goals.length - 1));
for (const [key, label] of [
  ["musicProgress", "已学完"],
  ["musicSaved", "学习收藏"],
  ["musicRecent", "最近浏览"],
])
  rule(key, label, (x) => list(x, (id) => byId.has(id)), "merge");
rule("musicDays", "通识计划", (x) => list(x, (n) => int(n, 29)), "merge");
rule("soundFavorites", "声音收藏", (x) => list(x, soundId), "merge");
rule(
  "soundHistory",
  "试听历史",
  (x) => list(x, soundId) && x.length <= 60,
  "merge",
);
rule(
  "musicBoards",
  "灵感板",
  (x) => obj(x) && list(x.boards, board) && int(x.active, x.boards.length - 1),
  "boards",
);
rule("studioDraft", "四小节草稿", checkProject);
rule(
  "studioProjects",
  "四小节副本",
  (x) => list(x, (p) => str(p?.title) && checkProject(p.data)),
  "merge",
);
rule("musicSongDraft", "整曲作品", checkSong);
rule(
  "songSelection",
  "所选段落",
  (x) => str(x) && /^[\w-]{1,64}$/.test(x),
  "selection",
);
rule(
  "musicSongVersions",
  "整曲版本",
  (x) => list(x, (v) => str(v?.label) && checkSong(v.song)) && x.length <= 10,
  "merge",
);
rule(
  "sight-reading",
  "识谱练习",
  (x) => int(x?.total) && int(x?.hits, x.total),
);
for (const { key, name, drill, id: trainingId } of training) {
  if (key === "sight-reading") continue;
  const ids =
    drill &&
    new Set(
      [0, 1, 2].flatMap((level) =>
        questions(drill.slug, level).map((q) => q.id),
      ),
    );
  rule(key, name, (r) => {
    const total = r?.[drill ? "attempts" : "total"];
    return (
      int(total) &&
      int(r.correct, total) &&
      list(r.wrong, (id) =>
        drill ? ids.has(id) : int(id, (limits[trainingId] ?? 80) - 1),
      ) &&
      (!r.last || (ids?.has(r.last.id) && textArray(r.last.misses)))
    );
  });
}
rule(
  "musicRhythmScores",
  "节奏模仿",
  (x) => list(x, (n) => int(n, 100)) && x.length === 3,
  "best",
);
for (const c of challenges) {
  rule("practiceProject-" + c.slug, c.name, checkProject);
  rule("challengeNote-" + c.slug, c.name + " · 复盘", str);
}
rule(
  "musicPatterns",
  "节奏型",
  (x) =>
    obj(x) &&
    Object.entries(x).every(
      ([id, r]) =>
        byId.has(id) &&
        list(r?.pattern, (p) => str(p) && /^[0-9a-f]{0,16}$/.test(p)) &&
        r.pattern.length === 3 &&
        Number.isFinite(+r.bpm),
    ),
);
rule(
  "formOrder",
  "段落顺序",
  (x) =>
    list(x, (k) => str(k) && Object.hasOwn(segments, k)) &&
    int(x.length, 16, 1),
);
rule(
  "studioPlan",
  "制作单",
  (x) =>
    obj(x) &&
    Object.entries(x).every(([key, v]) =>
      key === "title"
        ? str(v)
        : /^\d+$/.test(key) && str(v?.text) && typeof v.ready === "boolean",
    ),
);
rule(
  "musicBrief",
  "提示词设置",
  (x) =>
    obj(x) &&
    (!x.soundRefs ||
      list(x.soundRefs, (r) => soundId(r?.id) && str(r.version))) &&
    (!x.instruments ||
      list(x.instruments, (i) => int(i, inGroup(2).length - 1))) &&
    (!x.terms || list(x.terms, (i) => int(i))) &&
    (!x.blend || list(x.blend, (i) => int(i))) &&
    (!x.mood || str(x.mood)),
);
rule(
  "musicBriefEdits",
  "中英提示词",
  (x) => obj(x) && Object.values(x).every(str),
);
export function descriptor(key) {
  if (rules.has(key)) return rules.get(key);
  if (/^(workNote-|describe-|mood-note-)\d+$/.test(key))
    return { key, label: "听感笔记 " + key.split("-").at(-1), test: str };
  if (/^listeningNotes:.+:\d+:\d+$/s.test(key))
    return {
      key,
      label: "分析笔记 · " + key.split(":")[1],
      test: (x) => list(x, (n) => Number.isFinite(n?.at) && str(n.text)),
    };
}
export function validate(data) {
  if (!obj(data)) throw new Error("未找到有效的个人数据。");
  for (const [key, value] of Object.entries(data)) {
    const field = descriptor(key);
    if (!field || !field.test(value))
      throw new Error("数据格式不符 · " + (field?.label || "未知字段"));
  }
}
