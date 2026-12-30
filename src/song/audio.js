import { context } from "../studio/audio.js";
import { renderParts, mixdown, finishMix } from "../studio/transport.js";
import { attributionText } from "../studio/credits.js";
import { issueFor } from "../sounds/clips.js";
import { layout, tracks, envelope } from "./model.js";

// 每次仅渲染一个片段。各遍起止分别从整曲的拍数换算，避免累加舍入误差。
const rate = 44100;
export async function renderSong(song, run, progress) {
  const { beats, blocks } = layout(song);
  const unitFrames = (rate * 60) / song.bpm;
  const frame = (beat) => Math.round(beat * unitFrames);
  const output = context().createBuffer(2, frame(beats), rate);
  const missing = [],
    used = [],
    settings = [];
  for (const block of blocks) {
    if (!run.valid) return;
    const { s, index, start, end, unit } = block;
    progress(index + 1, blocks.length);
    const failed = new Map();
    const rows = tracks(block).filter(({ part, i }) => {
      const reason = part.clip && issueFor(part.clip);
      if (reason) missing.push({ index, i, reason });
      return !reason;
    });
    if (!rows.length) continue;
    const buffers = await renderParts(
      rows.map((r) => r.part),
      song.bpm,
      unit,
      (k, msg) => failed.set(k, msg),
    );
    if (!run.valid) return;
    rows.forEach(({ part, i, mix }, k) => {
      if (failed.has(k)) missing.push({ index, i, reason: failed.get(k) });
      else {
        used.push({
          ...part,
          section: `第 ${index + 1} 段「${s.name}」· 第 ${i + 1} 轨`,
        });
        settings.push(mix);
      }
    });
    const audio = await mixdown(
      buffers,
      rows.map((r) => r.mix),
      null,
      { raw: true },
    );
    if (!run.valid) return;
    const left = audio.getChannelData(0),
      right = audio.getChannelData(1);
    const outL = output.getChannelData(0),
      outR = output.getChannelData(1);
    for (let beat = start; beat < end; beat += unit) {
      const offset = frame(beat),
        len = Math.min(audio.length, frame(beat + unit) - offset);
      for (let j = 0; j < len; j++) {
        const level =
          envelope(block, beat + j / unitFrames) *
          Math.min(1, j / 64, (len - 1 - j) / 128);
        outL[offset + j] = left[j] * level;
        outR[offset + j] = right[j] * level;
      }
    }
  }
  const credits = await attributionText(song.title, used, settings);
  try {
    return { audio: finishMix(output), credits, missing };
  } catch (error) {
    if (!missing.length) throw error;
    return { credits, missing };
  }
}
