import { defaults } from "../project.js";
import { scoreFor, chordsFor, leadFor } from "./score.js";

// 解剖室有五条声部和自由时值，工作台保留四轨和十六分音符网格。
export function sectionDraft(
  piece,
  index,
  chords = chordsFor(piece),
  lead = leadFor(piece),
  bpm = piece.bpm,
) {
  const project = defaults(),
    start = index * 16;
  const parts = scoreFor(piece, chords, lead);
  project.bpm = bpm;
  project.voice = lead;
  project.style = piece.style;
  project.chords = chords.slice(index * 4, index * 4 + 4);
  project.enabled = piece.sections[index].levels.slice(0, 4).map(Boolean);
  project.notes.forEach((row) => row.fill(null));
  project.drums.flat().forEach((row) => row.fill(false));
  for (const k of [0, 3]) {
    for (const e of parts[k].events) {
      if (e.at < start || e.at >= start + 16) continue;
      const step = Math.min(63, Math.round((e.at - start) * 4)),
        b = Math.floor(step / 16),
        col = step % 16;
      if (!k) project.notes[b][col] = e.n;
      else if (parts[k].drums)
        project.drums[b][e.id === 24 ? 0 : e.id === 23 ? 1 : 2][col] = true;
    }
  }
  if (!parts[3].drums) project.enabled[3] = false;
  return project;
}
