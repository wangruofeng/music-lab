import { phrase } from "./audio.js";
import { roomIR } from "./transport.js";

// 每段示例分别校准。只延长采样释放，不移动谱面起音。
const levels = [-0.5, -3, 1, 3, 3, 1, 2, 0, 1, 2, -3.5, -4];
const space = new WeakMap();
function hall(ctx, bus) {
  let response = space.get(ctx);
  if (!response) {
    response = roomIR(ctx, 1.38);
    space.set(ctx, response);
  }
  const input = ctx.createGain(),
    reverb = ctx.createConvolver(),
    wet = ctx.createGain();
  reverb.buffer = response;
  wet.gain.value = 0.33;
  input.connect(bus);
  input.connect(reverb).connect(wet).connect(bus);
  return input;
}
export function performance(i, events, bpm) {
  const level = 10 ** (levels[i] / 20);
  return events.map((e) => {
    const piano = e.id === 0;
    const tail = piano
      ? i === 11
        ? 0.025
        : [1, 8, 10].includes(i)
          ? 0.22
          : 0.1
      : e.id === 9
        ? 0.14
        : i === 2 || i === 6
          ? 0.035
          : 0.078;
    const accent = Number.isInteger(e.at) ? 1 : 0.94;
    const sustain =
      (piano && [1, 8, 10].includes(i)) || (!piano && i !== 2 && i !== 6);
    const weight =
      i === 3 && e.id === 7 ? 1.45 : i === 5 && e.id === 7 ? 1.5 : 1;
    return {
      ...e,
      gain: e.gain * level * weight * accent,
      len: e.len + Math.min((tail * bpm) / 60, e.len * (sustain ? 0.7 : 0.34)),
    };
  });
}
export function recital(s, i, events, opts) {
  const { bpm, beats, cycle = false, onBeat } = opts;
  const span = beats ?? Math.max(...events.map((e) => e.at + e.len));
  return phrase(s, performance(i, events, bpm), {
    ...opts,
    process: hall,
    beats: span + (cycle ? 0 : (0.46 * bpm) / 60),
    onBeat: (t) => onBeat?.(Math.min(t, span)),
  });
}
