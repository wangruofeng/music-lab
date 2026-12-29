import { midiFor, pitch } from "./music.js";

// 归一化自相关。优先选择第一个足够接近最高峰的周期，避免把倍周期当基频。
export function detectPitch(samples, rate, reference = 440) {
  let power = 0,
    mean = 0;
  const size = samples.length;
  for (let x of samples) {
    power += x * x;
    mean += x;
  }
  mean /= size;
  if (Math.sqrt(Math.max(0, power / size - mean * mean)) < 0.004) return null;
  const min = Math.max(2, Math.floor(rate / 1350)),
    max = Math.min(Math.floor(size / 2) - 1, Math.ceil(rate / 52));
  const corr = new Float32Array(max + 2);
  for (let tau = min - 1; tau <= max + 1; tau++) {
    let dot = 0,
      square = 0;
    for (let i = 0; i < size - tau; i += 2) {
      const a = samples[i] - mean,
        b = samples[i + tau] - mean;
      dot += 2 * a * b;
      square += a * a + b * b;
    }
    corr[tau] = dot / Math.max(1e-9, square);
  }
  let best = 0.75;
  const peaks = [];
  for (let i = min; i <= max; i++) {
    if (corr[i] >= corr[i - 1] && corr[i] > corr[i + 1] && corr[i] > 0.72) {
      peaks.push(i);
      best = Math.max(best, corr[i]);
    }
  }
  const i = peaks.find((j) => corr[j] >= best * 0.93);
  if (!i) return null;
  const a = corr[i - 1],
    b = corr[i],
    c = corr[i + 1];
  const shift = (0.5 * (a - c)) / (a - 2 * b + c || 1);
  const hz = rate / (i + shift);
  const midi = midiFor((hz * 440) / reference),
    key = Math.round(midi);
  return {
    hz,
    midi: key,
    label: pitch(key),
    cents: Math.round((midi - key) * 100),
    confidence: b,
  };
}
export function estimateTempo(data, rate) {
  const step = Math.max(1, Math.round(rate * 0.01));
  const envelope = [];
  let previous = 0;
  const N = Math.min(data.length, rate * 120);
  for (let i = 0; i < N; i += step) {
    let sum = 0;
    for (let k = i; k < Math.min(i + step, N); k++) sum += data[k] ** 2;
    const d = Math.sqrt(sum / step);
    envelope.push(Math.max(0, d - previous));
    previous = d;
  }
  if (envelope.length < 300) return null;
  const candidates = [];
  let mean = 0;
  for (let v of envelope) mean += v;
  mean /= envelope.length;
  if (mean < 0.00002) return null;
  const env = envelope.map((x, i) =>
    Math.max(
      0,
      x +
        0.5 * (envelope[i - 1] || 0) +
        0.5 * (envelope[i + 1] || 0) -
        2 * mean,
    ),
  );
  const seconds = rate / step;
  for (
    let lag = Math.round((seconds * 60) / 185);
    lag <= (seconds * 60) / 58;
    lag++
  ) {
    let dot = 0,
      n = 0;
    for (let i = lag; i < env.length; i++) {
      dot += env[i] * env[i - lag];
      n += env[i] ** 2 + env[i - lag] ** 2;
    }
    candidates.push({
      bpm: Math.round((seconds * 60) / lag),
      correlation: (2 * dot) / Math.max(n, 1e-9),
    });
  }
  candidates.sort((a, b) => b.correlation - a.correlation);
  const top = candidates[0];
  return top.correlation >= 0.18 ? top : null;
}
export function analyzeBuffer(buf) {
  const N = buf.length,
    rate = buf.sampleRate;
  const left = buf.getChannelData(0);
  let energy = 0,
    max = 0;
  const blocks = Array.from({ length: 64 }, () => 0);
  let low = 0,
    mid = 0,
    high = 0;
  const a = 1 - Math.exp((-2 * Math.PI * 200) / rate),
    b = 1 - Math.exp((-2 * Math.PI * 3000) / rate);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const x = buf.getChannelData(c);
    let l = 0,
      m = 0;
    for (let i = 0; i < N; i++) {
      const y = x[i];
      l += a * (y - l);
      m += b * (y - m);
      low += l * l;
      mid += (m - l) ** 2;
      high += (y - m) ** 2;
      energy += y * y;
      max = Math.max(max, Math.abs(y));
      blocks[Math.floor((i * 64) / N)] += y * y;
    }
  }
  const total = low + mid + high;
  return {
    tempo: estimateTempo(left, rate),
    peak: max,
    rms: Math.sqrt(energy / N / buf.numberOfChannels),
    levels: blocks.map((x) => Math.sqrt((x * 64) / N / buf.numberOfChannels)),
    bands: [low, mid, high].map((v) =>
      total ? Math.round((v / total) * 100) : 0,
    ),
  };
}
export function db(value) {
  return value > 1e-7
    ? (20 * Math.log10(value)).toFixed(1) + " dBFS"
    : "−∞ dBFS";
}
