import { issueFor } from "../sounds/clips.js";
import core from "../media.json" with { type: "json" };
import more from "./media-extra.json" with { type: "json" };
import { inGroup } from "../data.js";
import { gainFor } from "./score.js";
import { saveFile } from "./ui.js";
import { registers, registerSource } from "./registers.js";

export const assets = [...core, ...more];
const names = inGroup(2);
const licenses = {
  "CC BY 4.0": "https://creativecommons.org/licenses/by/4.0/",
  CC0: "https://creativecommons.org/publicdomain/zero/1.0/",
};

export async function sourceText(name, rows) {
  const { soundCredits } = await import("../sounds/attribution.js");
  return "Music Lab · " + name + " · 采样来源\n" + soundCredits(rows);
}
export function saveCredits(name, text) {
  saveFile(name + "-credits.txt", text, "text/plain;charset=utf-8");
}
export async function attributionText(name, parts, mix) {
  const rows = [];
  const lines = [
    "Music Lab · " + name + " · 采样来源",
    "以下仅列入当前混音实际启用的音轨。导出单轨时，请在独听该轨后获取署名。",
    "处理包含截取、音量调整、淡出、压缩编码及按编曲需要进行的变调、音效与混合。",
  ];
  for (const [i, part] of parts.entries()) {
    if (gainFor(mix, i) <= 0 || part.unavailable) continue;
    if (part.clip) {
      const c = part.clip;
      if (issueFor(c)) continue;
      rows.push({
        ref: c,
        label: part.section ?? "第 " + (i + 1) + " 轨",
        operation: `第 ${c.at + 1} 格入场 · ${c.loop ? (c.crossfade ? "交叉淡化循环" : "循环") : "单次"} · 音量 ${mix[i].volume}% · 声像 ${mix[i].pan} · 混入${part.section ? "整曲" : "四小节工程"}`,
      });
      continue;
    }
    const ids = [...new Set(part.events.map((e) => e.id))];
    if (!ids.length) continue;
    lines.push(
      "",
      (part.section ?? i + 1 + ".") + " " + part.name + " · 已启用",
    );
    for (const id of ids) {
      const [url, by, license] = assets[id].sound;
      lines.push(
        names[id].name + " / " + names[id].en + " — " + by,
        url,
        license + " " + (licenses[license] || ""),
      );
      if (registers[id]) lines.push("分音区音源 " + registerSource(id));
    }
  }
  if (rows.length) {
    const { soundCredits } = await import("../sounds/attribution.js");
    lines.push(soundCredits(rows));
  }
  return lines.join("\n");
}
export async function saveAttribution(name, parts, mix) {
  saveCredits(name, await attributionText(name, parts, mix));
}
