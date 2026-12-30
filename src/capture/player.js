import { routed, samples, sampleEvent, stopSource } from "../studio/audio.js";
import { listening } from "../studio/ui.js";
import { noteEvents } from "./notes.js";

// 长 MIDI 按音频时钟滚动排程。限制预排窗口，暂停时只需回收当前发声的节点。
export async function playNotes(s, take, track, paint) {
  const run = s.begin(),
    { ctx, bus } = routed(run);
  listening(s, run, "instrument");
  s.tell("");
  const events = noteEvents(track.notes, take.voice, track.drums);
  const bank = await samples(events);
  if (!run.valid) return;
  const step = 60 / take.bpm;
  const end = events.reduce((max, e) => Math.max(max, e.at + e.len), 0);
  let index = 0;
  const live = new Set(),
    zero = ctx.currentTime + 0.06;
  function schedule() {
    while (
      index < events.length &&
      events[index].at * step + zero < ctx.currentTime + 0.35
    ) {
      const e = events[index++];
      if (e.at * step + zero < ctx.currentTime - 0.03) continue;
      const source = sampleEvent(
        ctx,
        bus,
        bank,
        e.id,
        e.n,
        e.at * step + zero,
        e.len * step,
        e.gain,
      );
      live.add(source);
      source.onended = () => live.delete(source);
    }
  }
  const timer = setInterval(schedule, 65);
  run.dispose(() => {
    clearInterval(timer);
    live.forEach((source) => stopSource(source, ctx));
    paint(null);
  });
  schedule();
  run.frame(() => {
    const elapsed = (ctx.currentTime - zero) / step;
    if (elapsed >= end) {
      run.finish();
      return;
    }
    paint(Math.max(0, elapsed));
  });
}
