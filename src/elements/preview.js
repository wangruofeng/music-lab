import { defaults, projectScore } from "../studio/project.js";
import { addElement } from "./engine.js";

export const tone = (e) => (e.track === 1 ? 9 : 0);
export const endFocus = (e) => ["turn", "fill"].includes(e.family);
export function example(e, settings = {}, before = false) {
  const p = defaults();
  p.bpm = settings.bpm ?? e.bpm;
  const idea = {
    id: e.id,
    shift: settings.shift ?? 0,
    voice: settings.voice ?? tone(e),
  };
  if (!before) addElement(p, idea);
  else {
    p.elements = { shift: idea.shift };
    if (e.track === 1) p.elements.tone = idea.voice;
    else if (e.track === 0 || e.track == null) p.voice = idea.voice;
  }
  return projectScore(p);
}
export function excerpt(e) {
  const from = endFocus(e) ? 12 : 0,
    span = e.track == null || e.family === "chords" ? 16 : 4;
  const events = example(e)
    .flatMap((p, i) => (e.track != null && e.track !== i ? [] : p.events))
    .filter((n) => n.at >= from && n.at < from + span)
    .map((n) => ({ ...n, at: n.at - from }));
  return { events, span: Math.min(span, 16 - from) };
}
