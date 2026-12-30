import { isLocal } from "../capture/store.js";
import {
  btn,
  esc,
  toolbar,
  icon,
  options,
  select,
  saveFile,
} from "../studio/ui.js";
import { sourceText, saveCredits } from "../studio/credits.js";
import { canUse, soundById } from "./catalog.js";
import { policy } from "./rights.js";
import { previewClip, loadClip } from "./clip-audio.js";
import { makeClip, editDescription, clipSource } from "./clips.js";
import { keywords, searchSounds } from "../search.js";
import { wav } from "../studio/music.js";
import { pathFor } from "../routes.js";

export const findLink =
  '<a class="studyLink" href="/sounds?access=create">去声音图鉴挑选</a>';
export function choiceLabel(sound) {
  return sound.name + " · " + sound.kind + " · " + policy(sound.source).label;
}
export function incomingPanel(clip) {
  if (!clip) return "";
  const sound = clipSource(clip, "edit");
  return `<div data-id="incoming" class="pane soundInbox"><strong>来自${isLocal(clip) ? "灵感速记" : "声音图鉴"} · ${esc(sound.name)}</strong>
    <p>${editDescription(clip)} · ${policy(sound.source).label}${sound.source === "by" ? "，发布时请保留署名" : ""}</p>
    ${toolbar(btn("previewClip", icon("play") + "试听素材"), btn("apply", "应用素材", "primary"), btn("cancel", "暂不应用"))}
  </div>`;
}
export function receiveClip(s, clip, apply) {
  if (!clip) return;
  let canceled = false;
  s.click("previewClip", () => previewClip(s, clip, "previewClip"));
  s.click("cancel", () => {
    canceled = true;
    s.pause();
    s.el("incoming").remove();
  });
  s.click("apply", async (e, b) => {
    s.pause();
    b.disabled = true;
    try {
      const buffer = await loadClip(clip);
      if (s.signal.aborted || canceled) return;
      s.pause();
      s.tell("");
      apply(clip, buffer);
      s.el("incoming").remove();
    } catch (error) {
      if (!canceled) throw error;
    } finally {
      b.disabled = false;
    }
  });
}
export function appliedLabel(clip) {
  const item = clipSource(clip, "edit");
  if (isLocal(clip))
    return `<a href="${pathFor("11-6")}">${item.name}</a> · 仅在当前浏览器可用`;
  return `<a href="${pathFor(clip.id)}">${esc(item.name)}</a> · ${policy(item.source).label}${item.source === "by" ? " · 发布时请保留署名" : ""}`;
}
export async function clipExport(s, clip, audio, name) {
  const sound = clipSource(clip, "export");
  const text = await sourceText(sound.name, [
    {
      ref: clip,
      label: isLocal(clip) ? "个人录音" : "声音图鉴",
      operation: "选区回放一次",
    },
  ]);
  if (s.signal.aborted) return;
  if (audio) saveFile(name + ".wav", wav(audio, text), "audio/wav");
  else saveCredits(name, text);
}
// 就地选取或替换素材，不离开正在编辑的草稿。每次切换选择前先停止上次试听。
export function soundPicker() {
  return `<div class="clipPicker" data-id="clipPicker" hidden>
    <strong data-id="pickerHeading"></strong>
    <div class="tools">
      <input type="search" data-id="clipSearch" aria-label="搜索可创作声音" maxlength="100" placeholder="搜名字、质感、空间…">
      ${select("pickSound", "素材", [])}
      ${btn("trySound", icon("play") + "试听")}
      ${btn("confirmSound", "添加", "primary")}
      ${btn("closePicker", "取消")}
    </div>
    <small data-id="pickStatus" role="status"></small>
  </div>`;
}
export function bindPicker(s) {
  let commit;
  const panel = s.el("clipPicker"),
    list = s.el("pickSound");
  function close() {
    s.pause();
    panel.hidden = true;
    commit = null;
  }
  function update(preferred) {
    s.pause();
    const choices = searchSounds(keywords(s.val("clipSearch")))
      .map((x) => x.item)
      .filter(
        (x) => canUse(x, "project") && canUse(x, "edit") && canUse(x, "export"),
      );
    list.innerHTML = options(
      choices.map((x) => [x.id, choiceLabel(x)]),
      preferred ?? list.value,
    );
    s.el("pickStatus").textContent = choices.length
      ? choices.length + " 条可创作声音 · CC BY 请保留署名"
      : "没有找到素材，试试减少关键词。";
    list.disabled =
      s.el("trySound").disabled =
      s.el("confirmSound").disabled =
        !choices.length;
  }
  const clip = () => makeClip(soundById.get(list.value));
  s.on("clipSearch", "input", () => update());
  s.on("pickSound", "change", () => s.pause());
  s.click("closePicker", close);
  s.click("trySound", () => previewClip(s, clip(), "trySound"));
  s.click("confirmSound", () => {
    if (commit) {
      commit(clip());
      close();
    }
  });
  return (action, preferred) => {
    commit = action;
    s.el("clipSearch").value = "";
    panel.hidden = false;
    s.el("pickerHeading").textContent = preferred
      ? "替换声音，保留原轨的位置、音量、声像和处理参数。"
      : "添加一条声音轨";
    s.el("confirmSound").textContent = preferred ? "确认替换" : "添加到工程";
    update(preferred);
    s.el("clipSearch").focus();
  };
}
