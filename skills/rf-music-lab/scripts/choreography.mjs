import { checkSong, layout } from "../../../src/song/model.js";
import { rows } from "../../../src/studio/project.js";
import { writeFile } from "node:fs/promises";
import { join } from "node:path";
export function choreography(song) {
  if (!checkSong(song)) throw Error("无效编排");
  const { blocks, beats } = layout(song),
    events = [];
  const emit = (beat, data) => {
    const time = (60 * beat) / song.bpm;
    events.push({ ...data, beat, time, frame: Math.round(time * 25) });
  };
  for (const { s, index, start, unit } of blocks) {
    const p = s.project;
    emit(start, {
      type: "section",
      index,
      target: '[data-block="' + index + '"]',
    });
    for (let repeat = 0; repeat < s.repeat; repeat++) {
      const base = start + repeat * unit;
      for (let b = 0; b < s.bars; b++) {
        const enabled = (i) =>
          p.enabled?.[i] !== false &&
          b + 1 >= s.windows[i][0] &&
          b + 1 <= s.windows[i][1];
        const cell = (r, k, type, value) => {
          const target = '.step[data-r="' + r + '"][data-col="' + k + '"]';
          emit(base + b * 4 + k / 4, {
            index,
            repeat,
            bar: b,
            type,
            value,
            target,
            expect: target + "[aria-pressed=true]",
          });
        };
        if (enabled(0))
          p.notes[b].forEach((n, k) => {
            if (n != null && rows.includes(n))
              cell(rows.indexOf(n), k, "note", n);
          });
        if (enabled(3))
          p.drums[b].forEach((row, j) =>
            row.forEach((v, k) => {
              if (v) cell(rows.length + j, k, "drum", j);
            }),
          );
      }
      for (const clip of p.clips ?? [])
        if (!clip.mute && clip.volume && clip.at < unit * 4)
          emit(base + clip.at / 4, {
            index,
            repeat,
            type: "sample",
            source: clip.id,
          });
    }
  }
  return {
    fps: 25,
    events: events.sort((a, b) => a.frame - b.frame),
    duration: (beats * 60) / song.bpm,
  };
}
export async function exportActions(song, dir) {
  const plan = choreography(song);
  await writeFile(join(dir, "actions.json"), JSON.stringify(plan, null, 2));
  return { duration: plan.duration, events: plan.events.length };
}
