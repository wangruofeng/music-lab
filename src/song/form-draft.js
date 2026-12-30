import { newSong, section } from "./model.js";
import { formScore, segments } from "../studio/forms.js";
import { defaults, voices } from "../studio/project.js";
import { plain, rich, styles } from "../studio/score.js";

// 结构练习使用五轨事件，整曲编辑器使用四轨网格。按各段局部拍位转换。
export function fromForm(order, bpm) {
  const song = newSong();
  song.title = "我的曲式练习";
  song.bpm = bpm;
  song.sections = formScore(order).map((part) => {
    const [, , , style, , indices, , changes] = segments[part.key];
    const p = defaults();
    p.bpm = bpm;
    p.style = style;
    const lead = styles[style].instruments[0];
    p.voice = voices.includes(lead) ? lead : 0;
    const source = changes ?? ([1, 3, 6, 9].includes(style) ? rich : plain);
    p.chords = p.chords.map((_, i) => source[indices[i % indices.length]]);
    p.notes.forEach((row) => row.fill(null));
    p.drums.flat().forEach((row) => row.fill(false));
    p.enabled = p.enabled.map((_, i) => part.tracks.includes(i));
    for (const e of part.events) {
      const k = Math.min(part.bars * 16 - 1, Math.round(e.at * 4)),
        bar = k >> 4,
        step = k % 16;
      if (e.track === 0) {
        let note = e.n;
        while (note > 79) note -= 12;
        while (note < 48) note += 12;
        p.notes[bar][step] = note;
      } else if (e.track === 3 && e.n == null) {
        p.drums[bar][e.id === 24 ? 0 : e.id === 23 ? 1 : 2][step] = true;
      }
    }
    return section(p, part.label, part.bars);
  });
  return song;
}
