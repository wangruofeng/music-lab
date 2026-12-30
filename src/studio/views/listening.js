import { receive } from "../transfer.js";
import { inGroup } from "../../data.js";
import { genres } from "../../genres.js";
import { intervals, pitch, chords, scales } from "../music.js";
import {
  seq,
  btn,
  player,
  range,
  check,
  toolbar,
  select,
  note,
  icon,
  esc,
  read,
  write,
  shuffle,
  pick,
  paintRange,
  clamp,
} from "../ui.js";
import {
  trackUrl,
  instrumentUrl,
  playFile,
  phrase,
  sequence,
} from "../audio.js";
import { studyLink, recent } from "../shelf.js";

const styles = inGroup(5),
  instruments = inGroup(2);
function compare(s) {
  const labels = styles.map((item) => item.name + " · " + item.en);
  const last = recent[1]?.startsWith("5-") ? Number(recent[1].slice(2)) : null;
  const both =
    last == null ? [5, 6] : [last, Number(genres[last].related.split(" ")[0])];
  const suggestions = [
    [5, 6],
    [20, 28],
    [1, 48],
    [75, 4],
    [30, 13],
    [63, 61],
    [19, 78],
  ];
  let side = 0,
    offset = 0;
  s.html(`<div class="duo comparison">${both
    .map(
      (id, i) => `<div class="pane">
 ${select("genre" + i, i ? "B" : "A", labels, id)}
 <img data-id="cover${i}" alt="">
 <div class="tools">${btn("listen" + i, icon("play") + "试听 " + (i ? "B" : "A"), "primary")}<span data-id="goto${i}"></span></div>
 </div>`,
    )
    .join("")}</div>
 ${toolbar(btn("swap", "切换 A / B"), btn("restart", "从头听"), check("sync", "切换时保留相对进度", true), check("loop", "循环", true))}
 <label class="comparisonSeek"><span data-id="now">A</span><input type="range" aria-label="试听进度" data-id="seek" min="0" max="100" step="0.1" value="0"><span data-id="percent">0%</span></label>
 ${note("两段录音长度不同。保留进度会从同一百分比开始，方便对照开头、中段和结尾。")}
 <div class="compareTable" data-id="compare"></div>
 <h3>试试这些组合</h3>${toolbar(...suggestions.map(([a, b], i) => btn("pair" + i, styles[a].name + " / " + styles[b].name)))}`);
  function draw() {
    both.forEach((id, i) => {
      s.el("cover" + i).src = trackUrl(id).replace(".mp3", "-sm.webp");
      s.el("goto" + i).innerHTML = studyLink("5-" + id);
      s.el("genre" + i).value = id;
      [...s.el("genre" + i).options].forEach(
        (option, k) => (option.disabled = k === both[1 - i]),
      );
      s.el("cover" + i)
        .closest(".pane")
        .classList.toggle("audible", i === side);
    });
    const rows = [
      ["曲风", (i) => styles[i].name],
      ["分类", (i) => genres[i].family],
      [
        "常见速度",
        (i) => genres[i].bpm + (/\d/.test(genres[i].bpm) ? " BPM" : ""),
      ],
      [
        "节奏与音色",
        (i) =>
          styles[i].studio ? "" : i < 20 ? styles[i].tip : genres[i].listen,
      ],
      ["常用乐器", (i) => genres[i].instruments],
      [
        "和声与听感",
        (i) => (i < 20 ? genres[i].listen : styleTexture(genres[i].family)),
      ],
      ["情绪 / 场景", (i) => genres[i].mood + " · " + genres[i].scene],
      [
        "发展背景",
        (i) =>
          genres[i].era + " · " + genres[i].region + "。" + genres[i].history,
      ],
      ["代表音乐人", (i) => genres[i].artist],
    ];
    s.el("compare").innerHTML = rows
      .map(
        ([key, fn]) =>
          `<div><strong>${key}</strong>${both.map((id) => `<span>${fn(id)}</span>`).join("")}</div>`,
      )
      .join("");
    position(offset);
  }
  function position(value) {
    offset = value;
    s.el("seek").value = offset * 100;
    paintRange(s.el("seek"));
    s.el("percent").textContent = Math.round(100 * offset) + "%";
    s.el("now").textContent = side ? "B" : "A";
  }
  function start(i) {
    if (i !== side && !s.el("sync").checked) offset = 0;
    side = i;
    draw();
    return playFile(s, trackUrl(both[i]), {
      key: "listen" + i,
      offset: offset >= 1 ? 0 : offset,
      loop: s.el("loop").checked,
      resume: true,
      onProgress: position,
      onEnd: () => position(0),
    });
  }
  both.forEach((_, i) => {
    s.click("listen" + i, () =>
      s.active() && i === side ? s.pause() : start(i),
    );
    s.on("genre" + i, "change", () => {
      s.pause();
      both[i] = s.num("genre" + i);
      side = i;
      offset = 0;
      draw();
    });
  });
  suggestions.forEach(([a, b], i) =>
    s.click("pair" + i, () => {
      s.pause();
      both.splice(0, 2, a, b);
      side = offset = 0;
      draw();
      s.root.scrollIntoView({ block: "start" });
    }),
  );
  s.click("swap", () => start(1 - side));
  s.click("restart", () => {
    offset = 0;
    return start(side);
  });
  s.on("loop", "change", () => {
    if (s.active()) return start(side);
  });
  s.on("seek", "input", () => {
    position(s.num("seek") / 100);
    if (s.active()) return start(side);
  });
  draw();
}
function styleTexture(family) {
  return (
    {
      爵士: "可留意延伸和弦、低音与即兴声部怎样呼应。",
      摇滚: "听吉他和弦的排列与失真浓度，比较主音和伴奏。",
      金属: "留意低音弦与强力和弦之间的距离。",
      电子: "试着分辨合成器的长和弦、分解和弦和单音低频。",
      流行: "听循环和弦如何让旋律的重复变得明显。",
      蓝调: "听滑音或推弦带来的音高游移与句尾回应。",
      嘻哈: "注意短采样的调性色彩与低音的配合。",
      加勒比: "比较反拍和弦的长短，低音常独立行进。",
      拉丁: "听低音和切分和弦在不同位置互相补充。",
      氛围: "比较长音叠置和混响尾音形成的和声。",
      放克与灵魂乐: "留意键盘里的七音与低音怎样错开。",
      乡村: "留意拨弦分解和弦和交替低音。",
      民谣: "听开放弦与指弹交叠时的共鸣。",
      伊比利亚: "比较强烈扫弦与装饰音的落点。",
      非洲音乐: "听固定低音之上吉他与铜管的和声层次。",
    }[family] || "试着找出反复出现的和弦。"
  );
}
const questionKinds = {
  genresQuiz: ["曲风", styles],
  instrumentQuiz: ["乐器", instruments],
  pitchQuiz: ["音高", ["更高", "更低"]],
  intervalQuiz: ["音程", intervals],
  chordQuiz: ["和弦", chords.map((x) => x[0])],
  scaleQuiz: ["音阶", scales.map((x) => x[0])],
};
function candidates(type, difficulty) {
  return {
    genresQuiz: [seq(styles.length), seq(styles.length), seq(styles.length)],
    instrumentQuiz: [
      seq(instruments.length),
      seq(instruments.length),
      seq(instruments.length),
    ],
    intervalQuiz: [[0, 7, 12], [2, 3, 4, 5, 7, 9, 12], seq(13)],
    chordQuiz: [[0, 1], [0, 1, 2, 3, 4, 5], seq(9)],
    scaleQuiz: [[0, 1], [0, 1, 4, 5, 12], seq(scales.length)],
    pitchQuiz: [
      [0, 1],
      [0, 1],
      [0, 1],
    ],
  }[type][difficulty];
}
const hintFor = (type, key) => {
  if (type === "genresQuiz") return genres[key].listen;
  if (type === "instrumentQuiz") return instruments[key].tip;
  if (type === "scaleQuiz") return scales[key][2];
  if (type === "chordQuiz") return chords[key][3];
  return "";
};
function earQuiz(s, { type, id }) {
  const [label, answers] = questionKinds[type],
    file = type === "genresQuiz" || type === "instrumentQuiz";
  const key = "musicQuiz-" + type;
  const record = read(key, { correct: 0, total: 0, wrong: [] });
  if (!Array.isArray(record.wrong)) record.wrong = [];
  const name = (i) => (file ? answers[i].name : answers[i]);
  let level = 0,
    queue = [],
    index = 0,
    score = 0,
    current,
    answered = false,
    finished = false,
    root,
    offset,
    heard = false;
  function summary() {
    s.el("summary").textContent =
      `累计 ${record.correct} / ${record.total} 题答对 · 待复习 ${record.wrong.length} 题`;
    s.el("review").disabled = record.wrong.length === 0;
  }
  s.html(
    toolbar(
      select("level", "难度", ["入门", "进阶", "挑战"]),
      btn("again", "重新出题"),
      btn("review", "错题重练"),
    ) +
      `<div class="pane quiz"><div class="sectionHeading"><strong data-id="count"></strong><span class="readout" data-id="score"></span></div><div data-id="question"></div></div>
 <p class="dim" data-id="summary"></p>` +
      note(
        file
          ? "录音仅代表一种演绎。答题后可重听、对比和跳转到原条目。"
          : "每次出题会改变音高或音程。答题后可查看音名并重听。",
      ),
  );
  function buildQueue(review = false) {
    s.pause();
    level = s.num("level");
    index = score = 0;
    finished = false;
    const list = candidates(type, level);
    queue = review
      ? shuffle(
          record.wrong.filter(
            (i) => Number.isInteger(i) && i >= 0 && i < answers.length,
          ),
        )
      : shuffle(list).slice(0, 5);
    if (!queue.length) queue = shuffle(list).slice(0, 5);
    if (!review && queue.length < 5)
      queue.push(...seq(5 - queue.length, () => pick(list)));
    next();
  }
  function next() {
    s.pause();
    answered = heard = false;
    s.tell("");
    summary();
    s.el("score").textContent = "答对 " + score + " 题";
    if (index >= queue.length) {
      finished = true;
      s.el("count").textContent = "本轮结束";
      s.el("question").innerHTML =
        `<div class="result">${score} / ${queue.length}</div><p>${record.wrong.length ? "错题已放入本地复习列表，答对后会自动移除。" : "这组没有待复习的题目。试试更高难度。"}</p>${btn("round", "再来一轮", "primary")}`;
      s.click("round", () => buildQueue());
      return;
    }
    current = queue[index];
    root = pick([55, 57, 60, 62, 64]);
    offset =
      pick(
        [
          [5, 7, 12],
          [2, 3, 4],
          [1, 2],
        ][level],
      ) * (current ? -1 : 1);
    const list = shuffle(candidates(type, level).filter((i) => i !== current));
    let pool = list;
    if (type === "genresQuiz") {
      const family = (i) => genres[i].family === genres[current].family;
      pool =
        level === 0
          ? list.filter((i) => !family(i))
          : level === 2
            ? [...list.filter(family), ...list.filter((i) => !family(i))]
            : list;
    } else if (type === "instrumentQuiz") {
      const family = (i) => instruments[i].type === instruments[current].type;
      if (level === 2)
        pool = [...list.filter(family), ...list.filter((i) => !family(i))];
    }
    const choices = shuffle([current, ...pool.slice(0, [1, 3, 5][level])]);
    s.el("count").textContent = `第 ${index + 1} / ${queue.length} 题`;
    s.el("question").innerHTML =
      `<h3>${type === "pitchQuiz" ? "第二个音比第一个音怎样？" : "你听到的是哪种" + label + "？"}</h3>
   ${toolbar(player("播放题目"), '<span class="dim" data-id="heard">请先试听</span>')}
   <div class="answers">${choices.map((i) => `<button data-choice="${i}" disabled>${esc(name(i))}</button>`).join("")}</div>
   <div role="status" data-id="feedback"></div>`;
    s.click("listen", listen);
    s.all("[data-choice]").forEach((b) =>
      s.click(b, () => answer(+b.dataset.choice)),
    );
  }
  const notes = () => {
    if (type === "pitchQuiz") return [root, root + offset];
    if (type === "intervalQuiz") return [root, root + current];
    const deltas =
      type === "scaleQuiz" ? scales[current][1] : chords[current][2];
    return deltas.map((x) => root + x);
  };
  async function listen() {
    const button = s.el("listen");
    if (button.ariaPressed === "true") {
      s.pause();
      return;
    }
    if (file)
      await playFile(
        s,
        type === "genresQuiz" ? trackUrl(current) : instrumentUrl(current),
      );
    else {
      const chord = type === "chordQuiz";
      await phrase(s, sequence(notes(), chord ? 0 : 1, chord ? 2.6 : 1), {
        bpm: type === "scaleQuiz" ? 164 : 85,
        key: "listen",
      });
    }
    if (
      s.signal.aborted ||
      button !== s.el("listen") ||
      !s.active() ||
      answered
    )
      return;
    heard = true;
    s.el("heard").textContent = "可以反复试听";
    s.all("[data-choice]").forEach((b) => (b.disabled = false));
  }
  function answer(choice) {
    if (answered || !heard || finished) return;
    answered = true;
    s.pause();
    const ok = choice === current;
    if (ok) score++;
    record.total++;
    if (ok) record.correct++;
    const wrong = new Set(record.wrong);
    if (ok) wrong.delete(current);
    else wrong.add(current);
    record.wrong = [...wrong];
    write(key, record);
    summary();
    s.el("score").textContent = "答对 " + score + " 题";
    s.all("[data-choice]").forEach((b) => {
      const id = +b.dataset.choice;
      b.disabled = true;
      if (id === current) {
        b.classList.add("right");
        b.insertAdjacentHTML("afterbegin", icon("check"));
      } else if (id === choice) b.classList.add("wrong");
    });
    const pitches = file
      ? ""
      : notes()
          .map((n) => pitch(n))
          .join(" · ") + "。";
    const hint =
      hintFor(type, current) +
      (type === "pitchQuiz"
        ? "相差 " + Math.abs(offset) + " 个半音。"
        : type === "intervalQuiz"
          ? "相距 " + current + " 个半音。"
          : "");
    s.el("heard").textContent = "可以重听";
    s.el("feedback").innerHTML =
      `<p><strong>${ok ? "答对了" : "正确答案是 " + esc(name(current))}。</strong> ${pitches}${esc(hint)}</p>
    ${toolbar(btn("next", index + 1 === queue.length ? "查看结果" : "下一题", "primary"), file ? studyLink(answers[current].id) : "", file && !ok ? btn("other", "对比试听 · " + esc(name(choice))) : "")}`;
    s.click("next", () => {
      index++;
      next();
    });
    if (file && !ok)
      s.click("other", () =>
        s.active() && s.el("other").getAttribute("aria-pressed") === "true"
          ? s.pause()
          : playFile(
              s,
              type === "genresQuiz" ? trackUrl(choice) : instrumentUrl(choice),
              { key: "other" },
            ),
      );
  }
  s.on("level", "change", () => buildQueue());
  s.click("again", () => buildQueue());
  s.click("review", () => buildQueue(true));
  buildQueue(receive(id)?.type === "review" && record.wrong.length > 0);
}
function echo(s) {
  let pattern = [],
    taps = [],
    canTap = false;
  const best = read("musicRhythmScores", [0, 0, 0]);
  s.html(
    `<div class="pane">${toolbar(select("level", "难度", ["四拍", "加入半拍", "切分"]), range("tempo", "BPM", 60, 150, 96), player("听节奏"), btn("new", "换一题"))}
 <div data-id="rhythm" class="echoDots"></div>
 ${btn("tap", "敲击 · 空格键", "tapPad")}
 <p role="status" data-id="report"></p>${toolbar(btn("redo", "重新敲击"), '<span class="dim" data-id="best"></span>')}</div>` +
      note(
        "先听完整段示范。计时从你第一次敲击开始，按每个落点与示范的时间差评分。",
      ),
  );
  function reset() {
    taps = [];
    canTap = false;
    s.el("tap").disabled = true;
    s.el("redo").disabled = true;
    s.el("report").textContent = "听完后按亮点的节奏敲击。";
    s.el("best").textContent = "本级最佳 " + best[s.num("level")] + " 分";
    s.el("rhythm").innerHTML = pattern
      .map((t) => `<i style="left:${(t / 4) * 100}%"></i>`)
      .join("");
  }
  function make() {
    s.pause();
    const level = s.num("level");
    pattern =
      level === 0
        ? [0, 1, 2, 3]
        : level === 1
          ? [0, 1, 2, 3, pick([0.5, 1.5, 2.5, 3.5])]
          : [0, ...shuffle(seq(14, (i) => (i + 1) / 4)).slice(0, 5)];
    pattern.sort((a, b) => a - b);
    reset();
  }
  function ready() {
    reset();
    canTap = true;
    s.el("tap").disabled = false;
    s.el("report").textContent = "轮到你了，敲 " + pattern.length + " 下。";
  }
  s.click("listen", () => {
    if (s.active()) {
      s.pause();
      reset();
      return;
    }
    reset();
    return phrase(
      s,
      pattern.map((at) => ({ at, id: 23, n: null, len: 0.35 })),
      {
        key: "listen",
        bpm: s.num("tempo"),
        beats: 4,
        onBeat: (beat) =>
          s
            .all(".echoDots i")
            .forEach((node, i) =>
              node.classList.toggle("hit", beat >= pattern[i]),
            ),
        onEnd: ready,
      },
    );
  });
  s.click("new", make);
  s.on("level", "change", make);
  s.on("tempo", "input", () => {
    s.pause();
    reset();
  });
  function tap() {
    if (!canTap) return;
    taps.push(performance.now());
    s.all(".echoDots i")[taps.length - 1].classList.add("hit");
    s.el("redo").disabled = false;
    if (taps.length !== pattern.length) return;
    canTap = false;
    s.el("tap").disabled = true;
    const ms = 60000 / s.num("tempo"),
      errors = taps
        .slice(1)
        .map((t, i) => Math.abs(t - taps[0] - pattern[i + 1] * ms));
    const avg = errors.reduce((a, b) => a + b, 0) / errors.length;
    const score = clamp(Math.round(100 - (avg / ms) * 200), 0, 100);
    const level = s.num("level");
    best[level] = Math.max(best[level], score);
    write("musicRhythmScores", best);
    s.el("best").textContent = "本级最佳 " + best[level] + " 分";
    s.el("report").textContent =
      score +
      " 分 · 平均偏差 " +
      Math.round(avg) +
      " 毫秒。" +
      (score > 80 ? "拍点很稳。" : "试着降低速度，先数拍再敲。");
  }
  s.click("tap", tap);
  s.click("redo", ready);
  s.on(document, "keydown", (e) => {
    if (
      canTap &&
      e.code === "Space" &&
      !e.repeat &&
      !e.target.closest("input,select,textarea")
    ) {
      e.preventDefault();
      tap();
    }
  });
  make();
}
export const views = {
  compareStyles: compare,
  echo,
  ...Object.fromEntries(
    Object.keys(questionKinds).map((key) => [key, earQuiz]),
  ),
};
