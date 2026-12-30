import { batches, quickButton, quickPin } from "../studio/browse.js";
import { rememberEdit } from "../space/last-edit.js";
import { inGroup } from "../data.js";
import { pathFor } from "../routes.js";
import { keywords, searchIndex } from "../search.js";
import {
  btn,
  toolbar,
  range,
  select,
  toggle,
  icon,
  esc,
  link,
  note,
  paintRange,
  options,
} from "../studio/ui.js";
import { phrase } from "../studio/audio.js";
import { makeMix, trackColors, trackNames } from "../studio/score.js";
import { pitch, transpose } from "../studio/music.js";
import { transportUI, transport } from "../studio/transport.js";
import { projectScore, voices } from "../studio/project.js";
import { carry, receive } from "../studio/transfer.js";
import { elements, families, elementById } from "./catalog.js";
import { tone, endFocus, example, excerpt } from "./preview.js";
import {
  pin,
  addPin,
  loadBoards,
  insert,
  blank,
  rain,
  boardTemplates,
  fromTemplate,
  saveBoards,
  assemble,
  describeBoard,
  moodWords,
  lookup,
} from "./boards.js";
import { sounds, soundById } from "../sounds/catalog.js";
import { previewButton } from "../studio/card-audio.js";
import { comparePath } from "../sounds/compare-path.js";
import "./elements.css";

const find = searchIndex(elements, (e) => [
  e.name,
  e.en,
  e.category,
  e.genre,
  e.tip,
  e.pattern,
  e.bpm + " BPM",
]);
const inst = inGroup(2);
function progression(chords, shift) {
  return (
    shift ? transpose(chords.join(" "), shift, shift < 0) : chords.join(" ")
  )
    .split(" ")
    .join(" → ");
}
function ribbon(events, drums, span = 16) {
  const lo = Math.min(...events.map((e) => e.n ?? 0)),
    hi = Math.max(...events.map((e) => e.n ?? 0));
  return (
    '<svg viewBox="0 0 512 42" preserveAspectRatio="none" aria-hidden="true">' +
    events
      .map((e) => {
        const y = drums
          ? { 23: 17, 24: 30, 25: 4 }[e.id]
          : 33 - ((e.n - lo) * 30) / Math.max(1, hi - lo);
        return `<rect x="${(512 * e.at) / span}" y="${y}" width="${drums ? 8 : Math.max(2, (e.len * 512) / span - 1)}" height="5" rx="1.7" opacity="${Math.min(1, 0.44 + e.gain)}" fill="currentColor"/>`;
      })
      .join("") +
    "</svg>"
  );
}
const snippets = new Map();
function mini(e) {
  if (!snippets.has(e.id)) {
    const { events, span } = excerpt(e);
    snippets.set(e.id, ribbon(events, e.track === 3, span));
  }
  return snippets.get(e.id);
}
function browse(s) {
  const roles = ["全部", ...new Set(families.map((f) => f.role))];
  const params = new URLSearchParams(location.search);
  let active = families.some((f) => f.key === params.get("type"))
    ? params.get("type")
    : "";
  s.html(`<div class="sectionHeading"><h1>音乐元素与创作技法</h1>${link("boards", "我的灵感板")}</div>
 <p>从一个节奏或短句开始。点播放快速试听，打开名称看四小节编排，再换音色或带到工作台。</p>
 <div class="elementFilters">
 ${toolbar(...[{ key: "", name: "全部" }, ...families].map((f) => toggle("type" + f.key, f.name + " " + elements.filter((e) => !f.key || f.key === e.family).length)))}
 ${toolbar('<input data-id="query" type="search" aria-label="搜索元素" placeholder="搜索名称、曲风、和弦或用法">', btn("filters", "分类"), toggle("chain", "连续试听"), '<span data-id="amount"></span>')}
 <div class="tools extraFilters">
 <label>最低 BPM <input type="number" min="45" max="190" placeholder="45" data-id="minBpm"></label>
 <label>最高 BPM <input type="number" min="45" max="190" placeholder="190" data-id="maxBpm"></label>
 ${select("role", "用途", roles)}
 ${select("sort", "排序", ["默认", "速度升序", "速度降序", "名称"])}
 ${btn("resetFilters", "清除筛选")}</div>
 </div><div class="pinStatus" role="status"></div><div data-id="list"></div>`);
  s.el("type").parentElement.classList.add("filterSet");
  const list = s.el("list");
  s.el("query").value = params.get("q") || "";
  const batch = batches(
    list,
    (e) => `<div class="elRow" style="--tone:${trackColors[e.track ?? 4]}">
     <button data-id="${e.slug}" aria-label="试听${e.name}">${icon("play")}</button>
     <a href="${pathFor(e.id)}"><strong>${e.name}</strong><small>${e.category} · ${e.genre} · ${e.bpm} BPM</small></a>
     <div class="elRoll">${mini(e)}</div>
     <span>${e.tip}</span>${quickButton(e)}</div>`,
  );
  function filters(open) {
    s.el("filters").ariaExpanded = String(open);
    s.$(".elementFilters").classList.toggle("filtersOpen", open);
    history.replaceState({ ...history.state, filtersOpen: open }, "");
  }
  filters(!!history.state?.filtersOpen);
  s.click("filters", (_, b) => filters(b.ariaExpanded !== "true"));
  s.click(
    "chain",
    (_, b) => (b.ariaPressed = String(b.ariaPressed !== "true")),
  );
  const controls = ["minBpm", "maxBpm", "role", "sort"];
  for (const key of controls) {
    const input = s.el(key);
    if (params.has(key) && /^\d{1,3}$/.test(params.get(key))) {
      input.value = params.get(key);
      if (!input.validity.valid || input.selectedIndex === -1)
        input.value = input.type === "number" ? "" : "0";
    }
    s.on(key, "input", show);
  }
  s.click("resetFilters", () => {
    active = "";
    s.el("query").value = "";
    for (const key of controls)
      s.el(key).value = key.endsWith("Bpm") ? "" : "0";
    show();
  });
  function show() {
    s.pause();
    const q = s.val("query").trim();
    const role = s.num("role") ? roles[s.num("role")] : null;
    const low = s.num("minBpm") || 45,
      high = s.num("maxBpm") || 190;
    const result = find(keywords(q))
      .map((r) => r.item)
      .filter(
        (e) =>
          (!active || active === e.family) &&
          e.bpm >= low &&
          e.bpm <= high &&
          (!role || families.find((f) => f.key === e.family).role === role),
      );
    const sort = s.num("sort");
    if (sort)
      result.sort((a, b) =>
        sort === 3
          ? a.name.localeCompare(b.name, "zh")
          : (a.bpm - b.bpm) * (sort === 1 ? 1 : -1),
      );
    const next = new URLSearchParams();
    if (params.get("goal") === "5") next.set("goal", "5");
    if (active) next.set("type", active);
    for (const key of controls) if (s.num(key)) next.set(key, s.val(key));
    if (q) next.set("q", q);
    history.replaceState(
      history.state,
      "",
      location.pathname + (next.size ? "?" + next : ""),
    );
    for (const key of ["", ...families.map((f) => f.key)])
      s.el("type" + key).ariaPressed = String(active === key);
    s.el("amount").textContent = result.length + " 条";
    s.el("filters").textContent =
      (families.find((f) => f.key === active)?.name || "筛选") +
      (controls.some((k) => s.num(k)) ? " · 已选" : "");
    s.$(".pinStatus").textContent = "";
    batch.reset(
      result,
      note(
        low > high
          ? "最低 BPM 不能高于最高 BPM。"
          : "没有找到匹配的元素。试试清空搜索或减少筛选条件。",
      ),
    );
  }
  for (const key of ["", ...families.map((f) => f.key)])
    s.click("type" + key, () => {
      active = key;
      show();
    });
  s.on("query", "input", show);
  s.on(list, "click", (evt) => {
    const b = evt.target.closest("button");
    if (!b) return;
    if (b.dataset.quick) return quickPin(b, s.$(".pinStatus"));
    if (b.ariaPressed === "true") return s.pause();
    const e = elementById.get("element:" + b.dataset.id),
      { events, span } = excerpt(e);
    return phrase(s, events, {
      bpm: e.bpm,
      key: e.slug,
      stopLabel: "",
      beats: span,
      onEnd: () => {
        if (
          s.signal.aborted ||
          !b.isConnected ||
          s.el("chain").ariaPressed !== "true"
        )
          return;
        const next = batch.at([...list.children].indexOf(b.parentElement) + 1);
        if (next) {
          next.click();
          next.scrollIntoView({ block: "nearest" });
        }
      },
    });
  });
  show();
}
function scoreGrid(parts) {
  return parts
    .slice(0, 4)
    .map(
      (p, i) =>
        `<div class="elLine" style="--tone:${trackColors[i]}"><strong>${trackNames[i]}</strong><div class="elRoll">${ribbon(p.events, p.drums)}</div></div>`,
    )
    .join("");
}
function detail(s, e) {
  const idx = elements.indexOf(e),
    mix = makeMix(4);
  const group = pathFor("elements") + "?type=" + e.family;
  const offered = e.track === 1 ? [0, 2, 9, 13, 26, 28] : voices;
  const params = new URLSearchParams(location.search);
  const parse = (key, min, max, initial) =>
    params.has(key) &&
    Number.isInteger(+params.get(key)) &&
    +params.get(key) >= min &&
    +params.get(key) <= max
      ? +params.get(key)
      : initial;
  const bpm = parse("bpm", 45, 190, e.bpm);
  const voice =
    offered.includes(+params.get("voice")) && params.has("voice")
      ? +params.get("voice")
      : tone(e);
  const shift = parse("shift", -12, 12, 0);
  const hasVoice = e.track !== 2 && e.track !== 3;
  const isolated = e.track != null;
  let solo = isolated,
    original = false;
  s.html(`<div class="sectionHeading"><a href="${group}">${icon("back")} ${e.category}</a>${link("boards", "我的灵感板")}</div>
 <h1>${e.name}</h1><small>${e.en} · ${e.genre}</small><p>${e.tip}</p>
 <div class="pane">
 ${toolbar(isolated ? toggle("only", "单独听" + trackNames[e.track], true) : "", toggle("full", "放入合奏", !isolated), toggle("before", "处理前"), endFocus(e) ? btn("last", "从第 3 小节听") : "")}
 ${transportUI(bpm)}
 <div class="elScore" data-id="score"></div>
 <p data-id="readout"></p>
 ${toolbar(
   hasVoice
     ? select(
         "voice",
         e.track === 1 ? "和声音色" : "主奏音色",
         offered.map((n) => [n, inst[n].name]),
         voice,
       )
     : "",
   e.track !== 3 ? range("shift", "全曲移调", -12, 12, shift, 1, " 半音") : "",
 )}
 ${note("每列是一小节，点小节跳转。处理前使用相同速度与音色的基础编排。" + (endFocus(e) ? "变化集中在第 4 小节。" : ""))}
 ${toolbar(...[0, 1, 2, 3].map((i) => toggle("bar" + i, "第 " + (i + 1) + " 小节")))}
 </div>
 ${toolbar(btn("send", "带到工作台", "primary"), btn("pin", "加入灵感板"), link("boards", "查看灵感板"))}
 <p class="explain" data-id="summary"></p>
 <footer>${link(elements.at(idx - 1).id, "上一篇 · " + elements.at(idx - 1).name)}${link(elements[(idx + 1) % elements.length].id, "下一篇 · " + elements[(idx + 1) % elements.length].name)}</footer>`);
  const settings = () => ({
    bpm: s.num("tempo"),
    shift: e.track === 3 ? 0 : s.num("shift"),
    voice: hasVoice ? s.num("voice") : 0,
  });
  const score = s.el("score");
  const current = () => example(e, settings(), original);
  const summary = () => {
    const v = settings();
    return (
      {
        beat: "替换四小节鼓点",
        chords: "替换四小节和弦，低音随和弦更新",
        motif: "替换四小节旋律",
        bass: "用新低音型跟随当前和弦",
        comp: "用新织体演奏当前和弦",
        fill: "替换第 4 小节的过门位置",
        arrange: "按段改变四轨的演奏力度",
        turn: "处理末小节的衔接",
      }[e.family] +
      (hasVoice
        ? "，" + (e.track === 1 ? "和声" : "主奏") + "换为" + inst[v.voice].name
        : "") +
      (e.track !== 3 ? "，全曲移调 " + v.shift + " 半音" : "")
    );
  };
  function draw(parts) {
    score.innerHTML = scoreGrid(parts);
    const line = parts[e.track ?? 0].events;
    const notes = line
      .filter((n) => n.at < 4 && n.n != null)
      .map((n) => pitch(n.n));
    s.el("readout").textContent = original
      ? "基础编排 · 未加入当前元素"
      : e.family === "chords"
        ? progression(e.pattern.split(" "), settings().shift)
        : e.track === 3
          ? "从上到下是踩镲、军鼓、底鼓。"
          : e.track == null
            ? "听四个声部如何交接，切到「处理前」比较。"
            : "第一小节 · " + notes.join("  ");
    s.el("summary").textContent =
      summary() + "。带入的是处理后的版本，应用前可取消。";
  }
  function mode() {
    mix.forEach((m, i) => (m.mute = solo && e.track !== i));
    if (isolated) s.el("only").ariaPressed = String(solo && !original);
    s.el("full").ariaPressed = String(!solo && !original);
    s.el("before").ariaPressed = String(original);
    s.all(".elLine").forEach((el, i) =>
      el.classList.toggle("dimmed", mix[i].mute),
    );
  }
  draw(current());
  mode();
  const control = transport(s, {
    getScore: current,
    getMix: () => mix,
    ready: (_, parts) => {
      draw(parts);
      mode();
    },
    paint: (at) => {
      score.style.setProperty("--at", (at / 16) * 100 + "%");
      for (let i = 0; i < 4; i++)
        s.el("bar" + i).ariaPressed = String(Math.floor(at / 4) === i);
    },
  });
  function change(choice) {
    const was = original;
    if (choice !== "before") solo = choice === "only";
    original = choice === "before";
    mode();
    if (was !== original) control.rebuild();
    else control.mix();
  }
  for (const key of ["only", "full", "before"])
    if (s.el(key)) s.click(key, () => change(key));
  for (let i = 0; i < 4; i++) s.click("bar" + i, () => control.seekTo(i / 4));
  if (endFocus(e)) {
    control.seekTo(0.5);
    s.click("last", () => {
      control.seekTo(0.5);
      if (!s.active()) s.el("listen").click();
    });
  }
  function rememberSettings() {
    history.replaceState(
      history.state,
      "",
      location.pathname +
        "?" +
        new URLSearchParams(settings()) +
        (params.get("goal") === "5" ? "&goal=5" : ""),
    );
    s.el("pin").textContent = "加入灵感板";
  }
  s.on("tempo", "input", rememberSettings);
  if (hasVoice)
    s.on("voice", "change", () => {
      rememberSettings();
      control.rebuild();
    });
  if (e.track !== 3)
    s.on("shift", "input", () => {
      rememberSettings();
      control.rebuild(90);
    });
  s.click("pin", (_, b) => addPin(pin(e.id, settings()), b));
  s.click("send", () =>
    carry("11-1", {
      type: "element",
      id: e.id,
      name: e.name,
      ...settings(),
      summary: summary(),
    }),
  );
}
export function renderElements(s, id, stopCard) {
  if (id === "boards") boards(s, stopCard);
  else if (id === "elements") browse(s);
  else detail(s, elementById.get(id));
}

function boards(s, stopCard) {
  const data = loadBoards();
  let board = data.boards[data.active],
    mix = [];
  const pool = [...elements, ...inst, ...inGroup(5), ...sounds];
  const search = searchIndex(pool, (e) => [
    e.name,
    e.en,
    e.genre ?? "",
    e.category ?? "",
    e.tip ?? "",
  ]);
  const kind = (e) =>
    e.g === 2
      ? "乐器"
      : e.g === 5
        ? "曲风"
        : soundById.has(e.id)
          ? "声音"
          : "元素";
  s.html(`<div class="sectionHeading"><h1>我的灵感板</h1>${link("elements", "音乐元素库")}</div>
 ${toolbar(select("board", "当前主题", []), btn("new", "新建"), btn("delete", "删除"))}
 ${toolbar(select("template", "灵感模板", [[-1, "雨夜城市"], ...boardTemplates.map((t, i) => [i, t[0]])], -1), btn("rain", "从模板新建"))}
 <p class="explain" data-id="templateInfo"></p>
 <div class="pane">
 ${toolbar('<input data-id="title" type="text" maxlength="48" aria-label="主题名称">', range("shift", "全曲移调", -12, 12, 0, 1, " 半音"))}
 ${toolbar(toggle("noDrums", "关闭鼓组"))}
 <div data-id="moods" class="tools">${Object.keys(moodWords)
   .map((m, i) => toggle("mood" + i, m))
   .join("")}</div>
 <textarea rows="2" maxlength="1500" data-id="notes" aria-label="创作笔记" placeholder="记下画面、情绪或编曲想法"></textarea>
 ${transportUI(100)}
 <div data-id="score" class="elScore"></div>
 <p data-id="fallback" class="explain"></p>
 <div class="tools" hidden data-id="error">部分声音轨无法播放。${btn("retry", "重试音源")}</div>
 ${toolbar(btn("create", "创建工程", "primary"), btn("prompt", "写双语提示词"))}</div>
 <h3>编排与参考</h3>
 ${note("同类按顺序取第一条，过门叠在节奏上。支持的乐器可替换主奏，曲风、对比和仅试听素材只用作参考。组合统一使用板上的速度和移调。")}
 <div data-id="rows"></div>
 <div class="pane">
 <h3>添加素材</h3>
 ${toolbar(select("filter", "类型", ["全部", "元素", "声音", "乐器", "曲风"]), '<input type="search" data-id="query" placeholder="搜索雨声、爵士、钢琴…" aria-label="查找灵感素材">')}
 <div data-id="results"></div>
 ${btn("more", "显示更多")}
 </div>
 ${note("灵感板和笔记只保存在当前浏览器。进入其他页面时，加入灵感板会放入当前主题。")}`);
  let switching = false;
  const save = () => {
    if (saveBoards(data) && !switching)
      rememberEdit("boards", { index: data.active });
  };
  function updateMenu() {
    s.el("board").innerHTML = options(
      data.boards.map((b) => b.name || "未命名"),
      data.active,
    );
  }
  const getScore = () => projectScore(assemble(board).project);
  const control = transport(s, {
    getScore,
    getMix: () => mix,
    ready: (_, parts) => {
      s.el("error").hidden = !parts.some((p) => p.unavailable);
    },
    paint: (at) =>
      s.el("score").style.setProperty("--at", (at / 16) * 100 + "%"),
  });
  s.on("listen", "click", stopCard);
  s.click("retry", () => control.rebuild());
  function rebuild(delay = 0) {
    const { project, status } = assemble(board);
    const parts = projectScore(project);
    mix = [
      ...makeMix(4),
      ...(project.clips || []).map((c) => ({
        volume: c.volume,
        pan: c.pan,
        mute: false,
        solo: false,
      })),
    ];
    mix[3].mute = board.noDrums === true;
    s.el("noDrums").ariaPressed = String(mix[3].mute);
    s.el("noDrums").textContent = mix[3].mute ? "鼓组已关闭" : "鼓组已开启";
    s.el("score").innerHTML = scoreGrid(
      parts.map((p, i) => (mix[i].mute ? { ...p, events: [] } : p)),
    );
    s.el("fallback").textContent =
      "四小节合奏 · " +
      progression(project.chords, board.shift) +
      " · " +
      inst[project.voice].name +
      " · " +
      (project.clips?.length || 0) +
      " 条声音轨。未选的声部沿用工作台示例。";
    s.el("rows").innerHTML =
      board.rows
        .map((r, i) => {
          const item = lookup(r.id);
          const pair = r.id === "sound-compare";
          const href = pair
            ? comparePath(r.a, r.b) + "&levels=" + r.levels.join(",")
            : pathFor(r.id) +
              (r.bpm
                ? "?" +
                  new URLSearchParams({
                    bpm: r.bpm,
                    shift: r.shift,
                    voice: r.voice,
                  })
                : "");
          const name = pair
            ? lookup(r.a).name + " / " + lookup(r.b).name
            : item.name;
          const info = pair
            ? "A / B · " + r.levels.join("% / ") + "%"
            : (item.family ? item.category : kind(item)) +
              (r.bpm
                ? " · " +
                  r.bpm +
                  " BPM" +
                  (r.shift ? " · " + r.shift + " 半音" : "") +
                  (item.track !== 3 && item.track !== 2 && r.voice != null
                    ? " · " + inst[r.voice].name
                    : "")
                : "");
          return `<div class="boardRow" data-index="${i}"><div><a href="${esc(href)}"><strong>${esc(name)}</strong></a><small>${info} · ${status.get(r)}</small></div>
    <input type="text" value="${esc(r.note)}" aria-label="${esc(name)}备注" maxlength="200" placeholder="写备注">
    <div class="boardTools">${!pair && !item.family ? previewButton(item) : ""}
    <button data-move="-1" aria-label="上移${esc(name)}" ${i ? "" : "disabled"}>↑</button><button data-move="1" aria-label="下移${esc(name)}" ${i === board.rows.length - 1 ? "disabled" : ""}>↓</button>
    <button data-remove>移除</button></div></div>`;
        })
        .join("") || note("从下面添加素材，或试试上方的「雨夜城市」。");
    control.rebuild(delay);
    save();
    list();
  }
  function updateMoods() {
    Object.keys(moodWords).forEach(
      (m, i) =>
        (s.el("mood" + i).ariaPressed = String(board.moods.includes(m))),
    );
  }
  function choose(i, viewOnly = false) {
    switching = viewOnly;
    stopCard();
    s.interrupt();
    control.seekTo(0);
    data.active = i;
    board = data.boards[i];
    updateMenu();
    updateMoods();
    s.el("title").value = board.name;
    s.el("notes").value = board.notes;
    for (const [key, value] of [
      ["tempo", board.bpm],
      ["shift", board.shift],
    ]) {
      s.el(key).value = value;
      paintRange(s.el(key));
    }
    s.el("delete").textContent = "删除";
    rebuild();
    switching = false;
  }
  s.on("board", "change", () => choose(s.num("board"), true));
  s.click("new", () => {
    choose(data.boards.push(blank("灵感 " + (data.boards.length + 1))) - 1);
    s.el("title").select();
  });
  const newBoard = () =>
    s.num("template") === -1 ? rain() : fromTemplate(s.num("template"));
  function templateInfo() {
    const b = newBoard();
    s.el("templateInfo").textContent =
      b.bpm +
      " BPM · " +
      (b.noDrums ? "无鼓 · " : "") +
      b.notes +
      " 新建会保留当前主题。";
  }
  s.on("template", "change", templateInfo);
  templateInfo();
  s.click("noDrums", () => {
    board.noDrums = !board.noDrums;
    rebuild();
  });
  s.click("rain", () => choose(data.boards.push(newBoard()) - 1));
  s.click("delete", (_, b) => {
    if (b.textContent !== "确认删除") {
      b.textContent = "确认删除";
      setTimeout(() => (b.textContent = "删除"), 3000);
      return;
    }
    data.boards.splice(data.active, 1);
    if (!data.boards.length) data.boards.push(blank());
    choose(0);
  });
  s.on("title", "input", () => {
    board.name = s.val("title");
    updateMenu();
    save();
  });
  s.on("notes", "input", () => {
    board.notes = s.val("notes");
    save();
  });
  s.on("tempo", "input", () => {
    board.bpm = s.num("tempo");
    save();
  });
  s.on("shift", "input", () => {
    board.shift = s.num("shift");
    rebuild(100);
  });
  Object.keys(moodWords).forEach((m, i) =>
    s.click("mood" + i, () => {
      board.moods = board.moods.includes(m)
        ? board.moods.filter((x) => x !== m)
        : [...board.moods, m];
      save();
      updateMoods();
    }),
  );
  s.on("rows", "input", (e) => {
    board.rows[e.target.closest("[data-index]").dataset.index].note =
      e.target.value;
    save();
  });
  s.on("rows", "click", (e) => {
    const b = e.target.closest("[data-move],[data-remove]");
    if (!b) return;
    const i = +b.closest("[data-index]").dataset.index;
    const [r] = board.rows.splice(i, 1);
    if (b.dataset.move) board.rows.splice(i + Number(b.dataset.move), 0, r);
    rebuild();
  });
  let limit = 8;
  function list() {
    const choice = s.el("filter").selectedOptions[0].textContent;
    const hits = search(keywords(s.val("query")))
      .map((x) => x.item)
      .filter((x) => choice === "全部" || kind(x) === choice);
    s.el("results").innerHTML =
      hits
        .slice(0, limit)
        .map(
          (item) =>
            `<div class="boardResult"><a href="${pathFor(item.id)}">${esc(item.name)} <small>${item.family ? item.category : kind(item)}</small></a><button data-add="${item.id}" ${board.rows.some((r) => r.id === item.id) ? "disabled" : ""}>${board.rows.some((r) => r.id === item.id) ? "已加入" : "加入"}</button></div>`,
        )
        .join("") || note("没有匹配的素材。");
    s.el("more").hidden = hits.length <= limit;
  }
  s.click("more", () => {
    limit += 16;
    list();
  });
  for (const k of ["filter", "query"])
    s.on(k, "input", () => {
      limit = 8;
      list();
    });
  s.on("results", "click", (e) => {
    const b = e.target.closest("[data-add]");
    if (!b) return;
    const id = b.dataset.add;
    if (!board.rows.some((r) => r.id === id)) {
      insert(board, pin(id));
      rebuild();
    }
  });
  s.click("create", () => {
    const { project, status } = assemble(board);
    carry("11-1", {
      type: "board",
      name: board.name,
      project,
      summary: [...status]
        .map(([r, label]) => (lookup(r.id)?.name ?? "声音对比") + " · " + label)
        .join("，"),
    });
  });
  s.click("prompt", () => carry("15-0", describeBoard(board)));
  const resume = new URLSearchParams(location.search).get("resume");
  const incoming =
    receive("boards") ??
    (/^\d+$/.test(resume) ? { type: "board", index: +resume } : null);
  choose(
    incoming?.type === "board" && data.boards[incoming.index]
      ? incoming.index
      : data.active,
    true,
  );
  list();
}
