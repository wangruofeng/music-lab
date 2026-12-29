import { inGroup } from "../../data.js";
import {
  btn,
  player,
  select,
  range,
  toolbar,
  canvas2d,
  controls,
  check,
  icon,
  seq,
  listening,
  note,
  paintRange,
  observe,
} from "../ui.js";
import {
  context,
  routed,
  microphone,
  localFile,
  trackUrl,
  instrumentUrl,
  loadBuffer,
  bufferSource,
  stopSource,
} from "../audio.js";
import { detectPitch } from "../dsp.js";
import { freq, pitch } from "../music.js";
const waves = ["sine", "triangle", "sawtooth", "square"];
const waveNames = ["正弦波", "三角波", "锯齿波", "方波"];
export function scopeGraph(
  s,
  run,
  ctx,
  source,
  mode,
  canvas = s.el("canvas"),
  callback,
) {
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 4096;
  analyser.smoothingTimeConstant = 0.72;
  analyser.minDecibels = -93;
  analyser.maxDecibels = -15;
  source.connect(analyser);
  const a = new Float32Array(analyser.fftSize),
    bins = new Uint8Array(analyser.frequencyBinCount);
  const stereo = ctx.createChannelSplitter(2);
  const channels = [0, 1].map((i) => {
    const node = ctx.createAnalyser();
    node.fftSize = 1024;
    stereo.connect(node, i);
    return node;
  });
  source.connect(stereo);
  const L = new Float32Array(1024),
    R = new Float32Array(1024);
  const heat = document.createElement("canvas");
  heat.width = 500;
  heat.height = 180;
  const hctx = heat.getContext("2d");
  let previous = 0;
  run.frame(() => {
    if (ctx.currentTime - previous < 0.024) return;
    previous = ctx.currentTime;
    const { ctx: g, w, h } = canvas2d(canvas, 212);
    analyser.getFloatTimeDomainData(a);
    analyser.getByteFrequencyData(bins);
    let max = 0,
      peak = 0,
      m = 1;
    for (let i = 0; i < a.length; i++) {
      max = Math.max(max, Math.abs(a[i]));
      if (i < bins.length && bins[i] > peak) {
        peak = bins[i];
        m = i;
      }
    }
    const hz = Math.round((m * ctx.sampleRate) / analyser.fftSize);
    callback?.({ max, hz, peak });
    g.strokeStyle = "#dce6e2";
    g.lineWidth = 1;
    g.beginPath();
    for (let i = 1; i < 6; i++) {
      g.moveTo(0, (i * h) / 6);
      g.lineTo(w, (i * h) / 6);
    }
    g.stroke();
    const modeId = mode();
    const yOf = (f) => Math.log2(f / 40) / Math.log2(16000 / 40);
    function draw(data, color, y, amplitude, size) {
      g.beginPath();
      g.strokeStyle = color;
      g.lineWidth = 1.8;
      for (let x = 0; x < w; x++)
        g.lineTo(x, y - amplitude * data[Math.floor((size * x) / w)]);
      g.stroke();
    }
    g.font = "12px system-ui";
    g.fillStyle = "#45594e";
    if (modeId === 0) {
      draw(
        a,
        "#1d6954",
        h / 2,
        h * 0.45,
        Math.min(a.length, Math.round(0.025 * ctx.sampleRate)),
      );
      g.fillText("0 ms", 3, h - 6);
      g.fillText("25 ms", w - 45, h - 6);
    } else if (modeId === 1) {
      g.fillStyle = "#397968";
      for (let x = 0; x < w; x += 4) {
        const start = Math.floor(
          (40 * 400 ** (x / w) * analyser.fftSize) / ctx.sampleRate,
        );
        const stop = Math.ceil(
          (40 * 400 ** ((x + 4) / w) * analyser.fftSize) / ctx.sampleRate,
        );
        let v = 0;
        for (let j = start; j < Math.min(bins.length, stop); j++)
          v = Math.max(v, bins[j]);
        g.fillRect(x, h - 24, 3, (-v / 255) * (h - 34));
      }
      for (const n of [40, 200, 1000, 5000, 16000]) {
        g.fillText(
          n >= 1000 ? n / 1000 + "k" : n,
          Math.min(w - 23, w * yOf(n)),
          h - 5,
        );
      }
    } else if (modeId === 2) {
      hctx.drawImage(heat, -2, 0);
      for (let y = 0; y < 180; y++) {
        const bin = Math.floor(
          (40 * 400 ** (y / 180) * analyser.fftSize) / ctx.sampleRate,
        );
        const v = (bins[bin] || 0) / 255;
        hctx.fillStyle = `hsl(${185 - 145 * v} 55% ${14 + 56 * v}%)`;
        hctx.fillRect(498, 179 - y, 2, 1);
      }
      g.drawImage(heat, 0, 0, w, h);
      g.fillStyle = "white";
      g.fillText("16 kHz", 8, 16);
      g.fillText("40 Hz", 8, h - 10);
    } else {
      channels[0].getFloatTimeDomainData(L);
      channels[1].getFloatTimeDomainData(R);
      draw(L, "#287665", h * 0.25, h * 0.23, 1024);
      draw(R, "#906442", h * 0.75, h * 0.23, 1024);
      g.fillText("左", 6, 17);
      g.fillText("右", 6, h / 2 + 17);
    }
  });
}
function scope(s) {
  const sources = [
    ["style", "曲风试听"],
    ["instrument", "乐器采样"],
    ["osc", "振荡器"],
    ["file", "本机音频"],
    ["mic", "麦克风"],
  ];
  s.html(`<div class="pane">${toolbar(select("source", "输入", sources, "style"), '<span data-id="extra"></span>')}
 <div data-id="views" class="tools">${["波形", "频谱", "瀑布图", "左右声道"].map((m, i) => btn("v" + i, m)).join("")}</div>
 <div class="plot"><canvas data-id="canvas" aria-label="声音实时分析"></canvas></div>
 <p data-id="readout" class="readout">播放后观察实时数据</p>
 ${toolbar(player(), range("pan", "左右声像", -100, 100, 0), check("repeat", "循环", true))}
 <p class="dim" data-id="guide"></p></div>
 ${note("频谱横轴为对数频率（Hz），高度表示相对强度。最强频率不一定是基频。麦克风不会监听回放，也不会上传。")}`);
  let mode = 0,
    file = null,
    pan;
  const guides = [
    "横轴是一小段时间，纵轴为信号振幅。",
    "低频在左，高频在右，试听不同乐器的泛音。",
    "时间向右推进，高频在上。越明亮的位置能量越强。",
    "上方是左声道，下方是右声道。拖动声像观察变化。",
  ];
  function switchMode(i) {
    mode = i;
    guides.forEach((_, j) =>
      s.el("v" + j).setAttribute("aria-pressed", i === j),
    );
    s.el("guide").textContent = guides[i];
  }
  guides.forEach((_, i) => s.click("v" + i, () => switchMode(i)));
  function source() {
    s.pause();
    file = null;
    s.tell("");
    const kind = s.val("source");
    s.el("extra").innerHTML =
      kind === "file"
        ? '<label class="fileButton">选择录音<input type="file" data-id="file" accept="audio/*"></label>'
        : kind === "osc"
          ? select("wave", "波形", waveNames, 2)
          : kind === "mic"
            ? "仅在点击后请求权限"
            : select(
                "sample",
                "选择",
                inGroup(kind === "style" ? 5 : 2).map((x) => x.name),
              );
    s.el("listen").innerHTML =
      icon("play") + (kind === "mic" ? "开启麦克风" : "播放");
    s.el("repeat").parentElement.hidden = ["osc", "mic"].includes(kind);
    s.el("readout").textContent = "播放后观察实时数据";
    if (kind === "file")
      s.el("file").onchange = (e) => {
        s.pause();
        file = e.target.files[0];
        s.el("readout").textContent = file?.name ?? "未选择音频";
      };
  }
  async function start() {
    const run = s.begin();
    s.tell("");
    listening(s, run);
    const { ctx, bus } = routed(run);
    pan = ctx.createStereoPanner();
    pan.pan.value = s.num("pan") / 100;
    const kind = s.val("source");
    if (kind !== "mic") pan.connect(bus);
    if (kind === "mic") {
      const node = await microphone(run);
      if (!run.valid) return;
      node.connect(pan);
    } else if (kind === "osc") {
      const osc = ctx.createOscillator(),
        gain = ctx.createGain();
      gain.gain.value = 0.17;
      osc.frequency.value = 220;
      osc.type = waves[s.num("wave")];
      osc.connect(gain).connect(pan);
      osc.start();
      run.dispose(() => stopSource(osc, ctx));
    } else {
      if (kind === "file" && !file) throw new Error("请先选择一段本地音频。");
      const buf =
        kind === "file"
          ? await localFile(file)
          : await loadBuffer(
              (kind === "style" ? trackUrl : instrumentUrl)(s.num("sample")),
            );
      if (!run.valid) return;
      bufferSource(ctx, pan, buf, run, { loop: s.el("repeat").checked });
    }
    let last = 0;
    scopeGraph(
      s,
      run,
      ctx,
      pan,
      () => mode,
      s.el("canvas"),
      ({ max, peak, hz }) => {
        if (ctx.currentTime - last < 0.12) return;
        last = ctx.currentTime;
        s.el("readout").textContent = peak
          ? "最强频率约 " + hz + " Hz · 峰值 " + max.toFixed(3)
          : "等待声音";
      },
    );
  }
  s.on("pan", "input", () => {
    if (pan)
      pan.pan.setTargetAtTime(
        s.num("pan") / 100,
        pan.context.currentTime,
        0.01,
      );
  });
  s.on("extra", "change", (e) => {
    if (s.active() && e.target.type !== "file") return start();
  });
  s.on("repeat", "change", () => {
    if (s.active()) return start();
  });
  s.on("source", "change", source);
  s.click("listen", () => (s.active() ? s.pause() : start()));
  source();
  switchMode(0);
}
function tuner(s) {
  s.html(`<div class="pane tuner">
 <div class="result" data-id="name">等待输入</div>
 <div class="intonation"><i data-id="needle"></i></div>
 <div class="sectionHeading"><span>低 50 音分</span><span>准</span><span>高 50 音分</span></div>
 <p data-id="detail">开启麦克风后弹一个持续音，尽量避开背景噪声。</p>
 ${toolbar(player("开启麦克风"), range("a4", "A4", 430, 450, 440, 1, " Hz"))}
 <h3>参考音</h3>
 ${toolbar(...[40, 45, 50, 55, 59, 64, 69].map((n) => btn("ref" + n, pitch(n))))}
 </div>${note("调音范围约 52–1350 Hz。只适合单音，声音太弱或同时出现多个音时读数可能跳动。播放参考音会先关闭麦克风。")}`);
  function show(result) {
    const needle = s.el("needle");
    s.el("name").textContent = result ? result.label : "等待输入";
    needle.style.left = 50 + (result?.cents || 0) + "%";
    needle.classList.toggle("good", !!result && Math.abs(result.cents) < 5);
    s.el("detail").textContent = result
      ? result.hz.toFixed(1) +
        " Hz · " +
        (result.cents > 0 ? "+" : "") +
        result.cents +
        " 音分"
      : "请保持单音";
  }
  s.click("listen", async () => {
    if (s.el("listen").ariaPressed === "true") {
      s.pause();
      return;
    }
    const run = s.begin();
    s.tell("");
    listening(s, run, "listen", "关闭麦克风");
    const ctx = context();
    const node = await microphone(run);
    if (!run.valid) return;
    const analyser = ctx.createAnalyser();
    analyser.fftSize = 4096;
    node.connect(analyser);
    const data = new Float32Array(analyser.fftSize);
    let last = 0;
    run.frame(() => {
      if (ctx.currentTime - last < 0.085) return;
      last = ctx.currentTime;
      analyser.getFloatTimeDomainData(data);
      show(detectPitch(data, ctx.sampleRate, s.num("a4")));
    });
    run.dispose(() => {
      show(null);
      s.el("detail").textContent = "麦克风已关闭";
    });
  });
  for (const n of [40, 45, 50, 55, 59, 64, 69])
    s.click("ref" + n, () => {
      const run = s.begin();
      s.tell("");
      const { ctx, bus } = routed(run);
      const o = ctx.createOscillator(),
        g = ctx.createGain(),
        t = ctx.currentTime;
      o.frequency.value = (freq(n) * s.num("a4")) / 440;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(0.17, t + 0.03);
      g.gain.setTargetAtTime(0.0001, t + 1.2, 0.09);
      o.connect(g).connect(bus);
      o.start();
      o.stop(t + 2);
      o.onended = run.finish;
      run.dispose(() => stopSource(o, ctx));
      show({ label: pitch(n), hz: o.frequency.value, cents: 0 });
      s.el("detail").textContent += " · 参考音";
    });
}
function physical(s, { type }) {
  const string = type === "string";
  s.html(`<div class="pane"><div class="plot"><canvas data-id="model" aria-label="${string ? "驻波慢放示意" : "谐波合成波形"}"></canvas></div>
 <div class="result" data-id="freq"></div>${toolbar(
   player(),
   string
     ? select(
         "harm",
         "振动模式",
         seq(6, (i) => (i ? "第 " + (i + 1) + " 次谐波" : "基频")),
       )
     : select("preset", "配方", ["纯音", "奇次谐波", "明亮", "柔和"], 1),
 )}
 ${controls(...(string ? [range("length", "弦长", 25, 100, 66, 1, " cm"), range("tension", "张力", 20, 120, 70, 1, " N"), range("density", "线密度", 1, 10, 2, 0.1, " g/m")] : [range("base", "基频", 80, 440, 180, 1, " Hz"), range("filter", "共振频率", 100, 4000, 900, 10, " Hz"), range("q", "共振强度", 0, 12, 3), ...seq(8, (i) => range("h" + i, i ? "第 " + (i + 1) + " 次" : "基音", 0, 100, i ? 0 : 80))]))}
 ${note(string ? "两端固定，频率 f = n / (2L) × √(T / μ)。动画以慢速显示振型，驻波节点始终不动。" : "波形显示滤波前的谐波叠加。共振用峰值均衡器模拟，扫过强谐波时声音会更突出。")}
 </div>`);
  let nodes = [],
    hz = 0,
    ratios = [],
    boost,
    order = 1,
    phase = 0;
  const canvas = s.el("model");
  function draw() {
    const { ctx: g, w, h } = canvas2d(canvas, 172);
    g.strokeStyle = "#c7d4cf";
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
    const norm = Math.max(
      1,
      ratios.reduce((a, b) => a + b, 0),
    );
    for (const sign of string ? [1, -1, 0] : [0]) {
      g.beginPath();
      g.strokeStyle = sign ? "#bfd1c4" : "#236658";
      g.lineWidth = sign ? 1.3 : 2;
      for (let x = 0; x <= w; x++) {
        const p = x / w;
        const value = string
          ? Math.sin(order * Math.PI * p) * (sign || Math.cos(phase))
          : ratios.reduce(
              (sum, r, i) => sum + r * Math.sin(2 * Math.PI * p * (i + 1) * 2),
              0,
            ) / norm;
        g.lineTo(x, h / 2 - 65 * value);
      }
      g.stroke();
    }
    if (string)
      for (let n = 0; n <= order; n++) {
        g.beginPath();
        g.arc((w * n) / order, h / 2, 4, 0, Math.PI * 2);
        g.fillStyle = "#275d50";
        g.fill();
      }
  }
  function update() {
    order = string ? s.num("harm") + 1 : 1;
    hz = string
      ? (order / ((2 * s.num("length")) / 100)) *
        Math.sqrt(s.num("tension") / (s.num("density") / 1000))
      : s.num("base");
    ratios = string ? [1] : seq(8, (i) => s.num("h" + i) / 100);
    s.el("freq").textContent =
      hz.toFixed(1) +
      " Hz" +
      (string
        ? " · " + (order + 1) + " 个节点"
        : " · " + ratios.filter((v) => v > 0).length + " 个分量");
    const amp =
      0.19 /
      Math.max(
        1,
        ratios.reduce((a, b) => a + b, 0),
      );
    if (nodes.length) {
      const t = boost.context.currentTime;
      for (const [i, [o, g]] of nodes.entries()) {
        o.frequency.setTargetAtTime(hz * (i + 1), t, 0.018);
        g.gain.setTargetAtTime(ratios[i] * amp, t, 0.01);
      }
      if (!string) {
        boost.frequency.setTargetAtTime(s.num("filter"), t, 0.012);
        boost.gain.setTargetAtTime(s.num("q"), t, 0.012);
      }
    }
    draw();
  }
  function preset() {
    const a = [
      [100, 0, 0, 0, 0, 0, 0, 0],
      [84, 0, 28, 0, 17, 0, 12, 0],
      [80, 52, 40, 34, 28, 24, 20, 18],
      [90, 25, 9, 4, 2, 0, 0, 0],
    ][s.num("preset")];
    a.forEach((v, i) => {
      s.el("h" + i).value = v;
      paintRange(s.el("h" + i));
    });
  }
  s.on(s.root, "input", (e) => {
    if (e.target === s.el("preset")) preset();
    update();
  });
  s.click("listen", () => {
    if (s.active()) {
      s.pause();
      return;
    }
    const run = s.begin();
    listening(s, run);
    const { ctx, bus } = routed(run);
    boost = ctx.createBiquadFilter();
    boost.type = "peaking";
    boost.Q.value = 4;
    boost.connect(bus);
    nodes = ratios.map(() => {
      const o = ctx.createOscillator(),
        g = ctx.createGain();
      g.gain.value = 0;
      o.connect(g).connect(boost);
      o.start();
      run.dispose(() => stopSource(o, ctx));
      return [o, g];
    });
    run.dispose(() => {
      nodes = [];
      phase = 0;
      draw();
    });
    update();
    if (string)
      run.frame(() => {
        phase += (hz / ctx.sampleRate) * 28;
        draw();
      });
  });
  if (!string) preset();
  update();
  s.on(window, "resize", draw);
}
function synth(s) {
  const presets = [
    [2, 15, 260, 34, 420, 2800, 1, 4, 8],
    [0, 90, 340, 80, 750, 5300, 0, 5, 19],
    [3, 10, 160, 44, 130, 1400, 4, 6, 0],
    [1, 620, 530, 65, 1500, 1800, 2, 3, 24],
  ];
  s.html(`<div class="pane">${toolbar(select("preset", "音色", ["亮拨弦", "轻颤音", "脉冲低音", "柔和铺底"]), select("wave", "振荡器", waveNames, 2), range("note", "音高", 36, 84, 60), player("按住发声"))}
 <div class="plot"><canvas data-id="envelope" aria-label="ADSR 包络，拖动控制点或使用下方滑杆"></canvas></div>
 ${note("左右拖动 A、D、R 的端点改变时长，上下拖动 S 改变持续音量。图中时间经过压缩，以滑杆读数为准。")}
 ${controls(range("attack", "起音", 5, 1500, 15, 5, " ms"), range("decay", "衰减", 5, 1500, 260, 5, " ms"), range("sustain", "持续", 0, 100, 34, 1, "%"), range("release", "释放", 10, 2500, 420, 10, " ms"), range("cut", "低通", 100, 10000, 2800, 50, " Hz"), range("rez", "共振 Q", 0, 15, 1, 0.5), range("rate", "LFO 速率", 0.1, 15, 4, 0.1, " Hz"), range("depth", "颤音", 0, 100, 8, 1, " 音分"))}
 ${toolbar(...[60, 62, 64, 65, 67, 69, 71, 72].map((n) => btn("key" + n, pitch(n))))}
 ${note("点播放持续发声，再点释放。点击下方音名试弹短音。包络在下一次起音时生效，滤波和颤音可实时调整。")}</div>`);
  const keys = [
    "wave",
    "attack",
    "decay",
    "sustain",
    "release",
    "cut",
    "rez",
    "rate",
    "depth",
  ];
  let voice = null,
    points = [],
    drag,
    span;
  const envelope = s.el("envelope");
  function draw() {
    const { ctx: g, w } = canvas2d(envelope, 168);
    if (w < 110) return;
    const hold = Math.max(34, w * 0.18);
    span = (w - 32 - 3 * 22 - hold) / 3;
    const width = (id) => {
      const field = s.el(id);
      return (
        22 +
        span *
          Math.sqrt((Number(field.value) - field.min) / (field.max - field.min))
      );
    };
    const a = 16 + width("attack"),
      d = a + width("decay"),
      y = 136 - (102 * s.num("sustain")) / 100;
    points = [
      [16, 136],
      [a, 34],
      [d, y],
      [d + hold, y],
      [d + hold + width("release"), 136],
    ];
    g.strokeStyle = "#d7e3dd";
    g.beginPath();
    g.moveTo(16, 136);
    g.lineTo(w - 16, 136);
    g.stroke();
    g.beginPath();
    points.forEach(([x, y]) => g.lineTo(x, y));
    g.strokeStyle = "#39735e";
    g.lineWidth = 2;
    g.stroke();
    g.fillStyle = "#c2e2d472";
    g.fill();
    g.fillStyle = "#21563b";
    g.textAlign = "center";
    g.font = "13px system-ui";
    points.forEach(([x, y], i) => {
      if (!i) return;
      g.beginPath();
      g.arc(x, y, drag?.index === i ? 8 : 5.5, 0, Math.PI * 2);
      g.fillStyle = "#21563b";
      g.fill();
      g.strokeStyle = "white";
      g.stroke();
      g.fillText("ADSR"[i - 1], x, 158);
    });
    g.fillText(
      pitch(s.num("note")) + " · " + freq(s.num("note")).toFixed(1) + " Hz",
      w / 2,
      16,
    );
  }
  function hit(x, y) {
    let best = 22,
      index = 0;
    points.forEach(([u, v], i) => {
      const distance = Math.hypot(u - x, v - y);
      if (i && distance < best) {
        index = i;
        best = distance;
      }
    });
    return index;
  }
  s.on(envelope, "pointerdown", (e) => {
    if (drag) return;
    const index = hit(e.offsetX, e.offsetY);
    if (!index) return;
    envelope.setPointerCapture(e.pointerId);
    drag = { index, id: e.pointerId, base: points[index - 1][0] };
    draw();
  });
  s.on(envelope, "pointermove", (e) => {
    if (!drag) {
      const index = hit(e.offsetX, e.offsetY);
      envelope.style.cursor =
        index === 3 ? "ns-resize" : index ? "ew-resize" : "default";
      return;
    }
    if (drag.id !== e.pointerId) return;
    const input = s.el(keys[drag.index]);
    const ratio =
      drag.index === 3
        ? (136 - e.offsetY) / 102
        : Math.max(0, (e.offsetX - drag.base - 22) / span) ** 2;
    input.value =
      Number(input.min) +
      Math.max(0, Math.min(1, ratio)) * (input.max - input.min);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  s.on(envelope, "lostpointercapture", () => {
    drag = null;
    draw();
  });
  function live() {
    if (voice) {
      const { o, filter, lfo, depth } = voice;
      const t = o.context.currentTime;
      o.type = waves[s.num("wave")];
      o.frequency.setTargetAtTime(freq(s.num("note")), t, 0.015);
      filter.frequency.setTargetAtTime(s.num("cut"), t, 0.015);
      filter.Q.setTargetAtTime(s.num("rez"), t, 0.015);
      lfo.frequency.setTargetAtTime(s.num("rate"), t, 0.01);
      depth.gain.setTargetAtTime(s.num("depth"), t, 0.015);
    }
    draw();
  }
  function release() {
    if (!voice || voice.ending) return;
    const { o, amp, lfo } = voice,
      t = o.context.currentTime,
      r = s.num("release") / 1000;
    voice.ending = true;
    if (amp.gain.cancelAndHoldAtTime) amp.gain.cancelAndHoldAtTime(t);
    else {
      const v = amp.gain.value;
      amp.gain.cancelScheduledValues(t);
      amp.gain.setValueAtTime(v, t);
    }
    amp.gain.linearRampToValueAtTime(0, t + r);
    o.stop(t + r + 0.02);
    lfo.stop(t + r + 0.02);
  }
  function sound(short = false) {
    const run = s.begin(),
      { ctx, bus } = routed(run);
    listening(s, run, "listen", "释放");
    const t = ctx.currentTime,
      a = s.num("attack") / 1000,
      d = s.num("decay") / 1000;
    const o = ctx.createOscillator(),
      amp = ctx.createGain(),
      filter = ctx.createBiquadFilter(),
      lfo = ctx.createOscillator(),
      depth = ctx.createGain();
    voice = { o, amp, filter, lfo, depth };
    lfo.connect(depth).connect(o.detune);
    o.connect(filter).connect(amp).connect(bus);
    amp.gain.setValueAtTime(0, t);
    amp.gain.linearRampToValueAtTime(0.14, t + a);
    amp.gain.linearRampToValueAtTime(
      (0.14 * s.num("sustain")) / 100,
      t + a + d,
    );
    live();
    o.frequency.value = freq(s.num("note"));
    o.start();
    lfo.start();
    o.onended = run.finish;
    const timer = short
      ? setTimeout(release, Math.max(420, 1000 * a + 80))
      : null;
    run.dispose(() => {
      clearTimeout(timer);
      stopSource(o, ctx);
      stopSource(lfo, ctx);
      voice = null;
    });
  }
  s.el("listen").innerHTML = icon("play") + "持续发声";
  s.click("listen", () => (voice && !voice.ending ? release() : sound()));
  s.on(s.root, "input", (e) => {
    if (e.target === s.el("preset"))
      presets[s.num("preset")].forEach((v, i) => {
        const el = s.el(keys[i]);
        el.value = v;
        if (i) paintRange(el);
      });
    live();
  });
  for (const n of [60, 62, 64, 65, 67, 69, 71, 72])
    s.click("key" + n, () => {
      s.el("note").value = n;
      paintRange(s.el("note"));
      sound(true);
    });
  observe(s, s.$(".plot"), draw);
}
export const views = {
  scope,
  tuner,
  string: physical,
  partials: physical,
  synth,
};
