import { carry } from "../transfer.js";
import { sectionDraft } from "../dissection/draft.js";
import { inGroup } from "../../data.js";
import { pieces } from "../dissection/pieces.js";
import { chordsFor, leadFor, scoreFor } from "../dissection/score.js";
import { harmony, makeMix, trackColors, gainFor } from "../score.js";
import { pitch } from "../music.js";
import {
  btn,
  check,
  icon,
  link,
  player,
  range,
  select,
  time,
  toggle,
  toolbar,
} from "../ui.js";
import { transport } from "../transport.js";
import "../dissection/view.css";

const instruments = inGroup(2);
const instrument = (id) => instruments[id].name;
const toneNames = {
  C: "大三和弦由 C、E、G 构成",
  Cmaj7: "大七度给大三和弦加了一点悬念",
  C7: "降七音让和声倾向 F",
  Dm: "小三度使色彩转暗",
  Dm7: "七音 C 让和声更柔和",
  D7: "升高的 F 把听觉引向 G",
  Em: "和 C 共同保留 E、G",
  Em7: "比 Em 多了高音 D",
  E7: "升高的 G 把听觉引向 A",
  F: "与 C 大三和弦共享 C 音",
  Fmaj7: "高音 E 与上方的 F 只差半音",
  Fm: "A 降半音使色彩转暗",
  F7: "降七音带来蓝调色彩",
  G: "根音 G 指向 C",
  Gsus4: "用 C 挂住第三音的位置",
  G7: "B 与 F 的张力期待解决",
  Am: "与 C 大三和弦共享 C 和 E",
  Am7: "在 Am 上叠加 G",
  A7: "升高的 C 把听觉引向 D",
  Bdim: "两个小三度叠起，听感不稳定",
  "B♭": "降 B 改变自然音阶的颜色",
  "A♭": "降 A 与 C 相隔大三度",
  Cm: "把 E 降半音，明亮感收起",
};
function chordText(chords, bar, part) {
  const key = chords[bar],
    next = chords[bar + 1];
  const played = part.events.filter(
    (e) => e.at >= 4 * bar && e.at < 4 * bar + 4,
  );
  const notes = [...new Set(played.map((e) => pitch(e.n, false)))];
  const role = !next
    ? "在这里结束全曲"
    : key === next
      ? "下一小节继续停留"
      : {
          "G7-C": "属七和弦回到主和弦",
          "G-C": "从属和弦落回主和弦",
          "E7-Am": "从大三度的紧张感回到小和弦",
          "Dm7-G7": "准备进入属七和弦",
          "G7-Cmaj7": "回到主和弦，保留大七度色彩",
          "Gsus4-G": "挂留音 C 下行到 B",
        }[key + "-" + next] || "接下来转到 " + next;
  return notes.length
    ? notes.join(" · ") +
        "　" +
        (notes.length === 2 ? "伴奏只弹根音与五度" : toneNames[key]) +
        "，" +
        role +
        "。"
    : "和声轨休止，和弦标记供低音与旋律参考。";
}

function roll(part) {
  const notes = part.regions || part.events;
  const tones = notes.map((e) => e.n ?? 0);
  const lo = Math.min(...tones),
    span = Math.max(1, Math.max(...tones) - lo);
  return (
    '<svg aria-hidden="true" viewBox="0 0 1024 44" preserveAspectRatio="none">' +
    notes
      .map((e) => {
        const y = part.regions
          ? 15
          : part.drums
            ? ({ 24: 32, 29: 32, 23: 19, 25: 6 }[e.id] ?? 19)
            : 35 - (30 * (e.n - lo)) / span;
        const width = part.drums ? 4 : Math.max(3, e.len * 16 - 1);
        return (
          '<rect x="' +
          e.at * 16 +
          '" y="' +
          y +
          '" width="' +
          width +
          '" height="' +
          (part.regions ? 14 : 5) +
          '" rx="2" fill="currentColor" opacity="' +
          Math.min(1, 0.48 + e.gain) +
          '"/>'
        );
      })
      .join("") +
    "</svg>"
  );
}
function dissect(s, item) {
  const piece = pieces[item.i],
    original = chordsFor(piece),
    primary = leadFor(piece),
    mix = makeMix();
  const available = [
    ...new Set([primary, 0, 2, 5, 14, 16, 18, 26, 68, 80, 81, 82, 83]),
  ];
  let changes = [...original],
    lead = primary,
    compare = false;
  let parts = scoreFor(piece),
    playingChords = original;
  let lastBar = -1;
  const bars = original.length;
  const perSection = bars / piece.sections.length;
  const labels = piece.sections.map(
    (d, i) =>
      '<button data-id="section' +
      i +
      '"><strong>' +
      d.name +
      "</strong><span>" +
      d.mood +
      "</span></button>",
  );
  s.html(`<div class="dissection">
 <div class="pane dsDeck">
 ${toolbar(player(), btn("rewind", icon("reset") + "回到开头"), range("tempo", "BPM", 45, 180, piece.bpm), check("loop", "循环当前段"))}
 <div class="seekLine"><span data-id="clock"></span><strong data-id="liveChord"></strong><input type="range" aria-label="播放位置" data-id="seek" min="0" max="100" step="0.01" value="0"><span class="readout" data-id="where"></span></div>
 <div class="dsSections">${labels.join("")}</div>
 <p data-id="cue"></p>
 <div data-id="missing" class="tools" hidden>底噪暂时无法播放，其他声部仍可用。${btn("retryBed", "重试底噪")}</div>
 <div class="dsRows">${parts
   .map(
     (
       part,
       i,
     ) => `<div class="dsRow" data-row="${i}" style="--tone:${trackColors[i]}">
 <div><strong>${part.name}</strong> <span data-id="inst${i}"></span></div>
 <button type="button" class="dsRoll" data-id="lane${i}" aria-label="${part.name}全曲音符，点击定位"></button>
 <div class="dsSwitches">${toggle("mute" + i, "静音")}${toggle("solo" + i, "独听")}</div></div>`,
   )
   .join("")}</div>
 <div class="dsActions">${btn("all", "听全部")}<span data-id="mixInfo"></span></div>
 </div>
 <div class="pane dsDetail">
 <div class="dsHeading"><h3 data-id="measure"></h3><span data-id="harmony"></span></div>
 <div data-id="closeUp"></div>
 <div class="dsBars">${original.map((_, i) => btn("bar" + i, "")).join("")}</div>
 <p class="explain">点和弦跳到对应小节。横线越高，音越高，越长代表时值越长。${parts[3].drums ? (parts[3].instrument === 24 || parts[3].instrument === 29 ? "节拍从上到下是踩镲、军鼓和" + instrument(parts[3].instrument) + "，深色表示重音。" : "节拍的深浅表示力度。") : "拨弦维持脉搏。"}</p>
 </div>
 <div class="pane">
 <h3>换一种编法</h3>
 ${toolbar(
   select(
     "voice",
     "主奏",
     available.map((id) => [id, instrument(id)]),
     primary,
   ),
   select(
     "target",
     "改和弦",
     original.map((_, i) => "第 " + (i + 1) + " 小节"),
   ),
   select(
     "chord",
     "换成",
     Object.keys(harmony).map((c) => [c, c]),
     original[0],
   ),
 )}
 ${toolbar(btn("audition", icon("play") + "从这小节听"), toggle("original", "对照原版"), btn("resetScore", "还原编曲"))}
 <p class="explain" data-id="diff"></p>
 <div data-id="sources" class="tools"></div>
 <h3>改写一个段落</h3>
 ${toolbar(
   select(
     "excerpt",
     "四小节",
     piece.sections.map((x) => x.name),
   ),
   check("followExcerpt", "跟随播放", true),
   btn("takeSection", "带到工作台", "primary"),
 )}
 <p class="explain">${piece.lead >= 80 ? "这首曲子的原主奏采用合成音色示范。" : ""}带走当前版本的主奏、和弦与速度。音符按十六分网格落位，伴奏在工作台重建。点缀、底噪和临时独听不带入。</p>
 </div></div>`);
  const deck = s.$(".dsDeck"),
    lanes = s.all(".dsRoll"),
    rows = s.all(".dsRow");
  const sections = s.all(".dsSections button"),
    buttons = s.all(".dsBars button");
  const beats = bars * 4;
  function drawScore() {
    const ids = new Set();
    parts.forEach((part, i) => {
      const inst = part.clip
        ? "空调风道"
        : part.drums && part.instrument !== 59 && part.instrument !== 72
          ? part.instrument === 29
            ? "鼓机组合"
            : "鼓组"
          : instrument(part.instrument);
      s.el("inst" + i).textContent = inst;
      lanes[i].innerHTML = roll(part);
      for (const e of part.events) ids.add(e.id);
    });
    s.el("sources").innerHTML =
      "<span>认识音源</span>" +
      [...ids].map((id) => link("2-" + id, instrument(id))).join("") +
      (parts[4].clip ? link(parts[4].clip.id, "空调风道") : "");
    buttons.forEach((b, i) => {
      const c = playingChords[i];
      b.innerHTML = "<span>" + (i + 1) + "</span>" + c;
      b.ariaLabel = "第 " + (i + 1) + " 小节 " + c;
      b.classList.toggle("dsEdited", c !== original[i]);
    });
    lastBar = -1;
  }
  drawScore();
  const zoom = s.el("closeUp");
  function detail(bar) {
    const start = bar * 4;
    const lanes = [0, 2, 3].map((i) => {
      const part = parts[i];
      const notes = part.events.filter(
        (e) => e.at >= start && e.at < start + 4,
      );
      const events = notes
        .map((e) => {
          const drum = part.drums;
          const y = drum
            ? ({ 25: 1, 23: 15, 24: 29, 29: 29 }[e.id] ?? 15)
            : Math.min(32, Math.max(0, (i === 2 ? 52 : 77) - e.n) * 1.55);
          const label = drum ? instrument(e.id) : pitch(e.n);
          const width = drum ? 3 : Math.min(e.len, 4 - (e.at - start)) * 25;
          return `<i title="${label}" class="${width < 10 ? "dsShort" : ""}" style="left:${(e.at - start) * 25}%;top:${y}px;width:${width}%;opacity:${drum ? Math.min(1, 0.38 + e.gain) : 1}">${drum ? "" : label}</i>`;
        })
        .join("");
      return `<div class="dsZoom" style="--tone:${trackColors[i]}"><span>${part.name}</span><div>${events || "<small>休止</small>"}</div></div>`;
    });
    zoom.innerHTML =
      '<div class="dsBeat"><span>拍</span><span>1</span><span>2</span><span>3</span><span>4</span></div>' +
      lanes.join("");
  }
  function excerptAt(i) {
    s.el("excerpt").value = i;
    s.el("takeSection").textContent =
      "带走" +
      piece.sections[i].name +
      " · 第 " +
      (i * perSection + 1) +
      "–" +
      (i + 1) * perSection +
      " 小节";
  }
  function paint(at) {
    const bar = Math.floor(at / 4),
      section = Math.floor(bar / perSection);
    deck.style.setProperty("--head", (at / beats) * 100 + "%");
    zoom.style.setProperty("--beat", (at % 4) * 25 + "%");
    const bpm = s.num("tempo");
    const clock = time((at * 60) / bpm) + " / " + time((beats * 60) / bpm);
    if (s.el("clock").textContent !== clock) s.el("clock").textContent = clock;
    if (lastBar === bar) return;
    lastBar = bar;
    if (s.el("followExcerpt").checked) excerptAt(section);
    const d = piece.sections[section];
    sections.forEach((b, i) => (b.ariaPressed = String(i === section)));
    buttons.forEach((b, i) => (b.ariaPressed = String(i === bar)));
    s.el("cue").textContent =
      (playingChords.some((c, k) => c !== original[k]) ||
      parts[0].instrument !== primary
        ? "原版听辨 · "
        : "") + d.cue;
    s.el("liveChord").textContent = playingChords[bar];
    s.el("measure").textContent =
      "第 " + (bar + 1) + " 小节 · " + playingChords[bar];
    s.el("harmony").textContent = chordText(playingChords, bar, parts[1]);
    rows.forEach((row, i) => {
      const p = parts[i];
      const present = (p.regions || p.events).some(
        (e) => e.at < (bar + 1) * 4 && e.at + e.len > bar * 4,
      );
      row.classList.toggle("dsRest", !present);
    });
    detail(bar);
    mixInfo();
  }
  function mixInfo() {
    const enabled = parts.filter(
      (p, i) => gainFor(mix, i) > 0 && !p.unavailable,
    );
    const here = enabled.some((p) =>
      (p.regions || p.events).some(
        (e) => e.at < (lastBar + 1) * 4 && e.at + e.len > lastBar * 4,
      ),
    );
    s.el("mixInfo").textContent = !enabled.length
      ? "没有启用可播放的声部"
      : !here
        ? "所选声部本小节休止"
        : mix.some((t) => t.solo)
          ? "正在独听" + parts[mix.findIndex((t) => t.solo)].name
          : "点音轨定位，浅色的声部本小节休止。";
  }
  const control = transport(s, {
    beats,
    getScore: () =>
      scoreFor(piece, compare ? original : changes, compare ? primary : lead),
    getMix: () => mix,
    loopBounds(pos) {
      const n = Math.floor(pos * sections.length);
      return [n / sections.length, (n + 1) / sections.length];
    },
    ready(buffers, tracks) {
      parts = tracks;
      playingChords = [...(compare ? original : changes)];
      drawScore();
      s.el("missing").hidden = !parts.some((p) => p.unavailable);
    },
    paint,
  });
  s.click("retryBed", () => {
    control.rebuild();
  });
  function sync() {
    mix.forEach((t, i) => {
      rows[i].classList.toggle("dsQuiet", !gainFor(mix, i));
      for (const k of ["mute", "solo"]) {
        const button = s.el(k + i);
        button.ariaPressed = String(t[k]);
        button.ariaLabel = parts[i].name + button.textContent;
      }
    });
    control.mix();
    mixInfo();
  }
  function target(bar) {
    s.el("target").value = bar;
    s.el("chord").value = changes[bar];
  }
  function jump(bar) {
    target(bar);
    control.seekTo(bar / bars);
  }
  sections.forEach((b, i) =>
    s.on(b, "click", () => {
      jump(i * perSection);
    }),
  );
  s.on("excerpt", "change", () => {
    s.el("followExcerpt").checked = false;
    excerptAt(s.num("excerpt"));
  });
  s.on("followExcerpt", "change", () => {
    if (s.el("followExcerpt").checked)
      excerptAt(Math.max(0, Math.floor(lastBar / perSection)));
  });
  s.click("takeSection", () => {
    const i = s.num("excerpt");
    const project = sectionDraft(
      piece,
      i,
      compare ? original : changes,
      compare ? primary : lead,
      s.num("tempo"),
    );
    carry("11-1", {
      type: "project",
      name: piece.name + " · " + piece.sections[i].name,
      summary: "将选中段落的旋律与和弦载入四小节工作台，伴奏重新编排",
      project,
    });
  });
  buttons.forEach((b, i) => s.on(b, "click", () => jump(i)));
  lanes.forEach((lane, i) => {
    s.on(lane, "click", (e) => {
      const box = lane.getBoundingClientRect();
      const pos = e.detail
        ? Math.min(0.9999, Math.max(0, (e.clientX - box.left) / box.width))
        : 0;
      target(Math.floor(pos * bars));
      control.seekTo(pos);
    });
    s.click("mute" + i, () => {
      mix[i].mute = !mix[i].mute;
      mix.forEach((t) => (t.solo = false));
      sync();
    });
    s.click("solo" + i, () => {
      const on = !mix[i].solo;
      mix.forEach((t, j) => (t.solo = on && i === j));
      mix[i].mute = false;
      sync();
    });
  });
  s.click("all", () => {
    mix.forEach((t) => {
      t.mute = false;
      t.solo = false;
    });
    sync();
  });
  sync();
  s.click("rewind", () => target(0));
  s.on("seek", "input", () =>
    target(Math.min(bars - 1, Math.floor(control.position * bars))),
  );
  function edits() {
    const diff = changes.flatMap((c, i) =>
      c === original[i]
        ? []
        : ["第 " + (i + 1) + " 小节 " + original[i] + " → " + c],
    );
    if (lead !== primary)
      diff.unshift(instrument(primary) + " → " + instrument(lead));
    s.el("diff").textContent = diff.length
      ? (compare ? "正在听原版。" : "正在用改编版。") + diff.join("，")
      : "改动后可以在同一位置切回原版。速度和静音设置保持不变。";
    s.el("original").disabled = s.el("resetScore").disabled = !diff.length;
    s.el("original").ariaPressed = String(compare);
    s.el("original").textContent = compare ? "回到改编" : "对照原版";
  }
  edits();
  function update(originalMode = false) {
    compare = originalMode;
    edits();
    control.rebuild();
  }
  s.on("voice", "change", () => {
    lead = s.num("voice");
    update();
  });
  s.on("target", "change", () => target(s.num("target")));
  s.on("chord", "change", () => {
    changes[s.num("target")] = s.val("chord");
    update();
  });
  s.click("original", () => update(!compare));
  s.click("resetScore", () => {
    changes = [...original];
    lead = primary;
    s.el("voice").value = lead;
    target(s.num("target"));
    update();
  });
  s.click("audition", () => {
    jump(s.num("target"));
    if (!s.active()) s.el("listen").click();
  });
}
export const views = { dissect };
