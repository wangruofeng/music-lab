import { elementById } from "./catalog.js";
import { harmony } from "../studio/score.js";
const scale = [0, 60, 62, 64, 65, 67, 69, 71, 72];
export const degree = (c) => scale[Number(c)];
const integer = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
export function validElements(options) {
  return (
    options === undefined ||
    (options &&
      typeof options === "object" &&
      !Array.isArray(options) &&
      Object.entries(options).every(([k, v]) =>
        k === "shift"
          ? integer(v, -12, 12)
          : k === "tone"
            ? [0, 2, 9, 13, 26, 28].includes(v)
            : elementById.get(v)?.family === k,
      ))
  );
}
export function stamp(project, item) {
  const { pattern, family, track } = item;
  project.elements ??= {};
  project.elements[family] = item.id;
  project.enabled ??= [true, true, true, true];
  if (track != null) project.enabled[track] = true;
  if (family === "chords") {
    project.chords = pattern.split(" ");
    project.enabled[2] = true;
  }
  if (family === "motif") {
    project.notes = Array.from({ length: 4 }, () =>
      Array.from({ length: 16 }, (_, k) =>
        k % 2 ? null : (degree(pattern[k / 2]) ?? null),
      ),
    );
  }
  if (family === "beat") {
    project.drums = Array.from({ length: 4 }, () =>
      pattern
        .split("/")
        .slice(0, 3)
        .map((row) =>
          Array.from({ length: 16 }, (_, k) => row.includes(k.toString(16))),
        ),
    );
  }
  if (family === "fill") {
    for (const [k, c] of [...pattern].entries()) {
      if (k < pattern.search(/[^.]/)) continue;
      project.drums[3].forEach((row, i) => (row[k] = c === "ksh"[i]));
    }
  }
}
export function addElement(project, idea) {
  const item = elementById.get(idea.id);
  if (!item) throw new Error("无法找到此元素。");
  stamp(project, item);
  if (item.family === "beat" && project.elements.fill)
    stamp(project, elementById.get(project.elements.fill));
  if (item.track !== 3) {
    project.elements.shift = idea.shift;
    if (item.track === 1) project.elements.tone = idea.voice;
    else if (item.track !== 2) project.voice = idea.voice;
  }
}
// 织体与低音记为和弦内的相对音，工作台改和弦后重新配音。
function patternEvents(part, keys, pattern, bass) {
  const out = [];
  for (const [bar, key] of keys.entries()) {
    const chord = harmony[key];
    const offset = bass ? (chord[0] > 54 ? -24 : -12) : 0;
    [...pattern].forEach((c, k) => {
      if (c === ".") return;
      const slots =
        c === "x"
          ? [0, 1, 2, 3]
          : c === "d"
            ? [0, 1]
            : c === "u"
              ? [2, 3]
              : ["1358".indexOf(c)];
      const gap = pattern.slice(k + 1).search(/[^.]/);
      const len = (gap === -1 ? 16 - k : gap + 1) * 0.226;
      for (const slot of slots)
        out.push({
          at: bar * 4 + k / 4,
          n: chord[slot] + offset,
          len,
          gain: bass ? 0.49 : slots.length > 1 ? 0.175 : 0.31,
          id: part.instrument,
        });
    });
  }
  return out;
}
function transition(parts, pattern) {
  const [op, value] = pattern.split(":"),
    n = Number(value);
  parts.forEach((p, r) => {
    p.events = p.events.flatMap((e) => {
      if (op === "cut" || (op === "run" && r === 0)) {
        const end = op === "run" ? 15 : 16 - n / 4;
        if (e.at >= end) return [];
        e.len = Math.min(e.len, end - e.at);
      }
      if (e.at < 12) return [e];
      if (op === "drop" && n === r) return [];
      if (op === "lift" && r === 0) e.n += n;
      if (op === "fade") e.gain *= Math.min(1, ((16 - e.at) * 4) / n);
      if (op === "gate") {
        if (Math.round(e.at * 4) % n !== 0) return [];
        e.len = Math.min(e.len, 0.2);
      }
      if (op === "echo" && r === 0 && e.at + n / 4 < 16)
        return [e, { ...e, at: e.at + n / 4, gain: e.gain * 0.48 }];
      return [e];
    });
  });
  if (op === "run")
    [...value].forEach((c, i) =>
      parts[0].events.push({
        id: parts[0].instrument,
        n: degree(c),
        gain: 0.52,
        len: 0.22,
        at: 15 + i / 4,
      }),
    );
}
export function shapeParts(parts, project) {
  const opt = project.elements;
  if (!opt) return;
  // 与工作台可选旋律音色对应的 General MIDI 音色编号。
  parts[0].program = {
    0: 0,
    2: 4,
    9: 24,
    10: 29,
    12: 24,
    13: 46,
    26: 13,
    28: 81,
  }[project.voice] ?? parts[0].program;
  const code = (key) => elementById.get(opt[key])?.pattern;
  if (opt.tone != null) {
    const p = parts[1];
    p.instrument = opt.tone;
    p.trim = 0;
    p.style = 0;
    p.program = { 0: 0, 2: 4, 9: 24, 13: 46, 26: 13, 28: 81 }[opt.tone];
    for (const e of p.events) e.id = opt.tone;
  }
  if (opt.comp)
    parts[1].events = patternEvents(
      parts[1],
      project.chords,
      code("comp"),
      false,
    );
  if (opt.bass)
    parts[2].events = patternEvents(
      parts[2],
      project.chords,
      code("bass"),
      true,
    );
  const timing = code("beat")?.split("/")[3];
  if (timing)
    for (const e of parts[3].events) {
      if (timing === "s" && e.at % 1 === 0.5) e.at += 0.155;
      if (timing === "l" && e.id === 23) e.at += 0.055;
    }
  if (opt.turn) transition(parts, code("turn"));
  const levels = code("arrange")?.split("-");
  parts.forEach((p, r) => {
    p.events = p.events
      .filter((e) => {
        if (e.n != null) e.n += opt.shift || 0;
        if (levels) e.gain *= Number(levels[Math.floor(e.at / 4)][r]) / 9;
        e.len = Math.min(e.len, 16 - e.at);
        return e.gain > 0;
      })
      .sort((a, b) => a.at - b.at);
  });
}
