import notes from "./notes.json" with { type: "json" };
import { soundCredits } from "./attribution.js";
import {
  AudioBufferSource,
  BufferTarget,
  CanvasSource,
  Mp4OutputFormat,
  Output,
} from "mediabunny";
import { categories } from "./categories.js";
import waves from "./waves.json" with { type: "json" };

const fps = 30;
const rate = 48000;
const samples = rate / fps;
const lead = 12;

function slide(ctx, sound, index, count) {
  const category = categories[sound.category];
  const tone = category.color;
  const ink = "#182422";
  const gray = "#586663";
  function rect(x, y, w, h, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function label(x, y, text, size, color = ink, align = "left", width = 1640) {
    ctx.fillStyle = color;
    ctx.font = "600 " + size + 'px Arial, "PingFang SC", sans-serif';
    ctx.textAlign = align;
    ctx.textBaseline = "middle";
    ctx.fillText(text, x, y, width);
  }
  rect(0, 0, 1920, 1080, "#f7f6f0");
  [20, 42, 60, 32, 16].forEach((h, j) =>
    rect(140 + j * 14, 105 - h / 2, 8, h, tone),
  );
  label(230, 105, "Music Lab", 42);
  label(490, 105, "声音图鉴   /   我的收藏", 32, gray);
  label(
    1780,
    105,
    String(index + 1).padStart(2, "0") + "   /   " + count,
    40,
    tone,
    "right",
  );
  const step = 1640 / count;
  for (let j = 0; j < count; j++)
    rect(
      140 + step * j,
      173,
      step - Math.min(8, step / 6),
      6,
      j <= index ? tone : "#dce0db",
    );
  label(140, 330, sound.name, 118, ink, "left", 1040);
  label(145, 442, sound.en, 46, tone, "left", 1040);
  label(1780, 321, category.name, 44, ink, "right");
  label(
    1780,
    408,
    [sound.mood, sound.form, sound.use].join("   /   "),
    34,
    gray,
    "right",
  );
  for (let j = 0; j <= 40; j++)
    rect(140 + 41 * j, 836, 2, j % 5 ? 7 : 14, gray);
  label(140, 946, notes[sound.slug].listen, 37);
  const bars = new Path2D();
  waves[sound.slug].wave.forEach((v, j) => {
    const h = Math.max(4, v * 1.32);
    bars.roundRect(140 + Math.round((j * 1630) / 127), 670 - h, 9, h * 2, 4);
  });
  return (progress) => {
    rect(136, 510, 1648, 320, "#f7f6f0");
    ctx.fillStyle = "#c6cec9";
    ctx.fill(bars);
    ctx.save();
    ctx.clip(bars);
    rect(140, 510, 1640 * progress, 320, tone);
    ctx.restore();
    if (progress > 0 && progress < 1)
      rect(138 + 1640 * progress, 516, 4, 308, ink);
  };
}

export async function renderVideo(rows, cover, report) {
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  const ctx = canvas.getContext("2d", { alpha: false });
  const decoder = new OfflineAudioContext(2, 1, rate);
  const target = new BufferTarget();
  const output = new Output({ format: new Mp4OutputFormat(), target });
  const video = new CanvasSource(canvas, { codec: "avc", bitrate: 5000000 });
  const audio = new AudioBufferSource({ codec: "aac", bitrate: 256000 });
  output.addVideoTrack(video, { frameRate: fps });
  output.addAudioTrack(audio);
  const image = await new Promise((resolve) =>
    cover.toBlob(resolve, "image/png"),
  );
  output.setMetadataTags({
    comment: soundCredits(rows.map((ref, i) => ({ ref, label: String(i + 1) }))),
    images: [
      {
        kind: "coverFront",
        mimeType: image.type,
        data: new Uint8Array(await image.arrayBuffer()),
      },
    ],
  });
  await output.start();
  let frame = 0;
  try {
    ctx.drawImage(cover, 0, 0);
    await audio.add(decoder.createBuffer(2, 2 * rate, rate));
    while (frame < 2 * fps) await video.add(frame++ / fps, 1 / fps);
    for (const [index, sound] of rows.entries()) {
      const response = await fetch(sound.src);
      const clip = await decoder.decodeAudioData(await response.arrayBuffer());
      // 每段补齐到整帧，避免多次切换后音画错位。
      const last = index === rows.length - 1;
      const frames =
        Math.max(60, Math.ceil(clip.length / samples) + lead * 2) +
        (last ? 60 : 0);
      const padded = decoder.createBuffer(2, frames * samples, rate);
      for (let ch = 0; ch < 2; ch++)
        padded.copyToChannel(
          clip.getChannelData(ch % clip.numberOfChannels),
          ch,
          lead * samples,
        );
      const draw = slide(ctx, sound, index, rows.length);
      async function addFrames() {
        for (let f = 0; f < frames; f++) {
          if (!last || f < frames - fps)
            draw(
              Math.min(1, Math.max(0, ((f - lead) * samples) / clip.length)),
            );
          if (last && f >= frames - fps) {
            ctx.fillStyle = "rgba(24,36,34," + 1 / (frames - f) + ")";
            ctx.fillRect(0, 0, 1920, 1080);
          }
          await video.add(frame++ / fps, 1 / fps);
          if (f % 10 === 0)
            report(Math.floor(((index + f / frames) * 100) / rows.length));
        }
      }
      await Promise.all([audio.add(padded), addFrames()]);
    }
    await output.finalize();
    return target.buffer;
  } catch (error) {
    await output.cancel();
    throw error;
  }
}
