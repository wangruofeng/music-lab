import { isLocal } from "../capture/store.js";
import credits from "./library/credits.json" with { type: "json" };
import { esc } from "../studio/ui.js";
import { requireSound, canUse } from "./catalog.js";
import { policy } from "./rights.js";
import { editDescription } from "./clips.js";

import {
  catalogURL,
  catalogLicense,
  citation,
  paper,
  datasetLines,
  licenses,
  locationOf,
  artist,
  recordingChanges,
} from "./recording.js";
const link = (url, text) =>
  `<a href="${url}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
const creditOf = (s) =>
  Object.hasOwn(credits, s.slug) ? credits[s.slug] : null;
function processing(s) {
  if (s.source === "sound")
    return "由 OpenAI Sound 生成，经剪辑、音量调整、淡入淡出与 MP3 编码。";
  if (s.source === "program")
    return "Music Lab 使用振荡器、噪声和包络生成。试听版经 MP3 编码，原件由同一配方现场生成 44.1 kHz WAV。";
  const c = creditOf(s);
  if (!c || c.license !== s.source)
    throw new Error("找不到这条声音的来源记录。");
  return recordingChanges(c);
}
export function materialSource(s) {
  const c = creditOf(s),
    p = policy(s.source);
  const rights = [
    ["preview", "试听"],
    ["prompt", "提示词参考"],
    ["edit", "剪辑"],
    ["project", "工程引用"],
    ["export", "成品导出"],
    ["download", "处理版下载"],
    ["original", "原件下载"],
  ];
  const allowed = rights.filter(([k]) => canUse(s, k)).map(([, v]) => v);
  const denied = rights.filter(([k]) => !canUse(s, k)).map(([, v]) => v);
  return `<details class="soundSource"><summary>素材来源与使用范围 · ${p.label}</summary>
    <p>${c ? esc(artist(c)) + " · " + link(locationOf(c), c.title) + " · " + link(licenses[s.source], p.label) + "<br>" : ""}${esc(processing(s))}</p>
    <p>本站开放${allowed.join("、")}。${denied.length ? "暂不提供" + denied.join("、") + "。" : ""} ${c ? "原始文件请查看 Freesound 来源页。" : ""}</p>
    ${c ? `<p>选自 ${link(catalogURL, "FSD50K")}，数据集采用 ${link(catalogLicense, "CC BY 4.0")}。单条声音许可见上方。<br>${link(paper, citation)}</p>` : ""}
    <small>素材版本 · ${s.version}</small>
  </details>`;
}
// 录音许可与数据集署名分开，多个声层共用一份数据集说明。
export function soundCredits(rows) {
  const lines = [];
  let dataset = false;
  for (const { ref, label, operation } of rows) {
    if (isLocal(ref)) {
      lines.push("", label + " · 个人录音（本机素材）", editDescription(ref));
      if (operation) lines.push(operation);
      continue;
    }
    const s = requireSound(ref, "export"),
      c = creditOf(s);
    lines.push(
      "",
      label + " · " + s.name + " / " + s.en,
      s.id + " · 版本 " + s.version,
    );
    if (c) {
      dataset = true;
      lines.push(
        c.title + " — " + artist(c),
        locationOf(c),
        policy(s.source).label + " " + licenses[s.source],
      );
    } else lines.push("Music Lab · 程序合成");
    lines.push(processing(s));
    if (ref.from != null) lines.push(editDescription(ref));
    if (operation) lines.push(operation);
  }
  if (dataset) lines.push("", ...datasetLines);
  return lines.join("\n");
}
