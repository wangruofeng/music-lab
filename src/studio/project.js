import { isLocal, localName } from "../capture/store.js";
import { validElements, shapeParts, addElement } from "../elements/engine.js";
import { maxClips, validClip, issueFor } from "../sounds/clips.js";
import { soundById } from "../sounds/catalog.js";
import { harmony, motif, plain, arrangement } from "./score.js";
export const voices = [0, 2, 9, 10, 12, 13, 26, 28, 80, 81, 82, 83, 4, 5, 6, 14, 16, 17, 18, 19, 68];
export const rows = [
  72, 71, 69, 67, 65, 64, 62, 60, 59, 57, 55, 53, 52, 50, 48,
];
export const defaults = () => ({
  version: 1,
  bpm: 104,
  voice: 0,
  style: 0,
  chords: [...plain],
  notes: motif.map((bar) =>
    Array.from({ length: 16 }, (_, k) => {
      const event = bar.find(([at]) => at * 4 === k);
      return event ? 60 + event[1] : null;
    }),
  ),
  drums: Array.from({ length: 4 }, () =>
    ["08a", "4c", "02468ace"].map((text) =>
      Array.from({ length: 16 }, (_, k) => text.includes(k.toString(16))),
    ),
  ),
  gate: 90,
  enabled: [true, true, true, true],
});
export function checkProject(x) {
  const array = (a, n, test) =>
    Array.isArray(a) && a.length === n && a.every(test);
  return (
    !!x &&
    validElements(x.elements) &&
    ((x.version === 1 && x.clips === undefined) ||
      (x.version === 2 &&
        Array.isArray(x.clips) &&
        x.clips.length <= maxClips &&
        x.clips.every(validClip))) &&
    Number.isInteger(x.bpm) &&
    x.bpm >= 45 &&
    x.bpm <= 190 &&
    voices.includes(x.voice) &&
    Number.isInteger(x.style) &&
    x.style >= 0 &&
    x.style < 10 &&
    Number.isInteger(x.gate) &&
    x.gate >= 20 &&
    x.gate <= 110 &&
    (x.enabled === undefined ||
      array(x.enabled, 4, (n) => typeof n === "boolean")) &&
    array(
      x.chords,
      4,
      (c) => typeof c === "string" && Object.hasOwn(harmony, c),
    ) &&
    array(x.notes, 4, (bar) =>
      array(
        bar,
        16,
        (n) => n === null || (Number.isInteger(n) && n >= 48 && n <= 79),
      ),
    ) &&
    array(x.drums, 4, (bar) =>
      array(bar, 3, (row) => array(row, 16, (n) => typeof n === "boolean")),
    )
  );
}
export function projectScore(data) {
  const melody = data.notes.map((bar) =>
    bar.flatMap((n, k) => {
      if (n == null) return [];
      const next = bar.findIndex((m, i) => i > k && m !== null);
      const length =
        (Math.min(6, (next === -1 ? 16 : next) - k) * data.gate) / 400;
      return [[k / 4, n - 60, length]];
    }),
  );
  const parts = arrangement({
    choices: Array(5).fill(data.style),
    changes: data.chords,
    melody,
    lead: data.voice,
  }).slice(0, 4);
  const ids = [24, 23, 25];
  const events = data.drums.flatMap((bar, b) =>
    bar.flatMap((row, r) =>
      row.flatMap((hit, k) =>
        hit
          ? [
              {
                n: null,
                at: b * 4 + k / 4,
                len: [0.8, 0.55, 0.27][r],
                gain: [0.79, 0.54, 0.39][r],
                id: ids[r],
                drum: ids[r],
              },
            ]
          : [],
      ),
    ),
  );
  parts[3] = {
    drums: true,
    name: "节奏",
    events,
    style: 0,
    instrument: 24,
    program: 0,
  };
  shapeParts(parts, data);
  for (const clip of data.clips ?? []) {
    parts.push({
      clip: structuredClone(clip),
      events: [],
      name: isLocal(clip)
        ? localName(clip)
        : (soundById.get(clip.id)?.name ?? "缺失素材"),
    });
  }
  return parts;
}

export function applyIdea(existing, idea) {
  const next = structuredClone(existing);
  next.enabled ??= [true, true, true, true];
  if (idea.type !== "sound") next.bpm = idea.bpm;
  if (idea.type === "board") {
    if (
      !checkProject(idea.project) ||
      idea.project.clips?.some((c) => issueFor(c))
    )
      throw new Error("灵感板素材不可用，原工程已保留。");
    return structuredClone(idea.project);
  } else if (idea.type === "capture") {
    if (idea.drums) {
      next.drums = structuredClone(idea.grid);
      next.enabled[3] = true;
      if (next.elements) {
        delete next.elements.beat;
        delete next.elements.fill;
      }
    } else {
      next.voice = idea.voice;
      next.notes = structuredClone(idea.grid);
      next.enabled[0] = true;
      if (next.elements) {
        delete next.elements.motif;
        delete next.elements.shift;
      }
    }
  } else if (idea.type === "element") addElement(next, idea);
  else if (idea.type === "sound") {
    if (
      !Array.isArray(idea.clips) ||
      !idea.clips.length ||
      idea.clips.some((c) => !validClip(c) || issueFor(c))
    )
      throw new Error("素材或版本不可用，当前工程已保留。");
    if ((next.clips?.length ?? 0) + idea.clips.length > maxClips)
      throw new Error(
        "最多可添加 " + maxClips + " 条声音轨，请先移除不用的声音。",
      );
    next.version = 2;
    next.clips = [...(next.clips ?? []), ...structuredClone(idea.clips)];
  } else if (idea.type === "chords") {
    if (next.elements) delete next.elements.chords;
    next.chords = [...idea.chords];
    next.enabled[1] = next.enabled[2] = true;
  } else if (idea.type === "pattern") {
    if (next.elements) {
      delete next.elements.beat;
      delete next.elements.fill;
    }
    next.drums = Array.from({ length: 4 }, () =>
      idea.pattern.map((line) =>
        Array.from({ length: 16 }, (_, i) => line.includes(i.toString(16))),
      ),
    );
    next.enabled[3] = true;
  } else if (idea.type === "melody") {
    if (next.elements) delete next.elements.motif;
    next.voice = idea.voice;
    next.notes = Array.from({ length: 4 }, (_, bar) =>
      Array.from({ length: 16 }, (_, i) =>
        i % 4 ? null : idea.notes[(bar % 2) * 4 + i / 4],
      ),
    );
    next.enabled[0] = true;
  } else throw new Error("不支持这一类实验。");
  if (!checkProject(next)) throw new Error("无法应用这段内容，原工程已保留。");
  return next;
}
