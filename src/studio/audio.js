import { clamp, read, write, listening, icon, paintRange } from "./ui.js";
import { registerFor } from "./registers.js";
let ac, output;
let level = clamp(Number(read("musicVolume", 75)) || 0, 0, 100);
let remembered = level || 75;
const rawPlayers = new Set();
export function context() {
  if (!ac) {
    const Engine = window.AudioContext || window.webkitAudioContext;
    if (!Engine)
      throw new Error("这个浏览器不支持 Web Audio，请换用新版浏览器。");
    ac = new Engine();
    output = ac.createGain();
    output.gain.value = level / 100;
    const guard = ac.createDynamicsCompressor();
    guard.threshold.value = -5;
    guard.knee.value = 3;
    guard.ratio.value = 16;
    guard.attack.value = 0.003;
    guard.release.value = 0.16;
    output.connect(guard).connect(ac.destination);
  }
  if (ac.state !== "running") ac.resume().catch(() => {});
  return ac;
}
export function master() {
  context();
  return output;
}
export function registerMedia(audio) {
  rawPlayers.add(audio);
  audio.volume = level / 100;
  audio.muted = level === 0;
  return () => rawPlayers.delete(audio);
}
export function volumeControls() {
  const slider = document.querySelector("#masterVolume"),
    mute = document.querySelector("#mute");
  const update = () => {
    slider.value = level;
    paintRange(slider);
    mute.innerHTML = icon(level ? "volume" : "muted");
    mute.setAttribute("aria-label", level ? "全站静音" : "恢复声音");
    mute.title = mute.ariaLabel;
    mute.setAttribute("aria-pressed", level === 0);
    if (output) output.gain.setTargetAtTime(level / 100, ac.currentTime, 0.012);
    for (const audio of rawPlayers) {
      audio.volume = level / 100;
      audio.muted = level === 0;
    }
  };
  slider.oninput = () => {
    level = +slider.value;
    if (level) remembered = level;
    update();
  };
  slider.onchange = () => write("musicVolume", level);
  mute.onclick = () => {
    level = level ? 0 : remembered;
    update();
    write("musicVolume", level);
  };
  update();
}
export function routed(run) {
  const ctx = context(),
    bus = ctx.createGain();
  bus.connect(output);
  run.dispose(() => {
    bus.gain.cancelScheduledValues(ctx.currentTime);
    bus.gain.setTargetAtTime(0, ctx.currentTime, 0.006);
    setTimeout(() => bus.disconnect(), 70);
  });
  return { ctx, bus };
}
// 根音以项目中实际采样为准，录音的音名标注与演奏八度可能不同。
const roots = [
  60, 60, 60, 36, 57, 57, 72, 60, 45, 60, 74, 34, 60, 69, 84, 84, 62, 74, 60,
  57, 60, 60, 50, 60, 60, 60, 72, 60, 72, 60,
];
const starts = [
  0.027, 0, 0, 0.034, 0, 0, 0.01, 0.03, 0.025, 0.02, 0, 0, 0, 0.018, 0.026,
  0.01, 0.045, 0, 0.2, 0, 0.02, 0, 0.01, 0, 0, 0, 0, 0, 0.01, 0,
];
const trims = [
  1, 1, 0.9, 0.72, 0.55, 0.52, 0.68, 0.53, 0.47, 1.05, 1, 1, 1, 1.3, 0.29, 0.32,
  0.34, 0.55, 0.47, 0.78, 0.48, 0.4, 0.48, 1, 1, 1.2, 1.3, 2, 0.8, 0.62,
];
Object.assign(roots, {
  30: 48,
  31: 60,
  32: 48,
  33: 72,
  34: 47,
  35: 60,
  36: 36,
  37: 60,
  38: 96,
  39: 72,
  40: 62,
  41: 74,
  42: 72,
  43: 84,
  61: 72,
  68: 62,
  69: 48,
  70: 48,
  71: 60,
  73: 72,
  74: 81,
  78: 50,
  79: 65,
  80: 60, 81: 60, 82: 72, 83: 67,
});
Object.assign(starts, {
  30: 0.008,
  31: 0.09,
  32: 0.02,
  33: 0.065,
  34: 0.048,
  35: 0.07,
  36: 0.06,
  37: 0.014,
});
// 单音稳定段中测得的近似音分差。仅校准变调演奏，保留原录音的音高和自然起伏。
const cents = {
  0: 6,
  2: -4,
  3: 3,
  4: 20,
  9: 6,
  10: 5,
  11: 4,
  13: -15,
  15: -3,
  18: 6,
  22: -6,
  26: 10,
  31: -22,
  32: 5,
  35: 10,
  36: 25,
  37: 10,
  42: 5,
  43: 11,
  68: -15,
  71: 30,
  74: -10,
};
const cache = new Map();
const budget = 48 * 1024 * 1024;
let decodedBytes = 0;
function evict() {
  for (const [key, entry] of cache) {
    if (decodedBytes <= budget && cache.size <= 40) break;
    if (!entry.size) continue;
    cache.delete(key);
    decodedBytes -= entry.size;
  }
}
class AudioVersionError extends Error {}
export async function loadBuffer(url, version) {
  if (version) url += "?v=" + encodeURIComponent(version);
  const hit = cache.get(url);
  if (hit) {
    cache.delete(url);
    cache.set(url, hit);
    return hit.promise;
  }
  const ctx = context(),
    entry = { size: 0 };
  entry.promise = fetch(url)
    .then((r) => {
      if (!r.ok) throw new Error("找不到音源");
      return r.arrayBuffer();
    })
    .then(async (bytes) => {
      if (version && globalThis.crypto?.subtle) {
        const digest = new Uint8Array(
          await crypto.subtle.digest("SHA-256", bytes),
        );
        const hash = [...digest.slice(0, 8)]
          .map((v) => v.toString(16).padStart(2, "0"))
          .join("");
        if (hash !== version)
          throw new AudioVersionError("音频与清单版本不符，请刷新后重试。");
      }
      return ctx.decodeAudioData(bytes);
    })
    .then((buf) => {
      entry.size =
        buf.numberOfChannels * buf.length * Float32Array.BYTES_PER_ELEMENT;
      decodedBytes += entry.size;
      evict();
      return buf;
    })
    .catch((error) => {
      cache.delete(url);
      if (error instanceof AudioVersionError) throw error;
      throw new Error("音源加载失败，请检查网络后重试。");
    });
  cache.set(url, entry);
  return entry.promise;
}
function sampleKey(id, n) {
  const row = registerFor(id, n, roots[id]);
  return row ? id + "-" + row[0] : id;
}
export async function samples(events) {
  const keys = new Set(
    events.map((e) => (typeof e === "number" ? e : sampleKey(e.id ?? 0, e.n))),
  );
  return new Map(
    await Promise.all(
      [...keys].map(async (key) => {
        const url =
          typeof key === "number"
            ? instrumentUrl(key)
            : "/notes/" + key + ".mp3";
        return [key, await loadBuffer(url)];
      }),
    ),
  );
}
export function sampleEvent(ctx, dest, bank, id, n, at, length, gain = 0.5) {
  const row = registerFor(id, n, roots[id]);
  const zoneBuffer = row ? bank.get(id + "-" + row[0]) : null;
  const buffer = zoneBuffer ?? bank.get(id);
  if (!buffer) throw new Error("未载入对应乐器采样。");
  const node = ctx.createBufferSource(),
    env = ctx.createGain();
  const zone = zoneBuffer ? row : null;
  const [base, offset] = zone ?? [roots[id], cents[id] || 0];
  const rate = n == null ? 1 : 2 ** ((n - base - offset / 100) / 12);
  if (!Number.isFinite(rate)) throw new Error("此乐器仅提供原声试听。");
  node.buffer = buffer;
  node.playbackRate.value = rate;
  const start = zone ? 0 : starts[id] || 0;
  // 班卓琴图鉴中用两次相同的拨弦便于辨认，作为音符弹奏时只取第一下。
  const sampleEnd = id === 71 && n != null ? 0.52 : buffer.duration;
  const life = Math.max(0.01, Math.min(length, (sampleEnd - start) / rate));
  const attack = Math.min(
    life * 0.15,
    [5, 6, 7, 8, 14, 16, 18, 19, 21].includes(id) ? 0.022 : 0.002,
  );
  const release = Math.min(
    life * 0.36,
    id === 24 || id === 23 || id === 25 ? 0.035 : 0.16,
  );
  const amp = gain * (trims[id] || 1);
  env.gain.setValueAtTime(0, at);
  env.gain.linearRampToValueAtTime(amp, at + attack);
  env.gain.setValueAtTime(amp, at + life - release);
  env.gain.linearRampToValueAtTime(0, at + life);
  node.connect(env).connect(dest);
  node.start(at, start);
  node.stop(at + life + 0.01);
  return node;
}
export function stopSource(source, ctx) {
  try {
    source.stop(ctx.currentTime + 0.035);
  } catch {
    source.disconnect();
  }
}
export async function playFile(
  s,
  url,
  {
    key = "listen",
    loop = false,
    offset = 0,
    onProgress,
    onEnd,
    resume = false,
  } = {},
) {
  const run = s.begin();
  s.tell("");
  const { ctx, bus } = routed(run);
  if (key) listening(s, run, key, resume ? "暂停" : "停止");
  const buf = await loadBuffer(url);
  if (!run.valid) return;
  const source = ctx.createBufferSource();
  source.buffer = buf;
  source.loop = loop;
  source.connect(bus);
  const now = ctx.currentTime;
  source.start(now, offset * buf.duration);
  if (onProgress)
    run.frame(() =>
      onProgress(
        (offset + (ctx.currentTime - now) / buf.duration) % 1,
        buf.duration,
      ),
    );
  source.onended = () => {
    if (run.valid) {
      run.finish();
      onEnd?.();
    }
  };
  run.dispose(() => stopSource(source, ctx));
  return source;
}
export function trackUrl(id) {
  return "/genres/" + id + ".mp3";
}
export function instrumentUrl(id) {
  return "/instruments/" + id + ".mp3";
}
export function sequence(notes, spacing = 1, len = 0.95, id = 0) {
  return notes.map((n, i) => ({ n, at: i * spacing, len, id }));
}
// 给短句使用同一条音频时钟。界面动画只读该时钟，不用帧率或 setTimeout 触发音符。
export async function phrase(
  s,
  events,
  {
    bpm = 108,
    key,
    beats,
    repeat = false,
    onBeat,
    onEnd,
    process,
    stopLabel = "停止",
  } = {},
) {
  const run = s.begin();
  s.tell("");
  const { ctx, bus } = routed(run);
  if (key) listening(s, run, key, stopLabel);
  const bank = await samples(events);
  if (!run.valid) return;
  const dest = process ? process(ctx, bus, run) : bus;
  const step = 60 / bpm,
    span = beats ?? Math.max(...events.map((e) => e.at + e.len));
  const start = ctx.currentTime + 0.04,
    live = new Set();
  let cycle = 0;
  function cue() {
    const at = start + cycle * span * step;
    for (const { at: t, n, len, id = 0, gain = 0.52 } of events) {
      const node = sampleEvent(
        ctx,
        dest,
        bank,
        id,
        n,
        at + t * step,
        len * step,
        gain,
      );
      live.add(node);
      node.onended = () => live.delete(node);
    }
    cycle++;
  }
  cue();
  if (repeat) {
    const timer = setInterval(() => {
      if (ctx.currentTime + 0.18 > start + cycle * span * step) cue();
    }, 60);
    run.dispose(() => clearInterval(timer));
  }
  run.dispose(() => {
    live.forEach((source) => stopSource(source, ctx));
    live.clear();
  });
  run.frame(() => {
    const elapsed = (ctx.currentTime - start) / step;
    if (elapsed < 0) return;
    if (!repeat && elapsed >= span) {
      run.finish();
      onEnd?.();
      return;
    }
    onBeat?.(elapsed % span);
  });
  return run;
}
export async function localFile(file) {
  if (!file) return;
  if (file.size > 100 * 1024 * 1024)
    throw new Error("文件超过 100 MB，请先截取要研究的片段。");
  const ctx = context();
  try {
    return await ctx.decodeAudioData(await file.arrayBuffer());
  } catch {
    throw new Error("无法解码文件，请尝试浏览器支持的 WAV、MP3 或 M4A 录音。");
  }
}
export function bufferSource(
  ctx,
  dest,
  buf,
  run,
  { loop = false, offset = 0 } = {},
) {
  const source = ctx.createBufferSource();
  source.buffer = buf;
  source.loop = loop;
  source.connect(dest);
  const time = ctx.currentTime;
  source.start(time, offset);
  source.onended = () => run.finish();
  run.dispose(() => stopSource(source, ctx));
  return { source, time };
}
export async function microphone(run) {
  if (!navigator.mediaDevices?.getUserMedia)
    throw new Error("麦克风需要在 localhost 或 HTTPS 页面中使用。");
  const ctx = context();
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: false,
        noiseSuppression: false,
        autoGainControl: false,
      },
    });
  } catch {
    if (!run.valid) return;
    throw new Error(
      "无法开启麦克风，请检查浏览器权限与输入设备。也可以直接试听参考音。",
    );
  }
  const tracks = stream.getTracks();
  run.dispose(() => tracks.forEach((t) => t.stop()));
  if (!run.valid) return;
  const source = ctx.createMediaStreamSource(stream);
  tracks.forEach((t) =>
    t.addEventListener("ended", run.finish, { once: true }),
  );
  run.dispose(() => source.disconnect());
  return source;
}
