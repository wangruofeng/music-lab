// 对齐不同采样率和音量的试听。只保留分频能量、短时起伏与起音间隔的汇总，不保留音符或原始波形。
const bands = [75, 150, 300, 600, 1200, 2400, 4800];
const lags = [
  12, 16, 20, 24, 28, 32, 36, 40, 44, 48, 52, 56, 60, 64, 68, 72, 76, 80, 88,
  96, 104,
];
const percentile = (array, f) => array[Math.floor((array.length - 1) * f)];
export function soundProfile(data, rate) {
  const limit = Math.min(data.length, Math.round(rate * 60));
  if (limit < 3 * rate) return null;
  const weights = bands.map((f) => 1 - Math.exp((-2 * Math.PI * f) / rate));
  const states = new Float64Array(bands.length),
    power = new Float64Array(bands.length + 1);
  const frames = [],
    step = rate / 100;
  for (let k = 0; k * step < limit; k++) {
    const start = Math.round(k * step),
      end = Math.min(limit, Math.round((k + 1) * step));
    let energy = 0;
    for (let q = start; q < end; q++) {
      const value = data[q];
      energy += value * value;
      let prev = 0;
      for (let j = 0; j < bands.length; j++) {
        const current = (states[j] += weights[j] * (value - states[j]));
        power[j] += (current - prev) ** 2;
        prev = current;
      }
      power[bands.length] += (value - prev) ** 2;
    }
    frames.push(Math.sqrt(energy / Math.max(1, end - start)));
  }
  const sum = power.reduce((n, v) => n + v, 0);
  if (!Number.isFinite(sum) || sum / limit < 1e-9) return null;
  const sorted = [...frames].sort((a, b) => a - b);
  const high = percentile(sorted, 0.94);
  if (high < 0.0001) return null;
  const dynamics = [0.1, 0.3, 0.5, 0.75].map(
    (q) => percentile(sorted, q) / high,
  );
  const env = frames.map((v, i) => Math.max(0, v - (frames[i - 1] ?? v)));
  const strength = env.reduce((a, b) => a + b, 0) / env.length / high;
  const attacks = lags.map((lag) => {
    let best = 0;
    for (let n = lag - 2; n <= lag + 2; n++) {
      let dot = 0,
        norm = 0;
      for (let j = n; j < env.length; j++) {
        dot += env[j] * env[j - n];
        norm += env[j] ** 2 + env[j - n] ** 2;
      }
      best = Math.max(best, (2 * dot) / (norm || 1));
    }
    return best;
  });
  return [
    ...power.map((x) => Math.sqrt(x / sum)),
    ...dynamics,
    strength,
    ...attacks,
  ].map((v) => Number(v.toFixed(5)));
}
export function nearestTracks(profile, catalog, count = 3) {
  if (!profile) return [];
  function distance(a, b, start, end) {
    let sum = 0;
    for (let i = start; i < end; i++) sum += (a[i] - b[i]) ** 2;
    return Math.sqrt(sum / (end - start));
  }
  return catalog
    .flatMap(({ id, values }) => {
      if (!values || profile.length !== values.length) return [];
      const color = distance(profile, values, 0, 8);
      const envelope = distance(profile, values, 8, 12);
      const pulse = distance(profile, values, 13, profile.length);
      const score =
        color +
        0.46 * envelope +
        0.7 * pulse +
        0.3 * Math.abs(profile[12] - values[12]);
      return [{ id, score, color, envelope, pulse }];
    })
    .sort((a, b) => a.score - b.score)
    .slice(0, count);
}
