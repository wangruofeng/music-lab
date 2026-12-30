import {elements,elementById} from "./elements/catalog.js";
import { pieces } from "./studio/dissection/pieces.js";
import { collections,sceneById } from "./sounds/collections.js";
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
export const searchCatalog = searchIndex([...items, ...sounds, ...collections,...elements], (item) => {
  if(elementById.has(item.id))return [item.name,item.en,"音乐元素与创作技法",item.category,item.genre,item.tip,item.pattern];
  if (sceneById.has(item.id)) return [item.name,item.en,"灵感案例",item.group,...item.layers.map(l=>soundById.get(l.id).name)];
  if (soundById.has(item.id)) return soundFields(item);
  const { name, en, g, i, id, tip } = item;
  const fields = [name, en, groups[g]];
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
