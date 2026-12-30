import { newId } from "../capture/store.js";
import { checkProject, defaults, projectScore } from "../studio/project.js";
import { makeMix } from "../studio/score.js";

export const maxSections = 32,
  maxBars = 128;
export const barCount = (s) => s.bars * s.repeat;
const integer = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;
const label = (v) => typeof v === "string" && v.trim() && v.length <= 48;

export function section(project, name, bars = 4) {
  const copy = structuredClone(project);
  copy.enabled ??= [true, true, true, true];
  return {
    id: newId(),
    name: name.slice(0, 48),
    project: copy,
    bars,
    repeat: 1,
    fadeIn: 0,
    fadeOut: 0,
    windows: Array.from({ length: 4 }, () => [1, bars]),
  };
}
export function duplicate(s, variation = false) {
  const copy = structuredClone(s);
  copy.id = newId();
  copy.name = s.name.slice(0, 43) + (variation ? " · 变奏" : " · 副本");
  if (variation) {
    // 改写旋律的落点，并在偶数小节改变军鼓。
    const { notes, drums } = copy.project;
    for (let i = 0; i < 4; i++) {
      const row = notes[i];
      const k = row.findLastIndex((n) => n !== null);
      if (k >= 0) row[k] += row[k] <= 72 ? 7 : -5;
      if (i % 2 || s.bars === 1) drums[i][1][14] = !drums[i][1][14];
    }
  }
  return copy;
}
export function resize(s, bars) {
  for (const pair of s.windows) {
    pair[0] = Math.min(pair[0], bars);
    pair[1] = pair[1] === s.bars ? bars : Math.min(pair[1], bars);
  }
  s.bars = bars;
}
export function newSong(project = defaults()) {
  return {
    format: "music-lab-song",
    version: 1,
    title: "未命名作品",
    bpm: project.bpm,
    sections: [section(project, "主歌")],
  };
}
export function example() {
  const song = newSong();
  song.title = "纸飞机";
  const verse = song.sections[0],
    intro = section(verse.project, "前奏", 2),
    chorus = duplicate(verse, true),
    outro = section(verse.project, "尾奏", 2);
  intro.project.enabled = [false, true, false, false];
  intro.fadeIn = 4;
  verse.windows[3] = [3, 4];
  chorus.name = "副歌";
  chorus.repeat = 2;
  chorus.project.voice = 2;
  outro.project.enabled = [true, true, false, false];
  outro.fadeOut = 8;
  song.sections = [intro, verse, chorus, outro];
  return song;
}
function validSection(s) {
  return (
    s &&
    typeof s.id === "string" &&
    /^[a-zA-Z0-9_-]{1,64}$/.test(s.id) &&
    label(s.name) &&
    checkProject(s.project) &&
    integer(s.bars, 1, 4) &&
    integer(s.repeat, 1, 8) &&
    [s.fadeIn, s.fadeOut].every((n) => integer(n, 0, 4 * barCount(s))) &&
    Array.isArray(s.windows) &&
    s.windows.length === 4 &&
    s.windows.every(
      (pair) =>
        Array.isArray(pair) &&
        pair.length === 2 &&
        integer(pair[0], 1, s.bars) &&
        integer(pair[1], pair[0], s.bars),
    )
  );
}
export function checkSong(song) {
  const list = song?.sections;
  return !!(
    song?.format === "music-lab-song" &&
    song.version === 1 &&
    label(song.title) &&
    integer(song.bpm, 45, 190) &&
    Array.isArray(list) &&
    integer(list.length, 1, maxSections) &&
    list.every(validSection) &&
    new Set(list.map((s) => s.id)).size === list.length &&
    list.reduce((n, s) => n + barCount(s), 0) <= maxBars
  );
}
export function importWork(value) {
  if (checkSong(value)) return { song: value };
  if (!value?.format && checkProject(value)) return { project: value };
  throw new Error("无法识别工程，请检查文件版本、段落长度和音轨参数。");
}
// 时间线和音频、MIDI 都以整曲绝对拍为基准，单个片段的声部区间每遍重置。
export function layout(song) {
  let beats = 0;
  const blocks = song.sections.map((s, index) => {
    const start = beats;
    beats += 4 * barCount(s);
    return { s, index, start, end: beats, unit: s.bars * 4 };
  });
  return { blocks, beats };
}
export function tracks({ s, unit }) {
  const mix = makeMix(4);
  return projectScore(s.project).flatMap((part, i) => {
    const c = part.clip;
    if (c)
      return c.mute || !c.volume || c.at >= unit * 4
        ? []
        : [{ part, i, mix: { volume: c.volume, pan: c.pan } }];
    if (s.project.enabled?.[i] === false) return [];
    const [first, last] = s.windows[i],
      from = (first - 1) * 4,
      to = last * 4;
    const events = part.events
      .filter((e) => e.at >= from && e.at < to)
      .map((e) => ({ ...e, len: Math.min(e.len, to - e.at) }));
    return events.length
      ? [
          {
            part: { ...part, events, linear: true, cutoff: to },
            i,
            mix: mix[i],
          },
        ]
      : [];
  });
}
export function envelope({ s, start, end }, beat) {
  return Math.min(
    1,
    s.fadeIn ? (beat - start) / s.fadeIn : 1,
    s.fadeOut ? (end - beat) / s.fadeOut : 1,
  );
}
export function midiParts(song) {
  const { blocks, beats } = layout(song);
  const parts = makeMix(4).map((mix, i) => ({
    ...mix,
    drums: i === 3,
    events: [],
    programs: [],
  }));
  for (const block of blocks) {
    for (const { part, i } of tracks(block)) {
      if (part.clip) continue;
      const dest = parts[i];
      if (!dest.drums)
        dest.programs.push({ at: block.start, program: part.program });
      for (let start = block.start; start < block.end; start += block.unit) {
        for (const e of part.events) {
          const at = start + e.at;
          dest.events.push({
            ...e,
            at,
            gain: e.gain * envelope(block, at + e.len / 2),
          });
        }
      }
    }
  }
  return { parts, beats };
}
