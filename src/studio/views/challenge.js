import { challenges } from "../../practice/catalog.js";
import {
  sketch,
  draftFor,
  report,
  suggested,
  hints,
  questions,
  editorURL,
} from "../../practice/challenges.js";
import { projectScore } from "../project.js";
import { makeMix, trackColors } from "../score.js";
import { transport, transportUI } from "../transport.js";
import {
  btn,
  link,
  note,
  read,
  toolbar,
  toggle,
  write,
  paintRange,
} from "../ui.js";
import { studyLink } from "../shelf.js";
import { soundById } from "../../sounds/catalog.js";
import { elementById } from "../../elements/catalog.js";
import { issueFor } from "../../sounds/clips.js";
import "../../practice/practice.css";

function challenge(s, { i }) {
  const reference = sketch(i, true),
    draft = draftFor(i),
    noteKey = "challengeNote-" + challenges[i].slug;
  const query = new URLSearchParams(location.search);
  const context = ["goal", "day"].find((key) => /^\d+$/.test(query.get(key)));
  const editor =
    editorURL(i) + (context ? "&" + context + "=" + query.get(context) : "");
  let project = reference,
    rendered = reference,
    mix = [],
    solo = -1,
    groups = [];
  const title = () => (project === reference ? "参考版本" : "我的版本");
  s.html(`<div class="practice">
 <div class="pane">
 ${toolbar(toggle("reference", "拆听参考", true), toggle("personal", "我的版本"), '<a class="studyLink" href="' + editor + '">打开挑战工作台</a>')}
 ${transportUI(reference.bpm)}
 <div data-id="parts" class="prParts"></div>
 <div class="tools">${btn("all", "听全部")}<span data-id="hint"></span></div>
 <div class="tools" data-id="missing" hidden>有素材无法播放，请重试或在工作台替换。${btn("retry", "重新加载")}</div>
 </div>
 <div class="pane">
 <h3>${challenges[i].group} · 我的挑战进度</h3>
 <div data-id="report">${report(i, draft)}</div>
 <p>${hints[i]}</p>
 ${toolbar('<a class="studyLink" href="' + editor + '">进入工作台编辑</a>', ...challenges[i].links.map(studyLink))}
 ${note("挑战使用独立的四小节草稿，自动保存在本机。这里的试听速度和独听状态不修改作品。")}
 <h3>推荐素材</h3>
 ${toolbar(...suggested[i].map((id) => link(id, (soundById.get(id) || elementById.get(id)).name)))}
 <h3>听完再想一想</h3><p>${questions[i]}</p>
 <textarea rows="3" maxlength="1200" aria-label="挑战复盘" data-id="reflection" placeholder="记下你想保留的部分和下一次想做的变化"></textarea>
 ${note("笔记自动保存在当前浏览器。任务只检查编排条件，听感由你判断。")}
 </div></div>`);
  const box = s.el("parts");
  s.el("reflection").value = String(read(noteKey, ""));
  s.on("reflection", "input", () => write(noteKey, s.val("reflection")));
  function channels() {
    mix = makeMix(4);
    mix.forEach((m, k) => (m.mute = project.enabled?.[k] === false));
    for (const c of project.clips ?? [])
      mix.push({ pan: c.pan, volume: c.volume, mute: c.mute, solo: false });
    solo = -1;
  }
  function lanes(parts) {
    const active = parts
      .map((part, k) => ({ part, k }))
      .filter(
        ({ part, k }) =>
          !mix[k].mute &&
          mix[k].volume > 0 &&
          (part.events.length ||
            (part.clip && !issueFor(part.clip) && !part.unavailable)),
      );
    // 同一件生活物品可以在多格出现，独听时把对应的音效轨放在一起。
    const bySource = new Map();
    for (const row of active) {
      const id = row.part.clip?.id ?? row.k;
      if (!bySource.has(id)) bySource.set(id, []);
      bySource.get(id).push(row);
    }
    groups = [...bySource.values()];
    box.innerHTML =
      groups
        .map((group, k) => {
          const part = group[0].part;
          const marks = group.flatMap(({ part: p }) =>
            p.clip
              ? [
                  {
                    at: p.clip.at / 4,
                    len: p.clip.loop ? 16 - p.clip.at / 4 : 0.24,
                  },
                ]
              : p.events,
          );
          return `<button data-part="${k}" style="--tone:${trackColors[k % 5]}" aria-pressed="false"><strong>${part.name}</strong><span>${marks.map((n) => `<i style="left:${n.at * 6.25}%;width:${Math.min(16 - n.at, part.drums ? 0.12 : n.len) * 6.25}%"></i>`).join("")}</span><b>独听</b></button>`;
        })
        .join("") ||
      note("当前版本没有可听的声部，请先到工作台添加音符或声音。");
    s.el("hint").textContent =
      title() + " · 横线表示音符，短音效标记入场位置。";
    s.el("missing").hidden = !parts.some(
      (p) => p.unavailable || (p.clip && issueFor(p.clip)),
    );
    if (project === draft)
      s.el("report").innerHTML = report(
        i,
        draft,
        parts.flatMap((p, k) => (p.unavailable ? [k] : [])),
      );
  }
  channels();
  lanes(projectScore(project));
  const control = transport(s, {
    getScore: () => projectScore(project),
    getMix: () => mix,
    ready: (_, parts) => {
      const previous = rendered === project ? solo : -1;
      rendered = project;
      channels();
      lanes(parts);
      if (previous >= 0 && groups[previous]) focus(previous);
    },
    paint: (at) => box.style.setProperty("--now", (at / 16) * 100 + "%"),
  });
  function focus(k) {
    solo = k === solo ? -1 : k;
    mix.forEach(
      (m, j) => (m.solo = groups[solo]?.some((x) => x.k === j) ?? false),
    );
    s.all("[data-part]").forEach((b) => {
      const chosen = +b.dataset.part === solo;
      b.ariaPressed = String(chosen);
      b.querySelector("b").textContent = chosen ? "合奏" : "独听";
    });
    control.mix();
  }
  s.on(box, "click", (e) => {
    const b = e.target.closest("[data-part]");
    if (b) focus(+b.dataset.part);
  });
  s.click("all", () => focus(-1));
  s.click("retry", () => control.rebuild());
  for (const key of ["personal", "reference"])
    s.click(key, () => {
      const next = key === "personal" ? draft : reference;
      if (project === next) return;
      project = next;
      s.el("personal").ariaPressed = String(project === draft);
      s.el("reference").ariaPressed = String(project === reference);
      s.el("tempo").value = project.bpm;
      paintRange(s.el("tempo"));
      control.rebuild();
    });
}
export const views = { challenge };
