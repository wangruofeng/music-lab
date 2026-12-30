import { get, usable, describe } from "./catalog.mjs";
import {
  defaults,
  checkProject,
  projectScore,
} from "../../../src/studio/project.js";
import { stamp } from "../../../src/elements/engine.js";
import { makeMix } from "../../../src/studio/score.js";
import { midi } from "../../../src/studio/music.js";
import { attributionText, sourceText } from "../../../src/studio/credits.js";
import { sceneText } from "../../../src/sounds/scene-export.js";
import { initialMix } from "../../../src/sounds/scene-audio.js";

function fields(x, allowed) {
  if (!x || typeof x !== "object" || Array.isArray(x))
    throw new Error("请传入 JSON 对象");
  for (const key of Object.keys(x))
    if (!allowed.includes(key)) throw new Error("不支持参数 " + key);
}
function number(x, min, max, label) {
  if (!Number.isFinite(x) || x < min || x > max)
    throw new Error(label + " 需在 " + min + " 到 " + max + " 之间");
  return x;
}
function recipe(ids, t) {
  if (!Array.isArray(ids) || !ids.length)
    throw new Error("elements 需要至少一个配方 ID");
  const entries = ids.map(get);
  if (
    entries.some((e) => !e.id.startsWith("element:")) ||
    new Set(entries.map((e) => e.family)).size !== entries.length
  )
    throw new Error("每类只能选择一个音乐元素");
  const project = defaults();
  project.bpm = t.bpm ?? entries[0].bpm;
  project.voice = t.voice ?? project.voice;
  project.elements = { shift: t.shift ?? 0 };
  // 先铺基础节奏，再加过门。未选中的声部默认不响。
  for (const e of entries.toSorted(
    (a, b) => Number(a.family === "fill") - Number(b.family === "fill"),
  ))
    stamp(project, e);
  if (t.tone !== undefined) project.elements.tone = t.tone;
  const parts =
    t.parts ??
    (entries.some((e) => e.track === null)
      ? [0, 1, 2, 3]
      : [...new Set(entries.map((e) => e.track))]);
  if (
    !Array.isArray(parts) ||
    !parts.length ||
    !parts.every((i) => Number.isInteger(i) && i >= 0 && i < 4)
  )
    throw new Error("parts 请从 0、1、2、3 中选择声部");
  project.enabled = project.enabled.map((_, i) => parts.includes(i));
  if (!checkProject(project))
    throw new Error("配方参数无效，请检查整数 BPM、音色和移调");
  return project;
}
export function compile(input) {
  fields(input, ["title", "duration", "rate", "tracks"]);
  const { title = "Music Lab", rate = 48000, tracks } = input;
  if (typeof title !== "string" || !title.trim() || title.length > 120)
    throw new Error("作品名无效");
  if (![44100, 48000].includes(rate))
    throw new Error("采样率仅支持 44100 或 48000");
  if (!Array.isArray(tracks) || !tracks.length || tracks.length > 24)
    throw new Error("需要 1 到 24 个声部或音效");
  if (input.duration !== undefined) number(input.duration, 0.02, 180, "总时长");
  const cues = tracks.map((t, index) => {
    fields(t, [
      "id",
      "version",
      "elements",
      "at",
      "length",
      "offset",
      "loop",
      "db",
      "pan",
      "fadeIn",
      "fadeOut",
      "role",
      "sync",
      "bpm",
      "voice",
      "tone",
      "shift",
      "parts",
    ]);
    if ((t.elements !== undefined) === (t.id !== undefined))
      throw new Error("每轨指定 id 或 elements 其中一个");
    const entry = t.id !== undefined ? get(t.id) : null;
    if (entry && !usable(entry))
      throw new Error(entry.name + " 仅供参考，不可渲染，请使用 find --usable");
    const kind = entry ? describe(entry).type : "element";
    if (
      t.version !== undefined &&
      (!entry?.version || t.version !== entry.version)
    )
      throw new Error("版本不符，请重新检索");
    if (
      kind !== "element" &&
      ["bpm", "voice", "tone", "shift", "parts"].some((k) => k in t)
    )
      throw new Error("速度、音色与声部只适用于元素");
    const ids = entry ? [entry.id] : t.elements;
    const project = kind === "element" ? recipe(ids, t) : undefined;
    const natural = project ? 960 / project.bpm : describe(entry).seconds;
    const role = t.role ?? ids.map((id) => get(id).name).join(" + ");
    if (typeof role !== "string" || !role.trim() || role.length > 160)
      throw new Error("请提供有效的轨道名称");
    const at = number(t.at ?? 0, 0, 180, "入场秒数");
    const offset = number(t.offset ?? 0, 0, natural - 0.01, "素材起点");
    if (kind === "element" && offset) throw new Error("音乐元素从整拍开头渲染");
    const loop = t.loop ?? false;
    if (typeof loop !== "boolean") throw new Error("loop 应为布尔值");
    const sync = t.sync ?? "start";
    if (sync !== "start" && !(sync === "onset" && kind === "sound" && !loop))
      throw new Error("sync 可选 start，只有单次声音可用 onset");
    if (loop && kind === "sound" && natural - offset < 0.08)
      throw new Error("可循环部分太短，请减少 offset");
    const available = natural - offset;
    const range = input.duration === undefined ? 180 : input.duration - at;
    const length = number(
      t.length ??
        (loop && input.duration !== undefined
          ? range
          : Math.min(available, range)),
      0.01,
      Math.min(range + 1e-8, loop ? 180 : available + 0.001),
      "轨道时长",
    );
    const fadeIn = number(
      t.fadeIn ?? Math.min(0.003, length / 4),
      0,
      length,
      "淡入",
    );
    const fadeOut = number(
      t.fadeOut ?? Math.min(0.012, length / 4),
      0,
      length,
      "淡出",
    );
    if (fadeIn + fadeOut > length + 1e-8)
      throw new Error("淡入与淡出之和不能超过时长");
    const db = number(t.db ?? 0, -60, 6, "增益 dB");
    const pan = number(t.pan ?? 0, -100, 100, "声像");
    const stem = String(index + 1).padStart(2, "0");
    return {
      stem,
      role,
      kind,
      ids,
      version: entry?.version,
      project,
      sync,
      at,
      offset,
      length,
      loop,
      fadeIn,
      fadeOut,
      db,
      pan,
    };
  });
  const duration = number(
    input.duration ?? Math.max(...cues.map((c) => c.at + c.length)),
    0.01,
    180,
    "总时长",
  );
  if (cues.reduce((n, c) => n + c.length, 0) > 540)
    throw new Error("轨道总时长超过 540 秒，请分段制作");
  return { title, rate, duration, cues };
}
export function score(project) {
  const parts = projectScore(project),
    mix = makeMix(4);
  return parts.flatMap((part, i) =>
    project.enabled[i] ? [{ part, mix: mix[i] }] : [],
  );
}
export function musicFile(project) {
  const parts = score(project).map(({ part, mix }) => ({ ...part, ...mix }));
  return midi(parts, project.bpm, 16);
}
export async function creditsFor(c) {
  const operation = `${c.role} · ${c.at} 秒入场，取自 ${c.offset} 秒，时长 ${c.length} 秒，${c.loop ? "循环" : "单次"}，${c.db} dB，声像 ${c.pan}，淡入 ${c.fadeIn} 秒，淡出 ${c.fadeOut} 秒${c.sync === "onset" ? "，裁去低于 −60 dBFS 的前导并补齐尾部静音" : ""}`;
  const entry = get(c.ids[0]);
  if (c.kind === "element") {
    const rows = score(c.project);
    const text = await attributionText(
      c.role,
      rows.map(({ part }) => ({
        ...part,
        events: part.events.filter(
          (e) => (e.at * 60) / c.project.bpm < c.length,
        ),
      })),
      rows.map((r) => r.mix),
    );
    return operation + "\n" + c.ids.join(" + ") + "\n" + text;
  }
  if (c.kind === "scene") {
    const mix = initialMix(entry);
    const end =
      c.loop && c.length > entry.duration - c.offset
        ? entry.duration
        : c.offset + c.length;
    entry.layers.forEach((l, i) => {
      const stop = l.loop
        ? entry.duration
        : l.at + describe(get(l.id)).seconds - (l.offset ?? 0);
      if (l.at >= end || stop <= c.offset) mix[i].mute = true;
    });
    return operation + "\n" + (await sceneText(entry, mix));
  }
  return sourceText(entry.name, [{ ref: entry, label: c.role, operation }]);
}
