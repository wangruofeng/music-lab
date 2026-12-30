// 原创教学音色。弦乐采用分频衰减与双弦拍频，管乐采用谐波包络、气流噪声与颤音。
// 音高与 src/studio/audio.js 的根音一致。输出为独立示意音，不是乐手实录。
import { execFileSync } from "node:child_process";
import { freq } from "../src/studio/music.js";
const rate = 44100,
  tau = Math.PI * 2;
const models = [
  [80, 60, [1, 0.55, 0.38, 0.16, 0.22, 0.12, 0.05, 0.09, 0.03], 0.004, 3.8],
  [
    81,
    60,
    [0.85, 0.87, 0.21, 0.53, 0.34, 0.12, 0.3, 0.19, 0.12, 0.11, 0.04],
    0.002,
    2.1,
  ],
  [82, 72, [1, 0.26, 0.14, 0.27, 0.08, 0.07, 0.12, 0.04], 0.066, 2.6],
  [
    83,
    67,
    [0.62, 0.87, 1, 0.46, 0.53, 0.4, 0.19, 0.24, 0.17, 0.08, 0.1, 0.07],
    0.034,
    2.5,
  ],
];
for (const [id, root, partials, attack, length] of models) {
  let seed = id,
    phase = 0,
    last = 0,
    peak = 0;
  const out = new Float32Array(Math.round(rate * length));
  const pluck = id < 82;
  for (let j = 0; j < out.length; j++) {
    const t = j / rate;
    const vibrato = pluck
      ? 0
      : Math.min(1, t * 2) *
        (id === 82 ? 0.004 : 0.007) *
        Math.sin(tau * t * 5.3);
    phase +=
      (tau *
        freq(root) *
        (1 + vibrato + (pluck ? 0.006 : -0.028) * Math.exp(-t * 35))) /
      rate;
    const noise =
      (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 2 ** 31 - 0.5;
    last = 0.73 * last + 0.27 * noise;
    let sample = 0;
    for (const [k, weight] of partials.entries()) {
      const n = k + 1;
      const angle = phase * n * (pluck ? 1 + 0.000046 * n * n : 1) + 0.32 * k;
      const decay = pluck
        ? Math.exp(-t * (id === 80 ? 1.44 : 2.93) * (1 + 0.24 * k))
        : 1;
      const osc = pluck
        ? 0.74 * Math.sin(angle) + 0.26 * Math.sin(angle * 1.0017)
        : Math.sin(angle);
      sample += weight * decay * osc;
    }
    sample +=
      last * (pluck ? 1.5 * Math.exp(-80 * t) : 0.1 + 0.35 * Math.exp(-15 * t));
    const env =
      (1 - Math.exp((-3 * t) / attack)) *
      Math.min(1, (length - t) / (pluck ? 0.4 : 0.18)) ** 2;
    out[j] = sample * env;
    peak = Math.max(peak, Math.abs(out[j]));
  }
  execFileSync(
    "ffmpeg",
    [
      "-y",
      "-v",
      "error",
      "-f",
      "f32le",
      "-ar",
      String(rate),
      "-ac",
      "1",
      "-i",
      "pipe:0",
      "-b:a",
      "160k",
      "public/instruments/" + id + ".mp3",
    ],
    { input: Buffer.from(out.map((x) => (x * 0.72) / peak).buffer) },
  );
}
