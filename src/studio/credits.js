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
export function saveAttribution(name, parts, mix) {
  const lines = [
    "Music Lab · " + name + " · 采样来源",
    "以下按音轨列出工程所用素材，关闭的音轨未混入当前整段 WAV。单轨导出请按对应段落选取署名。",
    "处理包含截取、音量调整、淡出、压缩编码及按编曲需要进行的变调、音效与混合。",
  ];
  for (const [i, part] of parts.entries()) {
    const ids = [...new Set(part.events.map((e) => e.id))];
    if (!ids.length) continue;
    lines.push(
      "",
      i +
        1 +
        ". " +
        part.name +
        " · " +
        (gainFor(mix, i) > 0 ? "已启用" : "已关闭"),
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
  saveFile(name + "-credits.txt", lines.join("\n"), "text/plain;charset=utf-8");
}
