import { inGroup } from "../../data.js";
import { keyboard, light } from "../keys.js";
import { pitch, freq, naturals, mod } from "../music.js";
import { compass } from "../instruments.js";
import {
  routed,
  stopSource,
  phrase,
  playFile,
  instrumentUrl,
} from "../audio.js";
import {
  btn,
  toolbar,
  range,
  controls,
  player,
  check,
  note,
  seq,
  canvas2d,
  observe,
  listening,
  paintRange,
  clamp,
} from "../ui.js";
import { studyLink } from "../shelf.js";

const instruments = inGroup(2);
function propagation(s) {
  s.html(`<div class="pane">
  <div class="plot"><canvas data-id="field" aria-label="扬声器使空气在原位附近来回振动，疏密变化向右传播"></canvas></div>
  ${controls(range("frequency", "频率", 110, 880, 330, 5, " Hz"), range("amount", "振幅", 10, 100, 55, 1, "%"))}
  ${toolbar(player("听连续音"), check("motion", "慢放示意", !matchMedia("(prefers-reduced-motion: reduce)").matches))}
  <div class="readout" data-id="length"></div>
  ${note("图中横向为 2 米，振动幅度经过放大。留意橙色空气微团，它在原位附近往返，变化向右传播。调高频率，两个密集区的间距会缩短。")}
 </div><h3>一面墙离你有多远？</h3>
 <div class="pane">
 ${toolbar(range("distance", "墙面距离", 3, 170, 68, 1, " m"), btn("echo", "听一声回响"))}
 <div class="echoPath"><span>声源</span><i data-id="pulse"></i><b data-id="wall"></b></div>
 <p data-id="flight"></p></div>
 ${note('按 20 °C 空气中的近似声速 343 米/秒计算。回声用响板采样演示，声音采用实际时间差，指示点放慢 3 倍。 <a class="link" href="https://openstax.org/books/college-physics-2e/pages/17-2-speed-of-sound-frequency-and-wavelength" target="_blank" rel="noopener">OpenStax 声速与波长</a>')}`);
  const speed = 343;
  let phase = 0,
    prev = 0,
    frame,
    voice;
  function draw(time) {
    const { ctx, w } = canvas2d(s.el("field"), 172);
    const hz = s.num("frequency"),
      length = speed / hz;
    if (time && prev)
      phase = (phase + Math.min(0.066, (time - prev) / 1000) * hz * 0.0018) % 1;
    prev = time || 0;
    const amplitude = s.num("amount") / 100;
    const displace = (u) =>
      amplitude *
      Math.min(0.07, length * 0.12) *
      Math.sin(Math.PI * 2 * (phase - u / length));
    const left = 34,
      width = w - 52,
      driver = left + (displace(0) * width) / 2;
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#35584c";
    ctx.fillStyle = "#d5e6df";
    ctx.beginPath();
    ctx.moveTo(4, 69);
    ctx.lineTo(13, 69);
    ctx.lineTo(driver, 38);
    ctx.lineTo(driver, 134);
    ctx.lineTo(13, 103);
    ctx.lineTo(4, 103);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    const cols = Math.max(22, Math.floor(width / 7));
    for (let c = 0; c < cols; c++) {
      const u = ((c + 0.6) / cols) * 2,
        x = left + (width * (u + displace(u))) / 2;
      for (let j = 0; j < 9; j++) {
        const track = c === Math.floor(cols / 3) && j === 4;
        ctx.fillStyle = track ? "#bd5421" : "#45816d";
        ctx.beginPath();
        ctx.arc(x, 38 + j * 12, track ? 4 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.fillStyle = "#4e6258";
    ctx.font = "12px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("传播方向  →", w / 2, 19);
    ctx.fillText("0 m", left, 160);
    ctx.fillText("2 m", w - 19, 160);
    ctx.fillText("1 m", left + width / 2, 160);
  }
  function animate(t) {
    draw(t);
    frame = requestAnimationFrame(animate);
  }
  function motion() {
    cancelAnimationFrame(frame);
    prev = 0;
    if (s.el("motion").checked) animate(0);
    else draw();
  }
  s.on("motion", "change", motion);
  s.dispose(() => cancelAnimationFrame(frame));
  observe(s, s.$(".plot"), () => draw());
  function update() {
    const hz = s.num("frequency"),
      distance = s.num("distance");
    s.el("length").textContent =
      `波长约 ${(speed / hz).toFixed(3)} 米 · 每次振动 ${(1000 / hz).toFixed(2)} 毫秒`;
    s.el("flight").textContent =
      `声音往返 ${2 * distance} 米，回声约晚 ${Math.round((distance * 2000) / speed)} 毫秒到达。`;
    s.el("wall").style.left = (distance / 170) * 100 + "%";
    if (voice) {
      voice.tone.frequency.setTargetAtTime(
        hz,
        voice.tone.context.currentTime,
        0.018,
      );
      voice.amp.gain.setTargetAtTime(
        (0.12 * s.num("amount")) / 100,
        voice.tone.context.currentTime,
        0.02,
      );
    }
    if (!s.el("motion").checked) draw();
  }
  s.on("frequency", "input", update);
  s.on("amount", "input", update);
  s.on("distance", "input", () => {
    if (s.el("echo").ariaPressed === "true") s.pause();
    update();
  });
  s.click("listen", () => {
    if (voice) {
      s.pause();
      return;
    }
    const run = s.begin(),
      { ctx, bus } = routed(run),
      tone = ctx.createOscillator(),
      amp = ctx.createGain();
    voice = { tone, amp };
    tone.frequency.value = s.num("frequency");
    amp.gain.value = 0;
    tone.connect(amp).connect(bus);
    tone.start();
    listening(s, run);
    update();
    run.dispose(() => {
      stopSource(tone, ctx);
      voice = null;
    });
  });
  s.click("echo", async () => {
    if (s.el("echo").ariaPressed === "true") {
      s.pause();
      return;
    }
    const delay = (s.num("distance") * 2) / speed,
      to = s.num("distance") / 170,
      pulse = s.el("pulse");
    const run = await phrase(
      s,
      [
        { id: 47, n: null, at: 0, len: 0.4, gain: 0.73 },
        { id: 47, n: null, at: delay, len: 0.4, gain: 0.32 },
      ],
      {
        key: "echo",
        bpm: 60,
        beats: Math.max(3 * delay, delay + 0.5),
        onBeat: (t) => {
          const progress = Math.min(1, t / (delay * 3));
          pulse.style.left = to * (1 - Math.abs(progress * 2 - 1)) * 100 + "%";
        },
      },
    );
    run?.dispose(() => (pulse.style.left = "0"));
  });
  update();
  motion();
}
function tonePreview(s, n, key) {
  const run = s.begin(),
    { ctx, bus } = routed(run);
  const a = ctx.currentTime + 0.016;
  if (key) listening(s, run, key);
  // 低音区以弱泛音提示音高，限制最高分量，避免采样率不足时混叠。
  const hz = freq(n),
    end = a + (n > 90 ? 0.84 : 1.35);
  const partials = [1, 0.35, 0.16, 0.08].map((v, k) => {
    if (hz * (k + 1) > Math.min(9000, ctx.sampleRate * 0.45)) return;
    const tone = ctx.createOscillator(),
      env = ctx.createGain();
    tone.frequency.value = hz * (k + 1);
    tone.connect(env).connect(bus);
    env.gain.setValueAtTime(0, a);
    env.gain.linearRampToValueAtTime(0.085 * v, a + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, end - 0.1);
    tone.start(a);
    tone.stop(end);
    run.dispose(() => stopSource(tone, ctx));
    return tone;
  });
  partials[0].onended = run.finish;
}
function fullKeys(s) {
  let key = 60;
  s.html(`<div class="pane allKeys">
 <div class="readout" data-id="current" aria-live="polite"></div>
 <div class="pianoOverview" aria-hidden="true">${seq(88, (i) => `<i class="${naturals.includes(mod(i + 21)) ? "natural" : "sharp"}"></i>`).join("")}</div>
 <label class="semitones"><span>A0</span><input aria-label="选择琴键" type="range" min="21" max="108" data-id="tone" value="60"><span>C8</span></label>
 ${keyboard(21, 108)}
 ${toolbar(btn("low", "最低音"), btn("down", "低八度"), btn("center", "中央 C"), btn("up", "高八度"), btn("high", "最高音"), player("重听"), check("pure", "合成音对照"))}
 ${note("横向滚动可查看完整的 52 个白键和 36 个黑键。将焦点放在琴键上，用左右方向键移动。上方每一小格代表一个半音。")}</div>
 <h3>八度之间</h3><p data-id="family"></p><div class="tools" data-id="octaves"></div>
 ${note("按十二平均律及 A4 = 440 Hz 计算。默认使用分音区的 " + studyLink("2-0") + ' 采样，勾选对照后改用基音与少量泛音合成。 <a class="link" target="_blank" rel="noopener" href="https://www.yamaha.com/en/musical_instrument_guide/piano/mechanism/mechanism004.html">钢琴与琴弦</a>')}`);
  function audition(id) {
    if (s.el("pure").checked) return tonePreview(s, key, id);
    return phrase(s, [{ id: 0, n: key, at: 0, len: 1.4, gain: 0.51 }], {
      key: id,
      bpm: 60,
    }).catch(s.handle);
  }
  const keys = s.all("[data-key]"),
    rail = s.$(".keysWrap"),
    mini = s.all(".pianoOverview i");
  function reveal() {
    const b = keys[key - 21];
    rail.scrollLeft = b.offsetLeft + b.offsetWidth / 2 - rail.clientWidth / 2;
  }
  function choose(n, play = true, focus = false, scroll = true) {
    const prev = key;
    key = clamp(n, 21, 108);
    s.el("tone").value = key;
    paintRange(s.el("tone"));
    const hz = freq(key).toFixed(2),
      name = pitch(key);
    s.el("tone").setAttribute("aria-valuetext", name + " · " + hz + " Hz");
    s.el("current").textContent =
      `第 ${key - 20} 键 · ${name} · ${hz} Hz · MIDI ${key}`;
    mini[prev - 21].classList.remove("at");
    mini[key - 21].classList.add("at");
    light(s, [key]);
    keys.forEach((b) => (b.tabIndex = +b.dataset.key === key ? 0 : -1));
    if (scroll) reveal();
    if (focus) keys[key - 21].focus({ preventScroll: true });
    s.el("down").disabled = key < 33;
    s.el("up").disabled = key > 96;
    s.el("family").textContent =
      `依次弹下面的 ${pitch(key, false)}，每升高一个八度，频率就变为原来的两倍。`;
    if (mod(prev) !== mod(key) || !s.el("octaves").children.length)
      s.el("octaves").innerHTML = seq(88, (i) => i + 21)
        .filter((n) => mod(n) === mod(key))
        .map((n) => `<button data-octave="${n}">${pitch(n)}</button>`)
        .join("");
    s.all("[data-octave]").forEach(
      (b) => (b.ariaPressed = String(+b.dataset.octave === key)),
    );
    if (play) return audition();
  }
  s.on("octaves", "click", (e) => {
    if (e.target.dataset.octave) choose(+e.target.dataset.octave);
  });
  s.on("tone", "input", () => choose(s.num("tone")));
  s.on(rail, "click", (e) => {
    const b = e.target.closest("[data-key]");
    if (b) choose(+b.dataset.key, true, false, false);
  });
  s.on(rail, "keydown", (e) => {
    const values = {
      ArrowLeft: key - 1,
      ArrowRight: key + 1,
      Home: 21,
      End: 108,
    };
    if (Object.hasOwn(values, e.key)) {
      e.preventDefault();
      choose(values[e.key], true, true);
    }
  });
  s.click("low", () => choose(21));
  s.click("high", () => choose(108));
  s.click("center", () => choose(60));
  s.click("down", () => choose(key - 12));
  s.click("up", () => choose(key + 12));
  s.click("listen", () =>
    s.el("listen").ariaPressed === "true" ? s.pause() : audition("listen"),
  );
  s.on("pure", "change", () => audition());
  choose(key, false);
  observe(s, rail, reveal);
}
function frequencyMap(s) {
  const rows = [8, 7, 5, 0, 13, 30, 16, 14, 15, 22, 20, 19, 37, 43];
  const percent = (hz) => (100 * Math.log10(hz / 20)) / 3;
  s.html(`<div class="pane frequencyField">
 ${toolbar(range("key", "琴键", 21, 108, 69), player("听这个音"))}<div class="readout" data-id="pitch"></div>
 <div class="logScale"><div aria-hidden="true"></div><div>${[20, 100, 1000, 5000, 20000].map((h) => `<span style="left:${percent(h)}%">${h >= 1000 ? h / 1000 + "k" : h}</span>`).join("")}</div></div>
 <div class="logRanges">${rows
   .map((id) => {
     const [lo, hi] = compass[id];
     return `<button data-band="${id}" aria-label="${instruments[id].name}，听原采样"><span>${instruments[id].name}</span><i><b style="left:${percent(freq(lo))}%;width:${percent(freq(hi)) - percent(freq(lo))}%"></b></i></button>`;
   })
   .join("")}</div><div data-id="heard" role="status"></div></div>
 ${note('横轴以 Hz 表示，1 kHz 等于 1000 Hz。20 Hz 至 20 kHz 是常用的听觉范围示意，实际感知因人而异。色条只表示常用基音区间，泛音可能超出它。高亮行能在示意范围内演奏所选音。点击行听乐器原始采样，音高各不相同。 <a class="link" target="_blank" rel="noopener" href="https://openstax.org/books/physics/pages/14-2-sound-intensity-and-sound-level">OpenStax 频率与感知</a>')}`);
  function draw() {
    const n = s.num("key"),
      hz = freq(n);
    let count = 0;
    s.root.style.setProperty("--marker", percent(hz) + "%");
    s.all("[data-band]").forEach((b) => {
      const [lo, hi] = compass[b.dataset.band],
        match = n >= lo && n <= hi;
      b.classList.toggle("contains", match);
      if (match) count++;
    });
    s.el("pitch").textContent =
      `${pitch(n)} · ${hz.toFixed(2)} Hz · 落入图中 ${count} 种乐器的音域`;
  }
  s.on("key", "input", () => {
    s.pause();
    draw();
  });
  s.click("listen", () =>
    s.el("listen").ariaPressed === "true"
      ? s.pause()
      : tonePreview(s, s.num("key"), "listen"),
  );
  s.on(s.$(".logRanges"), "click", async (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    if (b.ariaPressed === "true") {
      s.pause();
      return;
    }
    const id = +b.dataset.band;
    s.el("heard").innerHTML = toolbar("采样来自", studyLink("2-" + id));
    b.ariaPressed = "true";
    const source = await playFile(s, instrumentUrl(id), {
      key: null,
      onEnd: () => (b.ariaPressed = "false"),
    }).catch((error) => {
      b.ariaPressed = "false";
      throw error;
    });
    if (source) {
      source.addEventListener("ended", () => (b.ariaPressed = "false"), {
        once: true,
      });
    } else b.ariaPressed = "false";
  });
  draw();
}
export const views = { propagation, fullKeys, frequencyMap };
