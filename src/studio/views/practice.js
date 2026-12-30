import { receive } from "../transfer.js";
import { drills } from "../../practice/catalog.js";
import {
  eventsFor,
  kit,
  label,
  levels,
  materials,
  mixes,
  position,
  questions,
  scoreAnswer,
  singingResult,
} from "../../practice/questions.js";
import { soundById } from "../../sounds/catalog.js";
import {
  context,
  loadBuffer,
  microphone,
  phrase,
  routed,
  stopSource,
} from "../audio.js";
import { detectPitch } from "../dsp.js";
import { createEffect } from "../effects.js";
import { keyboard, staff } from "../keys.js";
import { studyLink } from "../shelf.js";
import {
  btn,
  check,
  icon,
  link,
  listening,
  note,
  read,
  select,
  shuffle,
  toolbar,
  write,
} from "../ui.js";
import "../../practice/practice.css";

const instructions = {
  melody: "每格一拍。点琴键输入，点已写的格子可以改音。",
  drums: "点亮听见的每一击。竖线分开四拍，空格代表休止。",
  progression: "每格两拍。按听到的顺序填入四个和弦。",
  bass: "每拍一个低音。其他乐器只是伴奏，不用填写。",
  timbre: "听起音和尾音。选一个答案后再提交。",
  mix: "先听原声，再听处理版。耳机更容易分辨声像。",
  material: "听撞击或摩擦的尾音。慢放会同时降低录音的音高。",
  sing: "准备两拍，跟着亮起的音符逐个唱。每拍唱一个音，尽量保持到下一拍。",
};
const deckFor = (slug) => [0, 1, 2].flatMap((level) => questions(slug, level));
const clipFor = (q, v) => soundById.get("sound:" + materials[v][1 + q.level]);
function practice(s, item) {
  const drill = drills[item.i - 6],
    kind = drill.slug,
    bank = deckFor(kind);
  const drums = kind === "drums",
    sing = kind === "sing",
    single = ["timbre", "mix", "material"].includes(kind);
  const key = "musicPractice-" + kind;
  const record = read(key, { attempts: 0, correct: 0, wrong: [] });
  if (!Number.isSafeInteger(record.attempts) || record.attempts < 0)
    record.attempts = 0;
  if (
    !Number.isSafeInteger(record.correct) ||
    record.correct < 0 ||
    record.correct > record.attempts
  )
    record.correct = 0;
  const wrong = new Set(
    bank
      .filter((q) => Array.isArray(record.wrong) && record.wrong.includes(q.id))
      .map((q) => q.id),
  );
  let q,
    values,
    index,
    queue = [],
    reviewing = false,
    result = null,
    heard = false,
    voiceFeedback = null;
  s.html(`<div class="practice">
 ${toolbar(select("difficulty", "难度", levels), btn("refresh", "换一组"), btn("review", "错题重练"))}
 <div class="pane">
 <div class="sectionHeading"><strong data-id="counter"></strong><span class="dim" data-id="stats"></span></div>
 <p>${instructions[kind]}</p>
 ${toolbar(kind === "mix" ? btn("dry", icon("play") + "原声") : "", btn("listen", icon("play") + (kind === "mix" ? "听处理版" : sing ? "听示范" : "播放题目"), "primary"), check("slow", "慢放 0.75×"), sing ? btn("first", "听起音") : "")}
 <div data-id="answer" class="prAnswer"></div>
 <div class="tools" data-id="controls">
 ${
   sing
     ? btn("mic", "开始视唱", "primary") +
       select("octave", "演唱音区", [
         [0, "谱面音高"],
         [-12, "低八度"],
       ])
     : btn("submit", "提交答案", "primary") +
       btn("mine", icon("play") + "听我的答案") +
       btn("clear", "清空")
 }
 </div>
 <div data-id="status" role="status" class="readout"></div>
 <div data-id="feedback" hidden></div>
 </div>
 ${sing ? note("按下「开始视唱」才会请求麦克风。只在浏览器内分析单音，不录音、不上传。起音偏差会受设备延迟影响。") : ""}
 <div class="tools" data-id="after" hidden>${btn("redo", "重练这题")}${btn("next", "下一题", "primary")}</div>
 <p class="dim" data-id="history"></p></div>`);
  const answer = s.el("answer"),
    status = s.el("status");
  const bpm = () => (s.el("slow").checked ? 66 : 88);
  function summary() {
    s.el("stats").textContent =
      "累计答对 " +
      record.correct +
      " / " +
      record.attempts +
      " · 待复习 " +
      wrong.size;
    s.el("review").disabled = !wrong.size;
    s.el("history").textContent =
      record.last &&
      bank.some((x) => x.id === record.last.id) &&
      Array.isArray(record.last.misses)
        ? "上次练习 · " +
          (record.last.misses.length
            ? record.last.misses.join("、") + " 需要重练"
            : "全部正确")
        : "";
  }
  function targetSlot(i) {
    return result
      ? result.wrong.includes(i)
        ? "prMiss"
        : "prHit"
      : !drums && i === index
        ? "prCurrent"
        : "";
  }
  function showAnswer() {
    if (sing) {
      answer.innerHTML = '<div class="prStaff">' + staff(q.target) + "</div>";
      return;
    }
    if (drums) {
      const steps = q.width / 4;
      const bands = q.width / 8;
      const count = q.target.length / q.width;
      answer.innerHTML =
        '<div class="prBands">' +
        Array.from({ length: bands }, (_, band) => {
          const ruler = Array.from(
            { length: 8 / steps },
            (_, beat) =>
              '<span style="grid-column:span ' +
              steps +
              '">' +
              (1 + (band * 8) / steps + beat) +
              "</span>",
          ).join("");
          const lines = kit
            .slice(0, count)
            .map((name, row) => {
              return (
                "<strong>" +
                name +
                "</strong>" +
                Array.from({ length: 8 }, (_, col) => {
                  const i = row * q.width + band * 8 + col;
                  return `<button data-cell="${i}" class="${col % steps === 0 ? "prBeat " : ""}${targetSlot(i)}" aria-label="${position(q, i)}" aria-pressed="${values[i]}">${result && q.target[i] !== values[i] ? (q.target[i] ? "+" : "−") : values[i] ? "●" : ""}</button>`;
                }).join("")
              );
            })
            .join("");
          return (
            '<div class="prGrid"><span>拍</span>' + ruler + lines + "</div>"
          );
        }).join("") +
        "</div>";
      return;
    }
    const slots = single
      ? ""
      : '<div class="prSlots">' +
        values
          .map(
            (v, i) =>
              `<button data-slot="${i}" class="${targetSlot(i)}" aria-label="第 ${i + 1} 格 ${label(q, v)}"><small>${i + 1}</small><b>${label(q, v)}</b></button>`,
          )
          .join("") +
        "</div>";
    const keys =
      kind === "melody" || kind === "bass"
        ? keyboard(q.options[0], q.options.at(-1))
        : '<div class="tools">' +
          q.options
            .map(
              (v) =>
                `<button data-pick="${v}" aria-pressed="${v === values[index]}">${label(q, v)}</button>`,
            )
            .join("") +
          "</div>";
    answer.innerHTML = slots + keys;
    if (!single && kind !== "progression")
      answer.insertAdjacentHTML(
        "beforeend",
        "<small>可选白键 · " +
          q.options.map((n) => label(q, n)).join("　") +
          "</small>",
      );
    refreshAnswer();
  }
  function refreshAnswer() {
    for (const b of s.all("[data-cell],[data-pick],[data-slot],[data-key]")) {
      b.disabled = !!result;
      if (b.hasAttribute("data-cell")) {
        const i = +b.dataset.cell;
        b.ariaPressed = String(values[i]);
        b.textContent = values[i] ? "●" : "";
      } else if (b.hasAttribute("data-slot")) {
        const i = +b.dataset.slot;
        b.className = targetSlot(i);
        b.querySelector("b").textContent = label(q, values[i]);
        b.ariaLabel = "第 " + (i + 1) + " 格 " + label(q, values[i]);
      } else
        b.ariaPressed = String(
          String(values[index]) === (b.dataset.key ?? b.dataset.pick),
        );
    }
  }
  function reset() {
    s.pause();
    s.tell("");
    result = null;
    voiceFeedback = null;
    heard = false;
    index = 0;
    values = q.target.map(() => (drums ? false : null));
    s.el("difficulty").value = q.level;
    s.el("feedback").hidden = s.el("after").hidden = true;
    s.el("counter").textContent =
      (reviewing ? "错题重练" : "本组练习") +
      " · " +
      (queue.length === 0 ? "最后一题" : "还剩 " + (queue.length + 1) + " 题");
    status.textContent = sing ? "准备好后开始视唱。" : "可以反复试听。";
    if (!sing) {
      s.el("clear").disabled = s.el("submit").disabled = false;
    } else {
      s.el("mic").disabled = false;
      s.el("octave").disabled = false;
    }
    showAnswer();
    summary();
  }
  function start(review = false) {
    reviewing = review;
    queue = shuffle(
      bank.filter((d) =>
        review ? wrong.has(d.id) : d.level === s.num("difficulty"),
      ),
    );
    if (!queue.length) return;
    if (queue.length > 1 && queue.at(-1) === q) queue.reverse();
    q = queue.pop();
    reset();
  }
  function highlight(i) {
    s.all("[data-slot],[data-staff]").forEach((el, k) =>
      el.classList.toggle("litNote", k === i),
    );
    s.all("[data-cell]").forEach((b) =>
      b.classList.toggle("prNow", +b.dataset.cell % q.width === i),
    );
  }
  async function play(key, choice = values) {
    if (s.el(key).ariaPressed === "true") {
      s.pause();
      return;
    }
    const exercise = q;
    const listeningToQuestion = key === "listen";
    const mark = () => {
      if (listeningToQuestion && q === exercise) {
        heard = true;
        if (!result && !sing)
          status.textContent = "写下听到的内容，或再听一次。";
      }
    };
    if (kind === "material") {
      const run = s.begin();
      s.tell("");
      listening(s, run, key);
      const { ctx, bus } = routed(run);
      let buf;
      try {
        const clip = clipFor(q, choice[0]);
        buf = await loadBuffer(clip.src, clip.version);
      } catch (err) {
        if (run.valid) throw err;
        return;
      }
      if (!run.valid) return;
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.playbackRate.value = s.el("slow").checked ? 0.75 : 1;
      src.connect(bus);
      src.onended = run.finish;
      src.start();
      mark();
      run.dispose(() => stopSource(src, ctx));
      return;
    }
    const { events, span } = eventsFor(q, choice, key === "lowOnly");
    const rate = bpm(),
      effect = kind === "mix" && key !== "dry" ? mixes[choice[0]] : null;
    const run = await phrase(s, events, {
      key,
      bpm: rate,
      beats: span,
      process: effect
        ? (ctx, bus, r) => {
            const fx = createEffect(ctx, bus, effect[1], effect[2]);
            r.dispose(() => fx.dispose());
            return fx.input;
          }
        : undefined,
      onBeat: (beat) =>
        highlight(
          Math.floor(
            beat * (drums ? q.width / 4 : kind === "progression" ? 0.5 : 1),
          ),
        ),
    });
    if (run?.valid) {
      mark();
      run.dispose(() => highlight(-1));
    }
  }
  s.click("listen", () => play("listen", q.target));
  if (kind === "mix") s.click("dry", () => play("dry", q.target));
  s.on("slow", "change", () => s.pause());
  s.on(answer, "click", (e) => {
    if (result) return;
    const b = e.target.closest("button");
    if (!b) return;
    const { cell, slot, key, pick } = b.dataset;
    if (slot != null) {
      index = +slot;
      refreshAnswer();
      return;
    }
    s.pause();
    if (cell != null) {
      const i = +cell;
      values[i] = !values[i];
      refreshAnswer();
      if (values[i])
        return phrase(s, [
          {
            id: [24, 23, 25][Math.floor(i / q.width)],
            n: null,
            at: 0,
            len: 0.31,
          },
        ]);
      return;
    }
    const value =
      key != null ? +key : q.options.find((v) => String(v) === pick);
    if (key != null && !q.options.includes(value)) {
      status.textContent = "本组只用白键，可以先听听这个半音。";
      return phrase(s, [
        { id: kind === "bass" ? 11 : 0, n: value, at: 0, len: 0.6 },
      ]);
    }
    if (value == null) return;
    values[index] = value;
    if (!single) index = values.findIndex((v, i) => i > index && v === null);
    if (index < 0) index = Math.max(0, values.indexOf(null));
    refreshAnswer();
    if (!single) {
      const { events } = eventsFor(q, [value], true);
      return phrase(s, events, { bpm: 120 });
    }
  });
  function finish() {
    if (result) return;
    s.pause();
    result = scoreAnswer(q, values);
    const { perfect, wrong: misses, hits, total } = result;
    if (perfect) wrong.delete(q.id);
    else wrong.add(q.id);
    record.attempts++;
    if (perfect) record.correct++;
    record.wrong = [...wrong];
    record.last = {
      id: q.id,
      misses: misses.map((i) => (single ? drill.name : position(q, i))),
    };
    write(key, record);
    status.textContent = perfect
      ? "全部正确"
      : single
        ? "再对比听一次"
        : (drums ? "命中落点 " : "正确 ") + hits + " / " + total;
    const info = s.el("feedback");
    const details = misses.map((i) => {
      const expected = label(
        q,
        sing ? q.target[i] + s.num("octave") : q.target[i],
      );
      if (drums) return position(q, i) + (q.target[i] ? " 漏敲" : " 多敲");
      if (sing) {
        const f = voiceFeedback[i];
        if (!f) return position(q, i) + " · " + expected + " 未检测到稳定声音";
        return (
          position(q, i) +
          " · " +
          expected +
          "，" +
          (f.cents > 0 ? "偏高 " : f.cents < 0 ? "偏低 " : "偏差 ") +
          Math.abs(f.cents) +
          " 音分" +
          (f.late ? "，进入偏晚" : "") +
          (!f.stable && Math.abs(f.cents) <= 50 ? "，音高不稳" : "")
        );
      }
      return (
        (single ? "" : position(q, i) + " · ") +
        "你的答案 " +
        label(q, values[i]) +
        "，参考 " +
        expected
      );
    });
    let explanation =
      kind === "material"
        ? materials[q.target[0]][4]
        : kind === "mix"
          ? mixes[q.target[0]][3]
          : kind === "timbre"
            ? [
                "听音头与余音，区分吹奏、拉弦与敲击。",
                "注意拨弦衰减和电钢琴的金属感。",
                "音符长度不同，短奏之间有明显空白。",
              ][q.level]
            : "";
    if (sing)
      explanation =
        "每拍中段至少 55% 的有效采样在目标上下 50 音分内，中位音高也在此范围，且进入不晚于 0.38 拍。";
    info.innerHTML = `${drums ? note("＋ 表示漏敲，− 表示多敲。") : !single ? "<p>参考 · " + q.target.map((v) => label(q, sing ? v + s.num("octave") : v)).join("　") + "</p>" : "<p>答案 · " + label(q, q.target[0]) + "</p>"}
   ${details.length ? "<ul>" + details.map((d) => "<li>" + d + "</li>").join("") + "</ul>" : ""}
   ${explanation ? note(explanation) : ""}
   ${toolbar(kind === "bass" ? btn("lowOnly", "只听低音") : "", kind === "material" ? link(clipFor(q, q.target[0]).id, "查看原始录音") : "", ...drill.links.map(studyLink))}`;
    info.hidden = s.el("after").hidden = false;
    if (!sing) {
      s.el("submit").disabled = s.el("clear").disabled = true;
    } else {
      s.el("mic").disabled = s.el("octave").disabled = true;
    }
    s.el("next").textContent = queue.length ? "下一题" : "再来一组";
    showAnswer();
    if (drums) s.all("[data-cell]").forEach((b) => (b.disabled = true));
    summary();
  }
  s.on("feedback", "click", (e) => {
    if (e.target.closest('[data-id="lowOnly"]'))
      return play("lowOnly", q.target);
  });
  s.click("redo", reset);
  s.click("next", () => {
    if (!queue.length) return start();
    q = queue.pop();
    reset();
  });
  s.click("review", () => start(true));
  s.click("refresh", () => start());
  s.on("difficulty", "change", () => start());
  if (sing) {
    s.click("first", () =>
      phrase(
        s,
        [{ id: 0, n: q.target[0] + s.num("octave"), at: 0, len: 1.4 }],
        { key: "first" },
      ),
    );
    s.on("octave", "change", () => s.pause());
    s.click("mic", () =>
      singAttempt(s, q, bpm(), (feedback) => {
        voiceFeedback = feedback;
        values = feedback.map((f, i) => (f?.ok ? q.target[i] : null));
        finish();
      }),
    );
  } else {
    s.click("clear", () => {
      s.pause();
      values.fill(drums ? false : null);
      index = 0;
      refreshAnswer();
    });
    const complete = () =>
      drums ? values.some(Boolean) : !values.includes(null);
    s.click("mine", () => {
      if (!complete()) {
        status.textContent = "请先写完答案再试听。";
        return;
      }
      return play("mine");
    });
    s.click("submit", () => {
      if (!heard) {
        status.textContent = "请先听题目。";
        return;
      }
      if (!complete()) {
        status.textContent = drums ? "请至少点亮一格。" : "请先填完所有位置。";
        return;
      }
      finish();
    });
  }
  start(receive(item.id)?.type === "review" && wrong.size > 0);
}
async function singAttempt(s, q, bpm, done) {
  const mic = s.el("mic"),
    status = s.el("status");
  if (mic.ariaPressed === "true") {
    s.pause();
    return;
  }
  const run = s.begin(),
    ctx = context();
  s.tell("");
  listening(s, run, "mic", "停止视唱");
  status.textContent = "等待麦克风权限…";
  run.dispose(() => {
    status.textContent = "麦克风已关闭";
    s.all("[data-staff]").forEach((el) => el.classList.remove("litNote"));
  });
  const input = await microphone(run);
  if (!run.valid) return;
  const analyser = ctx.createAnalyser();
  analyser.fftSize = 4096;
  input.connect(analyser);
  const samples = new Float32Array(analyser.fftSize),
    frames = [],
    offset = s.num("octave");
  const begin = ctx.currentTime + 120 / bpm;
  let last = -1;
  run.frame(() => {
    const t = ctx.currentTime,
      beat = ((t - begin) * bpm) / 60;
    if (beat < 0) {
      status.textContent = "准备 · " + Math.ceil(-beat);
      return;
    }
    if (beat >= q.target.length) {
      run.finish();
      const scores = singingResult(q.target, frames);
      if (!scores.some(Boolean)) {
        status.textContent =
          "没有检测到稳定单音，本次不计分。请靠近麦克风再试。";
        return;
      }
      done(scores);
      return;
    }
    if (t - last < 0.045) return;
    last = t;
    s.all("[data-staff]").forEach((el, i) =>
      el.classList.toggle("litNote", i === Math.floor(beat)),
    );
    analyser.getFloatTimeDomainData(samples);
    const detected = detectPitch(samples, ctx.sampleRate);
    if (detected)
      frames.push({
        beat,
        midi: detected.midi + detected.cents / 100 - offset,
      });
    status.textContent =
      "第 " +
      (Math.floor(beat) + 1) +
      " 拍 · " +
      (detected ? detected.label : "等待单音");
  });
}
export const views = { practice };
