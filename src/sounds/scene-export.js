import { canUse, requireSound, soundById } from "./catalog.js";
import { makeClip, soundIdea } from "./clips.js";
import { promptIdea } from "./brief.js";
import { gainFor } from "../studio/score.js";
import { loadBuffer } from "../studio/audio.js";
import { scheduleScene } from "./scene-audio.js";
import { finishMix } from "../studio/transport.js";
import { sourceText, saveCredits } from "../studio/credits.js";
import { saveFile, icon, toolbar, btn } from "../studio/ui.js";
import { wav } from "../studio/music.js";
import { carry } from "../studio/transfer.js";
import waves from "./waves.json" with { type: "json" };

export function usedLayers(scene, mix) {
  return scene.layers.flatMap((layer, i) =>
    gainFor(mix, i) > 0
      ? [
          {
            i,
            layer,
            ref: soundById.get(layer.id),
            volume: mix[i].volume,
            pan: mix[i].pan,
          },
        ]
      : [],
  );
}
export function sceneIdea(scene, mix) {
  const clips = usedLayers(scene, mix).map(({ layer, ref, volume, pan }) => {
    requireSound(ref, "project");
    const percent = (sec) =>
      Math.round((sec * 1000) / waves[ref.slug].duration) / 10;
    const offset = layer.offset ?? 0;
    return makeClip(ref, {
      volume,
      pan,
      loop: layer.loop,
      crossfade: layer.loop && !layer.period,
      at: Math.min(63, Math.round((layer.at / scene.duration) * 64)),
      from: percent(offset),
      to: layer.period ? percent(layer.period + offset) : 100,
    });
  });
  if (!clips.length) throw new Error("请先开启一个声层。");
  return soundIdea(clips, scene.name);
}
export function sceneText(scene, mix) {
  return sourceText(
    scene.name,
    usedLayers(scene, mix).map(({ ref, layer, pan, volume }) => ({
      ref,
      label: layer.role,
      operation: `${layer.at} 秒入场 · 跳过开头 ${layer.offset ?? 0} 秒 · ${layer.period ? "每 " + layer.period + " 秒循环" : layer.loop ? "交叉淡化循环" : "单次"} · 音量 ${volume}% · 声像 ${pan} · 混入 ${scene.duration} 秒场景`,
    })),
  );
}
export async function renderSceneAudio(scene, mix) {
  const used = usedLayers(scene, mix);
  if (!used.length) throw new Error("请先开启一个声层。");
  const buffers = Array(scene.layers.length).fill(null);
  await Promise.all(
    used.map(async ({ i, ref }) => {
      const sound = requireSound(ref, "export");
      buffers[i] = await loadBuffer(sound.src, sound.version);
    }),
  );
  const ctx = new OfflineAudioContext(2, 44100 * scene.duration, 44100);
  scheduleScene(ctx, ctx.destination, scene, buffers, mix, 0, 0);
  return finishMix(await ctx.startRendering());
}
export function sceneTools(scene) {
  const editable = scene.layers.every((l) =>
    canUse(soundById.get(l.id), "project"),
  );
  return `<div class="sceneCreate">
  ${toolbar(
    editable
      ? btn("sceneWav", icon("download") + "导出场景 WAV", "primary") +
          btn("sceneProject", "加入工作台")
      : "",
    btn("scenePrompt", "写双语提示词"),
    editable
      ? btn("sceneCredits", "采样署名 TXT")
      : `<a class="studyLink" href="/sounds/collections/parked-in-rain">试试可创作的案例 ${icon("next")}</a>`,
  )}
  <small>${editable ? "仅使用当前听到的声层，导出从场景开头开始。发布时请保留署名。" : "本例仅供试听参考。选择「创作」分类可编辑并导出场景。"}</small></div>`;
}
export function bindSceneTools(s, scene, getMix) {
  let exporting = false;
  const button = s.el("sceneWav");
  function update() {
    const empty = !usedLayers(scene, getMix()).length;
    s.el("scenePrompt").disabled = empty;
    if (!button) return;
    button.disabled = empty || exporting;
    s.el("sceneProject").disabled = s.el("sceneCredits").disabled = empty;
  }
  s.click("scenePrompt", () =>
    carry(
      "15-0",
      promptIdea(
        usedLayers(scene, getMix()).map((x) => x.ref),
        scene.name,
      ),
    ),
  );
  if (button) {
    s.click("sceneProject", () => carry("11-1", sceneIdea(scene, getMix())));
    s.click("sceneCredits", async () => {
      const text = await sceneText(scene, getMix());
      if (!s.signal.aborted) saveCredits(scene.slug, text);
    });
    s.click("sceneWav", async () => {
      const mix = structuredClone(getMix());
      exporting = true;
      const title = button.innerHTML;
      button.textContent = "正在导出";
      update();
      try {
        const [audio, credits] = await Promise.all([
          renderSceneAudio(scene, mix),
          sceneText(scene, mix),
        ]);
        if (!s.signal.aborted)
          saveFile(scene.slug + ".wav", wav(audio, credits), "audio/wav");
      } finally {
        button.innerHTML = title;
        exporting = false;
        update();
      }
    });
  }
  return update;
}
