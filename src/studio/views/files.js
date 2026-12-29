import {
  toolbar,
  btn,
  range,
  select,
  player,
  icon,
  check,
  note,
  controls,
  paintRange,
  saveFile,
  read,
  write,
  esc,
  time,
  peaks,
  observe,
  listening,
  clamp,
  canvas2d,
} from "../ui.js";
import {
  context,
  routed,
  localFile,
  loadBuffer,
  trackUrl,
  instrumentUrl,
  bufferSource,
  stopSource,
  playFile,
} from "../audio.js";
import { inGroup } from "../../data.js";
import { genres } from "../../genres.js";
import { studyLink } from "../shelf.js";
import { soundProfile, nearestTracks } from "../similarity.js";
import referenceTracks from "../listening-index.json" with { type: "json" };
import { carry } from "../transfer.js";
import { roomIR, driveCurve } from "../transport.js";
import { analyzeBuffer, db } from "../dsp.js";
import { wav } from "../music.js";
import { scopeGraph } from "./sound.js";
const processing = [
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
function effects(s) {
  let nodes, timer;
  s.html(`<div class="pane">
 ${toolbar(
   select("source", "音源", [
     "放克",
     "古典吉他",
     "小提琴",
     "浩室",
     "鼓打贝斯",
     "电钢琴",
   ]),
   select(
     "effect",
     "效果",
     processing.map((row) => row[0]),
   ),
   player(),
   check("bypass", "旁通 · 只听原声"),
 )}
 <div class="plot"><canvas data-id="canvas" aria-label="处理后的实时信号"></canvas></div>
 ${toolbar(select("mode", "显示", ["波形", "频谱", "瀑布图", "左右声道"]), '<span data-id="meter" class="readout"></span>')}
 <div data-id="params" class="adjust"></div><p data-id="tip"></p>
 <div data-id="eq"></div></div>`);
  function params() {
    const row = processing[s.num("effect")];
    s.el("tip").textContent = row[1];
    s.el("params").innerHTML = row
      .slice(2)
      .map((x, i) => range("v" + i, ...x))
      .join("");
    s.all(".adjust input").forEach(paintRange);
    s.el("meter").textContent = "";
    s.el("eq").innerHTML =
      s.num("effect") === 0
        ? '<canvas data-id="curve" aria-label="均衡器频率响应，可拖动设置频率和增益"></canvas>' +
          note("在下图拖动，横向改变中心频率，纵向改变增益。")
        : "";
    if (s.el("curve")) equalizer();
  }
  function filterParams(f) {
    f.type = "peaking";
    f.frequency.value = s.num("v0");
    f.gain.value = s.num("v1");
    f.Q.value = s.num("v2");
  }
  function equalizer() {
    const canvas = s.el("curve"),
      { ctx: g, w, h } = canvas2d(canvas, 160);
    const f = context().createBiquadFilter();
    filterParams(f);
    const frequencies = Float32Array.from(
      { length: w },
      (_, x) => 80 * 150 ** (x / w),
    );
    const amp = new Float32Array(w);
    f.getFrequencyResponse(frequencies, amp, new Float32Array(w));
    g.strokeStyle = "#d1dad6";
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
    g.strokeStyle = "#266b57";
    g.lineWidth = 2;
    g.beginPath();
    for (let x = 0; x < w; x++)
      g.lineTo(x, h / 2 - (20 * Math.log10(amp[x]) * h) / 40);
    g.stroke();
    g.fillStyle = "#274e42";
    g.beginPath();
    g.arc(
      (Math.log(s.num("v0") / 80) / Math.log(150)) * w,
      h / 2 - (s.num("v1") * h) / 40,
      5,
      0,
      Math.PI * 2,
    );
    g.fill();
    g.font = "12px system-ui";
    g.fillText("80 Hz", 3, h - 4);
    g.fillText("12 kHz", w - 44, h - 4);
  }
  function position(e) {
    const canvas = s.el("curve");
    if (!canvas || e.target !== canvas || !e.buttons) return;
    const rect = canvas.getBoundingClientRect();
    s.el("v0").value = 80 * 150 ** ((e.clientX - rect.left) / rect.width);
    s.el("v1").value = (0.5 - (e.clientY - rect.top) / rect.height) * 40;
    s.all(".adjust input").forEach(paintRange);
    update();
  }
  s.on("eq", "pointerdown", (e) => {
    if (e.target === s.el("curve")) {
      e.target.setPointerCapture(e.pointerId);
      position(e);
    }
  });
  s.on("eq", "pointermove", position);
  function update() {
    const i = s.num("effect");
    if (i === 0) equalizer();
    if (!nodes) return;
    const { fx, ctx, dry, wet, feed, lfo, depth } = nodes;
    const [a, b, c] = [0, 1, 2].map((i) => +(s.el("v" + i)?.value || 0));
    const t = ctx.currentTime;
    const set = (p, v) => p.setTargetAtTime(v, t, 0.013);
    let direct = 0,
      level = 1;
    if (i === 0) filterParams(fx);
    if (i === 1) {
      if (!fx.buffer) fx.buffer = roomIR(ctx, a);
      else {
        clearTimeout(timer);
        timer = setTimeout(() => {
          if (nodes?.fx === fx) fx.buffer = roomIR(ctx, a);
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
    const bypass = s.el("bypass").checked;
    set(dry.gain, bypass ? 1 : direct);
    set(wet.gain, bypass ? 0 : level);
  }
  async function start() {
    const run = s.begin();
    s.tell("");
    listening(s, run);
    const { ctx, bus } = routed(run);
    const file = [
      trackUrl(2),
      instrumentUrl(9),
      instrumentUrl(5),
      trackUrl(5),
      trackUrl(7),
      instrumentUrl(2),
    ][s.num("source")];
    const buf = await loadBuffer(file);
    if (!run.valid) return;
    const input = ctx.createGain(),
      dry = ctx.createGain(),
      wet = ctx.createGain();
    input.gain.value = 0.68;
    wet.gain.value = 0;
    const mode = s.num("effect"),
      factory = [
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
    nodes = { ctx, fx, dry, wet };
    input.connect(dry).connect(bus);
    input.connect(fx).connect(wet).connect(bus);
    if (mode === 2) {
      const feed = ctx.createGain();
      feed.gain.value = 0;
      fx.connect(feed).connect(fx);
      nodes.feed = feed;
      run.dispose(() => feed.disconnect());
    }
    if (mode === 5) {
      const lfo = ctx.createOscillator(),
        depth = ctx.createGain();
      depth.gain.value = 0;
      lfo.connect(depth).connect(fx.delayTime);
      lfo.start();
      run.dispose(() => stopSource(lfo, ctx));
      Object.assign(nodes, { depth, lfo });
    }
    run.dispose(() => {
      nodes = null;
      clearTimeout(timer);
    });
    update();
    bufferSource(ctx, input, buf, run, { loop: true });
    let last = 0;
    scopeGraph(
      s,
      run,
      ctx,
      bus,
      () => s.num("mode"),
      s.el("canvas"),
      ({ max }) => {
        if (ctx.currentTime - last < 0.15) return;
        s.el("meter").textContent =
          "峰值 " +
          db(max) +
          (fx.reduction != null
            ? " · 处理支路增益变化 " + fx.reduction.toFixed(1) + " dB"
            : "");
        last = ctx.currentTime;
      },
    );
  }
  s.on("params", "input", update);
  s.on("bypass", "change", update);
  s.on("effect", "change", () => {
    const active = s.active();
    s.pause();
    params();
    if (active) return start();
  });
  s.on("source", "change", () => {
    if (s.active()) return start();
  });
  s.click("listen", () => (s.active() ? s.pause() : start()));
  params();
}
function fileLab(s, { type }) {
  const analysis = type === "analysis";
  let buffer = null,
    selection = null,
    request = 0,
    filename = "",
    notes = [],
    key = "";
  s.html(`<div class="pane">${toolbar('<label class="fileButton">选择本地音频<input data-id="file" type="file" accept="audio/*"></label>', btn("sample", "载入示例 · 放克"), '<span class="dim" data-id="fileName"></span>')}
 <div data-id="inside" hidden>
 <div class="localWave"><canvas data-id="wave" aria-label="音频波形"></canvas><div class="clipMask"></div><div class="clipMask end"></div><i class="cursor"></i></div>
 ${toolbar(player(analysis ? "播放" : "试听选区"), check("loop", "循环"), '<span class="readout" data-id="clock"></span>')}
 ${
   analysis
     ? `<label class="seekLine">定位<input type="range" data-id="seek" value="0" min="0" max="100" step=".01"></label>
 <div data-id="features"></div>
 <h3>按时间写听感</h3>${toolbar('<input type="text" data-id="comment" maxlength="240" placeholder="这里有什么声音变化？" aria-label="听感笔记">', btn("add", "添加标记"))}
 <div data-id="notes"></div>
 <div data-id="similarity"></div>
 ${toolbar(btn("download", "导出分析与笔记"))}`
     : `${controls(range("from", "起点 %", 0, 99.9, 0, 0.1), range("to", "终点 %", 0.1, 100, 100, 0.1), range("tune", "变调", -12, 12, 0, 1, " 半音"), range("rate", "速度", 50, 200, 100, 1, "%"))}
 ${toolbar(check("backward", "反向"), btn("reset", "恢复原样"), btn("download", icon("download") + "导出选区 WAV"))}
 <p data-id="length"></p>${note("采样器通过改变回放速率变调，速度和音高会一起变化。导出只保留一次选区。")}`
 }
 </div></div>${note(analysis ? "所有处理在浏览器中完成。拍速按前 120 秒的节奏强弱变化估计，可能出现半速或倍速。不会推断作者、版权或是否使用了 AI。" : "可以使用自己的录音，或从站内原创示例开始。建议先用较短的录音试验。")}`);
  const canvas = s.el("wave");
  let progress = 0,
    suggestions = "";
  const mainPlaying = () => s.el("listen").ariaPressed === "true";
  function clock(value) {
    progress = value;
    const { from, to } = config();
    const point = from + (to - from) * value;
    s.$(".cursor").style.left = 100 * point + "%";
    s.el("clock").textContent =
      time(point * buffer.duration) + " / " + time(buffer.duration);
    if (analysis) {
      s.el("seek").value = 100 * value;
      paintRange(s.el("seek"));
    }
  }
  function config() {
    return analysis
      ? { from: 0, to: 1, rate: 1 }
      : {
          from: s.num("from") / 100,
          to: s.num("to") / 100,
          rate: (s.num("rate") / 100) * 2 ** (s.num("tune") / 12),
        };
  }
  function edit() {
    s.pause();
    selection = null;
    const { from, to, rate } = config();
    s.$(".clipMask").style.width = from * 100 + "%";
    s.$(".clipMask.end").style.width = (1 - to) * 100 + "%";
    clock(0);
    if (!analysis) {
      s.el("length").textContent =
        `原始区间 ${(from * buffer.duration).toFixed(2)}–${(to * buffer.duration).toFixed(2)} 秒 · 处理后 ${(((to - from) * buffer.duration) / rate).toFixed(2)} 秒`;
    }
  }
  function segments() {
    if (analysis) return buffer;
    if (selection) return selection;
    const { from, to } = config();
    const begin = Math.floor(from * buffer.length),
      len = Math.max(1, Math.floor(to * buffer.length) - begin);
    const buf = context().createBuffer(
      buffer.numberOfChannels,
      len,
      buffer.sampleRate,
    );
    for (let i = 0; i < buf.numberOfChannels; i++) {
      const data = buf.getChannelData(i);
      data.set(buffer.getChannelData(i).subarray(begin, begin + len));
      if (s.el("backward").checked) data.reverse();
      const fade = Math.min(
        Math.floor(len / 4),
        Math.ceil(buf.sampleRate * 0.006),
      );
      for (let n = 0; n < fade; n++) {
        data[n] *= n / fade;
        data[len - 1 - n] *= n / fade;
      }
    }
    selection = buf;
    return buf;
  }
  function rows() {
    s.el("notes").innerHTML = notes
      .map(
        (n, i) =>
          `<div class="memo"><button data-jump="${i}">${time(n.at)}</button><span>${esc(n.text)}</span><button data-remove="${i}" aria-label="移除第 ${i + 1} 条">移除</button></div>`,
      )
      .join("");
  }
  function analyze() {
    const { tempo, peak, rms, levels, bands } = analyzeBuffer(buffer);
    const largest = Math.max(...levels, 0.00001);
    s.el("features").innerHTML = `<dl class="dataList">
  <dt>文件</dt><dd>${buffer.numberOfChannels} 声道，解码采样率 ${buffer.sampleRate} Hz</dd>
  <dt>候选速度</dt><dd>${tempo ? tempo.bpm + " BPM（估计）" : "没有检测到稳定脉冲"}</dd>
  <dt>采样峰值</dt><dd>${db(peak)}</dd>
  <dt>平均电平</dt><dd>${db(rms)} RMS</dd>
  <dt>相对能量</dt><dd>低频 ${bands[0]}% · 中频 ${bands[1]}% · 高频 ${bands[2]}%</dd></dl>
  <h3>分段能量</h3><div class="energyStrip">${levels.map((l) => `<i style="height:${(100 * l) / largest}%"></i>`).join("")}</div>
  ${note("全曲等分为 64 段，柱高按各段均方根值归一化。三段能量通过 200 Hz 与 3 kHz 的一阶滤波近似分离。")}`;
    const profile = soundProfile(buffer.getChannelData(0), buffer.sampleRate);
    const similar = nearestTracks(profile, referenceTracks);
    const catalog = inGroup(5);
    suggestions = similar
      .map(({ id }) => catalog[id].name + " · " + catalog[id].en)
      .join("、");
    s.el("similarity").innerHTML = `<h3>找相近的声音</h3>
    ${
      similar.length
        ? note(
            "按前 60 秒左声道的频率分布、强弱变化和起音间隔，从站内 80 段教学示例中找出三段。供耳朵对照，不用于判定实际曲风。",
          )
        : note("这段音频太短或信号太弱。请试试 3 秒以上、左声道有声的录音。")
    }
    <div class="matchesList">${similar
      .map(
        ({ id }) => `<div>
      <img loading="lazy" src="/genres/${id}-sm.webp" alt="">
      <div><strong>${catalog[id].name} · ${catalog[id].en}</strong><p>${genres[id].listen}</p>
      ${toolbar(btn("ref" + id, icon("play") + "听参考"), studyLink("5-" + id), btn("take" + id, "用这组配器"))}</div>
    </div>`,
      )
      .join("")}</div>
    ${similar.length ? toolbar(btn("original", "回到原片试听"), studyLink("7-1")) : ""}`;
    rows();
  }
  async function load(file) {
    s.pause();
    s.tell("");
    const rev = ++request;
    s.el("fileName").textContent = "正在解码…";
    s.el("inside").hidden = true;
    const buf = await (file ? localFile(file) : loadBuffer(trackUrl(2))).catch(
      (e) => {
        if (rev === request) {
          s.el("fileName").textContent = "";
          throw e;
        }
      },
    );
    if (rev !== request || s.signal.aborted) return;
    buffer = buf;
    filename = file?.name || "Music Lab · 放克";
    s.el("fileName").textContent =
      filename + " · " + buf.duration.toFixed(2) + " 秒";
    s.el("inside").hidden = false;
    if (analysis) {
      key =
        "listeningNotes:" +
        filename +
        ":" +
        buf.length +
        ":" +
        (file?.lastModified || 0);
      notes = read(key, []).filter(
        (n) =>
          Number.isFinite(n?.at) &&
          n.at >= 0 &&
          n.at < buf.duration &&
          typeof n.text === "string",
      );
      analyze();
    }
    edit();
    peaks(canvas, buf, "#357561", 138);
  }
  function play() {
    const run = s.begin();
    s.tell("");
    const { ctx, bus } = routed(run);
    listening(s, run, "listen", "暂停");
    const buf = segments(),
      rate = config().rate,
      reverse = !analysis && s.el("backward").checked;
    const t = ctx.currentTime + 0.02,
      offset = reverse
        ? progress > 0
          ? 1 - progress
          : 0
        : progress < 1
          ? progress
          : 0;
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.loop = s.el("loop").checked;
    source.playbackRate.value = rate;
    source.connect(bus);
    source.start(t, offset * buf.duration);
    source.onended = () => {
      if (run.valid) {
        clock(0);
        run.finish();
      }
    };
    run.dispose(() => stopSource(source, ctx));
    run.frame(() => {
      const v =
        (offset + (Math.max(0, ctx.currentTime - t) * rate) / buf.duration) % 1;
      clock(reverse ? 1 - v : v);
    });
  }
  function jump(fraction) {
    const active = mainPlaying();
    s.pause();
    clock(clamp(fraction, 0, 0.99999));
    if (active) play();
  }
  s.on("file", "change", (e) => {
    const file = e.target.files[0];
    if (file) {
      e.target.value = "";
      return load(file);
    }
  });
  s.click("sample", () => load());
  s.click("listen", () => (mainPlaying() ? s.pause() : play()));
  s.on("loop", "change", () => {
    if (mainPlaying()) play();
  });
  observe(s, canvas, () => {
    if (buffer) peaks(canvas, buffer, "#357561", 138);
  });
  if (analysis) {
    s.on("similarity", "click", (e) => {
      const button = e.target.closest("button");
      if (!button) return;
      if (button.ariaPressed === "true") {
        s.pause();
        return;
      }
      const key = button.dataset.id;
      if (key === "original") {
        if (!mainPlaying()) play();
        s.el("listen").scrollIntoView({ block: "center" });
        return;
      }
      if (key.startsWith("take")) {
        carry("15-0", { kind: "genre", genre: Number(key.slice(4)) });
        return;
      }
      if (key.startsWith("ref"))
        return playFile(s, trackUrl(Number(key.slice(3))), { key });
    });
    s.on("seek", "input", () => jump(s.num("seek") / 100));
    s.click(canvas, (e) => jump(e.offsetX / canvas.clientWidth));
    s.click("add", () => {
      const text = s.val("comment").trim();
      if (!text) {
        s.el("comment").focus();
        return;
      }
      notes.push({ at: progress * buffer.duration, text });
      notes.sort((a, b) => a.at - b.at);
      write(key, notes);
      s.el("comment").value = "";
      rows();
    });
    s.on("notes", "click", (e) => {
      const { jump: idx, remove } = e.target.dataset;
      if (idx != null) jump(notes[idx].at / buffer.duration);
      if (remove != null) {
        notes.splice(+remove, 1);
        write(key, notes);
        rows();
      }
    });
    s.click("download", () =>
      saveFile(
        "music-analysis.txt",
        filename +
          "\n" +
          s.el("features").innerText +
          "\n" +
          (suggestions
            ? "\n声学特征相近的站内参考试听\n" + suggestions + "\n"
            : "") +
          "\n" +
          notes.map((n) => time(n.at) + "  " + n.text).join("\n"),
        "text/plain;charset=utf-8",
      ),
    );
  } else {
    s.on(s.$(".adjust"), "input", (e) => {
      if (s.num("from") >= s.num("to")) {
        const from = e.target === s.el("from");
        e.target.value = from ? s.num("to") - 0.1 : s.num("from") + 0.1;
        paintRange(e.target);
      }
      edit();
    });
    s.on("backward", "change", edit);
    s.click("reset", () => {
      s.all(".adjust input").forEach((x) => {
        x.value = x.defaultValue;
        paintRange(x);
      });
      s.el("backward").checked = false;
      edit();
    });
    s.click("download", async (e, b) => {
      const buf = segments(),
        rate = config().rate;
      const size = Math.ceil(buf.length / rate);
      if (size * buf.numberOfChannels > 42000000)
        throw new Error("选区太长，请缩短到几分钟后再导出。");
      b.disabled = true;
      try {
        const ctx = new OfflineAudioContext(
          buf.numberOfChannels,
          size,
          buf.sampleRate,
        );
        const node = ctx.createBufferSource();
        node.buffer = buf;
        node.playbackRate.value = rate;
        node.connect(ctx.destination);
        node.start();
        const out = await ctx.startRendering();
        if (!s.signal.aborted) saveFile("sample.wav", wav(out), "audio/wav");
      } finally {
        b.disabled = false;
      }
    });
  }
}
export const views = { effects, sampler: fileLab, analysis: fileLab };
