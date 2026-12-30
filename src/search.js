import { challenges, challengeGroups } from "./practice/catalog.js";
import { pathFor } from "./routes.js";
import { goals } from "./space/paths.js";
import { elements, elementById } from "./elements/catalog.js";
import { pieces } from "./studio/dissection/pieces.js";
import { collections, sceneById } from "./sounds/collections.js";
import { sounds, soundFields, soundById } from "./sounds/catalog.js";
import { items, groups } from "./data.js";
import { genres } from "./genres.js";
import { familyOf } from "./studio/instruments.js";
import { authorFor, composers } from "./studio/composers.js";
import { terms } from "./studio/guide.js";
import { esc } from "./studio/ui.js";

// 英文名称允许省略重音、连字符和空格，例如 Für Elise、Lo-Fi。
const fold = (text) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\p{M}\s‐‑–-]/gu, "");

export function keywords(value) {
  return [...new Set(value.trim().split(/\s+/).map(fold).filter(Boolean))];
}

// 用原文的位置标记匹配范围。先转义文本，不把搜索词拼进 HTML 或正则。
export function highlight(text, words) {
  if (!words.length) return esc(text);
  const key = fold(text);
  const hits = new Set();
  for (const word of words) {
    let start = key.indexOf(word);
    while (start !== -1) {
      for (let i = start; i < start + word.length; i++) hits.add(i);
      start = key.indexOf(word, start + word.length);
    }
  }
  if (!hits.size) return esc(text);
  let html = "",
    offset = 0,
    marked = false;
  for (const char of text) {
    const length = fold(char).length;
    const match = hits.has(offset) && (length > 0 || marked);
    if (match !== marked) html += match ? "<mark>" : "</mark>";
    html += esc(char);
    marked = match;
    offset += length;
  }
  return html + (marked ? "</mark>" : "");
}

// 前两列为中英文名称，其余列为可检索的说明。
function rankMatch(keys, matches, phrase) {
  const names = keys.slice(0, 2);
  if (names.includes(phrase)) return 0;
  if (names.some((key) => key.startsWith(phrase))) return 1;
  if (matches.every((i) => i < 2)) return 2;
  if (matches.some((i) => i < 2)) return 3;
  return keys.includes(phrase) ? 4 : 5;
}

// 词序不限，每个词都要命中。
export function searchIndex(list, fields) {
  // 只有带关键词的查询才需要折叠、排序用的索引。每个词库独立复用。
  let index;
  return (words) => {
    if (!words.length) return list.map((item) => ({ item }));
    index ??= list.map((item) => {
      const labels = fields(item);
      return { item, labels, keys: labels.map(fold) };
    });
    const phrase = words.join("");
    const results = [];
    for (const { item, labels, keys } of index) {
      const matches = words.map((word) =>
        keys.findIndex((k) => k.includes(word)),
      );
      if (matches.includes(-1)) continue;
      const rank = rankMatch(keys, matches, phrase);
      const details = [...new Set(matches.filter((i) => i > 1))];
      const detail = details
        .map((i) => {
          const text = labels[i];
          const start = keys[i].indexOf(words[matches.indexOf(i)]);
          // 较长的背景说明从命中位置附近显示，窄屏也能看到匹配原因。
          return text.length > 22 && start > 9
            ? "…" + text.slice(start - 6)
            : text;
        })
        .join(" · ");
      results.push({ item, rank, detail });
    }
    return results.sort((a, b) => a.rank - b.rank);
  };
}

export const searchSounds = searchIndex(sounds, soundFields);
// 只索引公开入口，不读取本机工程、录音和笔记。
const pages = [
  ...groups.map((name, g) => ["g" + g, name, "浏览栏目"]),
  ["sounds", "声音图鉴", "环境音与音效素材"],
  ["collections", "声音场景案例", "灵感案例"],
  ["sound-compare", "声音对比", "对照试听"],
  ["elements", "音乐元素与创作技法", "节奏、和弦与旋律配方"],
  ["boards", "我的灵感板", "组合声音与音乐元素"],
  ["library", "我的音乐空间", "学习路径、收藏与备份"],
  ["projects", "我的作品", "工程、草稿与录音", "/library?tab=projects"],
  ["practice", "练习记录", "错题复习", "/library?tab=practice"],
  ...challengeGroups.map(([name], i) => [
    "challengeGroup" + i,
    name + "挑战",
    "创作挑战",
    "/challenges?group=" + encodeURIComponent(name),
  ]),
  ...goals.map(([name], i) => [
    "goal" + i,
    name,
    "学习路径",
    "/library?goal=" + i,
  ]),
].map(([id, name, en, url]) => ({
  id,
  name,
  en,
  href: url ?? pathFor(id),
  page: true,
}));

const intents = new Map(
  [
    ["零基础 初学者 音乐基础 新手入门 从零开始", ["g0", "13-1", "0-0"]],
    [
      "视频配乐 短视频配乐 给视频配乐 影视配乐 背景音乐 bgm",
      ["9-2", "challengeGroup5", "17-16", "17-2", "collections"],
    ],
    ["做一首歌 写歌 作曲 做音乐 写一首歌 创作音乐", ["11-5", "11-1", "11-7"]],
    ["编曲 学编曲 编曲教程", ["goal3", "11-1", "11-7"]],
    ["打节拍 打拍子 测节奏", ["6-1", "6-7"]],
    ["录音 哼歌 录旋律 导入midi", ["11-6"]],
    ["找音效 音效库 声音库 音效素材", ["sounds", "collections"]],
    ["灵感板 灵感库", ["boards", "elements"]],
    ["我的工程 作品 草稿 我的草稿", ["projects", "11-7"]],
    ["学习进度 我的收藏 学习路径 个人空间", ["library"]],
    ["练耳 耳训", ["goal2", "g12"]],
    ["工作台 钢琴卷帘", ["11-1"]],
    ["30天 30天计划", ["13-1"]],
  ].flatMap(([words, ids]) => words.split(" ").map((word) => [word, ids])),
);
const catalog = [...items, ...sounds, ...collections, ...elements, ...pages];
const byKey = new Map(catalog.map((item) => [item.id, item]));
const indexed = searchIndex(catalog, (item) => {
  if (item.page) return [item.name, item.en];
  if (elementById.has(item.id))
    return [
      item.name,
      item.en,
      "音乐元素与创作技法",
      item.category,
      item.genre,
      item.tip,
      item.pattern,
    ];
  if (sceneById.has(item.id))
    return [
      item.name,
      item.en,
      "灵感案例",
      item.group,
      ...item.layers.map((l) => soundById.get(l.id).name),
    ];
  if (soundById.has(item.id)) return soundFields(item);
  const { name, en, g, i, id, tip } = item;
  const fields = [name, en, groups[g]];
  if (g === 17) fields.push(challenges[i].group);
  if (g === 2) fields.push(familyOf(i));
  if (g === 16) {
    for (const part of pieces[i].sections)
      fields.push(part.name, part.mood, part.cue);
  }
  if (g === 5) {
    const d = genres[i];
    fields.push(
      d.family,
      d.artist,
      d.instruments,
      d.mood,
      d.scene,
      d.region,
      d.era,
      d.bpm,
      d.listen,
      d.history,
    );
  }
  if (g === 14 && item.type === "classic") {
    const [english, chinese] = composers[authorFor(i)];
    fields.push(chinese + " · " + english);
  }
  for (const [zh, english, , target] of terms) {
    if (id === target) fields.push(zh + " · " + english);
  }
  return [...fields, tip];
});

export function searchCatalog(words) {
  const matches = indexed(words);
  const ids = intents.get(words.join(""));
  if (!ids) return matches;
  const exact = matches.filter((m) => m.rank === 0);
  const promoted = ids
    .filter((id) => !exact.some((m) => m.item.id === id))
    .map((id) => ({ item: byKey.get(id), rank: 0.5 }));
  return [
    ...exact,
    ...promoted,
    ...matches.filter((m) => m.rank !== 0 && !ids.includes(m.item.id)),
  ];
}

export function alternatives(query) {
  const suggestions = new Set();
  for (const [word, ids] of intents) {
    if (query.includes(word)) suggestions.add(byKey.get(ids[0]).name);
  }
  for (const term of [
    "配乐",
    "节奏",
    "旋律",
    "吉他",
    "录音",
    "鼓",
    "钢琴",
    "和弦",
    "混音",
    "节拍器",
  ])
    if (
      query.includes(term) ||
      ["钢琴", "和弦", "混音", "节拍器"].includes(term)
    )
      suggestions.add(term);
  return [...suggestions].slice(0, 4);
}
