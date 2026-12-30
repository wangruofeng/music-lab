import { rememberEdit } from "../space/last-edit.js";
import { byId } from "../data.js";
import { soundById, canUse } from "../sounds/catalog.js";
import { makeClip, maxClips } from "../sounds/clips.js";
import { soundBrief } from "../sounds/brief.js";
import { read, write } from "../studio/ui.js";
import { defaults, voices } from "../studio/project.js";
import { elementById } from "./catalog.js";
import { stamp } from "./engine.js";

export const moodWords = {
  平静: "tranquil",
  温暖: "warm",
  怀旧: "nostalgic",
  孤独: "lonely",
  明快: "bright",
  紧张: "tense",
  梦幻: "dreamy",
  神秘: "mysterious",
  轻松: "relaxed",
  热烈: "exuberant",
  忧郁: "melancholic",
};
export function lookup(id) {
  const item = byId.get(id);
  if ([2, 5].includes(item?.g)) return item;
  return elementById.get(id) ?? soundById.get(id);
}
export function blank(name = "我的灵感") {
  return { name, bpm: 100, shift: 0, notes: "", moods: [], rows: [] };
}
export function pin(id, options = {}) {
  const s = soundById.get(id);
  return { id, ...(s ? { version: s.version } : {}), ...options, note: "" };
}
export function rain() {
  const b = blank("雨夜城市");
  b.bpm = 76;
  b.moods = ["孤独", "温暖", "怀旧"];
  b.notes = "让雨声衬着电钢琴，留出每句末尾的空白。";
  b.rows = [
    "sound:windshield-rain",
    "2-2",
    "5-12",
    "element:chords-evening-cycle",
    "element:beat-back-seat",
    "element:comp-sparse-stabs",
    "element:motif-delayed-answer",
  ].map((id) => pin(id));
  return b;
}
const validNum = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const pairRef = (id) => soundById.has(id) || byId.get(id)?.g === 2;
export function validRow(row) {
  if (!row || typeof row.note !== "string") return false;
  if (row.id === "sound-compare")
    return (
      [row.a, row.b].every(pairRef) &&
      row.a !== row.b &&
      Array.isArray(row.levels) &&
      row.levels.length === 2 &&
      row.levels.every((n) => validNum(n, 0, 100))
    );
  return (
    !!lookup(row.id) &&
    (row.voice == null || voices.includes(row.voice)) &&
    (row.shift == null || validNum(row.shift, -12, 12)) &&
    (row.bpm == null || validNum(row.bpm, 45, 190))
  );
}
export function loadBoards() {
  const data = read("musicBoards", {});
  const boards = Array.isArray(data.boards)
    ? data.boards
        .filter(
          (b) =>
            b &&
            typeof b.name === "string" &&
            typeof b.notes === "string" &&
            validNum(b.bpm, 45, 190) &&
            validNum(b.shift, -12, 12) &&
            Array.isArray(b.rows) &&
            Array.isArray(b.moods),
        )
        .map((b) => ({
          ...b,
          rows: b.rows.filter(validRow),
          moods: b.moods.filter(
            (m) => typeof m === "string" && Object.hasOwn(moodWords, m),
          ),
        }))
    : [];
  if (!boards.length) boards.push(blank());
  return {
    boards,
    active: validNum(data.active, 0, boards.length - 1) ? data.active : 0,
  };
}
export const saveBoards = (data) => write("musicBoards", data);
export function insert(b, row) {
  if (!validRow(row)) throw new Error("请重新选择素材。");
  const i = b.rows.findIndex(
    (r) =>
      r.id === row.id &&
      (row.id !== "sound-compare" || (r.a === row.a && r.b === row.b)),
  );
  if (i !== -1) {
    b.rows[i] = { ...row, note: b.rows[i].note };
    return false;
  }
  if (!b.rows.length && row.bpm && b.bpm === 100 && b.shift === 0) {
    b.bpm = row.bpm;
    b.shift = row.shift ?? 0;
  }
  b.rows.push(row);
  return true;
}
export function addPin(row, button) {
  const data = loadBoards(),
    board = data.boards[data.active];
  if (
    button.hasAttribute("data-quick") &&
    board.rows.some((r) => r.id === row.id)
  )
    return "已在灵感板 · " + board.name;
  const added = insert(board, row);
  if (saveBoards(data)) rememberEdit("boards", { index: data.active });
  const message = (added ? "已加入" : "已更新") + " · " + board.name;
  if (!button.hasAttribute("data-quick")) button.textContent = message;
  return message;
}
export function assemble(board) {
  const project = defaults(),
    used = new Set(),
    status = new Map(),
    chosen = [];
  project.bpm = board.bpm;
  project.elements = { shift: board.shift };
  const clips = [];
  let instrument;
  for (const row of board.rows) {
    const item = lookup(row.id);
    let label = "参考";
    if (elementById.has(row.id)) {
      if (!used.has(item.family)) {
        used.add(item.family);
        chosen.push([item, row]);
        label = "已编排";
      } else label = "同类备选";
    } else if (soundById.has(row.id)) {
      if (row.version !== item.version) label = "版本已变，请重新加入";
      else if (!canUse(row, "project")) label = "仅试听";
      else if (clips.length >= maxClips) label = "超出 8 轨，备选";
      else {
        clips.push(
          makeClip(item, {
            loop: item.form === "连续",
            crossfade: item.form === "连续",
            volume: Math.round(45 / Math.sqrt(clips.length + 1)),
            at: item.form === "连续" ? 0 : Math.min(60, clips.length * 8),
          }),
        );
        label = "声音轨 " + clips.length;
      }
    } else if (item?.g === 2 && voices.includes(item.i) && instrument == null) {
      instrument = item.i;
      label = "主奏";
    }
    status.set(row, label);
  }
  chosen.sort(
    ([a], [b]) => Number(a.family === "fill") - Number(b.family === "fill"),
  );
  for (const [item, row] of chosen) {
    stamp(project, item);
    if (item.track === 1 && [0, 2, 9, 13, 26, 28].includes(row.voice))
      project.elements.tone = row.voice;
    if ((item.track === 0 || item.track == null) && row.voice != null)
      project.voice = row.voice;
  }
  if (instrument != null) project.voice = instrument;
  if (clips.length) {
    project.version = 2;
    project.clips = clips;
  }
  if (board.noDrums === true) project.enabled[3] = false;
  return { project, status };
}
export function describeBoard(board) {
  const zh = [],
    en = [];
  for (const r of board.rows) {
    const item = lookup(r.id);
    if (r.id === "sound-compare") {
      zh.push(lookup(r.a).name + " 与 " + lookup(r.b).name + " 的对比");
      en.push("contrast " + lookup(r.a).en + " with " + lookup(r.b).en);
    } else if (soundById.has(r.id)) {
      if (canUse(r, "prompt")) {
        const brief = soundBrief(r);
        zh.push(brief.zh);
        en.push(brief.en);
      }
    } else if (item) {
      const chord = item.family === "chords" ? " (" + item.pattern + ")" : "";
      zh.push(item.name + chord);
      en.push(item.en + chord);
    }
  }
  const shift = board.shift > 0 ? "+" + board.shift : String(board.shift);
  const notes = [board.notes, ...board.rows.map((r) => r.note)]
    .filter(Boolean)
    .join(" / ");
  return {
    kind: "board",
    name: board.name,
    zh:
      [board.bpm + " BPM", shift + " 半音", ...board.moods, ...zh].join(" · ") +
      (notes ? "\n创作笔记　" + notes : ""),
    en: [
      board.bpm + " BPM",
      shift + " semitones",
      ...board.moods.map((m) => moodWords[m]),
      ...en,
    ].join(" · "),
  };
}

// 模板每次生成独立引用与版本。曲风只提供听感方向，不将试听录音混进作品。
export const boardTemplates = [
  [
    "海岸留白",
    72,
    "平静",
    true,
    "让海浪留在远处。试着把主奏末句删掉，让浪声回答。",
    "sound:cornwall-waves 2-82 5-19 chords-evening-cycle motif-falling-leaves comp-whole-chord",
  ],
  [
    "纸上节拍",
    108,
    "轻松",
    false,
    "用纸张和拍掌点亮反拍，保留底鼓让脚步有落点。",
    "sound:paper-cut sound:room-clap 2-26 beat-half-time fill-last-four bass-two-anchors",
  ],
  [
    "灯下拨弦",
    88,
    "怀旧",
    true,
    "让古筝带出短句，给和声换一个明亮的收尾。",
    "2-80 chords-tonic-reply motif-arch-shape comp-half-chords bass-held-root",
  ],
  [
    "交错的吉他",
    112,
    "明快",
    false,
    "先听吉他切入的间隙，再对照海莱夫与苏库斯的原始试听。",
    "5-80 5-81 2-10 beat-broken-pavement chords-bright-cycle comp-upbeat-chops bass-quarter-walk motif-three-steps",
  ],
  [
    "集市手风琴",
    104,
    "热烈",
    false,
    "用轻快短句衬托行人。试听两种手风琴舞曲，比较它们的速度。",
    "5-82 5-83 2-4 motif-valley-shape chords-tonic-reply beat-double-time fill-final-pair",
  ],
  [
    "悬念剪辑点",
    82,
    "紧张",
    false,
    "先让脚步进入，最后一拍把位置让给画面切换。",
    "sound:receding-steps 2-81 bass-eighth-drive beat-half-time chords-evening-cycle turn-beat-of-silence",
  ],
];
export function fromTemplate(index) {
  const [name, bpm, mood, noDrums, notes, ids] = boardTemplates[index];
  const b = blank(name);
  Object.assign(b, { bpm, moods: [mood], noDrums, notes });
  b.rows = ids
    .split(" ")
    .map((id) =>
      pin(id.includes(":") || /^\d+-/.test(id) ? id : "element:" + id),
    );
  return b;
}
