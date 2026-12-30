import { arrangement, harmony, styles } from "../score.js";
import { soundById } from "../../sounds/catalog.js";
import { makeClip } from "../../sounds/clips.js";

export const chordsFor = (piece) => piece.sections.flatMap((s) => s.chords);
export const leadFor = (piece) => piece.lead ??
  ({ film: 17, reed: 68, air: 14 })[piece.setting] ??
  styles[piece.style].instruments[0];
const pitches = {
  1: 60,
  2: 62,
  3: 64,
  4: 65,
  5: 67,
  6: 69,
  7: 71,
  8: 72,
  9: 74,
  a: 76,
  b: 77,
};

function melodyBar(phrase, swing) {
  const notes = [];
  const beat = (i) => i / 2 + (i % 2 ? swing : 0);
  for (let i = 0; i < phrase.length; i++) {
    if (!pitches[phrase[i]]) continue;
    let end = i + 1;
    while (phrase[end] === "-") end++;
    notes.push([
      beat(i),
      pitches[phrase[i]] - 60,
      (beat(end) - beat(i)) * 0.92,
    ]);
  }
  return notes;
}

// 非鼓组的作品单独写伴奏。每个事件的拍位既用于演奏，也用于画谱。
function underscore(setting, changes) {
  const [chord, bass, pulse, fill] = {
    film: [6, 8, 59, 0],
    reed: [13, 7, 72, 14],
    air: [6, 7, 13, 61],
  }[setting].map((instrument, i) => ({
    instrument,
    style: 4,
    drums: i === 2 && setting !== "air",
    events: [],
  }));
  changes.forEach((key, bar) => {
    const notes = harmony[key],
      root = notes[0],
      start = bar * 4;
    function add(part, n, at, len, gain) {
      part.events.push({ id: part.instrument, n, at: start + at, len, gain });
    }
    add(bass, setting === "film" && bar < 12 ? 45 : root - 12, 0, 3.9, 0.64);
    if (setting === "reed") {
      [0, 2, 3, 2].forEach((n, i) => add(chord, notes[n] + 12, i, 1, 0.25));
      [0, 2].forEach((at) => add(pulse, null, at, 0.4, 0.24));
      add(fill, notes[2] + 12, 2.5, 0.48, 0.43);
      add(fill, root + 12, 3, 0.96, 0.45);
    } else {
      notes.forEach((n) => add(chord, n + 12, 0, 3.98, 0.19));
      if (setting === "film") {
        const count = bar < 4 ? 1 : bar < 8 ? 2 : [2, 4, 6, 8][bar % 4];
        for (let i = 0; i < count; i++)
          add(pulse, null, (i * 4) / count, 0.48, i === 0 ? 0.62 : 0.43);
        [0, 1.5, 3].forEach((at) => add(fill, notes[2] + 12, at, 0.4, 0.36));
      } else {
        [0, 2].forEach((at) => add(pulse, root + 12, at, 1.95, 0.31));
        if (bar % 2 === 0) add(fill, notes[2] + 12, 0, 3.8, 0.22);
      }
    }
  });
  return [chord, bass, pulse, fill];
}

export function scoreFor(
  piece,
  changes = chordsFor(piece),
  lead = leadFor(piece),
) {
  const { style, sections, setting } = piece;
  const bars = changes.length;
  const melody = sections.flatMap((s) =>
    s.phrase.map((row) =>
      melodyBar(row, style === 1 ? 0.155 : style === 3 ? 0.085 : 0),
    ),
  );
  const parts = arrangement({
    choices: Array(5).fill(style),
    bars,
    changes,
    lead: lead === styles[style].instruments[0] ? undefined : lead,
    melody,
  });
  if (setting) parts.splice(1, 4, ...underscore(setting, changes));
  if (style === 2 && lead !== 10) parts[0].style = 0;
  if (style === 3) {
    const clip = makeClip(soundById.get("sound:air-conditioner"), {
      loop: true,
      crossfade: true,
    });
    // 风道在第三段抽掉，其他段落持平。切口用短淡化处理。
    parts[4] = {
      clip,
      events: [],
      regions: sections.flatMap(({ levels }, i) =>
        levels[4] ? [{ at: 16 * i, len: 16, gain: levels[4] / 9 }] : [],
      ),
    };
  }
  // 用合奏实测电平补偿各采样的动态差异。底噪应低于主奏和低音。
  const offsets =
    { film: [5, 3, -3, 4, 0], reed: [1, 4, 1, 13, 5], air: [6, 4, 3, 5, 9] }[
      setting
    ] ?? (style === 3 ? [0, 1, 0, 0, -13] : [0, 0, 0, 0, 4]);
  if (style === 1) {
    for (const e of parts[2].events) {
      if (e.at % 4 !== 3) continue;
      const chord = harmony[changes[Math.floor(e.at / 4)]];
      e.n = e.n - 10 + chord[3] - chord[0];
    }
  }
  const names = [
    "旋律",
    "和声",
    "低音",
    parts[3].drums ? "节拍" : "脉搏",
    style === 3 ? "底噪" : "点缀",
  ];
  parts.forEach((p, i) => {
    p.name = names[i];
    const scale = 10 ** (offsets[i] / 20);
    if (p.regions) for (const region of p.regions) region.gain *= scale;
    p.events = p.events.filter((e) => {
      const level = sections[Math.floor(e.at / 16)].levels[i];
      if (!level) return false;
      if (e.at >= 60) {
        if (i !== 0 && e.at >= (style === 6 ? 60.25 : 62)) return false;
        if (style === 6) e.len = Math.min(e.len, 0.5);
        else if (i === 2 && e.at === 60) e.len = 3.6;
      }
      e.gain *= (level / 9) * scale;
      e.len = Math.min(e.len, bars * 4 - e.at);
      return true;
    });
    // 单声部低音在下一次拨弦时止音，防止低音重叠，也让音符宽度与实听相符。
    if (i === 2)
      for (const [n, event] of p.events.entries()) {
        const next = p.events[n + 1];
        if (next) event.len = Math.min(event.len, next.at - event.at);
      }
  });
  return parts;
}
