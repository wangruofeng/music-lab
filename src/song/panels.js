import {
  btn,
  esc,
  select,
  seq,
  toolbar,
  toggle,
  icon,
  note,
} from "../studio/ui.js";
import { pathFor } from "../routes.js";
import { projectScore } from "../studio/project.js";
import { issueFor } from "../sounds/clips.js";
import { barCount } from "./model.js";

const names = ["旋律", "和声", "贝斯", "节奏"];
const numbers = (n, unit) => seq(n, (i) => [i + 1, i + 1 + unit]);

function strips(s) {
  const score = projectScore(s.project);
  const mask = (i, bar) => {
    if (i === 4)
      return score
        .slice(4)
        .some(
          ({ clip: c }) =>
            !c.mute &&
            c.volume &&
            c.at < (bar + 1) * 16 &&
            (c.loop || c.at >= bar * 16),
        );
    const [from, to] = s.windows[i];
    return (
      s.project.enabled?.[i] !== false &&
      bar >= from - 1 &&
      bar < to &&
      score[i].events.some((e) => e.at >= bar * 4 && e.at < (bar + 1) * 4)
    );
  };
  return seq(
    5,
    (i) =>
      `<span class="songStrip">${seq(barCount(s), (k) => `<i class="${mask(i, k % s.bars) ? "on" : ""}"></i>`).join("")}</span>`,
  ).join("");
}
export function timeline(plan, selected) {
  return `<div class="songRow"><div class="songLabels" aria-hidden="true">${[...names, "采样"].map((name) => `<span>${name}</span>`).join("")}</div>
  ${plan.blocks
    .map(
      ({
        s,
        index,
        start,
        end,
      }) => `<button data-block="${index}" aria-pressed="${index === selected}" style="flex-grow:${barCount(s)}" title="${esc(s.name)} · 第 ${start / 4 + 1}–${end / 4} 小节">
    <strong>${esc(s.name)}</strong><small>${s.bars} 小节 × ${s.repeat}</small>
    ${strips(s)}<b aria-hidden="true"></b>
  </button>`,
    )
    .join("")}</div>`;
}

export function editorPanel(s, index, total) {
  const bars = numbers(s.bars, "");
  const fade = [[0, "无"], ...numbers(4 * barCount(s), " 拍")];
  return `<div class="tools"><strong>第 ${index + 1} 段</strong>
  <input data-id="sectionName" type="text" aria-label="段落名" maxlength="48" value="${esc(s.name)}">
  <a class="studyLink" data-id="editPart" href="${pathFor("11-1")}?section=${s.id}">编辑音符与采样 ${icon("next")}</a></div>
  ${toolbar(select("bars", "取前", numbers(4, " 小节"), s.bars), select("repeat", "播放", numbers(8, " 遍"), s.repeat), select("fadeIn", "淡入", fade, s.fadeIn), select("fadeOut", "淡出", fade, s.fadeOut))}
  <div class="songTracks">${names
    .map((name, i) => {
      const [from, to] = s.windows[i],
        on = s.project.enabled?.[i] !== false;
      return `<div class="songTrack">${toggle("track" + i, name, on)}
    ${select("from" + i, name + "起始小节", bars, from)}<span>至</span>${select("to" + i, name + "结束小节", bars, to)}</div>`;
    })
    .join("")}</div>
  ${note("点声部开关，数字选择每遍的起止小节。淡入和淡出覆盖整段，重复时不会重新开始。")}
  ${projectScore(s.project)
    .slice(4)
    .map(({ name, clip }, i) =>
      toolbar(
        toggle("clip" + i, esc(name), !clip.mute),
        `<small>第 ${clip.at + 1} 格 · ${clip.at >= 16 * s.bars ? "段外" : clip.volume + "%"} ${issueFor(clip)}</small>`,
        btn("repair" + i, "替换声音"),
      ),
    )
    .join("")}
  <div class="tools">
  <button data-id="earlier" ${index === 0 ? "disabled" : ""}>${icon("back")}前移</button><button data-id="later" ${index === total - 1 ? "disabled" : ""}>后移${icon("next")}</button>
  ${btn("copySection", "复制一段")}${btn("variation", "复制并变奏")}
  <button data-id="removeSection" ${total === 1 ? "disabled" : ""}>移除</button></div>`;
}
