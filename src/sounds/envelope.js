// 片段以场景秒数为基准，定位后仍按同一张时间表恢复，包括接缝处的两段音频。
export function clipsFor(layer, bufferDuration, duration) {
  const offset = layer.offset ?? 0;
  const available = bufferDuration - offset,
    period = layer.period;
  if (
    period != null &&
    !(Number.isFinite(period) && period >= 0.1 && period < available)
  )
    throw new Error("循环周期超出素材可用长度");
  const length = period ? Math.min(available, period + 0.012) : available;
  if (!(length > 0)) throw new Error("声层起点超出素材长度");
  const clips = [];
  // 环境声让两段自然交叠，固定拍点的短接缝只用于消除切口。
  const blend = period ? length - period : Math.min(0.72, length / 4);
  const ambient = layer.loop && !period;
  for (
    let start = layer.at;
    start < duration;
    start += period ?? length - blend
  ) {
    const end = Math.min(duration, start + length);
    const more = layer.loop && end < duration;
    clips.push({
      start,
      end,
      offset,
      fadeIn: clips.length ? blend : ambient ? 0.5 : 0.006,
      fadeOut: more ? blend : ambient ? 0.4 : 0.018,
    });
    if (!more) break;
  }
  return clips;
}
export function envelope(ctx, dest, clip, from, when) {
  const gain = ctx.createGain();
  gain.connect(dest);
  const { start, end, fadeIn, fadeOut } = clip;
  const enter = Math.min(fadeIn, (end - start) / 2);
  const leave = Math.min(fadeOut, (end - start) / 2);
  const level = (t) =>
    Math.sin(
      (Math.PI / 2) * Math.min(1, (t - start) / enter, (end - t) / leave),
    );
  gain.gain.setValueAtTime(level(from), when);
  // 等功率淡化，使用短线段近似，允许从重叠区中间开始。
  for (const [a, b] of [
    [start, start + enter],
    [end - leave, end],
  ]) {
    if (a > from) gain.gain.setValueAtTime(level(a), when + a - from);
    for (let i = 1; i <= 16; i++) {
      const t = a + ((b - a) * i) / 16;
      if (t > from)
        gain.gain.linearRampToValueAtTime(level(t), when + t - from);
    }
  }
  return gain;
}
