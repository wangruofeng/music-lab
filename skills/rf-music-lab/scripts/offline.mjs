// 此模块只在临时浏览器会话中运行。使用与站内相同的采样、渲染和授权实现。
import { loadBuffer } from "../../../src/studio/audio.js";
import { renderParts, mixdown } from "../../../src/studio/transport.js";
import { wav } from "../../../src/studio/music.js";
import { renderSceneAudio } from "../../../src/sounds/scene-export.js";
import { initialMix } from "../../../src/sounds/scene-audio.js";
import { clipsFor, envelope } from "../../../src/sounds/envelope.js";
import { requireSound } from "../../../src/sounds/catalog.js";
import { synthesize } from "../../../src/sounds/synthesis.js";
import { get } from "./catalog.mjs";
import { score } from "./plan.mjs";

async function source(cue) {
  const item = get(cue.ids[0]);
  if (cue.kind === "scene") return renderSceneAudio(item, initialMix(item));
  if (cue.project) {
    const rows = score(cue.project);
    const buffers = await renderParts(
      rows.map((r) => r.part),
      cue.project.bpm,
    );
    return mixdown(
      buffers,
      rows.map((r) => r.mix),
    );
  }
  const sound = requireSound(item, "export");
  if (sound.source !== "program") return loadBuffer(sound.src, sound.version);
  const generated = synthesize(sound.slug);
  const result = new AudioBuffer({
    length: generated.length,
    numberOfChannels: 1,
    sampleRate: generated.sampleRate,
  });
  result.copyToChannel(generated.getChannelData(0), 0);
  return result;
}

async function track(c, rate) {
  const audio = await source(c);
  const ctx = new OfflineAudioContext(2, Math.round(c.length * rate), rate);
  const pan = ctx.createStereoPanner(),
    fader = ctx.createGain();
  pan.pan.value = c.pan / 100;
  pan.connect(fader).connect(ctx.destination);
  const gain = 10 ** (c.db / 20);
  fader.gain.setValueAtTime(c.fadeIn ? 0 : gain, 0);
  if (c.fadeIn) fader.gain.linearRampToValueAtTime(gain, c.fadeIn);
  if (c.fadeOut) {
    fader.gain.setValueAtTime(gain, c.length - c.fadeOut);
    fader.gain.linearRampToValueAtTime(0, c.length);
  }
  // 环境层交叉淡化。音乐循环不重叠，避免缩短小节和切点漂移。
  if (c.loop && c.kind === "sound") {
    for (const clip of clipsFor(
      { at: 0, offset: c.offset, loop: true },
      audio.duration,
      c.length,
    )) {
      const s = ctx.createBufferSource();
      s.buffer = audio;
      s.connect(envelope(ctx, pan, clip, clip.start, clip.start));
      s.start(clip.start, clip.offset, clip.end - clip.start);
    }
  } else {
    const s = ctx.createBufferSource();
    s.buffer = audio;
    s.loop = c.loop;
    s.loopStart = c.offset;
    s.loopEnd = audio.duration;
    s.connect(pan);
    s.start(0, c.offset);
  }
  return ctx.startRendering();
}

function firstSignal(audio) {
  const left = audio.getChannelData(0),
    right = audio.getChannelData(1);
  for (let i = 0; i < audio.length; i++)
    if (Math.max(Math.abs(left[i]), Math.abs(right[i])) >= 0.001) return i;
  return null;
}
function peak(audio) {
  let value = 0;
  for (let ch = 0; ch < 2; ch++) {
    const a = audio.getChannelData(ch);
    for (let i = 0; i < a.length; i++) value = Math.max(value, Math.abs(a[i]));
  }
  return value;
}
async function send(name, audio, gain, credits) {
  const level = peak(audio);
  if (!(level > 1e-6))
    throw new Error(name + " 为静音，请检查选区、声部和长度");
  for (let ch = 0; ch < 2; ch++) {
    const a = audio.getChannelData(ch);
    for (let i = 0; i < a.length; i++) a[i] *= gain;
  }
  const bytes = new Uint8Array(wav(audio, credits));
  for (let i = 0; i < bytes.length; i += 196608) {
    let chunk = "";
    const end = Math.min(bytes.length, i + 196608);
    for (let j = i; j < end; j += 8192)
      chunk += String.fromCharCode(
        ...bytes.subarray(j, Math.min(j + 8192, end)),
      );
    await window.writeAudio(name, btoa(chunk));
  }
  const frame = firstSignal(audio);
  return {
    file: name,
    frames: audio.length,
    peak: level * gain,
    onsetMs: frame === null ? null : (1000 * frame) / audio.sampleRate,
  };
}
export async function render({ plan, text }) {
  if (plan.jobs) {
    const { renderSong } = await import("../../../src/song/audio.js");
    const results = [];
    for (const job of plan.jobs) {
      const { audio, missing, credits } = await renderSong(
        job.song,
        { valid: true },
        () => {},
      );
      if (missing.length) throw Error(JSON.stringify(missing));
      results.push({
        ...(await send(job.name + ".wav", audio, 1, credits)),
        credits,
      });
    }
    return results;
  }
  const { rate, duration, cues } = plan;
  const master = new AudioBuffer({
    numberOfChannels: 2,
    length: Math.round(duration * rate),
    sampleRate: rate,
  });
  const tracks = [],
    trimmed = [];
  for (const cue of cues) {
    const audio = await track(cue, rate);
    // 以渲染后的电平判定起音，截掉的时间在尾部补零，固定镜头和其他声层位置。
    const skip = cue.sync === "onset" ? firstSignal(audio) : 0;
    if (skip === null)
      throw new Error(
        cue.role + " 电平过低，无法自动对齐，请调整 db 或改用 start",
      );
    if (skip)
      for (let ch = 0; ch < 2; ch++)
        audio
          .getChannelData(ch)
          .copyWithin(0, skip)
          .fill(0, audio.length - skip);
    trimmed.push(skip);
    tracks.push(audio);
    for (let ch = 0; ch < 2; ch++) {
      const dest = master.getChannelData(ch),
        src = audio.getChannelData(ch),
        offset = Math.round(cue.at * rate);
      for (let i = 0; i < src.length && i + offset < dest.length; i++)
        dest[i + offset] += src[i];
    }
  }
  // 所有轨和总线使用同一衰减，按时间点叠回去可重建混音。
  const gain = Math.min(1, 0.94 / Math.max(peak(master), ...tracks.map(peak)));
  const mix = await send("mix.wav", master, gain, text.join("\n\n"));
  const stems = [];
  for (const [i, a] of tracks.entries())
    stems.push(await send(cues[i].stem + ".wav", a, gain, text[i]));
  for (const [i, stem] of stems.entries()) {
    stem.trimmedFrames = trimmed[i];
    stem.onsetAt =
      stem.onsetMs === null
        ? null
        : Math.round(cues[i].at * rate) / rate + stem.onsetMs / 1000;
  }
  return { gain, mix, stems };
}
