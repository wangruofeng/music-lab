export const processing = [
  [
    "均衡器 EQ",
    "先提高增益，再扫过频率。注意哪个区域变突出。",
    ["频率", 80, 12000, 1200, 10, " Hz"],
    ["增益", -18, 18, 6, 1, " dB"],
    ["带宽 Q", 0.2, 10, 1, 0.1, ""],
  ],
  [
    "混响 Reverb",
    "干声保持不变，把混响时间拉长，听每个音的尾部。",
    ["空间时长", 0.2, 5, 1.8, 0.1, " s"],
    ["湿声", 0, 100, 35, 1, "%"],
  ],
  [
    "延迟 Delay",
    "每次回声都会变弱。把间隔调到一拍的长度，听它能否跟上节奏。",
    ["间隔", 50, 1000, 375, 5, " ms"],
    ["反馈", 0, 80, 38, 1, "%"],
    ["湿声", 0, 100, 33, 1, "%"],
  ],
  [
    "压缩 Compressor",
    "降低阈值，观察响亮段落触发的增益衰减。",
    ["阈值", -60, 0, -25, 1, " dB"],
    ["压缩比", 1, 20, 5, 1, ":1"],
    ["起音", 1, 200, 12, 1, " ms"],
  ],
  [
    "失真 Distortion",
    "波峰逐渐被压平。听高频成分怎样增加。",
    ["驱动", 1, 30, 8, 1, "×"],
    ["湿声", 0, 100, 55, 1, "%"],
  ],
  [
    "合唱 Chorus",
    "轻微调制一个副本的延时，与干声叠加。",
    ["速率", 0.1, 5, 0.8, 0.1, " Hz"],
    ["深度", 0, 12, 4, 0.5, " ms"],
    ["湿声", 0, 100, 48, 1, "%"],
  ],
  [
    "低通 Filter",
    "逐渐降低截止频率，留意踩镲和弦乐的高频。",
    ["截止", 80, 16000, 2000, 10, " Hz"],
    ["共振 Q", 0.1, 12, 1, 0.1, ""],
  ],
  [
    "声像 Pan",
    "将声音移到一侧，再与居中状态比较。",
    ["左右", -100, 100, -60, 1, ""],
  ],
  [
    "限制器 Limiter",
    "用高压缩比和短起音约束峰值，留意瞬态会发生什么。",
    ["阈值", -36, 0, -12, 1, " dB"],
    ["释放", 20, 500, 90, 5, " ms"],
  ],
];
export function driveCurve(amount) {
  return Float32Array.from(
    { length: 2049 },
    (_, i) => Math.tanh((i / 1024 - 1) * amount) / Math.tanh(amount),
  );
}
export function roomIR(ctx, seconds) {
  const buffer = ctx.createBuffer(
    2,
    Math.max(1, Math.floor(ctx.sampleRate * seconds)),
    ctx.sampleRate,
  );
  let seed = 11;
  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    for (let n = 0; n < data.length; n++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[n] = (seed / 2147483648 - 1) * (1 - n / data.length) ** 2;
    }
  }
  return buffer;
}

// 试听和离线渲染复用同一张处理图和参数表。首次赋值无需渐变，避免短瞬态漏过效果。
export function createEffect(ctx, bus, mode, values, bypass = false) {
  const input = ctx.createGain(),
    dry = ctx.createGain(),
    wet = ctx.createGain();

  wet.gain.value = 0;
  const factory = [
    "createBiquadFilter",
    "createConvolver",
    "createDelay",
    "createDynamicsCompressor",
    "createWaveShaper",
    "createDelay",
    "createBiquadFilter",
    "createStereoPanner",
    "createDynamicsCompressor",
  ][mode];
  const fx = ctx[factory]();
  const nodes = { ctx, fx, dry, wet };
  input.connect(dry).connect(bus);
  input.connect(fx).connect(wet).connect(bus);
  if (mode === 2) {
    const feed = ctx.createGain();
    feed.gain.value = 0;
    fx.connect(feed).connect(fx);
    nodes.feed = feed;
  }
  if (mode === 5) {
    const lfo = ctx.createOscillator(),
      depth = ctx.createGain();
    depth.gain.value = 0;
    lfo.connect(depth).connect(fx.delayTime);
    lfo.start();

    Object.assign(nodes, { depth, lfo });
  }

  let fresh = true,
    timer,
    stopped = false;
  function update(values, bypass = false) {
    const i = mode;
    const { feed, lfo, depth } = nodes;
    const [a, b, c] = values;
    const t = ctx.currentTime;
    const set = (p, v) => {
      if (fresh) p.value = v;
      else p.setTargetAtTime(v, t, 0.013);
    };
    let direct = 0,
      level = 1;
    if (i === 0) {
      fx.type = "peaking";
      set(fx.frequency, a);
      set(fx.gain, b);
      set(fx.Q, c);
    }
    if (i === 1) {
      if (!fx.buffer) fx.buffer = roomIR(ctx, a);
      else {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (!stopped) fx.buffer = roomIR(ctx, a);
        }, 140);
      }
      direct = 1;
      level = b / 100;
    }
    if (i === 2) {
      set(fx.delayTime, a / 1000);
      set(feed.gain, b / 100);
      direct = 1;
      level = c / 100;
    }
    if (i === 3) {
      set(fx.threshold, a);
      set(fx.ratio, b);
      set(fx.attack, c / 1000);
      set(fx.knee, 6);
    }
    if (i === 4) {
      fx.curve = driveCurve(a);
      direct = 1 - b / 100;
      level = (b / 100) * 0.46;
    }
    if (i === 5) {
      set(fx.delayTime, 0.021);
      set(depth.gain, b / 1000);
      set(lfo.frequency, a);
      direct = 1;
      level = c / 100;
    }
    if (i === 6) {
      set(fx.frequency, a);
      set(fx.Q, b);
    }
    if (i === 7) set(fx.pan, a / 100);
    if (i === 8) {
      set(fx.threshold, a);
      set(fx.ratio, 20);
      set(fx.knee, 0);
      set(fx.attack, 0.001);
      set(fx.release, b / 1000);
    }

    set(dry.gain, bypass ? 1 : direct);
    set(wet.gain, bypass ? 0 : level);
    fresh = false;
  }
  update(values, bypass);
  return {
    input,
    fx,
    update,
    dispose() {
      stopped = true;
      clearTimeout(timer);
      nodes.feed?.disconnect();
      nodes.lfo?.stop();
      input.disconnect();
      fx.disconnect();
    },
  };
}
export function tailDuration(effect) {
  if (!effect) return 0;
  const {
    index,
    values: [a, b, c],
  } = effect;
  if (index === 1 && b) return a;
  if (index === 2 && c)
    return Math.min(
      12,
      (a / 1000) * (b ? Math.ceil(Math.log(0.002) / Math.log(b / 100)) : 1),
    );
  return 0.06;
}
