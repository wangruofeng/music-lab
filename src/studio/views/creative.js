import { combineRefs, soundBrief } from "../../sounds/brief.js";
import { soundById } from "../../sounds/catalog.js";
import { inGroup } from "../../data.js";
import { highlight, keywords, searchIndex } from "../../search.js";
import { bindDictionary } from "../../search-view.js";
import { genres } from "../../genres.js";
import { promptTerms } from "../guide.js";
import { scenes } from "./maps.js";
import {
  esc,
  toolbar,
  select,
  btn,
  check,
  toggle,
  note,
  controls,
  read,
  write,
  copy,
  saveFile,
  shuffle,
  clamp,
} from "../ui.js";
import { playFile, trackUrl } from "../audio.js";
import { studyLink } from "../shelf.js";
import { carry, receive } from "../transfer.js";
import { styles as orchestrations, trackNames } from "../score.js";

const styles = inGroup(5),
  instruments = inGroup(2);
const moods = {
  明快: "bright",
  热烈: "exuberant",
  活泼: "playful",
  松弛: "laid-back",
  紧张: "tense",
  冷峻: "stark",
  怀旧: "nostalgic",
  温柔: "gentle",
  平静: "tranquil",
  梦幻: "dreamy",
};
const pictures = [
  "a technology launch",
  "a software demo",
  "a brand film",
  "a travel vlog",
  "a documentary",
  "a landscape film",
  "a city at night",
  "space exploration",
  "a sports montage",
  "a game battle",
  "a suspense scene",
  "reading and study",
  "meditation",
  "a café",
  "a nostalgic montage",
  "a street dance", "a craft interview", "a market walk", "a festival opening",
];
const arc = [
  [
    "稀疏开头，逐层加厚，最后收回到独奏",
    "Open sparsely, add one layer at a time and end with a solo.",
  ],
  [
    "前奏、主歌、副歌、桥段、最后的副歌",
    "Use an intro, verse, chorus, bridge and final chorus.",
  ],
  [
    "蓄势后进入重拍，中段抽离低音，再回到完整节奏",
    "Build to a drop, strip the bass out in the middle and return to the full groove.",
  ],
  [
    "保留循环接点，结尾自然回到开头",
    "Make the last bar lead naturally back into the first for a seamless loop.",
  ],
  [
    "自由展开，保留长音和自然消退的尾声",
    "Let the piece unfold freely with sustained tones and a natural decay.",
  ],
];
function assistant(s) {
  const selected = new Set();
  const incoming = receive("15-0");
  const soundInput = incoming?.kind === "sound";
  const boardInput = incoming?.kind === "board";
  const incomingText = boardInput
    ? "灵感板 · " + esc(incoming.name)
    : soundInput
      ? incoming.name + "的声音描述"
      : incoming?.kind === "genre"
        ? `${incoming.scene == null ? "" : scenes[incoming.scene][0] + " · "}${styles[incoming.genre].name}的推荐配器`
        : incoming?.kind === "blend"
          ? "分轨混合编曲与 " + incoming.bpm + " BPM"
          : incoming?.kind === "terms"
            ? incoming.terms.length + " 个制作词组"
            : "";
  const defaults = {
    genre: 12,
    scene: 11,
    mood: "松弛",
    speed: 74,
    duration: 30,
    shape: 0,
    free: false,
    terms: [0, 13, 24],
    instruments: [2, 11, 23],
  };
  const config = { ...defaults, ...read("musicBrief", {}) };
  const edits = read("musicBriefEdits", {});
  let soundRefs = combineRefs(
    Array.isArray(config.soundRefs) ? config.soundRefs : [],
  );
  function renderRefs() {
    const root = s.el("soundRefs");
    root.hidden = !soundRefs.length;
    root.innerHTML =
      "声音参考" +
      soundRefs
        .map(
          (r) =>
            `<button type="button" data-forget="${r.id}" aria-label="移除${soundById.get(r.id).name}">${soundById.get(r.id).name} ×</button>`,
        )
        .join("");
  }
  function appendSounds(refs) {
    for (const lang of ["zh", "en"]) {
      const field = s.el(lang);
      for (const ref of refs) {
        const text = soundBrief(ref)[lang];
        if (!field.value.includes(text))
          field.value += (field.value ? "\n" : "") + text;
      }
    }
    renderRefs();
  }
  function persistRefs() {
    write("musicBrief", { ...read("musicBrief", {}), soundRefs });
    write("musicBriefEdits", { zh: s.val("zh"), en: s.val("en") });
  }
  let initializing = true;
  const validIndex = (n, length) => Number.isInteger(n) && n >= 0 && n < length;
  if (
    !validIndex(config.genre, styles.length) ||
    !Array.isArray(config.instruments) ||
    !Array.isArray(config.terms)
  )
    Object.assign(config, defaults);
  const groups = [...new Set(promptTerms.map((t) => t[0]))];
  let blend =
    Array.isArray(config.blend) &&
    config.blend.length === 5 &&
    config.blend.every((id) => validIndex(id, orchestrations.length))
      ? config.blend
      : null;
  s.html(`${
    incoming
      ? `<div class="pane" data-id="incoming"><strong>带入${incomingText}</strong>${boardInput ? `<p>${esc(incoming.zh)}</p><p lang="en">${esc(incoming.en)}</p><small>仅追加到草稿，个人笔记保留原文并只放在中文栏。</small>` : soundInput ? `<p>${incoming.refs.map((ref) => soundBrief(ref).zh).join("")}</p><p lang="en">${incoming.refs.map((ref) => soundBrief(ref).en).join(" ")}</p><small>仅在当前中英文草稿末尾追加，保留手写内容。</small>` : "<p>应用后会更新相关选项并重新生成双语文本。</p>"}
 ${toolbar(btn("apply", boardInput || soundInput ? "追加到双语草稿" : "应用并生成", "primary"), btn("cancel", "保留原版"))}</div>`
      : ""
  }
 <div class="pane">
 <div data-id="plan" hidden>${toolbar("已应用曲风组合实验的五轨配器", btn("unlink", "移除分轨描述"))}</div>
 ${controls(
   select(
     "genre",
     "曲风",
     styles.map((x) => x.name + " / " + x.en),
     config.genre,
   ),
   select(
     "scene",
     "画面",
     scenes.map((x) => x[0]),
     config.scene,
   ),
   select(
     "mood",
     "情绪",
     Object.keys(moods).map((m) => [m, m]),
     config.mood,
   ),
 )}
 ${toolbar('<label>速度 BPM <input type="number" data-id="speed" min="30" max="260" value="' + clamp(Number(config.speed) || 90, 30, 260) + '"></label>', check("free", "自由速度", config.free), '<label>时长（秒）<input type="number" data-id="duration" min="5" max="600" value="' + clamp(Number(config.duration) || 30, 5, 600) + '"></label>', btn("ref", "参考试听"))}
 ${toolbar(
   select(
     "shape",
     "段落走向",
     arc.map((row) => row[0]),
     config.shape,
   ),
 )}
 <h3>配器</h3><div class="tools" data-id="chosen"></div>
 ${toolbar(
   select(
     "addInstrument",
     "乐器",
     instruments.map((x) => x.name),
   ),
   btn("add", "加入乐器"),
   btn("recommend", "恢复曲风推荐"),
 )}
 <details><summary>声音细节</summary>
 ${groups.map((group) => `<h3>${group}</h3>${toolbar(...promptTerms.flatMap(([g, zh], i) => (g === group ? [toggle("word" + i, zh, config.terms.includes(i))] : [])))}`).join("")}</details></div>
 <h3>双语创作描述</h3>
 <div data-id="soundRefs" class="tools" hidden></div>
 ${note("在浏览器内按所选参数组合。手动修改会保存在本机，调整上方选项会重新生成两段文字。参考试听来自对应曲风档案，不会按描述生成新录音。")}
 <label for="briefCN">中文</label><textarea data-id="zh" id="briefCN"></textarea>
 ${toolbar(btn("copyCN", "复制中文"))}
 <label for="briefEN">English</label><textarea data-id="en" id="briefEN"></textarea>
 ${toolbar(btn("copyEN", "复制英文"), btn("file", "下载双语文本"), studyLink("15-4"))}`);
  config.instruments
    .filter((id) => validIndex(id, instruments.length))
    .forEach((id) => selected.add(id));
  function generate() {
    const genre = s.num("genre"),
      scene = s.num("scene"),
      mood = s.val("mood"),
      shape = s.num("shape");
    const free = s.el("free").checked,
      speed = clamp(Math.round(s.num("speed")), 30, 260),
      duration = clamp(Math.round(s.num("duration")), 5, 600);
    s.el("speed").disabled = free;
    const terms = promptTerms.flatMap((w, i) =>
      s.el("word" + i).ariaPressed === "true" ? [i] : [],
    );
    const ins = [...selected];
    s.el("add").disabled = selected.has(s.num("addInstrument"));
    s.el("zh").value =
      `为${scenes[scene][0]}写一段 ${duration} 秒的原创纯音乐。以${styles[genre].name}为基础，整体感觉${mood}，${free ? "自由速度" : speed + " BPM"}。${ins.length ? "主要乐器为" + ins.map((i) => instruments[i].name).join("、") + "。" : ""}${arc[shape][0]}。${terms.length ? "声音细节选用" + terms.map((i) => promptTerms[i][1]).join("、") + "。" : ""}`;
    s.el("en").value =
      `Compose an original ${duration}-second instrumental for ${pictures[scene]}. Use a ${moods[mood]} ${styles[genre].en} sound ${free ? "with free timing" : "at " + speed + " BPM"}. ${ins.length ? "Feature " + ins.map((i) => instruments[i].en.toLowerCase()).join(", ") + ". " : ""}${arc[shape][1]}${terms.length ? " Sound palette: " + terms.map((i) => promptTerms[i][2]).join(", ") + "." : ""}`;
    s.el("plan").hidden = !blend;
    if (blend) {
      const labels = ["lead", "harmony", "bass", "rhythm", "ornaments"];
      const group = [
        "Pop",
        "Jazz",
        "Rock",
        "Lo-Fi",
        "Classical chamber music",
        "House",
        "Funk",
        "Reggae",
        "Synthwave",
        "Bossa Nova",
      ];
      s.el("zh").value +=
        "分轨风格为" +
        blend
          .map((id, i) => trackNames[i] + "采用" + orchestrations[id].name)
          .join("、") +
        "。";
      s.el("en").value +=
        " Use " +
        blend.map((id, i) => group[id] + " for the " + labels[i]).join(", ") +
        ".";
    }
    appendSounds(soundRefs);
    if (!initializing)
      write("musicBrief", {
        soundRefs,
        genre,
        scene,
        mood,
        shape,
        free,
        speed,
        duration,
        terms,
        instruments: ins,
        blend,
      });
    if (!initializing) write("musicBriefEdits", {});
  }
  function tags() {
    s.el("chosen").innerHTML =
      [...selected]
        .map(
          (id) =>
            `<button data-instrument="${id}" aria-label="移除${instruments[id].name}">${instruments[id].name} ×</button>`,
        )
        .join("") || '<span class="dim">未指定配器</span>';
    generate();
  }
  function preset() {
    s.pause();
    const g = genres[s.num("genre")];
    selected.clear();
    for (const instrument of g.instruments.split(" ")) {
      const id = instruments.findIndex((x) => x.name === instrument);
      if (id >= 0) selected.add(id);
    }
    s.el("mood").value = g.mood;
    s.el("free").checked = g.bpm === "自由速度";
    s.el("speed").value = parseInt(styles[s.num("genre")].type) || 90;
    tags();
  }
  s.on("genre", "change", preset);
  s.click("recommend", preset);
  s.on("chosen", "click", (e) => {
    const key = e.target.closest("[data-instrument]")?.dataset.instrument;
    if (key != null) {
      selected.delete(+key);
      tags();
    }
  });
  s.click("add", () => {
    selected.add(s.num("addInstrument"));
    tags();
  });
  s.on(
    "addInstrument",
    "change",
    () => (s.el("add").disabled = selected.has(s.num("addInstrument"))),
  );
  ["scene", "mood", "shape", "free", "speed", "duration"].forEach((key) =>
    s.on(key, "change", () => {
      if (["speed", "duration"].includes(key)) {
        const input = s.el(key);
        input.value = clamp(Math.round(+input.value), +input.min, +input.max);
      }
      generate();
    }),
  );
  promptTerms.forEach((_, i) =>
    s.click("word" + i, (e, b) => {
      b.ariaPressed = String(b.ariaPressed !== "true");
      generate();
    }),
  );
  s.click("ref", () =>
    s.active()
      ? s.pause()
      : playFile(s, trackUrl(s.num("genre")), { key: "ref" }),
  );
  s.click("copyCN", (e, b) => copy(s.val("zh"), b));
  s.click("copyEN", (e, b) => copy(s.val("en"), b));
  s.click("file", () =>
    saveFile(
      "music-brief.txt",
      s.val("zh") + "\n\n" + s.val("en"),
      "text/plain;charset=utf-8",
    ),
  );
  tags();
  initializing = false;
  for (const lang of ["zh", "en"]) {
    if (typeof edits[lang] === "string") s.el(lang).value = edits[lang];
    s.on(lang, "input", () =>
      write("musicBriefEdits", { zh: s.val("zh"), en: s.val("en") }),
    );
  }
  s.on("soundRefs", "click", (e) => {
    const id = e.target.closest("[data-forget]")?.dataset.forget;
    const ref = soundRefs.find((r) => r.id === id);
    if (!ref) return;
    for (const lang of ["zh", "en"]) {
      const field = s.el(lang);
      field.value = field.value
        .split("\n")
        .filter((line) => line !== soundBrief(ref)[lang])
        .join("\n");
    }
    soundRefs = soundRefs.filter((r) => r !== ref);
    renderRefs();
    persistRefs();
  });
  s.click("unlink", () => {
    blend = null;
    generate();
  });
  if (incoming) {
    s.click("cancel", () => s.el("incoming").remove());
    s.click("apply", () => {
      if (boardInput) {
        for (const lang of ["zh", "en"])
          if (!s.val(lang).includes(incoming[lang]))
            s.el(lang).value += "\n" + incoming[lang];
        persistRefs();
        s.el("zh").focus();
      } else if (soundInput) {
        soundRefs = combineRefs(soundRefs, incoming.refs);
        appendSounds(incoming.refs);
        persistRefs();
        s.el("zh").focus();
      } else if (incoming.kind === "genre") {
        blend = null;
        s.el("genre").value = incoming.genre;
        if (incoming.scene != null) s.el("scene").value = incoming.scene;
        preset();
      } else if (incoming.kind === "terms") {
        incoming.terms.forEach((i) => {
          s.el("word" + i).ariaPressed = "true";
        });
        generate();
      } else {
        blend = incoming.choices;
        s.el("speed").value = incoming.bpm;
        s.el("free").checked = false;
        const main = orchestrations[blend[0]].genre;
        if (main != null) s.el("genre").value = main;
        selected.clear();
        blend.forEach((id, i) =>
          selected.add(orchestrations[id].instruments[i]),
        );
        if (blend[3] !== 4) {
          selected.add(23);
          selected.add(25);
        }
        tags();
      }
      s.el("incoming").remove();
    });
  }
}
function describe(s) {
  let queue = shuffle(styles),
    item;
  s.html(`<div class="pane">${toolbar(btn("listen", "播放片段", "primary"), btn("next", "换一段"))}
 <p>先写下最容易听见的乐器，再描述鼓点的疏密、声音的远近，以及适合的画面。</p>
 <textarea data-id="description" aria-label="我的描述" placeholder="我听到……"></textarea>
 ${toolbar(btn("reveal", "对照听辨提示"), btn("download", "下载笔记"))}
 <div data-id="answer"></div></div>${note("每段录音的描述单独保存在本机。感受没有标准答案，试着把形容词换成能听到的细节。")}`);
  function next() {
    s.pause();
    if (!queue.length) queue = shuffle(styles);
    item = queue.pop();
    s.el("description").value = read("describe-" + item.i, "");
    s.el("answer").replaceChildren();
    s.el("reveal").disabled = false;
  }
  s.click("next", next);
  s.click("listen", () =>
    s.active() ? s.pause() : playFile(s, trackUrl(item.i)),
  );
  s.on("description", "input", () =>
    write("describe-" + item.i, s.val("description")),
  );
  s.click("reveal", () => {
    const g = genres[item.i];
    s.el("answer").innerHTML =
      `<h3>${item.name} · ${item.en}</h3><p>${g.listen}</p>${note("这类音乐常见的乐器有" + g.instruments.split(" ").join("、") + "。实际片段可能只用了其中几种。")}${toolbar(studyLink(item.id), studyLink("15-4"))}`;
    s.el("reveal").disabled = true;
  });
  s.click("download", () =>
    saveFile(
      "listening-notes.txt",
      styles
        .map((x) => [x, read("describe-" + x.i, "")])
        .filter(([, text]) => text.trim())
        .map(([x, text]) => x.name + " · " + x.en + "\n" + text)
        .join("\n\n") || "还没有保存的笔记。",
      "text/plain;charset=utf-8",
    ),
  );
  next();
}
function vocabulary(s) {
  const words = new Set();
  const find = searchIndex(promptTerms, (row) => row.slice(1, 4));
  s.html(`<div class="pane">
 ${toolbar(select("group", "类型", [["", "全部"], ...[...new Set(promptTerms.map((t) => t[0]))].map((g) => [g, g])], ""), '<input type="search" data-id="search" placeholder="例如空间、warm" aria-label="筛选提示词">', '<span data-id="amount" role="status"></span>')}
 <textarea data-id="phrase" aria-label="选中词组" placeholder="点击下方词条，组合一段英文描述。"></textarea>
 ${toolbar(btn("copy", "复制词组"), btn("clear", "清空"), btn("send", "带入选中的词组"))}</div>
 <div class="dictionary" data-id="terms"></div>`);
  function refresh() {
    const q = keywords(s.val("search")),
      g = s.val("group");
    const subset = find(q).filter(({ item }) => !g || item[0] === g);
    count(subset.length);
    s.el("terms").innerHTML = subset
      .map(({ item }) => {
        const [, zh, en, tip, id] = item;
        const i = promptTerms.indexOf(item);
        return `<div><button data-word="${i}" aria-pressed="${words.has(i)}"><span>${highlight(zh, q)}</span></button><span><strong>${highlight(en, q)}</strong><br>${highlight(tip, q)}</span>${studyLink(id)}</div>`;
      })
      .join("");
  }
  function update() {
    s.el("phrase").value = [...words].map((i) => promptTerms[i][2]).join(", ");
    s.el("copy").disabled = !s.val("phrase");
    s.el("send").disabled = !words.size;
  }
  s.click("send", () => carry("15-0", { kind: "terms", terms: [...words] }));
  s.on("terms", "click", (e) => {
    const b = e.target.closest("[data-word]");
    if (!b) return;
    const i = +b.dataset.word;
    if (words.has(i)) words.delete(i);
    else words.add(i);
    b.ariaPressed = String(words.has(i));
    update();
  });
  const count = bindDictionary(s, "search", refresh);
  s.on("phrase", "input", () => (s.el("copy").disabled = !s.val("phrase")));
  s.click("copy", (e, b) => copy(s.val("phrase"), b));
  s.click("clear", () => {
    words.clear();
    refresh();
    update();
  });
  refresh();
  update();
}
export const views = { brief: assistant, describe, vocabulary };
