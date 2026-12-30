import { connected, distance } from "../voice-leading.js";
import { openSection } from "../../song/storage.js";
import { challenges } from "../../practice/catalog.js";
import "../../practice/practice.css";
import {
  evaluate,
  draftFor,
  challengeKey,
  sketch,
  report,
  hints,
} from "../../practice/challenges.js";
import { pathFor } from "../../routes.js";
import { elementById } from "../../elements/catalog.js";
import {
  bindTracks,
  incomingTracks,
  previewTracks,
  tracksSection,
  showTrackErrors,
} from "../../sounds/editor-tracks.js";
import {
  seq,
  toolbar,
  btn,
  select,
  range,
  check,
  toggle,
  esc,
  paintRange,
  saveFile,
  note,
  write,
  read,
  player,
  clamp,
} from "../ui.js";
import {
  arrangement,
  plain,
  rich,
  harmony,
  makeMix,
  styles,
} from "../score.js";
import { pitch } from "../music.js";
import {
  defaults,
  voices,
  rows,
  projectScore,
  checkProject,
  applyIdea,
} from "../project.js";
import { rememberEdit } from "../../space/last-edit.js";
import { carry, receiveProject, dismissProject } from "../transfer.js";
import { inGroup } from "../../data.js";
import { transport, transportUI, exportUI, roomIR } from "../transport.js";
import { phrase, sequence } from "../audio.js";

import { cursor } from "./arrange.js";
const voiceNames = voices.map((id) => [id, inGroup(2)[id].name]);
const chordOptions = Object.keys(harmony).map((c) => [c, c]);
const selectChords = (changes) =>
  `<div class="chordLine">${changes.map((c, i) => select("chord" + i, "第 " + (i + 1) + " 小节", chordOptions, c)).join("")}</div>`;
function editor(s) {
  const query = new URLSearchParams(location.search);
  const task = challenges.findIndex((c) => c.slug === query.get("challenge"));
  const variation = challenges[task]?.slug === "theme-variation";
  const context = ["goal", "day"].find((key) => /^\d+$/.test(query.get(key)));
  const returnQuery = context ? "?" + context + "=" + query.get(context) : "";
  const draftKey = task < 0 ? "studioDraft" : challengeKey(task);
  const defaultProject = task < 0 ? defaults() : sketch(task);
  const sectionId = new URLSearchParams(location.search).get("section");
  const part = task < 0 && sectionId !== null ? openSection(sectionId) : null;
  const back = `<a data-id="backSong" class="studyLink" href="${pathFor("11-7")}">返回作品编排</a>`;
  if (sectionId !== null && !part) {
    s.html(
      `<div class="pane">找不到这一段，原草稿已保留。${toolbar(back)}</div>`,
    );
    return;
  }
  const viewKey = "musicView:" + draftKey;
  const previous = part ? {} : read(viewKey, {});
  const resume = (query.has("resume") || !!history.state?.musicBrowse) && !part;
  let savedDraft = !part && checkProject(read(draftKey, {}));
  function persistDraft(data) {
    if (part) return part.update(data);
    savedDraft = write(draftKey, data);
    if (savedDraft) {
      rememberEdit(draftKey, { query: returnQuery });
      storeView();
    }
  }
  const persisted = part?.project ?? read(draftKey, defaultProject);
  let unavailable = [];
  let project = checkProject(persisted) ? persisted : defaultProject;
  let bar = 0,
    lastColumn = -1,
    notes = rows;
  let stored = read("studioProjects", []).filter(
    (p) => typeof p?.title === "string" && checkProject(p.data),
  );
  let undo = [],
    redo = [],
    snapshot = "";
  const mix = makeMix(4);
  const source = challenges.findIndex((c) => c.slug === query.get("bring"));
  const idea =
    task < 0 && !part
      ? (receiveProject("11-1", checkProject) ??
        (source >= 0
          ? {
              type: "project",
              name: challenges[source].name,
              project: draftFor(source),
              summary: "带入独立副本，保留挑战草稿",
            }
          : null))
      : null;
  const three = challenges[task]?.slug === "three-notes";
  const compact = matchMedia(
    "(max-width:740px), (max-height:500px) and (pointer:coarse)",
  ).matches;
  const soundInput = idea?.type === "sound";
  const changes =
    idea?.type === "project"
      ? esc(idea.summary || "从个人空间载入四小节副本") +
        (savedDraft ? "。原工作台草稿会先备份" : "")
      : idea?.type === "capture"
        ? esc(idea.summary)
        : idea?.type === "element"
          ? esc(idea.summary)
          : idea?.type === "chords"
            ? "用新和弦替换四小节的和声与贝斯"
            : idea?.type === "melody"
              ? "用两遍八拍旋律替换旋律轨及其音色"
              : "把这一小节鼓点铺到四个小节";
  s.html(`${
    idea
      ? `<div data-id="incoming" class="pane">
 <strong>来自「${esc(idea.name)}」</strong>${idea.type === "board" ? `<p>以灵感板创建 ${idea.project.bpm} BPM 的四小节工程，替换当前草稿（可撤销）。已有副本保留。${esc(idea.summary)}</p>` : soundInput ? incomingTracks(idea) : `<p>${changes}，速度改为 ${idea.project?.bpm ?? idea.bpm} BPM。可以撤销。</p>`}
 ${toolbar(soundInput ? btn("previewTracks", "试听新增轨") : "", btn("apply", source >= 0 ? "用挑战副本继续" : "应用到当前工程", "primary"), btn("cancel", source >= 0 ? "打开普通草稿" : "暂不应用"))}</div>`
      : ""
  }
 ${
   task < 0
     ? ""
     : `<div class="pane practice taskBrief">
 <div class="sectionHeading"><strong>${challenges[task].group} · 挑战工作台</strong><a class="studyLink" href="${pathFor("17-" + task)}${returnQuery}">返回拆听与复盘</a></div>
 <div class="taskLine"><div data-id="taskResult" aria-live="polite"></div>${btn("instructions", "查看条件")}</div>
 <p>${hints[task]}</p>
 ${variation ? btn("pairSong", "编排主题与变奏", "primary") : ""}
 ${note("挑战草稿单独保存，不会改动普通工作台。载入示例可以恢复起始工程，支持撤销。")}
 </div>`
 }
 ${part ? `<div class="pane">${toolbar("<strong>正在编辑 · " + esc(part.name) + "</strong>", back)}${note("修改自动写回这一段，速度跟随整曲。此处试听完整四小节，回到编排听声部进出与淡入淡出。")}</div>` : ""}
 <div class="pane editor">
 <div class="editDock">
 <div class="editActions">${btn("undo", "撤销")}${btn("redo", "重做")}${btn("settings", "设置")}${btn("expand", "全屏")}</div>
 <div class="editBars">${seq(4, (i) => toggle("bar" + i, "<span>第 </span>" + (i + 1) + "<span> 小节</span>", i === 0)).join("")}
 ${three ? toggle("keyboard", "完整键盘") : ""}</div>
 </div>
 <div id="editSettings" ${compact ? "hidden" : ""}>
 ${transportUI(project.bpm)}
 ${toolbar(
   select("voice", "旋律音色", voiceNames, project.voice),
   select(
     "style",
     "伴奏",
     styles.map((st) => st.name),
     project.style,
   ),
   range("gate", "音长", 20, 110, project.gate, 1, "%"),
 )}
 <div data-id="elementInfo" hidden></div>
 ${selectChords(project.chords)}
 ${toolbar(check("follow", "跟随播放", false), check("allNotes", "显示半音", false))}
 </div>
 <div class="beatPages">${toggle("firstHalf", "第 1–2 拍", true)}${toggle("secondHalf", "第 3–4 拍")}</div>
 <div class="scrollBox rollBox" tabindex="0" aria-label="可横向滚动的乐谱网格"><div class="roll"></div></div>
 ${toolbar(...["旋律", "和声", "贝斯", "节奏"].map((v, i) => toggle("enabled" + i, v, true)))}
 ${toolbar(btn("copyBar", "复制到下一小节"), btn("clearBar", "清空本小节"))}
 ${note("每四格为一拍。每列可写一个旋律音，重复点击删除。音符持续到下一音，最长六格。可用方向键移动，空格切换。底部三行可同时敲击。")}
 </div>
 ${part ? "" : toolbar(btn("toSong", "加入作品编排"), `<a class="studyLink" href="${pathFor("11-7")}">打开整曲</a>`)}
 ${tracksSection()}
 <h3>作品草稿</h3>
 <div class="tools"><input type="text" maxlength="48" aria-label="作品名称" data-id="title" placeholder="给作品起个名字">${btn("save", "保存副本", "primary")}${btn("empty", "新建空白")}${btn("demo", "载入示例")}</div>
 <div data-id="projects"></div>
 ${toolbar(btn("project", "导出工程 JSON"), '<label class="fileButton">导入工程<input type="file" data-id="import" accept=".json,application/json"></label>', btn("wav", "导出 WAV"), btn("midi", "导出 MIDI"), btn("attribution", "采样署名 TXT"))}
 ${note("当前工程在本机自动保存。工程文件包含四小节音符、鼓点、配器、速度和轨道开关，声音轨仅保存素材版本与参数，不内嵌音频。")}`);
  const pane = s.$(".editor"),
    box = s.$(".rollBox");
  const settings = s.$("#editSettings");
  if (resume && previous.width === innerWidth)
    settings.hidden = previous.settings === false;
  for (let i = 0; i < 4; i++)
    s.el("bar" + i).ariaLabel = "第 " + (i + 1) + " 小节";
  s.$(".editActions").prepend(s.el("listen"), s.el("rewind"));
  s.el("rewind").textContent = "起点";
  s.el("rewind").ariaLabel = "回到开头";
  s.el("settings").setAttribute("aria-controls", settings.id);
  s.el("settings").ariaExpanded = String(!settings.hidden);
  s.click("settings", (_, b) => {
    settings.hidden = !settings.hidden;
    b.ariaExpanded = String(!settings.hidden);
    pane.scrollTop = 0;
    if (
      !pane.classList.contains("isFull") &&
      pane.getBoundingClientRect().top < 0
    )
      pane.scrollIntoView();
  });
  function fullscreen(on) {
    pane.classList.toggle("isFull", on);
    s.el("expand").textContent = on ? "退出" : "全屏";
    s.el("expand").ariaPressed = String(on);
    pane.scrollTop = 0;
    s.el("expand").focus({ preventScroll: true });
  }
  s.click("expand", () => fullscreen(!pane.classList.contains("isFull")));
  s.on(pane, "keydown", (e) => {
    if (!pane.classList.contains("isFull")) return;
    if (e.key === "ArrowLeft" || e.key === "ArrowRight") e.stopPropagation();
    if (e.key !== "Tab") return;
    const controls = [
      ...pane.querySelectorAll("button,input,select,[tabindex]"),
    ].filter(
      (el) => el.tabIndex >= 0 && !el.disabled && el.getClientRects().length,
    );
    const first = controls[0],
      last = controls.at(-1);
    if (e.shiftKey ? e.target === first : e.target === last) {
      e.preventDefault();
      (e.shiftKey ? last : first).focus();
    }
  });
  s.on(document, "keydown", (e) => {
    if (e.key === "Escape" && pane.classList.contains("isFull"))
      fullscreen(false);
  });
  if (task >= 0) {
    function brief(short) {
      s.$(".taskBrief").classList.toggle("brief", short);
      s.el("instructions").ariaExpanded = String(!short);
      s.el("instructions").textContent = short ? "查看条件" : "收起条件";
    }
    brief(compact);
    s.click("instructions", () =>
      brief(!s.$(".taskBrief").classList.contains("brief")),
    );
  }
  if (!part && savedDraft && typeof previous.title === "string")
    s.el("title").value = previous.title;
  let limited = three && !(resume && previous.keyboard);
  function updateKeyboard() {
    if (three) {
      s.el("keyboard").ariaPressed = String(!limited);
      s.el("keyboard").textContent = limited ? "完整键盘" : "三音键盘";
    }
  }
  if (three)
    s.click("keyboard", () => {
      limited = !limited;
      if (limited) s.el("allNotes").checked = false;
      updateKeyboard();
      grid();
      box.scrollTop = 0;
    });
  const half = () => Math.max(0, box.scrollWidth - box.clientWidth);
  function turn(second) {
    box.scrollLeft = second ? half() : 0;
  }
  s.click("firstHalf", () => turn(false));
  s.click("secondHalf", () => turn(true));
  s.on(box, "scroll", () => {
    const second = box.scrollLeft > half() / 2;
    s.el("firstHalf").ariaPressed = String(!second);
    s.el("secondHalf").ariaPressed = String(second);
  });
  function storeView() {
    if (!savedDraft || part) return;
    write(viewKey, {
      bar,
      scroll: pane.classList.contains("isFull") ? null : scrollY,
      width: innerWidth,
      settings: !settings.hidden,
      title: s.val("title").trim(),
      keyboard: !limited,
      top: box.scrollTop,
      left: box.scrollLeft,
      follow: s.el("follow").checked,
      loop: s.el("loop").checked,
      allNotes: s.el("allNotes").checked,
    });
  }
  s.dispose(storeView);
  s.on(window, "pagehide", storeView);
  if (part) s.el("tempo").disabled = true;
  else
    s.click("toSong", () =>
      carry(
        "11-7",
        {
          type: "part",
          name: s.val("title").trim() || challenges[task]?.name || "工作台片段",
          project,
        },
        query.get("day") === "30" ? returnQuery : "",
      ),
    );
  if (variation)
    s.click("pairSong", () =>
      carry("11-7", {
        type: "variation",
        theme: sketch(task),
        project,
      }),
    );
  function restoreChannels() {
    project.enabled ??= [true, true, true, true];
    mix.length = 4;
    mix.forEach((t, i) => {
      t.mute = !project.enabled[i];
      s.el("enabled" + i).setAttribute("aria-pressed", !t.mute);
    });
    for (const { volume, pan, mute } of project.clips ?? [])
      mix.push({ volume, pan, mute, solo: false });
  }
  restoreChannels();
  snapshot = JSON.stringify(project);
  s.on("elementInfo", "click", (e) => {
    if (!e.target.closest("button")) return;
    const p = structuredClone(project);
    delete p.elements;
    restore(p);
  });
  function assess() {
    if (variation)
      s.el("pairSong").disabled = !evaluate(task, project, unavailable).every(
        (row) => row[1],
      );
    if (task >= 0)
      s.el("taskResult").innerHTML = report(task, project, unavailable);
  }
  function persist() {
    assess();
    const info = s.el("elementInfo");
    const options = project.elements;
    info.hidden = !options || !Object.keys(options).length;
    if (!info.hidden)
      info.innerHTML = `<p>已带入 · ${Object.values(options)
        .map((x) => elementById.get(x)?.name)
        .filter(Boolean)
        .join(
          "、",
        )}　全曲移调 ${options.shift || 0} 半音${options.tone != null ? " · 和声音色 " + inGroup(2)[options.tone].name : ""}</p>${btn("clearElements", "取消附加演奏设置")}${note("网格显示移调和编曲处理前的音符。取消设置会保留已经写入的旋律、鼓点和和弦。")}`;
    const data = JSON.stringify(project);
    if (data !== snapshot) {
      if (snapshot) {
        undo.push({ data: snapshot, title: s.val("title") });
        if (undo.length > 100) undo.shift();
        redo = [];
      }
      snapshot = data;
      persistDraft(project);
    }
    s.el("undo").disabled = !undo.length;
    s.el("redo").disabled = !redo.length;
  }
  function paint(at, channels, playing) {
    const pos = playing ? Math.floor(at * 4) : -1;
    if (pos === lastColumn) return;
    lastColumn = pos;
    if (playing && s.el("follow").checked && bar !== Math.floor(pos / 16))
      showBar(Math.floor(pos / 16));
    if (playing && s.el("follow").checked && pos % 8 === 0) turn(pos % 16 >= 8);
    s.all("[data-col]").forEach((c) =>
      c.classList.toggle(
        "stepNow",
        playing && bar * 16 + +c.dataset.col === pos,
      ),
    );
    for (let i = 0; i < 4; i++)
      s.el("chord" + i)
        .closest("label")
        .classList.toggle("chordNow", playing && i === Math.floor(at / 4));
  }
  const control = transport(s, {
    getScore: () => projectScore(project),
    ready: (_, parts) => {
      showTrackErrors(s, parts);
      unavailable = parts.flatMap((p, k) => (p.unavailable ? [k] : []));
      assess();
    },
    getMix: () => mix,
    paint,
    name: "music-lab-sketch",
  });
  const drawTracks = bindTracks(s, {
    getProject: () => project,
    append: (idea) => restore(applyIdea(project, idea)),
    restore,
    control,
    mix,
    persist,
  });
  drawTracks();
  function grid() {
    notes = s.el("allNotes").checked
      ? seq(32, (i) => 79 - i)
      : [
          ...new Set([
            ...(limited ? [64, 62, 60] : rows),
            ...project.notes[bar].filter((n) => n != null),
          ]),
        ].sort((a, b) => b - a);
    const labels = [...notes.map((n) => pitch(n)), "底鼓", "军鼓", "踩镲"];
    const cell = (r, k) =>
      `<button class="step" data-r="${r}" data-col="${k}" tabindex="${r === 0 && k === 0 ? 0 : -1}" aria-label="${labels[r]} 第 ${k + 1} 格"></button>`;
    s.$(".roll").innerHTML =
      "<span></span>" +
      seq(
        16,
        (k) => `<span data-col="${k}">${k % 4 === 0 ? k / 4 + 1 : "·"}</span>`,
      ).join("") +
      labels
        .map(
          (name, r) => `<b>${name}</b>${seq(16, (k) => cell(r, k)).join("")}`,
        )
        .join("");
    paintCells();
  }
  function paintCells() {
    s.all(".step").forEach((b) => {
      const row = +b.dataset.r,
        col = +b.dataset.col;
      const drum = row >= notes.length;
      const selected = drum
        ? project.drums[bar][row - notes.length][col]
        : project.notes[bar][col] === notes[row];
      b.classList.toggle("drum", drum);
      b.setAttribute("aria-pressed", selected);
    });
  }
  function showBar(i) {
    bar = i;
    lastColumn = -1;
    seq(4).forEach((j) =>
      s.el("bar" + j).setAttribute("aria-pressed", j === i),
    );
    grid();
  }
  function restore(p, history = false) {
    control.halt();
    s.pause();
    s.tell("");
    if (part) p.bpm = part.bpm;
    project = p;
    drawTracks();
    restoreChannels();
    for (const [key, value] of Object.entries({
      tempo: p.bpm,
      gate: p.gate,
      voice: p.voice,
      style: p.style,
    })) {
      s.el(key).value = value;
      if (s.el(key).type === "range") paintRange(s.el(key));
    }
    p.chords.forEach((c, i) => (s.el("chord" + i).value = c));
    if (history) {
      snapshot = JSON.stringify(p);
      persistDraft(p);
    }
    showBar(bar);
    persist();
    control.seekTo(bar / 4);
    control.rebuild();
  }
  s.on(s.$(".roll"), "keydown", (e) => {
    const el = e.target.closest(".step");
    if (!el) return;
    let row = +el.dataset.r,
      col = +el.dataset.col;
    if (e.key === "ArrowLeft") col--;
    else if (e.key === "ArrowRight") col++;
    else if (e.key === "ArrowUp") row--;
    else if (e.key === "ArrowDown") row++;
    else return;
    e.preventDefault();
    const next = s.$(`[data-r="${row}"][data-col="${col}"]`);
    if (next) {
      el.tabIndex = -1;
      next.tabIndex = 0;
      next.focus();
    }
  });
  s.on(s.$(".roll"), "click", (e) => {
    const b = e.target.closest(".step");
    if (!b) return;
    const r = +b.dataset.r,
      k = +b.dataset.col;
    s.$('.step[tabindex="0"]').tabIndex = -1;
    b.tabIndex = 0;
    let event;
    if (r < notes.length) {
      const value = notes[r];
      project.notes[bar][k] = project.notes[bar][k] === value ? null : value;
      if (project.notes[bar][k] != null)
        event = {
          n: value + (project.elements?.shift || 0),
          id: project.voice,
        };
    } else {
      const row = project.drums[bar][r - notes.length];
      row[k] = !row[k];
      if (row[k]) event = { n: null, id: [24, 23, 25][r - notes.length] };
    }
    paintCells();
    persist();
    control.rebuild(100);
    if (event && s.el("listen").ariaPressed !== "true")
      return phrase(s, [{ ...event, at: 0, len: 0.7 }]);
  });
  seq(4).forEach((i) => {
    s.click("bar" + i, () => {
      showBar(i);
      control.seekTo(i / 4);
    });
    s.on("chord" + i, "change", () => {
      project.chords[i] = s.val("chord" + i);
      persist();
      control.rebuild();
    });
    s.click("enabled" + i, () => {
      project.enabled[i] = !project.enabled[i];
      restoreChannels();
      control.mix();
      persist();
    });
  });
  s.on("allNotes", "change", () => {
    limited = false;
    updateKeyboard();
    grid();
  });
  s.on("tempo", "input", () => {
    project.bpm = s.num("tempo");
  });
  s.on("tempo", "change", persist);
  for (const key of ["voice", "style", "gate"])
    s.on(key, "change", () => {
      project[key] = s.num(key);
      persist();
      control.rebuild();
    });
  s.click("copyBar", () => {
    const next = (bar + 1) % 4;
    project.notes[next] = [...project.notes[bar]];
    project.drums[next] = project.drums[bar].map((r) => [...r]);
    project.chords[next] = project.chords[bar];
    s.el("chord" + next).value = project.chords[next];
    persist();
    showBar(next);
    control.rebuild();
  });
  s.click("clearBar", () => {
    project.notes[bar].fill(null);
    project.drums[bar].forEach((row) => row.fill(false));
    paintCells();
    persist();
    control.rebuild();
  });
  function travel(from, to) {
    if (!from.length) return;
    to.push({ data: snapshot, title: s.val("title") });
    const previous = from.pop();
    s.el("title").value = previous.title;
    restore(JSON.parse(previous.data), true);
  }
  s.click("undo", () => travel(undo, redo));
  s.click("redo", () => travel(redo, undo));
  function shelf() {
    s.el("projects").innerHTML = stored
      .map(
        (p, i) =>
          `<div class="memo"><button data-load="${i}">打开</button><span>${esc(p.title)} · ${p.data.bpm} BPM</span><button data-delete="${i}">删除</button></div>`,
      )
      .join("");
  }
  s.on("projects", "click", (e) => {
    const { load, delete: index } = e.target.dataset;
    if (load != null) {
      bar = 0;
      restore(structuredClone(stored[load].data));
      s.el("title").value = stored[load].title;
    }
    if (index != null) {
      if (e.target.textContent === "确认删除") {
        stored.splice(+index, 1);
        write("studioProjects", stored);
        shelf();
      } else {
        e.target.textContent = "确认删除";
        setTimeout(() => {
          e.target.textContent = "删除";
        }, 3000);
      }
    }
  });
  s.click("save", () => {
    stored.unshift({
      title: s.val("title").trim() || "未命名作品 " + (stored.length + 1),
      data: structuredClone(project),
    });
    write("studioProjects", stored);
    if (!part) persistDraft(project);
    shelf();
  });
  s.click("empty", () => {
    const p = defaults();
    p.notes.forEach((n) => n.fill(null));
    p.drums.flat().forEach((n) => n.fill(false));
    p.enabled = [true, false, false, true];
    bar = 0;
    restore(p);
    s.el("title").value = "";
  });
  s.click("demo", () => {
    bar = 0;
    restore(task < 0 ? defaults() : sketch(task));
    s.el("title").value = "";
  });
  s.click("project", () =>
    saveFile(
      "music-lab-sketch.json",
      JSON.stringify(project, null, 2),
      "application/json",
    ),
  );
  s.on("import", "change", async (e, b) => {
    const file = b.files[0];
    if (!file) return;
    b.value = "";
    if (file.size > 100000)
      throw new Error("请选择 Music Lab 导出的四小节工程。");
    let data;
    try {
      data = JSON.parse(await file.text());
    } catch {
      throw new Error("无法读取这个工程文件。");
    }
    if (!checkProject(data))
      throw new Error("工程数据不完整，当前草稿已保留。");
    if (s.signal.aborted) return;
    s.tell("");
    bar = 0;
    restore(data);
  });
  if (idea) {
    if (soundInput)
      s.click("previewTracks", () => previewTracks(s, idea, project.bpm));
    s.click("apply", () => {
      if (idea.type === "project") {
        if (
          savedDraft &&
          JSON.stringify(project) !== JSON.stringify(idea.project)
        ) {
          const backup = {
            title: (
              "带入前 · " + (s.val("title").trim() || "四小节草稿")
            ).slice(0, 48),
            data: structuredClone(project),
          };
          const copies = [backup, ...stored];
          if (!write("studioProjects", copies))
            throw new Error("无法备份草稿，请先导出工程并清理空间。");
          stored = copies;
          shelf();
        }
      }
      bar = 0;
      restore(
        idea.type === "project"
          ? structuredClone(idea.project)
          : applyIdea(project, idea),
      );
      if (idea.type === "project") {
        s.el("title").value = String(idea.name).slice(0, 48);
        if (!savedDraft) persistDraft(project);
        else storeView();
      }
      dismissProject();
      s.el("incoming").remove();
      s.el("listen").focus();
    });
    s.click("cancel", () => {
      if (s.el("previewTracks")?.ariaPressed === "true") s.pause();
      dismissProject();
      s.el("incoming").remove();
      s.el("listen").focus();
    });
  }
  shelf();
  persist();
  if (resume) {
    for (const key of ["follow", "loop", "allNotes"])
      if (typeof previous[key] === "boolean") s.el(key).checked = previous[key];
    if (Number.isInteger(previous.bar) && previous.bar >= 0 && previous.bar < 4)
      bar = previous.bar;
  }
  updateKeyboard();
  showBar(bar);
  if (resume) {
    control.seekTo(bar / 4);
    requestAnimationFrame(() => {
      if (s.signal.aborted) return;
      box.scrollTo(previous.left || 0, previous.top || 0);
      if (history.state?.musicBrowse) return;
      if (previous.width === innerWidth && Number.isFinite(previous.scroll))
        scrollTo(0, previous.scroll);
      else if (compact) pane.scrollIntoView();
    });
  }
}
const patterns = [
  ["上行与回落", [60, 62, 64, 65, 67, 69, 67, 64]],
  ["级进", [60, 62, 64, 65, 67, 65, 64, 62]],
  ["跳进", [60, 67, 64, 72, 69, 62, 67, 60]],
  ["重复与变化", [60, 64, 67, 62, 60, 64, 69, 67]],
  ["问答", [64, 67, 69, 71, 69, 67, 62, 60]],
];
function contour(s) {
  let notes = [...patterns[0][1]],
    chosen = 0;
  s.html(`<div class="pane">
 ${toolbar(
   select(
     "pattern",
     "轮廓",
     patterns.map((p) => p[0]),
   ),
   select("voice", "音色", voiceNames),
   range("bpm", "BPM", 60, 180, 105),
 )}
 ${toolbar(btn("echoPhrase", "后半句重复"), btn("answerPhrase", "后半句反向"), btn("raisePhrase", "后半句移高五度"))}
 <div class="contour" data-id="line"></div><div data-id="steps" class="melodySteps"></div>
 ${toolbar(btn("down", "降低半音"), btn("up", "升高半音"), player(), btn("reset", "恢复旋律"), btn("send", "带到工作台"))}
 <p class="readout" data-id="read"></p>${note("每个点代表一拍。选中一个音改变高度，比较高潮出现的位置与句尾的方向。")}</div>`);
  function draw() {
    const x = (i) => 40 + i * 80,
      y = (n) => 188 - (n - 48) * 5;
    s.el("line").innerHTML =
      `<svg viewBox="0 0 640 210" role="img" aria-label="旋律走向">${seq(5, (i) => `<path d="M0 ${i * 38 + 28}h640" stroke="#d3dcd7"/>`).join("")}<path d="${notes.map((n, i) => (i ? "L" : "M") + x(i) + " " + y(n)).join("")}" stroke="#659681" fill="none" stroke-width="3"/>${notes.map((n, i) => `<circle data-point="${i}" r="${i === chosen ? 11 : 7}" cx="${x(i)}" cy="${y(n)}" fill="${i === chosen ? "#183f35" : "#669d88"}"/>`).join("")}</svg>`;
    s.el("steps").innerHTML = notes
      .map(
        (n, i) =>
          `<button aria-pressed="${i === chosen}" data-note="${i}">${pitch(n)}</button>`,
      )
      .join("");
    s.el("read").textContent =
      "最高音 " +
      pitch(Math.max(...notes)) +
      " · 起止相差 " +
      Math.abs(notes.at(-1) - notes[0]) +
      " 个半音";
    s.el("down").disabled = notes[chosen] === 48;
    s.el("up").disabled = notes[chosen] === 79;
  }
  function adjust(n) {
    notes[chosen] = clamp(notes[chosen] + n, 48, 79);
    draw();
    return phrase(s, sequence([notes[chosen]], 1, 1.4, s.num("voice")));
  }
  function init() {
    s.pause();
    notes = [...patterns[s.num("pattern")][1]];
    chosen = 0;
    draw();
  }
  s.on("steps", "click", (e) => {
    if (e.target.dataset.note != null) {
      chosen = +e.target.dataset.note;
      const result = adjust(0);
      s.$('[data-note="' + chosen + '"]').focus({ preventScroll: true });
      return result;
    }
  });
  s.on("line", "click", (e) => {
    if (e.target.dataset.point != null) {
      chosen = +e.target.dataset.point;
      return adjust(0);
    }
  });
  for (const key of ["echoPhrase", "answerPhrase", "raisePhrase"]) {
    s.click(key, () => {
      const motif = notes.slice(0, 4);
      const answer = motif.map((n) =>
        key === "echoPhrase"
          ? n
          : key === "answerPhrase"
            ? 2 * motif[0] - n
            : n + 7,
      );
      if (answer.some((n) => n < 48 || n > 79))
        throw new Error("变化后的音超出键盘范围，请先调整前四个音的高度。");
      s.pause();
      notes = [...motif, ...answer];
      chosen = 4;
      draw();
      s.el("listen").click();
    });
  }
  s.click("up", () => adjust(1));
  s.click("down", () => adjust(-1));
  s.click("reset", init);
  s.click("send", () =>
    carry("11-1", {
      type: "melody",
      notes,
      bpm: s.num("bpm"),
      voice: s.num("voice"),
      name: "旋律的形状",
    }),
  );
  s.on("pattern", "change", init);
  s.click("listen", () =>
    s.el("listen").ariaPressed === "true"
      ? s.pause()
      : phrase(s, sequence(notes, 1, 0.92, s.num("voice")), {
          key: "listen",
          bpm: s.num("bpm"),
          onBeat: (t) => {
            if (Math.floor(t) !== chosen) {
              chosen = Math.floor(t);
              draw();
            }
          },
        }),
  );
  draw();
}
function progression(s) {
  let changes = [...plain],
    smooth = false;
  function voicings() {
    const source = changes.map((ch) => harmony[ch]);
    return smooth ? connected(source) : source;
  }
  const mix = makeMix(3);
  s.html(`<div class="pane">
 ${toolbar(
   ...[
     ["流行", plain],
     ["七和弦", rich],
     ["下属到属", ["C", "F", "G7", "C"]],
     ["小调终止", ["Am", "Dm", "E7", "Am"]],
   ].map(([name], i) => btn("set" + i, name)),
 )}
 ${selectChords(changes)}
 <div class="voicings"></div>
 ${toolbar(toggle("baseChords", "A · 原位排列", true), toggle("closeChords", "B · 就近连接"), btn("openEnd", "悬念结尾"), btn("resolveEnd", "落回主音"))}
 <p class="explain" data-id="motion"></p>
 ${transportUI(100)}${toolbar(check("melody", "加入固定旋律", true), check("bass", "低音", true), btn("solo", "单独听和声"), btn("send", "带到工作台"))}
 ${note("四个和弦各占一小节。换掉其中一个和弦，比较固定旋律中出现的张力与解决。")}</div>
 ${exportUI()}`);
  function draw() {
    const current = voicings(),
      normal = changes.map((ch) => harmony[ch]);
    s.el("baseChords").ariaPressed = String(!smooth);
    s.el("closeChords").ariaPressed = String(smooth);
    s.el("motion").textContent =
      "四条和声线累计移动 " +
      distance(current) +
      " 个半音，原位排列为 " +
      distance(normal) +
      " 个半音。对比两版时低音不变。点击音名可以单听，带到工作台时只传递和弦名称与速度。";
    s.$(".voicings").innerHTML = changes
      .map(
        (ch, i) =>
          `<button data-chord="${i}">${current[i].map((n) => pitch(n + 12)).join(" ")}</button>`,
      )
      .join("");
  }
  const control = transport(s, {
    getScore: () => arrangement({ changes, voicings: voicings() }).slice(0, 3),
    getMix: () => mix,
    paint: (at) => {
      s.all(".voicings button").forEach((b, i) =>
        b.classList.toggle("chordNow", i === Math.floor(at / 4)),
      );
    },
    name: "progression",
  });
  for (const key of ["baseChords", "closeChords", "openEnd", "resolveEnd"]) {
    s.click(key, () => {
      if (key.endsWith("Chords")) smooth = key === "closeChords";
      else {
        changes[3] = key === "openEnd" ? "G7" : "C";
        s.el("chord3").value = changes[3];
      }
      s.interrupt();
      control.halt();
      control.seekTo(key.endsWith("Chords") ? 0 : 0.5);
      draw();
      control.rebuild();
      s.el("listen").click();
    });
  }
  [plain, rich, ["C", "F", "G7", "C"], ["Am", "Dm", "E7", "Am"]].forEach(
    (value, i) =>
      s.click("set" + i, () => {
        changes = [...value];
        changes.forEach((c, j) => (s.el("chord" + j).value = c));
        draw();
        control.rebuild();
      }),
  );
  seq(4).forEach((i) =>
    s.on("chord" + i, "change", () => {
      changes[i] = s.val("chord" + i);
      draw();
      control.rebuild();
    }),
  );
  s.on(s.$(".voicings"), "click", (e) => {
    if (e.target.dataset.chord == null) return;
    const notes = voicings()[+e.target.dataset.chord];
    return phrase(
      s,
      sequence(
        notes.map((n) => n + 12),
        0,
        2.6,
      ).map((ev) => ({ ...ev, gain: 0.36 })),
    );
  });
  s.on("melody", "change", () => {
    mix[0].mute = !s.el("melody").checked;
    control.mix();
  });
  s.on("bass", "change", () => {
    mix[2].mute = !s.el("bass").checked;
    control.mix();
  });
  s.click("send", () =>
    carry("11-1", {
      type: "chords",
      chords: changes,
      bpm: s.num("tempo"),
      name: "和弦进行编辑器",
    }),
  );
  s.click("solo", (e, b) => {
    mix[1].solo = !mix[1].solo;
    b.setAttribute("aria-pressed", mix[1].solo);
    control.mix();
  });
  draw();
}
const variants = [
  ["速度", "由 104 放慢到 72 BPM，比较乐句间的呼吸。"],
  ["调式", "把第三、六、七级各降低一个半音，转为同主音自然小调。"],
  ["配器", "用中提琴替代钢琴演奏主旋律，伴奏不变。"],
  ["音区", "旋律整体升高八度，保留原有间隔。"],
  ["断奏", "把主旋律每个音缩短，保留起音位置。"],
  ["和声", "用七和弦替代原来的三和弦。"],
  ["空间", "加入长混响，比较声音的远近感。"],
  ["层次", "只留下主旋律，再把其余轨道加回来。"],
];
function feel(s) {
  let variant = false;
  const mix = makeMix();
  s.html(`<div class="pane">${toolbar(
    select(
      "variable",
      "改变条件",
      variants.map(([title]) => title),
    ),
    toggle("a", "A · 原版", true),
    toggle("b", "B · 变化"),
  )}
 <p data-id="idea"></p>
 <div class="emotionRoll"></div>
 ${transportUI(104)}
 <label for="thought">写下听感</label><textarea data-id="thought" id="thought" placeholder="哪一版更适合夜景？令你作出判断的是哪一处声音？"></textarea>
 ${note("每个条件单独保存一份本地笔记。")}</div>`);
  s.el("tempo").closest("label").hidden = true;
  const variable = () => (variant ? s.num("variable") : -1);
  function getScore() {
    const i = variable();
    const parts = arrangement({
      changes: i === 5 ? rich : plain,
      minor: i === 1,
      lead: i === 2 ? 6 : 0,
      octave: i === 3 ? 1 : 0,
      articulation: i === 4 ? 0.3 : 1,
    });
    s.$(".emotionRoll").innerHTML =
      parts[0].events
        .map(
          (e) =>
            `<i style="left:${(100 * e.at) / 16}%;bottom:${(e.n - 57) * 3}%;width:${(e.len / 16) * 100}%"></i>`,
        )
        .join("") + "<b></b>";
    return parts;
  }
  function fx(ctx, bus) {
    if (variable() !== 6) return bus;
    const input = ctx.createGain(),
      convolver = ctx.createConvolver(),
      wet = ctx.createGain();
    convolver.buffer = roomIR(ctx, 3.6);
    wet.gain.value = 0.78;
    input.connect(bus);
    input.connect(convolver).connect(wet).connect(bus);
    return input;
  }
  const key = () => "mood-note-" + s.num("variable");
  const control = transport(s, {
    getScore,
    getMix: () => mix,
    paint: (at) => cursor(s, at),
    fx,
  });
  function choose(b) {
    variant = b;
    s.el("a").ariaPressed = String(!b);
    s.el("b").ariaPressed = String(b);
    mix[0].solo = variable() === 7;
    s.el("tempo").value = variable() === 0 ? 72 : 104;
    s.el("idea").textContent = variants[s.num("variable")][1];
    s.el("thought").value = read(key(), "");
    control.rebuild();
  }
  s.click("a", () => choose(false));
  s.click("b", () => choose(true));
  s.on("variable", "change", () => choose(false));
  s.on("thought", "input", () => write(key(), s.val("thought")));
  choose(false);
}
export const views = { sequencer: editor, progression, feel, contour };
