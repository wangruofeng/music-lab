import { isLocal } from "../capture/store.js";
import { renderClipTrack, silentTrack } from "../sounds/clip-audio.js";
import { issueFor } from "../sounds/clips.js";
import { samples, sampleEvent, context, routed, stopSource } from "./audio.js";
import { gainFor } from "./score.js";
import { wav, midi } from "./music.js";
import { saveAttribution, attributionText } from "./credits.js";
import {
  clamp,
  icon,
  btn,
  player,
  range,
  toolbar,
  check,
  listening,
  paintRange,
  saveFile,
} from "./ui.js";

import { driveCurve } from "./effects.js";
export { roomIR, driveCurve } from "./effects.js";
const cache = new Map();
async function renderTrack(track, bpm, beats, bank) {
  const rate = 44100,
    step = 60 / bpm,
    duration = step * beats;
  // 留出尾音，再把尾音叠回循环开头，避免接缝处截断混响。
  const ctx = new OfflineAudioContext(
    1,
    Math.ceil(rate * (duration + 1)),
    rate,
  );
  const input = ctx.createGain();
  let end = input;
  const style = track.style;
  if (style === 2 && track.instrument === 10) {
    const shape = ctx.createWaveShaper();
    shape.curve = driveCurve(6);
    shape.oversample = "2x";
    const gain = ctx.createGain();
    gain.gain.value = 0.39;
    end = end.connect(shape).connect(gain);
  }
  if (style === 3 || style === 2 || track.instrument === 28) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.value =
      style === 3 ? 2800 : track.instrument === 28 ? 3500 : 6400;
    end = end.connect(filter);
  }
  if (style === 8 && track.instrument === 11) {
    const shape = ctx.createWaveShaper();
    shape.curve = driveCurve(3);
    const gain = ctx.createGain();
    gain.gain.value = 0.62;
    end = end.connect(shape).connect(gain);
  }
  if ([1, 4, 8, 9].includes(style) && !track.drums && track.instrument !== 11) {
    const echo = ctx.createDelay(),
      wet = ctx.createGain();
    echo.delayTime.value = style === 8 ? step * 0.75 : 0.037;
    wet.gain.value = style === 8 ? 0.24 : 0.15;
    end.connect(echo).connect(wet).connect(ctx.destination);
  }
  end.connect(ctx.destination);
  for (const { id, n, at, len, gain } of track.events)
    sampleEvent(ctx, input, bank, id, n, at * step, len * step, gain);
  const full = await ctx.startRendering();
  const output = ctx.createBuffer(1, Math.round(rate * duration), rate);
  const a = full.getChannelData(0),
    b = output.getChannelData(0);
  b.set(a.subarray(0, b.length));
  if (track.linear) {
    const end = Math.round(track.cutoff * step * rate);
    b.fill(0, end);
    for (let j = 1; j <= 128; j++) b[end - j] *= j / 128;
  } else
    for (let j = b.length; j < a.length; j++)
      b[j - b.length] += a[j] * Math.min(1, (a.length - j) / 512);
  const trim = 10 ** ((track.trim ?? 0) / 20);
  for (let j = 0; j < b.length; j++) b[j] *= trim;
  return output;
}
// 编辑的是节拍区间，渲染后再映射为采样点。只处理新生成的轨道缓冲区。
async function renderBed(track, bpm, beats) {
  const audio = await renderClipTrack(track.clip, bpm, beats);
  if (!track.regions) return audio;
  const gains = new Float32Array(audio.length);
  for (const { at, len, gain } of track.regions) {
    const from = Math.round((audio.length * at) / beats),
      to = Math.round((audio.length * (at + len)) / beats);
    const prev = gains[from - 1] || 0;
    gains.fill(gain, from, to);
    const fade = Math.min(512, Math.floor((to - from) / 2));
    const continuing = track.regions.some((r) => r.at === at + len);
    for (let k = 0; k < fade; k++) {
      if (!prev) gains[from + k] *= k / fade;
      if (!continuing) gains[to - 1 - k] *= k / fade;
    }
  }
  for (let i = 0; i < audio.numberOfChannels; i++) {
    const samples = audio.getChannelData(i);
    for (let j = 0; j < samples.length; j++) samples[j] *= gains[j];
  }
  return audio;
}
export async function renderParts(parts, bpm, beats = 16, onUnavailable) {
  const bank = await samples(parts.flatMap((p) => p.events));
  return Promise.all(
    parts.map((track, index) => {
      // 个人录音每次构建都从本机核对原件，删除后不能从长期缓存还原。
      const key = isLocal(track.clip)
        ? null
        : JSON.stringify([bpm, beats, track]);
      let rendered = key && cache.get(key);
      if (!rendered) {
        rendered = track.clip
          ? renderBed(track, bpm, beats)
          : renderTrack(track, bpm, beats, bank);
        if (key) {
          cache.set(key, rendered);
          rendered.catch(() => {
            if (cache.get(key) === rendered) cache.delete(key);
          });
          while (cache.size > (beats > 32 ? 7 : 20))
            cache.delete(cache.keys().next().value);
        }
      }
      if (!track.clip || !onUnavailable) return rendered;
      // 网络故障只影响本轨。缓存不保存静音占位，重试仍会重新取音。
      return rendered.catch((error) => {
        onUnavailable(index, error.message);
        return silentTrack(bpm, beats);
      });
    }),
  );
}
// 编曲轨和场景声层共享音量、独听及声像。一个声层允许多个片段交叉淡化。
export function mixChannel(ctx, dest, mix, i, monitor = false) {
  const gain = ctx.createGain(),
    pan = ctx.createStereoPanner();
  gain.gain.value = gainFor(mix, i);
  pan.pan.value = mix[i].pan / 100;
  gain.connect(pan);
  let meter;
  if (monitor) {
    meter = ctx.createAnalyser();
    meter.fftSize = 256;
    pan.connect(meter).connect(dest);
  } else pan.connect(dest);
  return { gain, pan, meter };
}
export function mixNodes(ctx, dest, buffers, mix, monitor = false) {
  return buffers.map((buffer, i) => {
    const channel = mixChannel(ctx, dest, mix, i, monitor);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(channel.gain);
    return { ...channel, source };
  });
}
export async function mixdown(buffers, mix, fx, { raw = false } = {}) {
  const ctx = new OfflineAudioContext(
    2,
    buffers[0].length,
    buffers[0].sampleRate,
  );
  const dry = ctx.createGain();
  dry.connect(ctx.destination);
  const destination = fx ? fx(ctx, dry) : dry;
  const channels = mixNodes(ctx, destination, buffers, mix);
  for (const ch of channels) ch.source.start();
  const result = await ctx.startRendering();
  return raw ? result : finishMix(result);
}
export function finishMix(result) {
  let peak = 0;
  for (let i = 0; i < result.numberOfChannels; i++)
    for (const value of result.getChannelData(i))
      peak = Math.max(peak, Math.abs(value));
  if (peak < 1e-6)
    throw new Error("当前混音是静音，请启用至少一条有声音的音轨。");
  // 保留推子之间和不同导出之间的音量比例，只对过高的峰值留出余量。
  const scale = Math.min(1, 0.94 / peak);
  for (let ch = 0; ch < result.numberOfChannels; ch++) {
    const data = result.getChannelData(ch);
    for (let i = 0; i < data.length; i++)
      data[i] *= scale * Math.min(1, i / 128, (data.length - 1 - i) / 320);
  }
  return result;
}
export const transportUI = (
  bpm = 104,
  repeat = true,
) => `<div class="transport">
 ${toolbar(player(), btn("rewind", icon("reset") + "回到开头"), range("tempo", "BPM", 45, 190, bpm), check("loop", "循环", repeat))}
 <div class="seekLine"><input data-id="seek" type="range" aria-label="播放位置" step="0.01" min="0" max="100" value="0"><span class="readout" data-id="where">第 1 小节</span></div>
 </div>`;
export const exportUI = (withMidi = true) =>
  toolbar(
    btn("wav", icon("download") + "导出 WAV"),
    withMidi ? btn("midi", icon("download") + "导出 MIDI") : "",
    btn("attribution", "采样署名 TXT"),
  );
export function transport(
  s,
  {
    getScore,
    getMix,
    paint = () => {},
    ready = () => {},
    name = "music-lab",
    fx,
    monitor = false,
    beats = 16,
    loopBounds = () => [0, 1],
  },
) {
  let position = 0,
    active = false,
    channels = [],
    started = 0,
    origin = 0,
    repeatFrom = 0,
    repeatTo = 1,
    repeating = false,
    current = null,
    version = 0,
    run = null,
    refreshTimer;
  const seek = s.el("seek"),
    loop = s.el("loop");
  function draw() {
    seek.value = position * 100;
    paintRange(seek);
    const at = Math.min(beats - 0.001, position * beats);
    s.el("where").textContent =
      `第 ${Math.floor(at / 4) + 1} 小节 · ${Math.floor(at % 4) + 1} 拍`;
    paint(at, channels, active);
  }
  function now() {
    if (!active) return position;
    const phase =
      origin +
      Math.max(0, context().currentTime - started) /
        current.buffers[0].duration;
    return repeating
      ? repeatFrom + ((phase - repeatFrom) % (repeatTo - repeatFrom))
      : Math.min(phase, 1);
  }
  function halt() {
    if (active) position = now();
    active = false;
    run?.finish();
    run = null;
    channels = [];
    draw();
  }
  function start() {
    if (!current) return;
    s.tell("");
    if (position >= 1) position = 0;
    run = s.begin();
    const { ctx, bus } = routed(run);
    const destination = fx ? fx(ctx, bus) : bus;
    channels = mixNodes(ctx, destination, current.buffers, getMix(), monitor);
    origin = position;
    repeating = loop.checked;
    [repeatFrom, repeatTo] = loopBounds(position);
    started = ctx.currentTime + 0.025;
    for (const { source } of channels) {
      source.loop = repeating;
      source.loopStart = repeatFrom * source.buffer.duration;
      source.loopEnd = repeatTo * source.buffer.duration;
      source.start(started, origin * source.buffer.duration);
    }
    listening(s, run, "listen", "暂停");
    active = true;
    const playing = channels;
    run.dispose(() => {
      if (active) position = now();
      active = false;
      playing.forEach(({ source }) => stopSource(source, ctx));
      channels = [];
      draw();
    });
    run.frame(() => {
      position = now();
      if (position >= 1) {
        halt();
        position = 0;
      }
      draw();
    });
  }
  function seekTo(where) {
    const playing = active;
    halt();
    position = clamp(where, 0, 1);
    if (playing) start();
    else draw();
  }
  let pending = false,
    requested = false;
  function rebuild(delay = 0) {
    clearTimeout(refreshTimer);
    const ver = ++version;
    pending = true;
    for (const key of ["wav", "midi", "singleTrack", "attribution"])
      if (s.el(key)) s.el(key).disabled = true;
    s.root.setAttribute("aria-busy", "true");
    refreshTimer = setTimeout(async () => {
      try {
        const parts = getScore(),
          bpm = s.num("tempo");
        const unavailable = new Map();
        const buffers = await renderParts(parts, bpm, beats, (i, message) =>
          unavailable.set(i, message),
        );
        if (s.signal.aborted || ver !== version) return;
        const restart = active || requested;
        halt();
        const tracks = parts.map((p, i) =>
          unavailable.has(i) ? { ...p, unavailable: unavailable.get(i) } : p,
        );
        current = { buffers, parts: tracks, bpm };
        ready(buffers, tracks);
        draw();
        if (restart) {
          s.el("listen").innerHTML = icon("play") + "播放";
          start();
        }
      } catch (error) {
        if (ver === version && !s.signal.aborted) {
          halt();
          current = null;
          s.handle(error);
        }
      } finally {
        if (ver === version && !s.signal.aborted) {
          pending = false;
          requested = false;
          s.root.removeAttribute("aria-busy");
          if (!active) s.el("listen").innerHTML = icon("play") + "播放";
          for (const key of ["wav", "midi", "singleTrack", "attribution"])
            if (s.el(key)) s.el(key).disabled = !current;
        }
      }
    }, delay);
  }
  s.click("listen", () => {
    context();
    if (active) {
      halt();
      requested = false;
      return;
    }
    if (!current || pending) {
      requested = !requested;
      s.el("listen").innerHTML = requested
        ? "正在准备 · 取消"
        : icon("play") + "播放";
      if (!pending) rebuild();
      return;
    }
    start();
  });
  s.on("tempo", "input", () => rebuild(130));
  s.on("loop", "change", () => {
    if (active) seekTo(position);
  });
  s.click("rewind", () => seekTo(0));
  s.on("seek", "input", () => seekTo(+seek.value / 100));
  if (s.el("attribution"))
    s.click("attribution", () => {
      if (current && !pending)
        return saveAttribution(name, current.parts, getMix());
    });
  if (s.el("wav"))
    s.click("wav", async (e, b) => {
      if (!current || pending) return;
      const missing = current.parts.find(
        (p, i) =>
          p.clip &&
          gainFor(getMix(), i) > 0 &&
          (p.unavailable || issueFor(p.clip)),
      );
      if (missing)
        throw new Error(
          "有声音不可用，请先替换、关闭或移除对应音轨，也可在网络恢复后重试。",
        );
      const original = b.innerHTML;
      b.disabled = true;
      b.textContent = "正在导出";
      try {
        const { buffers, parts } = current;
        const settings = structuredClone(getMix());
        const [audio, credits] = await Promise.all([
          mixdown(buffers, settings, fx),
          parts.some((p) => p.clip)
            ? attributionText(name, parts, settings)
            : "",
        ]);
        if (!s.signal.aborted)
          saveFile(name + ".wav", wav(audio, credits), "audio/wav");
      } finally {
        b.disabled = pending;
        b.innerHTML = original;
      }
    });
  if (s.el("midi"))
    s.click("midi", () => {
      if (!current || pending) return;
      const mix = getMix();
      const parts = current.parts
        .map((p, i) => ({
          ...p,
          pan: mix[i].pan,
          volume: mix[i].volume,
          events: gainFor(mix, i) > 0 ? p.events : [],
        }))
        .filter((p) => !p.clip);
      if (!parts.some((p) => p.events.length))
        throw new Error("没有可以导出的音符。");
      saveFile(name + ".mid", midi(parts, current.bpm, beats), "audio/midi");
    });
  if (s.el("singleTrack"))
    s.click("singleTrack", async (e, b) => {
      if (!current || pending) return;
      const i = s.num("trackSelect"),
        { buffers, parts, bpm } = current;
      b.disabled = true;
      try {
        const audio = await mixdown([buffers[i]], [{ volume: 100, pan: 0 }]);
        if (!s.signal.aborted)
          saveFile(
            `${name}-${parts[i].name}-${bpm}bpm.wav`,
            wav(audio),
            "audio/wav",
          );
      } finally {
        b.disabled = pending || !current;
      }
    });
  const cancel = () => {
    requested = false;
    if (!active) s.el("listen").innerHTML = icon("play") + "播放";
  };
  s.on(s.root, "studio-pause", cancel);
  s.dispose(() => clearTimeout(refreshTimer));
  rebuild();
  draw();
  return {
    rebuild,
    seekTo,
    halt,
    get position() {
      return position;
    },
    get buffers() {
      return current?.buffers;
    },
    mix() {
      channels.forEach(({ gain, pan }, i) => {
        gain.gain.setTargetAtTime(
          gainFor(getMix(), i),
          gain.context.currentTime,
          0.01,
        );
        pan.pan.setTargetAtTime(
          getMix()[i].pan / 100,
          pan.context.currentTime,
          0.01,
        );
      });
    },
  };
}
