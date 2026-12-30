import { createEffect, tailDuration } from "../studio/effects.js";
import {
  context,
  loadBuffer,
  bufferSource,
  routed,
  localFile,
} from "../studio/audio.js";
import { listening } from "../studio/ui.js";
import { playbackRate, validClip, issueFor, clipSource } from "./clips.js";
import { isLocal, sourceFile } from "../capture/store.js";
import { clipsFor, envelope } from "./envelope.js";

export function loadClip(clip) {
  if (!validClip(clip)) throw new Error("无法读取这条声音的选区。");
  if (isLocal(clip))
    return sourceFile(clip.version).then((file) => {
      if (!file)
        throw new Error("此浏览器中找不到这份个人录音，请替换或移除该轨。");
      return localFile(file);
    });
  const sound = clipSource(clip, "edit");
  return loadBuffer(sound.src, sound.version);
}
// 不改动解码缓存，重新分配的选区可安全反向。切口两端至多淡化 6 ms。
export function cutBuffer(buffer, from, to, reverse = false) {
  const begin = Math.floor(from * buffer.length);
  const length = Math.max(1, Math.floor(to * buffer.length) - begin);
  const result = context().createBuffer(
    buffer.numberOfChannels,
    length,
    buffer.sampleRate,
  );
  const fade = Math.min(
    Math.floor(length / 4),
    Math.ceil(buffer.sampleRate * 0.006),
  );
  for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
    const data = result.getChannelData(ch);
    data.set(buffer.getChannelData(ch).subarray(begin, begin + length));
    if (reverse) data.reverse();
    for (let i = 0; i < fade; i++) {
      data[i] *= i / fade;
      data[length - 1 - i] *= i / fade;
    }
  }
  return result;
}
export async function selectionFor(clip) {
  return cutBuffer(
    await loadClip(clip),
    clip.from / 100,
    clip.to / 100,
    clip.reverse,
  );
}
// 单独导出保留效果尾音。工作台按四小节定长渲染，不能把一个音频片段推到下一轮。
export async function renderClip(
  clip,
  { duration, start = 0, loop = false, action = "edit" } = {},
) {
  clipSource(clip, action);
  const buf = await selectionFor(clip);
  const rate = playbackRate(clip),
    length = buf.duration / rate,
    hz = 44100;
  const total = duration ?? length + tailDuration(clip.effect);
  const ctx = new OfflineAudioContext(
    clip.effect ? 2 : buf.numberOfChannels,
    Math.max(1, Math.round(hz * total)),
    hz,
  );
  const effect =
    clip.effect &&
    createEffect(ctx, ctx.destination, clip.effect.index, clip.effect.values);
  const dest = effect?.input ?? ctx.destination;
  const make = () => {
    const source = ctx.createBufferSource();
    source.buffer = buf;
    source.playbackRate.value = rate;
    return source;
  };
  if (loop && clip.crossfade && length >= 0.45 && duration) {
    for (const section of clipsFor({ at: start, loop: true }, length, total)) {
      const node = make();
      node.connect(envelope(ctx, dest, section, section.start, section.start));
      node.start(section.start);
      node.stop(section.end);
    }
  } else {
    const node = make();
    node.loop = loop;
    node.connect(dest);
    node.start(start);
  }
  try {
    const result = await ctx.startRendering();
    const fade = Math.min(
      Math.round(hz * 0.009),
      Math.floor(result.length / 4),
    );
    if (duration || effect) {
      for (let ch = 0; ch < result.numberOfChannels; ch++) {
        const data = result.getChannelData(ch);
        for (let n = 0; n < fade; n++) data[data.length - n - 1] *= n / fade;
      }
    }
    return result;
  } finally {
    effect?.dispose();
  }
}
export function silentTrack(bpm, beats) {
  return context().createBuffer(
    1,
    Math.round((44100 * 60 * beats) / bpm),
    44100,
  );
}
export function renderClipTrack(clip, bpm, beats) {
  const duration = (60 * beats) / bpm;
  if (clip.mute || issueFor(clip)) {
    return silentTrack(bpm, beats);
  }
  return renderClip(clip, {
    action: "project",
    duration,
    start: (clip.at * 15) / bpm,
    loop: clip.loop,
  });
}
export async function previewClip(s, clip, key) {
  if (s.el(key)?.ariaPressed === "true") {
    s.pause();
    return;
  }
  const run = s.begin(),
    { ctx, bus } = routed(run);
  listening(s, run, key);
  try {
    const buffer = await renderClip(clip);
    if (run.valid) bufferSource(ctx, bus, buffer, run);
  } catch (error) {
    if (run.valid) throw error;
  }
}
