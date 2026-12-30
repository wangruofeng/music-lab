import { isLocal, localName } from "../capture/store.js";
import { soundById } from "./catalog.js";
import { issueFor, editDescription, maxClips, soundIdea } from "./clips.js";
import { previewClip } from "./clip-audio.js";
import { bindPicker, soundPicker, findLink } from "./handoff.js";
import { pathFor } from "../routes.js";
import {
  btn,
  icon,
  range,
  check,
  controls,
  toolbar,
  paintRange,
  esc,
  listening,
} from "../studio/ui.js";
import { renderParts, mixdown } from "../studio/transport.js";
import { bufferSource, routed } from "../studio/audio.js";

export function tracksSection() {
  return `<section class="clipGroup" aria-label="声音轨">
    <div class="tools"><h3>声音轨 <small data-id="clipCount"></small></h3>${btn("addClip", "添加声音")}${findLink}</div>
    ${soundPicker()}
    <div data-id="clipTracks"></div>
    <p class="explain">每小节 16 格，声音从选定位置开始，到第四小节末尾停止。WAV 会混入开启的声音轨，MIDI 只保留乐器和鼓点。</p>
  </section>`;
}
export function incomingTracks(idea) {
  return `<p>追加 ${idea.clips.length} 条声音轨，保留原有速度与乐谱。可在应用后撤销。</p>${idea.clips.map((c) => `<div class="clipDescription">${esc(isLocal(c) ? localName(c) : soundById.get(c.id).name)} · 第 ${c.at + 1} 格 · ${editDescription(c)}</div>`).join("")}
  ${idea.clips.length > 1 ? "<small>场景入场时间按比例排进四小节，音频保持原速。</small>" : ""}`;
}
export async function previewTracks(s, idea, bpm) {
  if (s.el("previewTracks").ariaPressed === "true") {
    s.pause();
    return;
  }
  const run = s.begin(),
    { ctx, bus } = routed(run);
  listening(s, run, "previewTracks");
  try {
    const buffers = await renderParts(
      idea.clips.map((clip) => ({ clip, events: [] })),
      bpm,
    );
    const audio = await mixdown(buffers, idea.clips);
    if (run.valid) bufferSource(ctx, bus, audio, run);
  } catch (error) {
    if (run.valid) throw error;
  }
}
function trackRow(c, i) {
  const sound = soundById.get(c.id),
    problem = issueFor(c);
  return `<section class="clipTrack" data-track="${i}">
    <div class="tools">
      <strong>${isLocal(c) ? `<a href="${pathFor("11-6")}">${localName(c)}</a>` : sound ? `<a href="${pathFor(c.id)}">${sound.name}</a>` : esc(c.id)}</strong>
      <button data-act="mute" aria-pressed="${!c.mute}">${c.mute ? "已关闭" : "已开启"}</button>
      ${problem ? "" : btn("soloClip" + i, icon("play") + "试听选区")}
      <button data-act="replace">替换</button>
      <button data-act="remove">移除</button>
    </div>
    ${problem ? `<p class="clipProblem">${problem} · ${c.mute ? "此轨已关闭，可以替换或移除。" : "已跳过播放，请替换、关闭或移除后再导出混音。"}</p>` : ""}
    <div class="clipRetry" hidden><span role="status"></span><button data-act="retry">重试</button></div>
    <div class="clipDescription">${editDescription(c)} · ${isLocal(c) ? "工程仅引用本机原声" : "版本 " + esc(c.version)}${sound?.source === "by" ? " · CC BY 3.0，发布请保留署名" : ""}</div>
    ${controls(range("at" + i, "入场", 1, 64, c.at + 1, 1, " 格"), range("volume" + i, "音量", 0, 100, c.volume, 1, "%"), range("pan" + i, "声像", -100, 100, c.pan), check("repeat" + i, c.crossfade ? "交叉淡化循环" : "循环选区", c.loop))}
  </section>`;
}
export function bindTracks(
  s,
  { getProject, append, restore, control, mix, persist },
) {
  const open = bindPicker(s),
    tracks = s.el("clipTracks");
  const trackIndex = (e) =>
    Number(e.target.closest("[data-track]")?.dataset.track);
  const current = () => getProject().clips ?? [];
  s.click("addClip", () => open((c) => append(soundIdea([c]))));
  s.on(tracks, "click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const i = trackIndex(e),
      clip = current()[i];
    if (!clip) return;
    const act = b.dataset.act;
    if (act === "retry") {
      s.tell("");
      b.disabled = true;
      control.rebuild();
    } else if (act === "replace") {
      open((next) => {
        const p = structuredClone(getProject());
        p.clips[i] = { ...p.clips[i], id: next.id, version: next.version };
        restore(p);
      }, clip.id);
    } else if (act === "remove" || act === "mute") {
      const p = structuredClone(getProject());
      if (act === "remove") p.clips.splice(i, 1);
      else p.clips[i].mute = !clip.mute;
      restore(p);
      s.el("clipTracks")
        .querySelector(`[data-track="${i}"] [data-act="${act}"]`)
        ?.focus({ preventScroll: true });
    } else if (b.dataset.id === "soloClip" + i)
      return previewClip(s, clip, b.dataset.id);
  });
  s.on(tracks, "input", (e) => {
    const i = trackIndex(e),
      c = current()[i];
    if (!c) return;
    const key = e.target.dataset.id?.replace(/\d+$/, "");
    if (key === "volume" || key === "pan") {
      mix[i + 4][key] = c[key] = +e.target.value;
      control.mix();
    } else if (key === "at" || key === "repeat") {
      if (key === "at") c.at = +e.target.value - 1;
      else c.loop = e.target.checked;
      control.rebuild(90);
    }
  });
  s.on(tracks, "change", persist);
  return () => {
    const clips = current();
    s.el("clipPicker").hidden = true;
    s.el("addClip").disabled = clips.length >= maxClips;
    s.el("clipCount").textContent = clips.length + " / " + maxClips;
    tracks.innerHTML = clips.map(trackRow).join("");
    tracks.querySelectorAll("input[type=range]").forEach(paintRange);
  };
}

export function showTrackErrors(s, parts) {
  parts.slice(4).forEach((part, i) => {
    const box = s.$(`[data-track="${i}"] .clipRetry`);
    if (!box) return;
    box.hidden = !part.unavailable;
    box.querySelector("span").textContent = part.unavailable
      ? "这条声音未载入，其他轨可以继续播放。" + part.unavailable
      : "";
    box.querySelector("button").disabled = false;
  });
}
