import { rememberEdit } from "../space/last-edit.js";
import { read } from "../studio/ui.js";
import Analyse from "./analyse.worker.js?worker&inline";
import { capture, limit } from "./record.js";
import { playNotes } from "./player.js";
import { quantize, toGrid, noteEvents } from "./notes.js";
import { parseMidi } from "./midi.js";
import {
  newId,
  listTakes,
  sourceFile,
  saveTake,
  deleteTake,
  localRef,
} from "./store.js";
import { context, routed, bufferSource, localFile } from "../studio/audio.js";
import {
  btn,
  icon,
  toolbar,
  select,
  options,
  check,
  note,
  esc,
  saveFile,
  clamp,
  time,
  peaks,
  observe,
  listening,
  canvas2d,
} from "../studio/ui.js";
import { pitch, midi } from "../studio/music.js";
import { voices } from "../studio/project.js";
import { inGroup } from "../data.js";
import { carry, receive } from "../studio/transfer.js";
import { makeClip } from "../sounds/clips.js";
import "./view.css";

const names = inGroup(2);
const programs = { 0: 0, 2: 4, 9: 24, 10: 29, 12: 24, 13: 46, 26: 13, 28: 81 };
const seconds = (n) => n.toFixed(2) + " 秒";
const compact = (n) => +n.toFixed(3);
const size = (n) =>
  n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.ceil(n / 1024) + " KB";
const beatEnd = (notes) => notes.reduce((m, e) => Math.max(m, e.at + e.len), 0);
const initial = (name, type, file) => ({
  name: name.slice(0, 80),
  id: newId(),
  type,
  updated: Date.now(),
  size: file.size,
  bpm: 100,
  grid: 0,
  voice: 0,
  align: false,
  track: 0,
  tracks: [],
});
const maxNotes = 4000;
function formatError(err) {
  return err?.name === "QuotaExceededError"
    ? "本机存储空间不足，请先下载原件并清理旧记录。"
    : "浏览器未能保存，请下载原件或导出 MIDI 后再离开。";
}
const numberInput = (id, label, min, max, step) =>
  `<label class="field">${label}<input data-id="${id}" aria-label="${label}" type="number" min="${min}" max="${max}" step="${step}"></label>`;
export function recorder(s) {
  let current = null,
    original = null,
    audio = null,
    selected = 0,
    history = [],
    busy = false,
    session,
    revision = 0,
    storeRevision = 0;
  let saved = [],
    worker,
    pending = false;
  const track = () => current.tracks[current.track];
  const notes = () => track().notes;
  const hasAudio = () => current.type !== "midi";
  const nameFor = () => current.name.replace(/[\\/:*?"<>|]/g, "-") || "灵感";
  s.html(`<div class="recDesk">
 <div class="pane recInput">
 ${toolbar(btn("record", '<i class="recDot"></i> 开始录音', "primary"), '<label class="fileButton">' + icon("download") + ' 导入音频或 MIDI<input data-id="importTake" type="file" accept="audio/*,.mid,.midi"></label>', select("mode", "录音用途", ["哼唱识别", "只采样"]))}
 <div data-id="live" hidden><canvas aria-label="麦克风电平" data-id="meter"></canvas><strong data-id="timer"></strong></div>
 <div class="readout" data-id="message" role="status"></div>
 ${note("每次最长 60 秒，停止后在本机保存。单人清唱更容易辨认，敲击或环境声可选「只采样」。录音和导入文件不会上传。")}
 </div>
 <div data-id="workspace" hidden>
 <div class="pane">
 <div class="tools"><input type="text" data-id="title" aria-label="灵感名称" maxlength="80"><span data-id="saveState" role="status"></span>${btn("save", "保存到本机")}</div>
 <div data-id="fileInfo" class="dim"></div>
 <div data-id="raw">
 <div class="recWave"><canvas data-id="wave" aria-label="原始录音波形"></canvas><i></i></div>
 ${toolbar(btn("original", icon("play") + "听原声"), btn("analyse", "识别音符"), btn("sampler", "送到采样器"))}
 </div>
 <div class="tools">${btn("source", icon("download") + "下载原件")}</div>
 <p data-id="importInfo" class="explain"></p>
 </div>
 <div class="pane recEditor">
 <div class="sectionHeading"><h3>校对旋律</h3><span data-id="count"></span></div>
 ${toolbar(
   select("track", "音轨", []),
   numberInput("speed", "BPM", 45, 190, 1),
   select(
     "voice",
     "回放音色",
     voices.map((i) => [i, names[i].name]),
   ),
 )}
 ${toolbar(
   btn("instrument", icon("play") + "听乐器", "primary"),
   select("grid", "量化", [
     [0, "保留原拍位"],
     [0.25, "十六分音符"],
     [0.5, "八分音符"],
     [1, "四分音符"],
   ]),
   check("align", "去掉开头空白"),
   btn("restore", "从原谱重算"),
 )}
 <div data-id="notes" tabindex="0" aria-label="音符时间轴" class="recScroll"></div>
 <div data-id="editing">
 <div class="tools recNav">${btn("previous", "上一个音")}<span data-id="which"></span>${btn("next", "下一个音")}</div>
 <div class="tools">${numberInput("startBeat", "起拍", 0, 1000000, 0.001)}${numberInput("duration", "时值", 0.001, 10000, 0.001)}${select(
   "pitch",
   "音高",
   Array.from({ length: 128 }, (_, k) => [k, pitch(k)]),
 )}</div>
 ${toolbar(btn("down", "− 半音"), btn("up", "＋ 半音"), btn("remove", "删除此音"), btn("confirm", "确认此音"))}</div>
 ${toolbar(btn("add", "添加音符"), btn("undo", "撤销"), btn("uncertain", "下一个待核对"))}
 ${note("点音符可试听和修改。起拍从 0 开始，时值以四分音符为一拍。橙色表示音高不稳定、音太短或量化移动较大。量化和移除开头空白作用于当前音轨，可撤销。")}
 ${toolbar(btn("exportMidi", icon("download") + "导出当前轨 MIDI"), numberInput("bar", "起始小节", 1, 250001, 1), btn("send", "带到工作台", "primary"))}
 <p data-id="gridInfo" class="explain"></p>
 </div></div>
 <div class="sectionHeading recHeading"><h3>本机灵感</h3><span data-id="space" class="dim"></span></div>
 <div data-id="library"></div>
 ${note("数据保存在当前浏览器的 IndexedDB 中。清除站点数据会移除记录。工程仅保存本机录音的引用，请另外下载原件。")}
 </div>`);
  const el = s.el,
    msg = el("message");
  function lock(value) {
    busy = value;
    el("importTake").disabled = el("mode").disabled = value;
    el("workspace").inert = value;
    el("library").inert = value;
    el("record").disabled = value && !session?.valid;
  }
  function stop() {
    s.pause();
    s.tell("");
  }
  function info(text) {
    msg.textContent = text;
  }
  function library() {
    el("space").textContent =
      saved.length +
      " 份 · 原件 " +
      size(saved.reduce((n, t) => n + t.size, 0));
    el("library").innerHTML =
      saved
        .map(
          (t, i) =>
            `<div class="recItem"><div><strong>${esc(t.name)}</strong><small>${t.type === "midi" ? "MIDI" : t.type === "mic" ? "录音" : "音频"} · ${new Date(t.updated).toLocaleString("zh-CN")} · ${size(t.size)}</small></div><div class="recActions"><button data-open="${i}">打开</button><button data-delete="${i}">删除</button></div></div>`,
        )
        .join("") ||
      note("还没有记录。试着哼四个音，停下来听听它们换成钢琴是什么样。");
  }
  async function refresh() {
    const rev = ++storeRevision;
    try {
      const rows = await listTakes();
      if (s.signal.aborted || rev !== storeRevision) return;
      saved = rows.sort((a, b) => b.updated - a.updated);
      library();
    } catch {
      el("library").textContent = "无法打开本机存储。可在本页编辑并下载文件。";
    }
  }
  async function persist(source) {
    const take = current,
      rev = ++revision;
    take.updated = Date.now();
    if (source) pending = true;
    el("saveState").textContent = "保存中…";
    try {
      await saveTake(take, pending ? original : null);
      rememberEdit("take", { id: take.id, title: take.name });
      if (rev !== revision || s.signal.aborted) return;
      pending = false;
      el("saveState").textContent = "已保存到本机";
      await refresh();
    } catch (err) {
      if (rev === revision) {
        pending = true;
        el("saveState").textContent = formatError(err);
      }
    }
  }
  function waveform() {
    if (audio && el("wave").offsetWidth)
      peaks(el("wave"), audio, "#307b66", 94);
  }
  observe(s, el("wave"), waveform);
  function display(take, file, buf) {
    ++revision;
    current = take;
    original = file;
    audio = buf;
    history = [];
    selected = 0;
    el("workspace").hidden = false;
    el("title").value = take.name;
    el("raw").hidden = !hasAudio();
    el("fileInfo").textContent =
      (audio
        ? seconds(audio.duration) + " · " + audio.sampleRate + " Hz"
        : "MIDI · " + take.tracks.length + " 条音轨") +
      " · " +
      size(take.size) +
      " · " +
      take.id.slice(0, 6);
    el("importInfo").textContent = take.info || "";
    el("track").innerHTML = options(
      take.tracks.map((t) => t.name),
      take.track,
    );
    el("track").closest("label").hidden = take.tracks.length === 1;
    el("bar").value = 1;
    el("notes").scrollTo(0, 0);
    el("analyse").textContent = track().raw.length ? "重新识别" : "识别音符";
    waveform();
    draw();
  }
  function selection() {
    const n = notes()[selected];
    el("editing").hidden = !n;
    if (n) {
      el("which").textContent = selected + 1 + " / " + notes().length;
      el("previous").disabled = !selected;
      el("next").disabled = selected >= notes().length - 1;
      el("startBeat").value = compact(n.at);
      el("duration").value = compact(n.len);
      el("pitch").value = n.n;
      el("down").disabled = n.n === 0;
      el("up").disabled = n.n === 127;
      el("confirm").disabled = !n.uncertain;
    }
    s.all("[data-note]").forEach(
      (b) => (b.ariaPressed = String(+b.dataset.note === selected)),
    );
  }
  function gridInfo() {
    const from = Math.max(0, Math.round(s.num("bar") || 1) - 1);
    const {
      selected: total,
      collisions,
      folded,
    } = toGrid(notes(), from, track().drums);
    el("send").disabled = !total;
    el("gridInfo").textContent =
      "第 " +
      (from + 1) +
      "–" +
      (from + 4) +
      " 小节共 " +
      total +
      " 个起音。" +
      (track().drums
        ? "映射为底鼓、军鼓和踩镲。"
        : "每格只取最高音，超出工作台音域的音按八度移回。") +
      "合并 " +
      collisions +
      " 个同格音，移回 " +
      folded +
      " 个音。原始时值和复音请用 MIDI 保存。";
  }
  function draw() {
    const t = track();
    el("speed").value = current.bpm;
    el("voice").value = current.voice;
    el("grid").value = t.grid ?? 0;
    el("align").checked = !!t.align;
    el("voice").closest("label").hidden = t.drums;
    const list = notes(),
      unclear = list.filter((n) => n.uncertain).length;
    el("count").textContent = list.length + " 个音 · " + unclear + " 个待核对";
    el("instrument").disabled = el("exportMidi").disabled = !list.length;
    el("instrument").innerHTML = icon("play") + (t.drums ? "听鼓点" : "听乐器");
    el("undo").disabled = !history.length;
    el("uncertain").disabled = !unclear;
    el("restore").disabled = !t.raw.length;
    el("add").disabled = list.length >= maxNotes;
    const box = el("notes");
    const pitches = [...new Set(list.map((n) => n.n))].sort((a, b) => a - b);
    const height = Math.max(171, 16 + pitches.length * 27);
    const span = Math.max(4, Math.ceil(beatEnd(list)));
    const unit = Math.min(90, 50000 / span);
    box.innerHTML = list.length
      ? `<div class="recRoll" style="height:${height}px;width:${span * unit}px;--step:${100 / span}%">${list.map((n, i) => `<button data-note="${i}" class="${n.uncertain ? "unsure" : ""}" aria-label="${pitch(n.n)} 起拍 ${compact(n.at)}${n.uncertain ? " 待核对" : ""}" title="${pitch(n.n)} · ${compact(n.at)} 拍" style="left:${(100 * n.at) / span}%;bottom:${10 + (pitches.indexOf(n.n) * (height - 43)) / Math.max(1, pitches.length - 1)}px;width:${(100 * n.len) / span}%">${pitch(n.n)}</button>`).join("")}<i></i></div>`
      : note("这里还没有音符。可以手动添加，或保留原声作为采样。");
    selected = clamp(selected, 0, list.length - 1);
    selection();
    gridInfo();
  }
  function snapshot() {
    history.push({
      track: structuredClone(track()),
      selected,
      bpm: current.bpm,
    });
    if (history.length > 30) history.shift();
  }
  function update(note) {
    if (note) {
      track().notes.sort((a, b) => a.at - b.at || a.n - b.n);
      selected = notes().indexOf(note);
    }
    draw();
    persist();
    s.all("[data-note]")[selected]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  }
  function stopEditing() {
    if (!current || busy) return false;
    stop();
    snapshot();
    return true;
  }
  function recalc() {
    const t = track();
    t.notes = quantize(
      t.raw,
      t.grid || 0,
      hasAudio() ? current.bpm / 60 : 1,
      t.align,
    );
  }
  function applyGrid() {
    if (!stopEditing()) return;
    const t = track();
    t.grid = s.num("grid");
    t.align = el("align").checked;
    t.notes = quantize(t.notes, t.grid, 1, t.align);

    update();
  }
  s.on("grid", "change", applyGrid);
  s.on("align", "change", applyGrid);
  s.click("restore", () => {
    if (!stopEditing()) return;
    recalc();
    selected = 0;
    update();
  });
  s.on("speed", "change", () => {
    if (!stopEditing()) return;
    const bpm = clamp(Math.round(s.num("speed") || 100), 45, 190);
    current.bpm = bpm;
    update();
  });
  s.on("voice", "change", () => {
    stop();
    current.voice = s.num("voice");
    persist();
  });
  s.on("track", "change", () => {
    stop();
    current.track = s.num("track");
    selected = 0;
    history = [];
    el("bar").value = 1;
    draw();
    persist();
  });
  s.on("bar", "input", gridInfo);
  s.on("bar", "change", () => {
    el("bar").value = clamp(Math.round(s.num("bar") || 1), 1, 250001);
    gridInfo();
  });
  s.on("title", "change", () => {
    current.name = s.val("title").trim().slice(0, 80) || "未命名灵感";
    el("title").value = current.name;
    persist();
  });
  s.click("save", () => persist());
  s.click("undo", () => {
    stop();
    const snap = history.pop();
    if (!snap) return;
    current.tracks[current.track] = snap.track;
    selected = snap.selected;
    current.bpm = snap.bpm;
    draw();
    persist();
  });
  function adjust(fn) {
    if (!stopEditing()) return;
    const n = notes()[selected];
    const at = n.at,
      len = n.len;
    const offset = track().align
      ? Math.min(...notes().map((e) => e.freeAt ?? e.at))
      : 0;
    fn(n);
    if (n.at !== at) n.freeAt = n.at + offset;
    if (n.len !== len) n.freeLen = n.len;
    n.weak = n.uncertain = false;
    update(n);
  }
  s.on("pitch", "change", () => adjust((n) => (n.n = s.num("pitch"))));
  s.on("startBeat", "change", () =>
    adjust((n) => (n.at = clamp(s.num("startBeat"), 0, 1000000))),
  );
  s.on("duration", "change", () =>
    adjust((n) => (n.len = clamp(s.num("duration"), 0.01, 10000))),
  );
  s.click("up", () => adjust((n) => n.n++));
  s.click("down", () => adjust((n) => n.n--));
  s.click("confirm", () => adjust(() => {}));
  s.click("remove", () => {
    if (!stopEditing()) return;
    notes().splice(selected, 1);
    update();
  });
  s.click("add", () => {
    if (!stopEditing()) return;
    const prev = notes()[selected];
    const n = {
      at: prev ? prev.at + prev.len : 0,
      len: 0.5,
      n: prev?.n ?? (track().drums ? 36 : 60),
      gain: 0.56,
    };
    n.freeAt =
      n.at +
      (track().align && prev
        ? Math.min(...notes().map((e) => e.freeAt ?? e.at))
        : 0);
    notes().push(n);
    update(n);
  });
  for (const [id, step] of [
    ["previous", -1],
    ["next", 1],
  ])
    s.click(id, () => {
      const b = s.all("[data-note]")[selected + step];
      b?.scrollIntoView({ block: "nearest", inline: "nearest" });
      b?.click();
    });
  s.click("uncertain", () => {
    const next = notes().findIndex((n, i) => i > selected && n.uncertain);
    selected = next >= 0 ? next : notes().findIndex((n) => n.uncertain);
    selection();
    s.all("[data-note]")[selected]?.scrollIntoView({
      block: "nearest",
      inline: "nearest",
    });
  });
  s.on("notes", "click", (e) => {
    const b = e.target.closest("[data-note]");
    if (!b) return;
    selected = +b.dataset.note;
    selection();
    stop();
    const n = notes()[selected];
    return playNotes(
      s,
      current,
      { ...track(), notes: [{ ...n, at: 0, len: Math.min(n.len, 2) }] },
      () => {},
    );
  });
  s.click("original", () => {
    if (el("original").ariaPressed === "true") return s.pause();
    const run = s.begin(),
      { ctx, bus } = routed(run);
    listening(s, run, "original");
    const wave = el("wave").parentElement;
    const { time: start } = bufferSource(ctx, bus, audio, run);
    run.frame(() =>
      wave.style.setProperty(
        "--position",
        ((ctx.currentTime - start) / audio.duration) * 100 + "%",
      ),
    );
    run.dispose(() => wave.style.removeProperty("--position"));
  });
  s.click("instrument", () => {
    if (el("instrument").ariaPressed === "true") return s.pause();
    const span = Math.max(4, Math.ceil(beatEnd(notes()))),
      box = el("notes");
    return playNotes(s, current, track(), (at) => {
      box.style.setProperty("--position", ((at || 0) / span) * 100 + "%");
      if (at != null) {
        const x = (at / span) * box.scrollWidth;
        if (x < box.scrollLeft || x > box.scrollLeft + box.clientWidth)
          box.scrollLeft = x;
      }
    });
  });
  s.click("source", () =>
    saveFile(nameFor() + "." + current.ext, original, original.type),
  );
  s.click("exportMidi", () => {
    const events = noteEvents(notes(), current.voice, track().drums);
    saveFile(
      nameFor() + ".mid",
      midi(
        [{ events, drums: track().drums, program: programs[current.voice] }],
        current.bpm,
        Math.ceil(beatEnd(events)),
      ),
      "audio/midi",
    );
  });
  s.click("sampler", async () => {
    stop();
    if (pending) await persist(original);
    if (pending || !(await sourceFile(current.id)))
      throw new Error("请先将原声保存到本机，再送到采样器。");
    if (!s.signal.aborted) carry("11-4", makeClip(localRef(current.id)));
  });
  s.click("send", () => {
    const bar = Math.max(0, Math.round(s.num("bar")) - 1);
    const {
      grid,
      selected: total,
      collisions,
      folded,
    } = toGrid(notes(), bar, track().drums);
    if (!total) return;
    carry("11-1", {
      type: "capture",
      name: current.name,
      voice: current.voice,
      bpm: current.bpm,
      drums: track().drums,
      grid,
      summary:
        "第 " +
        (bar + 1) +
        "–" +
        (bar + 4) +
        " 小节替换" +
        (track().drums ? "三行鼓点" : "旋律和音色并清除全曲移调") +
        "，按十六分音符对齐，合并 " +
        collisions +
        " 个同格音，移回 " +
        folded +
        " 个音",
    });
  });
  async function analyse() {
    stop();
    lock(true);
    info("正在分析音高与音符间隔…");
    const samples = audio.getChannelData(0).slice();
    try {
      const result = await new Promise((resolve, reject) => {
        worker = new Analyse();
        worker.onmessage = (e) => resolve(e.data);
        worker.onerror = () =>
          reject(new Error("音高分析未完成，原声仍可使用。"));
        worker.postMessage({ samples, rate: audio.sampleRate }, [
          samples.buffer,
        ]);
      });
      if (s.signal.aborted) return;
      if (result.length > maxNotes)
        throw new Error("检测到的音符过多，请截取较短的片段。");
      if (!result.length && track().notes.length) {
        info("未检测到稳定单音，已保留当前编辑的音符。");
        return;
      }
      if (track().notes.length) snapshot();
      track().raw = result;
      selected = 0;
      recalc();
      el("analyse").textContent = "重新识别";
      draw();
      await persist();
      info(
        result.length
          ? "识别到 " + result.length + " 个音，请对照原声校对。"
          : "未检测到稳定的单音，原声仍可试听和采样。",
      );
    } finally {
      worker?.terminate();
      worker = null;
      lock(false);
    }
  }
  s.click("analyse", analyse);
  async function addAudio(file, buffer, type, title, recognize) {
    const take = initial(title, type, file);
    take.ext =
      type === "mic"
        ? "wav"
        : file.name
            .split(".")
            .pop()
            .replace(/[^A-Za-z0-9]/g, "")
            .slice(0, 8) || "audio";
    take.tracks = [{ name: "单音旋律", raw: [], notes: [], drums: false }];
    if (s.signal.aborted) {
      await saveTake(take, file);
      rememberEdit("take", { id: take.id, title: take.name });
      return;
    }
    display(take, file, buffer);
    await persist(file);
    if (s.signal.aborted) return;
    info("已保留原声。");
    if (recognize) await analyse();
  }
  async function addMidi(file) {
    if (file.size > 8 * 1024 * 1024)
      throw new Error("MIDI 文件超过 8 MB，请先拆分。");
    const parsed = parseMidi(await file.arrayBuffer());
    if (parsed.tracks.some((t) => t.notes.length > maxNotes))
      throw new Error("单轨超过 4000 个音，请先拆分再导入。");
    const take = initial(file.name.replace(/\.midi?$/i, ""), "midi", file);
    take.bpm = clamp(parsed.bpm, 45, 190);
    take.ext = "mid";
    take.tracks = parsed.tracks.map((t) => ({
      ...t,
      raw: structuredClone(t.notes),
    }));
    take.info = [
      "按轨道和通道拆分，逐轨编辑与导出。鼓轨用三种鼓试听。原始文件保留全部数据。",
      parsed.variable ? "含变速事件，编辑时按起始速度播放。" : "",
      take.bpm !== parsed.bpm
        ? "起始速度超出范围，已调整至 " + take.bpm + " BPM。"
        : "",
      parsed.unmatched
        ? "略过 " + parsed.unmatched + " 个未配对的音符事件。"
        : "",
    ].join("");
    if (s.signal.aborted) return;
    display(take, file, null);
    await persist(file);
    info("已导入 MIDI。");
  }
  s.on("importTake", "change", async (_, input) => {
    const file = input.files?.[0];
    input.value = "";
    if (!file || busy) return;
    stop();
    lock(true);
    info("正在读取本地文件…");
    try {
      if (/\.midi?$/i.test(file) || /midi/.test(file.type)) await addMidi(file);
      else {
        const buffer = await localFile(file);
        if (s.signal.aborted) return;
        if (buffer.duration > 180)
          throw new Error("请截取三分钟以内的录音再导入。");
        await addAudio(
          file,
          buffer,
          "audio",
          file.name.replace(/\.[^.]+$/, ""),
          s.num("mode") === 0,
        );
      }
    } catch (err) {
      info("未完成导入。");
      throw err;
    } finally {
      lock(false);
    }
  });
  s.click("record", async (_, b) => {
    if (session?.valid) {
      session.finish();
      return;
    }
    if (busy) return;
    stop();
    const recognize = s.num("mode") === 0;
    const run = s.begin();
    session = run;
    listening(s, run, "record", "停止录音");
    lock(true);
    info("等待麦克风权限…");
    let finishing = false;
    run.dispose(() => {
      session = null;
      el("live").hidden = true;
      if (!finishing) {
        lock(false);
        info("已停止。");
      }
    });
    const meter = el("meter"),
      bars = [];
    try {
      await capture(
        run,
        (duration, chunk) => {
          if (!bars.length) {
            el("live").hidden = false;
            info("正在录音，点「停止录音」保存。");
          }
          el("timer").textContent = time(duration) + " / " + time(limit);
          let power = 0;
          for (const x of chunk) power += x * x;
          bars.push(Math.sqrt(power / chunk.length));
          if (bars.length > 120) bars.shift();
          const { ctx, w, h } = canvas2d(meter, 64);
          ctx.fillStyle = "#347365";
          ctx.clearRect(0, 0, w, h);
          bars.forEach((v, i) => {
            const height = clamp(v * h * 6, 2, h);
            ctx.fillRect(
              (i * w) / 120,
              (h - height) / 2,
              Math.max(1, w / 120 - 1),
              height,
            );
          });
        },
        (result) => {
          finishing = true;
          if (!result) {
            lock(false);
            info("录音太短，请持续片刻再停止。");
            return;
          }
          lock(true);
          const name =
            "录音 " + new Date().toLocaleString("zh-CN", { hour12: false });
          addAudio(result.file, result.buffer, "mic", name, recognize)
            .catch(s.handle)
            .finally(() => lock(false));
        },
      );
    } catch (err) {
      if (run.valid) {
        run.finish();
        throw err;
      }
    }
  });
  s.on("library", "click", async (e) => {
    const b = e.target.closest("button");
    if (!b || busy) return;
    const i = Number(b.dataset.open ?? b.dataset.delete),
      take = saved[i];
    if (!take) return;
    if (b.hasAttribute("data-delete") && b.textContent !== "确认删除") {
      b.textContent = "确认删除";
      info("将同时移除原件和音符，引用该录音的工作台将无法再读取原声。");
      setTimeout(() => {
        if (b.isConnected) b.textContent = "删除";
      }, 4000);
      return;
    }
    stop();
    lock(true);
    try {
      if (b.hasAttribute("data-delete")) {
        await deleteTake(take.id);
        if (read("musicLastEdit", {}).id === take.id) rememberEdit("");
        if (current?.id === take.id) {
          ++revision;
          current = original = audio = null;
          pending = false;
          history = [];
          el("workspace").hidden = true;
          el("notes").replaceChildren();
        }
        info("已删除这份本机灵感。");
        await refresh();
      } else {
        const file = await sourceFile(take.id);
        if (!file) throw new Error("未找到原件，请刷新列表。");
        const buffer = take.type === "midi" ? null : await localFile(file);
        if (s.signal.aborted) return;
        pending = false;
        display(structuredClone(take), file, buffer);
        el("saveState").textContent = "已保存到本机";
        info("已打开本机灵感。");
        el("title").scrollIntoView({ block: "center" });
      }
    } finally {
      lock(false);
    }
  });
  s.dispose(() => worker?.terminate());
  const id = new URLSearchParams(location.search).get("take");
  const incoming = receive("11-6") ?? (id ? { type: "take", id } : null);
  refresh()
    .then(() => {
      if (s.signal.aborted || incoming?.type !== "take" || busy) return;
      const index = saved.findIndex((t) => t.id === incoming.id);
      if (index >= 0) s.$('[data-open="' + index + '"]').click();
      else info("这份速记已不可用，请检查本机列表。");
    })
    .catch(s.handle);
}
