import { authorFor, portraitSrc, portraitAlt } from "../composers.js";
import { credit } from "./biographies.js";
import { works } from "../catalog.js";
import { classical, excerpt, references } from "../classics.js";
import {
  toolbar,
  player,
  range,
  toggle,
  check,
  note,
  btn,
  read,
  write,
  paintRange,
  clamp,
} from "../ui.js";
import { recital } from "../recital.js";
import { pitch } from "../music.js";
import { studyLink } from "../shelf.js";
import { trackColors } from "../score.js";
const scans = {
  4: [
    "原谱首页",
    "https://www.loc.gov/static/programs/national-recording-preservation-board/documents/The-Four-Seasons_Furuya.pdf#page=7",
  ],
  7: [
    "吉他原谱",
    "https://www.loc.gov/resource/music.mussm-sm1874-02344/?st=gallery",
  ],
  9: [
    "钢琴原谱 · 第 60 页",
    "https://urresearch.rochester.edu/fileDownloadForInstitutionalItem.action?itemFileId=30520&itemId=13184#page=60",
  ],
  10: [
    "初版扫描 · 第 6 页",
    "https://en.wikisource.org/wiki/Page:Chopin_Nocturnes_Op_9_Kistner_First_Edition_1833.djvu/6",
  ],
};

function classic(s, { i }) {
  const [
    date,
    edition,
    description,
    bpm,
    ,
    background,
    sections,
    question,
    related,
  ] = classical[i];
  const tracks = excerpt(i);
  const [, , by] = works[i];
  const rangeNotes = tracks.flatMap((t) => t.events);
  const high = Math.max(...rangeNotes.map((e) => e.n)) + 2,
    low = Math.min(...rangeNotes.map((e) => e.n)) - 2;
  const total = Math.ceil(Math.max(...rangeNotes.map((e) => e.at + e.len)));
  const author = authorFor(i);
  const which = i % 2 ? 2 : 1;
  s.html(`<div class="workBy"><img class="portrait ${author === 2 ? "organ" : ""}" src="${portraitSrc(author)}" alt="${portraitAlt(author)}"><div><strong>${by} · ${date}</strong>　${studyLink("14-12")}<p>${background}</p>${toolbar(...works.flatMap((w, j) => (w[2] === by && i !== j ? [studyLink("14-" + j)] : [])))}</div></div>
 <div class="pane">
 <h3>${description}</h3>
 ${note("从下列公版乐谱选取部分声部，用站内采样重奏。时值、音色与力度做了教学简化。")}
 <div class="scoreRoll" aria-label="横轴为时间，纵轴为音高">
 ${tracks.map((track, k) => track.events.map((e) => `<i data-track="${k}" style="left:${(100 * e.at) / total}%;width:${(100 * e.len) / total}%;bottom:${((e.n - low) * 100) / (high - low)}%;background:${trackColors[k]}" title="${pitch(e.n)}"></i>`).join("")).join("")}<b></b></div>
 <input type="range" data-id="seek" aria-label="选段播放位置" min="0" max="100" step="0.01" value="0">
 ${toolbar(player(), btn("start", "回到开头"), range("speed", "速度", 50, 145, 100, 1, "%"), check("loop", "循环"))}
 ${toolbar(...tracks.map((track, k) => toggle("track" + k, track.label, true)), check("piano", "统一钢琴音色"))}
 <span class="readout" data-id="where"></span></div>
 <h3>全曲导听</h3>
 ${toolbar(...sections.map((row, k) => toggle("part" + k, row.split("|")[0], k === 0)))}
 <p data-id="listenFor" class="guideLine"></p>
 <div class="tools">${studyLink(related)}${studyLink("15-3")}</div>
 <h3>听后想一想</h3><p>${question[0]}</p>
 ${toolbar(...[1, 2].map((n) => btn("answer" + n, question[n === 1 ? which : 3 - which])))}
 <p class="readout" data-id="result" role="status"></p>
 <label for="workNote">听赏笔记</label><textarea id="workNote" data-id="note" placeholder="哪一处最容易认出来？笔记保存在当前浏览器。"></textarea>
 <h3>参考乐谱与图片</h3>${credit(author)}<p>${edition}。 <a class="link" href="${references[i]}" target="_blank" rel="noopener">IMSLP 作品与版本目录</a> ${scans[i] ? `<a class="link" href="${scans[i][1]}" target="_blank" rel="noopener">${scans[i][0]}</a>` : ""}</p>
 ${note("谱源按出版信息列出。页面不分发整部录音。若有自己的录音，可在本地作品分析中标注段落。")}`);
  const enabled = tracks.map(() => true);
  const cells = s.all(".scoreRoll i");
  let position = 0;
  function paint(t) {
    position = t;
    const seek = s.el("seek");
    seek.value = (100 * t) / total;
    paintRange(seek);
    s.$(".scoreRoll b").style.left = (t / total) * 100 + "%";
    cells.forEach((cell, k) => {
      const e = rangeNotes[k];
      cell.classList.toggle(
        "sounding",
        enabled[cell.dataset.track] && t >= e.at && t < e.at + e.len,
      );
    });
    s.el("where").textContent =
      tracks
        .flatMap((track, k) => {
          const e = track.events.find(
            (e) => e.at <= t + 0.001 && e.at + e.len > t,
          );
          return enabled[k] && e ? [track.label + " · " + pitch(e.n)] : [];
        })
        .join("　") || "休止";
  }
  function selected() {
    const events = tracks.flatMap((track, k) =>
      enabled[k] ? track.events : [],
    );
    const start = enabled.every(Boolean)
      ? 0
      : Math.min(...events.map((e) => e.at));
    const end = enabled.every(Boolean)
      ? total
      : Math.max(...events.map((e) => e.at + e.len));
    return { events, start, end };
  }
  function play() {
    const { events, start, end } = selected();
    if (!events.length) return;
    const from = position >= end - 0.01 ? start : Math.max(start, position);
    const trimmed = events
      .filter((e) => e.at + e.len > from)
      .map((e) => ({
        ...e,
        id: s.el("piano").checked ? 0 : e.id,
        at: Math.max(0, e.at - from),
        len: e.len - Math.max(0, from - e.at),
      }));
    paint(from);
    return recital(s, i, trimmed, {
      bpm: (bpm * s.num("speed")) / 100,
      beats: end - from,
      cycle: s.el("loop").checked,
      key: "listen",
      stopLabel: "暂停",
      onBeat: (t) => paint(t + from),
      onEnd: () => {
        paint(start);
        if (s.el("loop").checked) play().catch(s.handle);
      },
    });
  }
  function jump(t) {
    const { start, end, events } = selected();
    if (!events.length) return;
    paint(t >= end ? start : clamp(t, start, end));
    if (s.active()) return play();
  }
  s.click("start", () => jump(0));
  s.click(s.$(".scoreRoll"), (e) => {
    const box = s.$(".scoreRoll").getBoundingClientRect();
    return jump((total * (e.clientX - box.left)) / box.width);
  });
  s.on("seek", "input", () => jump((s.num("seek") * total) / 100));
  s.click("listen", () => (s.active() ? s.pause() : play()));
  tracks.forEach((track, k) =>
    s.click("track" + k, (e, b) => {
      enabled[k] = !enabled[k];
      b.setAttribute("aria-pressed", enabled[k]);
      s.all('[data-track="' + k + '"]').forEach(
        (el) => (el.style.opacity = enabled[k] ? 1 : 0.18),
      );
      const silent = !enabled.some(Boolean);
      s.el("listen").disabled =
        s.el("seek").disabled =
        s.el("start").disabled =
          silent;
      if (silent) {
        s.pause();
        paint(0);
        s.el("where").textContent = "请先打开一个声部";
        return;
      }
      return jump(position);
    }),
  );
  for (const key of ["speed", "piano"])
    s.on(key, "change", () => {
      if (s.active()) return play();
    });
  function show(k) {
    sections.forEach((_, j) =>
      s.el("part" + j).setAttribute("aria-pressed", j === k),
    );
    s.el("listenFor").textContent = sections[k].split("|")[1];
  }
  sections.forEach((_, k) => s.click("part" + k, () => show(k)));
  [1, 2].forEach((n) =>
    s.click("answer" + n, () => {
      s.el("result").textContent =
        n === which
          ? "答对了。" + question[3]
          : "再听一次，注意 " + question[0].replace("？", "。");
      [1, 2].forEach((j) =>
        s.el("answer" + j).setAttribute("aria-pressed", j === n),
      );
    }),
  );
  const storage = "workNote-" + i;
  s.el("note").value = read(storage, "");
  s.on("note", "input", () => write(storage, s.val("note")));
  show(0);
  paint(0);
}
export const views = { classic };
