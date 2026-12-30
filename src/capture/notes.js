import { detectPitch } from "../studio/dsp.js";

// 按约 8 kHz 分析语音频段；先分组平均，避免直接抽点把高频噪声带入。
export function framesFrom(samples, rate) {
  const factor = Math.max(1, Math.floor(rate / 8000));
  const hz = rate / factor;
  const mono = new Float32Array(Math.floor(samples.length / factor));
  for (let j = 0; j < mono.length; j++) {
    let sum = 0;
    for (let k = 0; k < factor; k++) sum += samples[j * factor + k];
    mono[j] = sum / factor;
  }
  const frames = [],
    stride = Math.round(hz * 0.02),
    width = stride * 3;
  for (let i = 0; i + width <= mono.length; i += stride) {
    const frame = mono.subarray(i, i + width);
    const d = detectPitch(frame, hz);
    const midi = d ? d.midi + d.cents / 100 : null;
    frames.push(
      midi != null && midi >= 35 && midi <= 85
        ? { midi, confidence: d.confidence }
        : null,
    );
  }
  return frames;
}
function median(ns) {
  const a = [...ns].sort((x, y) => x - y);
  return a[Math.floor(a.length / 2)];
}
export function segments(frames) {
  const notes = [];
  let run;
  function close() {
    if (!run || run.pitches.length < 4) return;
    const mid = median(run.pitches),
      n = Math.round(mid);
    const error = median(run.pitches.map((x) => Math.abs(x - n)));
    notes.push({
      n,
      at: run.first * 0.02 + 0.01,
      len: (run.last - run.first + 1) * 0.02 + 0.02,
      gain: 0.56,
      uncertain:
        error > 0.28 ||
        run.pitches.length < 7 ||
        run.quality / run.pitches.length < 0.86,
    });
  }
  for (const [i, f] of frames.entries()) {
    if (!f) continue;
    const next = frames[i + 1];
    // 短暂跳频通常来自换气或倍频误检，连续两帧有新音高才换音。
    if (
      run &&
      i - run.last <= 3 &&
      Math.abs(f.midi - run.base) > 0.7 &&
      next &&
      Math.abs(next.midi - run.base) < 0.55
    )
      continue;
    if (!run || i - run.last > 3 || Math.abs(f.midi - run.base) > 0.7) {
      close();
      run = { base: f.midi, first: i, pitches: [], quality: 0 };
    }
    run.last = i;
    run.pitches.push(f.midi);
    run.quality += f.confidence;
    run.base = run.base * 0.75 + f.midi * 0.25;
  }
  close();
  return notes;
}
export function transcribe(samples, rate) {
  return segments(framesFrom(samples, rate));
}

// 音频原始事件以秒记录，MIDI 及编辑器统一使用四分音符拍。
export function quantize(source, grid, factor = 1, align = false) {
  // 保留每个音的自由时值，反复切换网格不累积舍入误差，也不抹掉手改的音高。
  const offset =
    align && source.length
      ? Math.min(...source.map((n) => n.freeAt ?? n.at * factor))
      : 0;
  const snap = (n) => (grid ? Math.round(n / grid) * grid : n);
  return source
    .map((note) => {
      const freeAt = note.freeAt ?? note.at * factor,
        freeLen = note.freeLen ?? note.len * factor;
      const start = freeAt - offset,
        at = snap(start);
      const len = Math.max(grid || 1 / 480, snap(start + freeLen) - at);
      const weak = note.weak ?? !!note.uncertain;
      return {
        ...note,
        at,
        len,
        freeAt,
        freeLen,
        weak,
        uncertain: weak || Math.abs(start - at) > 0.15,
      };
    })
    .sort((a, b) => a.at - b.at || a.n - b.n);
}
export function noteEvents(notes, voice, drums) {
  return notes.map(({ n, at, len, gain }) => {
    if (!drums) return { id: voice, n, at, len, gain };
    const drum =
      n === 35 || n === 36 ? 24 : [38, 40, 37, 39].includes(n) ? 23 : 25;
    return { id: drum, n: null, drum, drumNote: n, at, len, gain };
  });
}
// 不改原谱。仅把选定的四小节投影到工作台里能表达的位置。
export function toGrid(notes, bar, drums = false) {
  const out = Array.from({ length: 4 }, () => Array(16).fill(null));
  const highest = new Map();
  const rhythm = out.map(() =>
    Array.from({ length: 3 }, () => Array(16).fill(false)),
  );
  let collisions = 0,
    folded = 0,
    selected = 0;
  for (const e of notes) {
    const at = e.at - bar * 4;
    if (at < 0 || at >= 16) continue;
    const step = Math.min(63, Math.round(at * 4)),
      b = Math.floor(step / 16),
      k = step % 16;
    selected++;
    if (drums) {
      const row = [24, 23, 25].indexOf(noteEvents([e], 0, true)[0].id);
      if (rhythm[b][row][k]) collisions++;
      rhythm[b][row][k] = true;
    } else {
      let n = e.n;
      while (n < 48) n += 12;
      while (n > 79) n -= 12;
      if (n !== e.n) folded++;
      if (out[b][k] != null) collisions++;
      if (!highest.has(step) || e.n > highest.get(step)) {
        highest.set(step, e.n);
        out[b][k] = n;
      }
    }
  }
  return { grid: drums ? rhythm : out, selected, folded, collisions };
}
