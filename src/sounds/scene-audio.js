import { clipsFor, envelope } from "./envelope.js";
export { clipsFor } from "./envelope.js";
import { loadBuffer, routed, stopSource } from "../studio/audio.js";
import { mixChannel } from "../studio/transport.js";
import { gainFor } from "../studio/score.js";
import { soundById, requireSound } from "./catalog.js";

export function initialMix(scene) {
  return scene.layers.map(({ volume, pan, enabled }) => ({
    volume,
    pan,
    mute: !enabled,
    solo: false,
  }));
}

export function scheduleScene(ctx, dest, scene, buffers, mix, position, when) {
  const sources = [];
  const channels = buffers.map((buf, i) => {
    if (!buf) return null;
    const channel = mixChannel(ctx, dest, mix, i);
    for (const clip of clipsFor(
      scene.layers[i],
      buf.duration,
      scene.duration,
    )) {
      const from = Math.max(position, clip.start);
      if (from >= clip.end) continue;
      const time = when + from - position;
      const source = ctx.createBufferSource();
      source.buffer = buf;
      source.connect(envelope(ctx, channel.gain, clip, from, time));
      source.start(time, clip.offset + from - clip.start, clip.end - from);
      sources.push(source);
    }
    return channel;
  });
  return {
    apply(next) {
      channels.forEach((ch, i) => {
        if (!ch) return;
        ch.gain.gain.setTargetAtTime(gainFor(next, i), ctx.currentTime, 0.012);
        ch.pan.pan.setTargetAtTime(next[i].pan / 100, ctx.currentTime, 0.012);
      });
    },
    stop() {
      for (const source of sources) stopSource(source, ctx);
    },
  };
}

export async function startScene(
  run,
  scene,
  getMix,
  position,
  onReady,
  onTick,
) {
  const { ctx, bus } = routed(run);
  const results = await Promise.allSettled(
    scene.layers.map((l) =>
      loadBuffer(requireSound(soundById.get(l.id), "preview").src),
    ),
  );
  if (!run.valid) return;
  const buffers = results.map((r) =>
    r.status === "fulfilled" ? r.value : null,
  );
  const failed = buffers.map((b) => !b);
  if (failed.every(Boolean)) {
    onReady(failed, null);
    run.finish();
    return;
  }
  const when = ctx.currentTime + 0.035;
  const playback = scheduleScene(
    ctx,
    bus,
    scene,
    buffers,
    getMix(),
    position,
    when,
  );
  run.dispose(playback.stop);
  onReady(failed, playback);
  run.frame(() => onTick(position + Math.max(0, ctx.currentTime - when)));
}
