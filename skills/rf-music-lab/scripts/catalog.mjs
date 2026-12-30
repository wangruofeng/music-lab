import { items, groups, byId } from "../../../src/data.js";
import { terms } from "../../../src/studio/guide.js";
import { genres } from "../../../src/genres.js";
import { comparePath } from "../../../src/sounds/compare-path.js";
import { pathFor } from "../../../src/routes.js";
import {
  sounds,
  soundById,
  canUse,
  soundFields,
} from "../../../src/sounds/catalog.js";
import { policy } from "../../../src/sounds/rights.js";
import { soundBrief } from "../../../src/sounds/brief.js";
import { collections, sceneById } from "../../../src/sounds/collections.js";
import { elements, elementById } from "../../../src/elements/catalog.js";
import { searchCatalog, searchIndex, keywords } from "../../../src/search.js";
import notes from "../../../src/sounds/notes.json" with { type: "json" };
import waves from "../../../src/sounds/waves.json" with { type: "json" };
import { designs } from "../../../src/sounds/synthesis.js";
import { voices } from "../../../src/studio/project.js";

const glossary = terms.map(([name, en, tip, target]) => ({
  name,
  en,
  tip,
  target,
  id: "term:" + name,
}));
export const catalog = new Map(
  [...sounds, ...elements, ...collections, ...items, ...glossary].map((x) => [
    x.id,
    x,
  ]),
);
export const url = (id) => "https://music-lab.wangruofeng007.com" + pathFor(id);
const typeOf = (x) =>
  soundById.has(x.id)
    ? "sound"
    : sceneById.has(x.id)
      ? "scene"
      : elementById.has(x.id)
        ? "element"
        : x.target
          ? "term"
          : x.g === 2
            ? "instrument"
            : x.g === 5
              ? "genre"
              : "lesson";
export const editable = (s) =>
  !!s && ["edit", "project", "export"].every((action) => canUse(s, action));
export function get(id) {
  const item = catalog.get(id);
  if (!item) throw new Error("没有此 ID，请用 find 核对当前目录：" + id);
  return item;
}
export function usable(x) {
  if (soundById.has(x.id)) return editable(x);
  if (sceneById.has(x.id))
    return x.layers.every((l) => editable(soundById.get(l.id)));
  return elementById.has(x.id);
}
export function describe(x, detail = false) {
  const type = typeOf(x);
  const row = {
    id: x.id,
    name: x.name,
    en: x.en,
    type,
    usable: usable(x),
    url: url(x.target ?? x.id),
  };
  if (type === "sound") {
    const info = notes[x.slug],
      audio = waves[x.slug];
    return {
      ...row,
      source: x.source,
      usage: policy(x.source).usage,
      seconds: audio.duration,
      version: x.version,
      tags: [x.kind, x.mood, x.texture, x.space, x.use, ...x.tags],
      tip: info.ideas[0],
      ...(detail
        ? {
            license: policy(x.source).label,
            listen: info.listen,
            ideas: info.ideas,
            method: info.method,
            lufs: audio.lufs,
            contrast: x.contrast && "sound:" + x.contrast,
            compare: x.contrast
              ? new URL(comparePath(x.id, "sound:" + x.contrast), row.url).href
              : undefined,
            prompt: canUse(x, "prompt") ? soundBrief(x) : undefined,
          }
        : {}),
    };
  }
  if (type === "scene")
    return {
      ...row,
      seconds: x.duration,
      group: x.group,
      tip: x.description,
      usage: row.usable ? "可渲染场景" : "仅参考",
      ...(detail
        ? {
            listen: x.prompt,
            layers: x.layers.map((l) => ({
              ...l,
              name: get(l.id).name,
              usage: policy(get(l.id).source).usage,
            })),
          }
        : {}),
    };
  if (type === "element")
    return {
      ...row,
      category: x.category,
      family: x.family,
      genre: x.genre,
      bpm: x.bpm,
      seconds: 960 / x.bpm,
      tip: x.tip,
      ...(detail ? { pattern: x.pattern, track: x.track } : {}),
    };
  if (type === "genre") {
    const g = genres[x.i];
    return {
      ...row,
      tip: g.listen,
      mood: g.mood,
      instruments: g.instruments,
      scene: g.scene,
      bpm: g.bpm,
    };
  }
  return {
    ...row,
    tip: x.tip,
    category: groups[x.g],
    ...(type === "instrument" && voices.includes(x.i) ? { voice: x.i } : {}),
  };
}
const expanded = searchIndex([...sounds, ...collections, ...glossary], (x) => {
  if (soundById.has(x.id)) {
    const info = notes[x.slug];
    return [...soundFields(x), info.listen, ...info.ideas, info.method ?? ""];
  }
  if (sceneById.has(x.id))
    return [
      x.name,
      x.en,
      x.description,
      x.prompt,
      ...x.layers.map((l) => l.role),
    ];
  return [x.name, x.en, x.tip];
});
export const types = [...new Set([...catalog.values()].map(typeOf))];
export function find(
  query,
  { type, usable: only, source, limit = 8, max, min } = {},
) {
  const words = keywords(query);
  const hits = [...searchCatalog(words), ...expanded(words)];
  const seen = new Set(),
    result = [];
  for (const { item: x } of hits.sort(
    (a, b) => (a.rank ?? 0) - (b.rank ?? 0),
  )) {
    if (
      seen.has(x.id) ||
      (type && typeOf(x) !== type) ||
      (only && !usable(x)) ||
      (source && x.source !== source)
    )
      continue;
    seen.add(x.id);
    const row = describe(x);
    if (
      (min !== undefined && !(row.seconds >= min)) ||
      (max !== undefined && !(row.seconds <= max))
    )
      continue;
    result.push(row);
  }
  return { matched: result.length, results: result.slice(0, limit) };
}
export function inventory() {
  const count = (rows) => ({
    total: rows.length,
    renderable: rows.filter(usable).length,
  });
  return {
    catalog: Object.fromEntries(
      types.map((t) => [
        t,
        count([...catalog.values()].filter((x) => typeOf(x) === t)),
      ]),
    ),
    sources: Object.fromEntries(
      [...new Set(sounds.map((s) => s.source))].map((k) => [
        k,
        {
          ...count(sounds.filter((s) => s.source === k)),
          usage: policy(k).usage,
        },
      ]),
    ),
    synthesis: Object.keys(designs).map((k) => "sound:" + k),
    voices: Object.fromEntries(voices.map((v) => [v, byId.get("2-" + v).name])),
    families: [...new Set(elements.map((e) => e.family))],
  };
}
