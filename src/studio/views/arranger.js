import {
  btn,
  esc,
  player,
  check,
  note,
  toolbar,
  select,
  options,
  range,
  time,
  paintRange,
  read,
  write,
  saveFile,
} from "../ui.js";
import { exportUI } from "../transport.js";
import { checkProject, defaults } from "../project.js";
import { receiveProject, dismissProject } from "../transfer.js";
import { soundPicker, bindPicker } from "../../sounds/handoff.js";
import { issueFor } from "../../sounds/clips.js";
import {
  layout,
  section,
  duplicate,
  resize,
  newSong,
  example,
  importWork,
  barCount,
} from "../../song/model.js";
import {
  currentSong,
  saveSong,
  checkpoint,
  versions,
} from "../../song/storage.js";
import { songPlayer } from "../../song/player.js";
import { timeline, editorPanel } from "../../song/panels.js";
import "../../song/song.css";

function arranger(s) {
  let song = currentSong();
  let selected = Math.max(
    0,
    song.sections.findIndex((b) => b.id === read("songSelection", "")),
  );
  const transfer = receiveProject("11-7", checkProject);
  const draft = read("studioDraft", {});
  const bring =
    new URLSearchParams(location.search).get("bring") === "workbench";
  function dismiss() {
    dismissProject();
    s.el("incoming")?.remove();
  }
  const form = transfer?.type === "form" ? transfer.song : null;
  const pair = transfer?.type === "variation" ? transfer : null;
  const incoming =
    transfer?.type === "part"
      ? transfer
      : bring
        ? {
            name: read("musicView:studioDraft", {}).title || "四小节片段",
            project: checkProject(draft) ? draft : defaults(),
          }
        : null;
  const projects = read("studioProjects", []).filter(
    (p) => typeof p?.title === "string" && checkProject(p.data),
  );
  if (checkProject(draft))
    projects.unshift({ data: draft, title: "工作台当前草稿" });
  projects.push({ data: defaults(), title: "四小节示例" });
  const undo = [],
    redo = [];
  s.html(`<div class="song">
  ${
    incoming
      ? `<div class="pane" data-id="incoming"><strong>来自工作台 · ${esc(incoming.name)} · ${incoming.project.bpm} BPM</strong>
  ${note("插入独立副本，速度跟随整曲。也可以按片段原速新建作品。")}
  ${toolbar(btn("append", "插到选中段后", "primary"), btn("fromIncoming", "用它新建作品"), btn("cancel", "取消"))}</div>`
      : ""
  }
  ${form ? `<div class="pane" data-id="incoming"><strong>来自曲式练习 · ${form.sections.length} 段 · ${form.bpm} BPM</strong><p>${form.sections.map((p) => esc(p.name)).join(" · ")}</p>${toolbar(btn("makeForm", "按此结构新建", "primary"), btn("cancel", "取消"))}</div>` : ""}
  ${pair ? `<div class="pane" data-id="incoming"><strong>主题与变奏 · 8 小节</strong>${note("前四小节使用起始主题，后四小节使用你的改写。两段以变奏的速度演奏，确认后新建作品。")}${toolbar(btn("makePair", "新建两段作品", "primary"), btn("cancel", "取消"))}</div>` : ""}
  <div class="pane">
    ${toolbar('<input type="text" data-id="songTitle" aria-label="作品名" maxlength="48">', '<strong data-id="length"></strong>', btn("undo", "撤销"), btn("redo", "重做"))}
    ${toolbar(player("播放整曲"), btn("rewind", "回到开头"), check("loop", "循环选中段"), range("tempo", "BPM", 45, 190, song.bpm))}
    <div class="seekLine"><input data-id="seek" type="range" aria-label="播放位置" step="0.001" min="0" max="100" value="0"><span class="readout" data-id="where"></span></div>
    <div class="scrollBox" data-id="timeline" tabindex="0" aria-label="段落时间线，点击选择并定位"></div>
    ${note("点击段落定位。色块标出每小节的起音，竖线是播放位置。")}
    <div data-id="rendering" role="status"></div>
    <div data-id="warnings" class="warning" role="status"></div>
  </div>
  <div class="pane">
    <div data-id="detail"></div>
    ${soundPicker()}
  </div>
  <h3>添加片段</h3>
  ${toolbar(
    select(
      "source",
      "来源",
      projects.map((p) => p.title),
    ),
    select(
      "role",
      "段落",
      ["前奏", "主歌", "预副歌", "副歌", "间奏", "桥段", "尾奏"],
      1,
    ),
    btn("insert", "插到选中段后"),
    btn("fromProject", "用它新建作品"),
  )}
  ${note("工作台草稿和已保存的四小节副本都可以加入。复制并变奏会改写旋律尾音和部分鼓点，之后仍可单独编辑。")}
  <h3>版本与工程</h3>
  ${toolbar('<input type="text" aria-label="版本名" data-id="versionName" placeholder="版本名，如 鼓组晚两小节" maxlength="48">', btn("checkpoint", "保存版本"), select("version", "本机版本", []), btn("restore", "恢复版本"))}
  ${toolbar(btn("songFile", "导出工程 JSON"), '<label class="fileButton">导入工程<input type="file" data-id="importSong" accept=".json,application/json"></label>', btn("blank", "新建空白"), btn("example", "载入示例"))}
  <div data-id="confirm" class="pane" hidden></div>
  <div data-id="saved" role="status"></div>
  ${note("整曲自动保存在当前浏览器，保留最近 10 个版本。可导入旧版四小节或整曲 JSON。工程仅记录采样引用，个人录音请单独保留。")}
  <h3>导出整曲</h3>${exportUI()}
  ${note("WAV 包含采样与署名。MIDI 只含四个乐器声部，以力度近似淡入淡出。循环试听不改变导出范围。")}
  </div>`);
  function warnings(missing) {
    s.el("warnings").innerHTML = missing.length
      ? `<p>以下声音已跳过。可定位后替换或关闭，也可重新播放以重试。</p>${toolbar(...missing.map(({ index, i, reason }) => `<button data-fix="${index}">第 ${index + 1} 段 · 声音 ${i - 3} · ${esc(reason)}</button>`))}`
      : "";
  }
  const control = songPlayer(s, () => selected, warnings);
  const pick = bindPicker(s);
  function refreshVersions() {
    const list = versions();
    s.el("version").innerHTML = options(
      list.length ? list.map((v) => v.label) : ["暂无版本"],
    );
    s.el("restore").disabled = s.el("version").disabled = !list.length;
  }
  function detail() {
    s.el("clipPicker").hidden = true;
    s.el("detail").innerHTML = editorPanel(
      song.sections[selected],
      selected,
      song.sections.length,
    );
    s.all("[data-block]").forEach(
      (b, i) => (b.ariaPressed = String(i === selected)),
    );
    const el = s.$('[data-block="' + selected + '"]'),
      viewport = s.el("timeline");
    const box = el.getBoundingClientRect(),
      outer = viewport.getBoundingClientRect();
    if (box.left < outer.left + 40 || box.right > outer.right)
      viewport.scrollLeft += box.left - outer.left - 48;
    write("songSelection", song.sections[selected].id);
  }
  function draw(status = "已自动保存到本机") {
    const plan = layout(song);
    s.tell("");
    s.el("songTitle").value = song.title;
    s.el("tempo").value = song.bpm;
    paintRange(s.el("tempo"));
    s.el("length").textContent =
      `${plan.blocks.length} 段 · ${plan.beats / 4} 小节 · ${time((plan.beats * 60) / song.bpm)}`;
    s.el("timeline").innerHTML = timeline(plan, selected);
    detail();
    control.reset(song, plan.blocks[selected].start);
    s.el("undo").disabled = !undo.length;
    s.el("redo").disabled = !redo.length;
    s.el("saved").textContent = status;
    warnings(
      plan.blocks.flatMap(({ s: b, unit, index }) =>
        (b.project.clips ?? []).flatMap((c, k) => {
          const reason = issueFor(c);
          return reason && !c.mute && c.volume && c.at < unit * 4
            ? [{ index, i: k + 4, reason }]
            : [];
        }),
      ),
    );
  }
  const persist = () =>
    saveSong(song) ? "已自动保存到本机" : "本机空间不足，请立即导出工程。";
  function apply(next, index = selected, rename = false) {
    let ok;
    try {
      ok = saveSong(next);
    } catch (error) {
      draw(s.el("saved").textContent);
      throw error;
    }
    undo.push({ song, selected });
    if (undo.length > 50) undo.shift();
    redo.length = 0;
    song = next;
    selected = index;
    if (!rename) return draw(ok ? undefined : "本机空间不足，请立即导出工程。");
    // 文本框失焦后点击另一个控件，不能在 click 之前重建目标节点。
    const block = s.all("[data-block]")[selected];
    const plan = layout(song);
    const { s: part, start, end } = plan.blocks[selected];
    block.querySelector("strong").textContent = part.name;
    block.title =
      part.name + " · 第 " + (start / 4 + 1) + "–" + end / 4 + " 小节";
    s.el("sectionName").value = part.name;
    s.el("songTitle").value = song.title;
    s.el("undo").disabled = false;
    s.el("redo").disabled = true;
    s.el("saved").textContent = ok
      ? "已自动保存到本机"
      : "本机空间不足，请立即导出工程。";
    control.reset(song, start);
  }
  function change(fn) {
    const next = structuredClone(song);
    const index = fn(next.sections[selected], next);
    apply(next, index);
  }
  function travel(from, to) {
    if (!from.length) return;
    to.push({ song, selected });
    ({ song, selected } = from.pop());
    draw(persist());
  }
  s.click("undo", () => travel(undo, redo));
  s.click("redo", () => travel(redo, undo));
  s.on("tempo", "change", () =>
    change((_, next) => {
      next.bpm = s.num("tempo");
    }),
  );
  s.on("songTitle", "change", () => {
    apply(
      { ...song, title: s.val("songTitle").trim() || song.title },
      selected,
      true,
    );
  });
  function choose(index) {
    selected = index;
    detail();
    return control.jump(layout(song).blocks[index].start);
  }
  s.on("timeline", "click", (e) => {
    const b = e.target.closest("[data-block]");
    if (b) return choose(+b.dataset.block);
  });
  s.on("warnings", "click", (e) => {
    if (e.target.dataset.fix != null) return choose(+e.target.dataset.fix);
  });
  function insert(part) {
    change((_, next) => {
      next.sections.splice(selected + 1, 0, part);
      return selected + 1;
    });
  }
  s.click("insert", () =>
    insert(
      section(
        projects[s.num("source")].data,
        s.el("role").selectedOptions[0].text,
      ),
    ),
  );
  s.on("detail", "change", (e) => {
    const key = e.target.dataset.id,
      value = +e.target.value;
    if (key === "sectionName") {
      const next = structuredClone(song);
      next.sections[selected].name =
        e.target.value.trim() || song.sections[selected].name;
      return apply(next, selected, true);
    }
    change((b) => {
      if (key === "bars") resize(b, value);
      else if (["repeat", "fadeIn", "fadeOut"].includes(key)) b[key] = value;
      else if (/^(from|to)[0-3]$/.test(key)) {
        const pair = b.windows[+key.at(-1)];
        if (key.startsWith("from")) {
          pair[0] = value;
          pair[1] = Math.max(pair[1], value);
        } else {
          pair[1] = value;
          pair[0] = Math.min(pair[0], value);
        }
      }
      for (const k of ["fadeIn", "fadeOut"])
        b[k] = Math.min(b[k], 4 * barCount(b));
    });
    if (e.target.tagName === "SELECT") s.el(key).focus({ preventScroll: true });
  });
  s.on("detail", "click", (e) => {
    const key = e.target.closest("button")?.dataset.id;
    if (!key) return;
    const index = +key.at(-1),
      part = song.sections[selected];
    if (key.startsWith("repair")) {
      pick((replacement) => {
        if (part !== song.sections[selected]) return;
        change((b) => {
          const clip = b.project.clips[index];
          clip.id = replacement.id;
          clip.version = replacement.version;
        });
      }, part.project.clips[index].id);
      return;
    }
    if (key === "copySection" || key === "variation")
      return insert(duplicate(part, key === "variation"));
    change((b, next) => {
      if (key === "earlier" || key === "later") {
        const target = selected + (key === "earlier" ? -1 : 1);
        next.sections.splice(selected, 1);
        next.sections.splice(target, 0, b);
        return target;
      }
      if (key === "removeSection") {
        next.sections.splice(selected, 1);
        return Math.min(selected, next.sections.length - 1);
      }
      if (key.startsWith("track")) {
        b.project.enabled ??= [true, true, true, true];
        b.project.enabled[index] = !b.project.enabled[index];
      }
      if (key.startsWith("clip"))
        b.project.clips[index].mute = !b.project.clips[index].mute;
    });
    if (key.startsWith("track") || key.startsWith("clip"))
      s.el(key).focus({ preventScroll: true });
  });
  let pending;
  function confirm(label, action) {
    pending = action;
    const panel = s.el("confirm");
    panel.hidden = false;
    panel.innerHTML = `<strong>${esc(label)}</strong>${toolbar(btn("accept", "确认", "primary"), btn("dismiss", "取消"))}`;
    s.el("dismiss").focus();
  }
  s.on("confirm", "click", (e) => {
    if (e.target.dataset.id === "accept") pending();
    else if (e.target.dataset.id !== "dismiss") return;
    pending = null;
    s.el("confirm").hidden = true;
  });
  function replace(next, action) {
    confirm(`${action}「${next.title}」？替换前将自动保存当前版本。`, () => {
      if (!checkpoint(song, "替换前 · " + song.title))
        throw new Error("无法保存当前版本，请先导出作品再清理空间。");
      refreshVersions();
      apply(next, 0);
      dismiss();
      s.el("songTitle").focus();
    });
  }
  s.click("example", () => replace(example(), "载入示例"));
  s.click("fromProject", () =>
    replace(newSong(projects[s.num("source")].data), "新建作品"),
  );
  s.click("blank", () => {
    const project = defaults();
    project.notes.forEach((row) => row.fill(null));
    project.drums.flat().forEach((row) => row.fill(false));
    project.enabled = [true, false, false, true];
    replace(newSong(project), "新建空白作品");
  });
  if (form) {
    s.click("makeForm", () => replace(form, "按曲式新建作品"));
    s.click("cancel", () => dismiss());
  }
  if (pair) {
    s.click("makePair", () => {
      const next = newSong(pair.theme);
      next.title = "主题与变奏";
      next.bpm = pair.project.bpm;
      next.sections[0].name = "主题";
      next.sections.push(section(pair.project, "变奏"));
      replace(next, "新建作品");
    });
    s.click("cancel", () => dismiss());
  }
  if (incoming) {
    s.click("append", () => {
      insert(section(incoming.project, incoming.name));
      dismiss();
    });
    s.click("fromIncoming", () => {
      const next = newSong(incoming.project);
      if (bring || new URLSearchParams(location.search).get("day") === "30") {
        next.title = next.sections[0].name = String(incoming.name).slice(0, 48);
      }
      replace(next, "新建作品");
    });
    s.click("cancel", () => dismiss());
  }
  s.click("checkpoint", () => {
    const ok = checkpoint(song, s.val("versionName").trim() || song.title);
    refreshVersions();
    s.el("versionName").value = "";
    s.el("saved").textContent = ok
      ? "已保存版本"
      : "版本仅本次可用，请导出工程。";
  });
  s.click("restore", () =>
    replace(versions()[s.num("version")].song, "恢复版本"),
  );
  s.click("songFile", () =>
    saveFile(song.title + ".json", JSON.stringify(song), "application/json"),
  );
  s.on("importSong", "change", async (_, input) => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    if (file.size > 1024 * 1024) throw new Error("工程文件不能超过 1 MB。");
    const text = await file.text();
    if (s.signal.aborted) return;
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error("文件不是有效的 JSON。");
    }
    const work = importWork(data);
    if (work.song) replace(work.song, "导入整曲");
    else
      confirm("把四小节工程插在选中段后？将使用整曲速度。", () =>
        insert(
          section(
            work.project,
            file.name.replace(/\.json$/i, "") || "导入片段",
          ),
        ),
      );
  });
  refreshVersions();
  // 浏览示例和取消带入都不属于编辑。首次进入段落编辑时才持久化示例的段落 ID。
  draw(
    read("musicSongDraft", null)
      ? "已载入本机草稿"
      : "正在查看示例，修改后自动保存",
  );
  s.on("detail", "click", (e) => {
    if (
      e.target.closest('[data-id="editPart"]') &&
      !read("musicSongDraft", null)
    )
      saveSong(song, false);
  });
  if (transfer?.type === "version")
    replace(
      transfer.version.song,
      "恢复版本 · " + transfer.version.label + " ",
    );
}
export const views = { arranger };
