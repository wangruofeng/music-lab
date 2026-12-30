import { btn, toolbar, icon, saveFile } from "../studio/ui.js";
import { canUse, requireSound } from "./catalog.js";
import { carry } from "../studio/transfer.js";
import { saveCredits, sourceText } from "../studio/credits.js";
import { wav } from "../studio/music.js";
import { makeClip, soundIdea } from "./clips.js";
import { promptIdea } from "./brief.js";
import { policy } from "./rights.js";

export function materialActions(s, other) {
  const editable = canUse(s, "edit");
  const note = editable
    ? s.source === "by"
      ? "发布时请保留作者、来源、许可和处理说明。"
      : "可在站内剪辑、编排和导出。"
    : "这条声音供试听和写作参考。" +
      (other
        ? `想动手处理？试试 <a href="/sounds/${other.slug}">${other.name}</a>。`
        : "");
  return `<section class="soundCreate" aria-label="用于创作">
    <div class="soundUsage"><b>${s.kind} · ${policy(s.source).label}</b><span>${note}</span></div>
    ${toolbar(
      editable
        ? btn("takeSample", "采样器剪辑", "primary") +
            btn("takeEffect", "试效果器")
        : "",
      canUse(s, "project") ? btn("takeProject", "加入工作台") : "",
      canUse(s, "prompt") ? btn("takePrompt", "写双语提示词") : "",
    )}
    <div class="soundDownloads">
      ${canUse(s, "download") ? `<a download="${s.slug}.mp3" href="${s.src}?v=${s.version}">${icon("download")}处理版 MP3</a>` : ""}
      ${canUse(s, "original") ? btn("original", icon("download") + "原件 WAV") : ""}
      ${canUse(s, "export") ? btn("credit", icon("download") + "采样署名 TXT") : ""}
    </div>
    <div data-source></div><span role="alert"></span>
  </section>`;
}
export function bindMaterial(page, s) {
  const root = page.querySelector(".soundCreate");
  const fail = (error) =>
    (root.querySelector('[role="alert"]').textContent =
      error.message || "请稍后重试。");
  import("./attribution.js")
    .then(({ materialSource }) => {
      if (root.isConnected)
        root.querySelector("[data-source]").innerHTML = materialSource(s);
    })
    .catch(() => fail(new Error("来源信息暂时不可用，请刷新重试。")));
  const actions = {
    takeSample: () => carry("11-4", makeClip(s)),
    takeEffect: () => carry("11-3", makeClip(s)),
    takeProject: () => carry("11-1", soundIdea([makeClip(s)])),
    takePrompt: () => carry("15-0", promptIdea([s])),
    async original() {
      requireSound(s, "original");
      const { synthesize } = await import("./synthesis.js");
      if (root.isConnected)
        saveFile(s.slug + ".wav", wav(synthesize(s.slug)), "audio/wav");
    },
    async credit() {
      const text = await sourceText(s.name, [{ ref: s, label: "声音图鉴" }]);
      if (root.isConnected) saveCredits(s.slug, text);
    },
  };
  root.onclick = async (e) => {
    const b = e.target.closest("button[data-id]");
    if (!b || !Object.hasOwn(actions, b.dataset.id)) return;
    b.disabled = true;
    try {
      await actions[b.dataset.id]();
    } catch (error) {
      fail(error);
    } finally {
      b.disabled = false;
    }
  };
}
