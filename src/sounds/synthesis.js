// Music Lab 原创音效配方。没有采样依赖，预览制作与浏览器下载共用同一组参数。
const rate = 44100;
const tau = Math.PI * 2;
const sin = (n) => Math.sin(tau * n);
const fall = (t, decay) => Math.exp(-t / decay);
const sweep = (t, start, end, speed) =>
  sin(end * t + (start - end) * speed * (1 - fall(t, speed)));
const bell = (t, center, width) => Math.exp(-(((t - center) / width) ** 2));
const windowed = (t, duration) =>
  Math.sin(Math.PI * Math.min(1, Math.max(0, t / duration))) ** 2;
function pulse(t, start, decay) {
  const age = t - start;
  return age < 0 ? 0 : Math.min(1, age * 900) * fall(age, decay);
}
function burst(t, count, spacing, decay) {
  return t < 0 || t >= spacing * count ? 0 : pulse(t % spacing, 0, decay);
}
function tone(t, hz) {
  return sin(hz * t) + 0.28 * sin(hz * 2.71 * t) + 0.15 * sin(hz * 4.15 * t);
}
function scatter(t, random, rate) {
  return random(Math.floor(t * rate));
}
function noiseBank(seed) {
  let n = seed >>> 0,
    lo = 0,
    mid = 0;
  function hash(i) {
    const h = Math.imul(i + seed, 1597334677);
    return ((h ^ (h >>> 13)) >>> 0) / 2147483648 - 1;
  }
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) >>> 0;
    const white = n / 2147483648 - 1;
    lo += 0.014 * (white - lo);
    mid += 0.18 * (white - mid);
    return { low: lo * 10, air: (mid - lo) * 3, high: white - mid, hash };
  };
}

// 短反馈声利用接触瞬态、阻尼与重复间隔区分动作。所有时间单位为秒。
export const designs = {
  "soft-toggle": [
    0.46,
    (t, { air }) =>
      pulse(t, 0.03, 0.029) * (sweep(t - 0.03, 610, 180, 0.018) + air * 0.23) +
      pulse(t, 0.105, 0.018) * tone(t, 210),
  ],
  "hard-toggle": [
    0.4,
    (t, { high }) =>
      pulse(t, 0.025, 0.014) * (tone(t, 1520) + high) +
      pulse(t, 0.061, 0.033) * (tone(t, 480) + high * 0.4),
  ],
  "soft-notice": [
    0.94,
    (t) =>
      pulse(t, 0.038, 0.147) *
      (0.7 * sin(805 * t) + 0.32 * sin(810 * t) + 0.08 * sin(2137 * t)),
  ],
  "glass-notice": [
    1.5,
    (t, { high }) =>
      pulse(t, 0.03, 0.26) *
        (sin(t * 1523) +
          0.45 * sin(t * 2239) * fall(t, 0.12) +
          0.34 * sin(t * 3090)) +
      pulse(t, 0.03, 0.012) * high,
  ],
  "touch-pop": [
    0.5,
    (t, { low }) =>
      pulse(t, 0.04, 0.062) * (sweep(t - 0.04, 240, 789, 0.027) + low * 0.075),
  ],
  "dismiss-pop": [
    0.57,
    (t, { low }) =>
      pulse(t, 0.04, 0.071) * (sweep(t - 0.04, 735, 130, 0.042) + low * 0.084),
  ],
  "scanner-unlock": [
    0.88,
    (t, { high }) =>
      pulse(t, 0.032, 0.055) * (sin(t * 1470) + high * 0.15) +
      pulse(t, 0.21, 0.086) * sweep(t - 0.21, 650, 1380, 0.025),
  ],
  "scanner-denied": [
    0.76,
    (t) =>
      burst(t - 0.02, 2, 0.245, 0.108) *
      Math.tanh(4 * (sin(168 * t) + 0.28 * sin(336 * t))),
  ],
  "data-packets": [
    1.85,
    (t, { hash, high }) =>
      burst(t, 29, 0.055, 0.02) *
      (scatter(t, hash, 1400) * 0.6 + high * 0.2) *
      (0.65 + 0.32 * sin(2.5 * t)),
  ],
  "buffer-stall": [
    1.9,
    (t, { hash }) =>
      burst(t, 7, 0.24, 0.085) *
      scatter(t % 0.06, hash, 2300) *
      (0.6 + 0.3 * sin(12 * t)),
  ],
  "analog-scan": [
    2.7,
    (t, { air }) =>
      windowed(t, 2.7) *
      (0.44 * air +
        sin(340 * t + 750 * t * t + 2 * sin(9 * t)) * bell(t, 1.33, 0.42)),
  ],
  "pixel-scan": [
    1.65,
    (t, { hash }) =>
      windowed(t, 1.65) *
      sin(320 * t + 1200 * t * t) *
      (0.3 + 0.7 * Math.abs(scatter(t, hash, 52))),
  ],
  "charge-pulse": [
    2.5,
    (t, { air }) =>
      windowed(t, 2.5) *
      (0.72 + 0.28 * sin(2 * t + 4 * t * t)) *
      (sin(160 * t + 122 * t * t) + air * 0.17),
  ],
  "sleep-circuit": [
    1.7,
    (t, { air }) =>
      pulse(t, 0.03, 0.53) *
      (sweep(t, 990, 78, 0.285) * (0.4 + 0.45 * sin(18 * t)) + air * 0.13),
  ],
  "tuning-drift": [
    3.2,
    (t) => windowed(t, 3.2) * (sin(230 * t) + sin(231 * t + 0.95 * t * t)),
  ],
  "electric-arcs": [
    2.4,
    (t, { high, hash }) =>
      windowed(t, 2.4) *
      (high * 0.18 +
        sin(98 * t) * 0.22 +
        Math.tanh(3 * high) * Math.max(0, scatter(t, hash, 62) - 0.62) * 4),
  ],
  "cloth-swish": [
    1.3,
    (t, { air, high }) =>
      bell(t, 0.42, 0.13) * (0.68 * air + 0.16 * high) +
      bell(t, 0.64, 0.17) * air * 0.31,
  ],
  "blade-swish": [
    0.88,
    (t, { air, high }) =>
      bell(t, 0.29, 0.055) * (high + 0.54 * air) +
      pulse(t, 0.295, 0.1) *
        (0.13 * air + 0.32 * sweep(t - 0.295, 1823, 560, 0.032)),
  ],
  "low-flyby": [
    3.6,
    (t, { low, air }) =>
      bell(t, 1.63, 0.62) *
      (low * 0.33 +
        air * 0.12 +
        sin(137 * t + 47 * Math.sin(1.3 * (t - 1.28)))),
  ],
  "fast-flyby": [
    1.33,
    (t, { air }) =>
      bell(t, 0.53, 0.21) *
      (air * 0.42 + sin(402 * t + 27 * Math.sin(5 * (t - 0.36)))),
  ],
  "hollow-thump": [
    1.85,
    (t, { low }) =>
      pulse(t, 0.04, 0.22) *
      (sweep(t - 0.04, 105, 48, 0.1) + sin(118 * t) * 0.36 + low * 0.33),
  ],
  "bright-hit": [
    1.95,
    (t, { high, air }) =>
      pulse(t, 0.042, 0.09) * (high + 0.8 * air) +
      pulse(t, 0.043, 0.26) * tone(t, 394) +
      pulse(t, 0.062, 0.36) * sin(1449 * t) * 0.15,
  ],
  "inward-suction": [
    2.24,
    (t, { low, air }) =>
      windowed(Math.min(t, 1.86), 3.72) *
      fall(Math.max(0, t - 1.86), 0.03) *
      (low * 0.34 + air * 0.2 + sin(107 * t + 56 * t * t)),
  ],
  "outward-surge": [
    2.6,
    (t, { air, low }) =>
      pulse(t, 0.041, 0.52) *
      (low * 0.65 + air * 0.32 + 0.22 * sweep(t, 230, 54, 0.33)),
  ],
  "ice-glints": [
    2.66,
    (t, { hash }) => {
      let value = 0;
      for (let i = 0; i < 20; i++)
        value +=
          pulse(t, 0.07 + i * 0.084 + hash(i) * 0.04, 0.135) *
          sin(t * (3160 + 1120 * hash(i + 32))) *
          fall(i, 15);
      return value;
    },
  ],
  "dust-trail": [
    2.65,
    (t, { hash, high, air }) =>
      windowed(t, 2.65) *
      (0.11 * air + high * Math.max(0, scatter(t, hash, 156) - 0.76) * 3.4),
  ],
  "hull-rumble": [
    6,
    (t, { low }) =>
      0.44 * low +
      0.48 * sin(52 * t + 0.2 * sin(0.35 * t)) +
      0.2 * sin(107 * t) * (0.46 + 0.4 * sin(t * 0.3)),
  ],
  "glass-corridor": [
    6,
    (t, { air }) =>
      0.11 * air +
      0.36 * sin(t * 374 + 0.3 * sin(t * 1.3)) +
      0.32 * sin(t * 375.4) +
      0.22 * sin(t * 802 + 0.4 * sin(0.26 * t)),
  ],
  "airlock-hiss": [
    3.7,
    (t, { high, air, low }) =>
      (0.22 * high + 0.45 * air) * pulse(t, 0.29, 0.85) +
      0.41 * low * pulse(t, 0.1, 0.18) +
      pulse(t, 0.09, 0.045) * tone(t, 150),
  ],
  "pressure-valve": [
    2.3,
    (t, { high, low }) =>
      burst(t - 0.18, 4, 0.42, 0.085) * (low * 0.63 + high * 0.37) +
      pulse(t, 0.028, 0.032) * tone(t, 220),
  ],
  "time-freeze": [
    3.5,
    (t, { high }) => {
      const phase = 12 * t - 1.84 * t * t;
      return phase < 19.5 && t < 3.1
        ? pulse(phase % 1, 0, 0.09) * (0.48 * high + sin(t * 1125))
        : 0;
    },
  ],
  "time-rush": [
    3.35,
    (t, { high, air }) => {
      const phase = 1.12 * t + 2.96 * t * t;
      return t < 3.05
        ? pulse(phase % 1, 0, 0.1) * (0.5 * high + sin(t * 1198)) +
            0.2 * air * (t / 3) ** 4
        : 0;
    },
  ],
};
export function synthesize(slug) {
  const [seconds, sample] = designs[slug];
  const length = Math.round(rate * seconds),
    data = new Float32Array(length);
  const noise = noiseBank(
    [...slug].reduce((n, c) => Math.imul(n, 31) + c.charCodeAt(0), 0),
  );
  let peak = 0,
    power = 0;
  for (let i = 0; i < length; i++) {
    const t = i / rate;
    const gain = Math.min(
      1,
      t / 0.007,
      (seconds - t) / Math.min(0.09, seconds * 0.15),
    );
    const v = (data[i] = sample(t, noise()) * gain);
    peak = Math.max(peak, Math.abs(v));
    power += v * v;
  }
  const scale = Math.min(0.67 / peak, 0.066 / Math.sqrt(power / length));
  for (let i = 0; i < length; i++) data[i] *= scale;
  return {
    length,
    sampleRate: rate,
    numberOfChannels: 1,
    getChannelData: () => data,
  };
}
