import {
  seq,
  toolbar,
  player,
  btn,
  note,
  select,
  range,
  options,
  read,
  write,
  pick,
  clamp,
} from "../ui.js";
import { phrase, sequence } from "../audio.js";
import {
  chords,
  scales,
  pitchNames,
  pitch,
  mod,
  intervals,
  naturals,
  inversion,
  identify,
  transpose,
  freq,
} from "../music.js";
import { keyboard, light, staff, staffNote, spellSet } from "../keys.js";

const accidentals = select("spelling", "记谱", ["升号", "降号"]);
function staffLab(s, { type }) {
  const quiz = type === "reading";
  let n = 60,
    solved = false,
    previous = null;
  const best = read("sight-reading", { hits: 0, total: 0 });
  s.html(`<div class="pane">
 ${toolbar(quiz ? select("difficulty", "范围", ["白键", "含黑键"]) : player("试听"), accidentals, quiz ? btn("next", "换一道") : "")}
 <div class="duo staffPanel"><div data-id="score" class="staff"></div><div data-id="info" aria-live="polite"></div></div>
 ${keyboard(60, 84)}
 ${quiz ? '<span data-id="best"></span>' : toolbar(btn("minus", "降低半音"), btn("center", "中央 C"), btn("plus", "升高半音"), btn("run", "依次听白键"))}
 </div>${note(quiz ? "以中央 C 为起点，低音区在左，高音区在右。点对后可重听，再进入下一题。" : "固定唱名以 C 为 Do，简谱以 1=C 为例，数字上方的点表示高八度。曲线显示对应基频的 10 毫秒正弦波示意。")}`);
  function draw() {
    const useFlat = s.num("spelling") === 1,
      info = staffNote(n, useFlat);
    s.el("score").innerHTML = staff([n], {
      flats: useFlat,
      hidden: quiz && !solved,
    });
    if (quiz) {
      s.el("best").textContent = "累计答对 " + best.hits + " / " + best.total;
      s.el("info").innerHTML = solved
        ? `<strong class="result">${info.text}${Math.floor(n / 12) - 1}</strong><p>答对了。可以换一道题。</p>`
        : `<strong>在琴键上找这个音</strong><p>${previous == null ? "看音符在第几线或第几间。" : "试试更" + (previous < n ? "高" : "低") + "的音。"}</p>`;
    } else {
      const hz = freq(n);
      const fixed =
        ["Do", "Re", "Mi", "Fa", "Sol", "La", "Si"][info.degree] +
        info.accidental;
      const path = seq(
        321,
        (i) =>
          (i ? "L" : "M") +
          i +
          " " +
          (23 - 17 * Math.sin((2 * Math.PI * hz * i) / 32000)).toFixed(2),
      ).join("");
      s.el("info").innerHTML =
        `<strong class="result">${info.text}${Math.floor(n / 12) - 1} · ${fixed}</strong><p>${hz.toFixed(2)} Hz　简谱 ${info.accidental}${info.degree + 1}${n >= 72 ? "（高 " + Math.floor((n - 60) / 12) + " 个八度）" : ""}</p><svg viewBox="0 0 320 46"><path d="M0 23H320" stroke="#b6cac2"/><path d="${path}" fill="none" stroke="#275d50" stroke-width="2"/></svg>`;
      s.el("minus").disabled = n === 60;
      s.el("plus").disabled = n === 84;
    }
    light(s, quiz && !solved ? [] : [n]);
  }
  function choose(next) {
    if (quiz && !solved) {
      previous = next;
      solved = n === next;
      best.total++;
      if (solved) best.hits++;
      write("sight-reading", best);
    } else if (!quiz) n = next;
    draw();
    return phrase(s, sequence([next], 1, 1.9));
  }
  s.all("[data-key]").forEach((b) => s.click(b, () => choose(+b.dataset.key)));
  s.on("spelling", "change", draw);
  if (quiz) {
    function create() {
      s.pause();
      solved = false;
      previous = null;
      n = pick(
        seq(20, (i) => 60 + i).filter(
          (m) => m !== n && (s.num("difficulty") || naturals.includes(m % 12)),
        ),
      );
      draw();
    }
    s.on("difficulty", "change", create);
    s.click("next", create);
    create();
  } else {
    s.click("minus", () => choose(n - 1));
    s.click("plus", () => choose(n + 1));
    s.click("center", () => choose(60));
    s.click("listen", () =>
      s.el("listen").ariaPressed === "true"
        ? s.pause()
        : phrase(s, sequence([n], 1, 2), { key: "listen" }),
    );
    s.click("run", () => {
      if (s.active() && s.el("run").ariaPressed === "true") {
        s.pause();
        return;
      }
      const ns = [60, 62, 64, 65, 67, 69, 71, 72];
      let previous = -1;
      return phrase(s, sequence(ns), {
        key: "run",
        onBeat: (t) => {
          const i = Math.floor(t);
          if (i !== previous) {
            previous = i;
            n = ns[i];
            draw();
          }
        },
      });
    });
    draw();
  }
}
function atlas(s, { type }) {
  const scale = type === "scales",
    interval = type === "interval";
  const data = interval
    ? intervals.map((name, i) => [name, [0, i], "相隔 " + i + " 个半音。"])
    : scale
      ? scales
      : chords;
  let notes = [];
  s.html(`<div class="pane">${toolbar(
    select("root", interval ? "起音" : "根音", pitchNames),
    select(
      "shape",
      "类型",
      data.map((x) => x[0]),
      interval ? 7 : 0,
    ),
    scale || interval
      ? ""
      : select("invert", "转位", ["原位", "第一转位", "第二转位"]),
  )}
 <div class="result" data-id="title"></div><p data-id="formula"></p>
 ${keyboard(48, 96)}
 ${toolbar(player(scale ? "上行" : "同时播放"), btn("spread", scale ? "下行" : "逐音播放"), select("instrument", "音色", ["钢琴", "木吉他", "电钢琴"]), range("rate", "BPM", 60, 200, 120))}
 <p data-id="meaning"></p></div>`);
  const instr = () => [0, 9, 2][s.num("instrument")];
  function draw() {
    s.pause();
    const i = s.num("shape"),
      root = s.num("root") + 48;
    const [title, steps, text, degrees] =
      scale || interval
        ? data[i]
        : [data[i][0], data[i][2], data[i][3], data[i][4]];
    const inv = s.el("invert");
    let count = 0;
    if (inv) {
      count = clamp(+inv.value, 0, steps.length - 1);
      inv.innerHTML = options(
        ["原位", "第一转位", "第二转位", "第三转位"].slice(0, steps.length),
        count,
      );
    }
    const offsets = inversion(steps, count);
    notes = offsets.map((k) => k + root);
    const spellings = spellSet(
      root,
      steps,
      degrees ??
        (scale && steps.length === 8
          ? seq(8)
          : !scale && !interval
            ? steps.map((_, j) => j * 2)
            : null),
    );
    const names = spellings.slice(count).concat(spellings.slice(0, count));
    s.el("title").textContent =
      (interval
        ? pitch(root) + " · "
        : pitch(root, false) + (scale ? "" : data[i][1]) + "　") + title;
    s.el("formula").textContent =
      names.join("　") +
      "　·　" +
      (scale
        ? "步长 " +
          steps
            .slice(1)
            .map((n, i) => n - steps[i])
            .join(" – ")
        : "相对根音 " + offsets.join(" / ") + " 半音");
    s.el("meaning").textContent =
      text + (count ? " 此时最低音是 " + names[0] + "。" : "");
    light(s, notes);
    const wrap = s.$(".keysWrap");
    wrap.scrollLeft = Math.max(
      0,
      s.$('[data-key="' + notes[0] + '"]').offsetLeft - wrap.clientWidth * 0.2,
    );
  }
  function listen(run) {
    if (s.active() && s.el(run).ariaPressed === "true") {
      s.pause();
      light(s, notes);
      return;
    }
    const ns = scale && run === "spread" ? [...notes].reverse() : notes;
    const stacked = !scale && run === "listen";
    return phrase(
      s,
      sequence(ns, stacked ? 0 : 1, stacked ? 2.6 : 1, instr()),
      {
        bpm: s.num("rate"),
        key: run,
        onBeat: (t) => light(s, notes, stacked ? notes : [ns[Math.floor(t)]]),
        onEnd: () => light(s, notes),
      },
    );
  }
  s.all("select").forEach((el) => s.on(el, "change", draw));
  s.click("listen", () => listen("listen"));
  s.click("spread", () => listen("spread"));
  s.all("[data-key]").forEach((el) =>
    s.click(el, () => {
      const n = +el.dataset.key;
      light(s, notes, [n]);
      return phrase(s, sequence([n], 1, 1.5, instr()), {
        onEnd: () => light(s, notes),
      });
    }),
  );
  draw();
}
function chordSearch(s) {
  const keys = new Set([60, 64, 67]);
  s.html(
    `<div class="pane"><div class="result" data-id="answer" aria-live="polite"></div><p data-id="selected"></p>${keyboard(48, 84)}${toolbar(player("试听组合"), btn("clear", "清空琴键"), btn("example", "示例 · Cmaj7"))}</div>${note("忽略重复的八度音，匹配和弦图鉴中的完整音集。斜线后的音名表示实际低音。")}`,
  );
  const sorted = () => [...keys].sort((a, b) => a - b);
  function draw() {
    const ns = sorted(),
      found = identify(ns);
    s.el("answer").textContent = found.length
      ? found.map((c) => c.symbol + " " + c.name).join("　/　")
      : ns.length < 3
        ? "选择三个或更多音"
        : "图鉴中没有完全匹配的和弦";
    s.el("selected").textContent =
      ns.map((n) => pitch(n)).join(" · ") || "未选择琴键";
    s.el("listen").disabled = !ns.length;
    light(s, ns);
  }
  s.all("[data-key]").forEach((b) =>
    s.click(b, () => {
      const n = +b.dataset.key;
      s.pause();
      if (keys.has(n)) {
        keys.delete(n);
        draw();
        return;
      }
      keys.add(n);
      draw();
      return phrase(s, sequence([n]));
    }),
  );
  s.click("clear", () => {
    s.pause();
    keys.clear();
    draw();
  });
  s.click("example", () => {
    s.pause();
    keys.clear();
    [60, 64, 67, 71].forEach((n) => keys.add(n));
    draw();
  });
  s.click("listen", () =>
    s.el("listen").ariaPressed === "true"
      ? s.pause()
      : phrase(
          s,
          sequence(sorted(), 0, 3).map((e) => ({
            ...e,
            gain: Math.min(0.4, 1.6 / keys.size),
          })),
          { key: "listen" },
        ),
  );
  draw();
}
function circle(s) {
  const majors = "C G D A E B F♯ D♭ A♭ E♭ B♭ F".split(" "),
    minors = "A E B F♯ C♯ G♯ D♯ B♭ F C G D".split(" ");
  const controls = majors
    .map((maj, i) => {
      const a = (2 * Math.PI * i) / 12;
      return `<button data-id="tone${i}" style="left:${50 + 39 * Math.sin(a)}%;top:${50 - 39 * Math.cos(a)}%"><strong>${maj}</strong><span>${minors[i]}m</span></button>`;
    })
    .join("");
  let index = 0;
  s.html(`<div class="duo pane"><div class="fifths">${controls}<div class="tonic" data-id="center"></div></div><div>
 ${toolbar(btn("prev", "逆时针"), btn("next", "顺时针"))}
 <h3 data-id="signature"></h3><p data-id="notes"></p><p data-id="degrees"></p>
 ${toolbar(player("大调音阶"), btn("minor", "关系小调"), btn("cadence", "试听 I–IV–V–I"))}
 ${note("相邻调号只相差一个升降记号。内外两行共用同一个调号，主音不同。")}
 </div></div>`);
  const root = () => 60 + mod(index * 7);
  function draw(i) {
    s.pause();
    index = mod(i);
    const count = index > 6 ? 12 - index : index;
    const sig = (index > 6 ? "BEADGCF" : "FCGDAEB")
      .slice(0, count)
      .split("")
      .map((n) => n + (index > 6 ? "♭" : "♯"))
      .join(" ");
    majors.forEach((_, j) =>
      s.el("tone" + j).setAttribute("aria-pressed", j === index),
    );
    s.el("center").innerHTML =
      `<b>${majors[index]}</b><span>${minors[index]}m</span>`;
    s.el("signature").textContent = sig ? "调号 · " + sig : "调号 · 无升降记号";
    const notes = scales[0][1].map((k, j) => {
      const letter = "CDEFGAB"[mod("CDEFGAB".indexOf(majors[index][0]) + j, 7)];
      return letter + (sig.includes(letter) ? (index > 6 ? "♭" : "♯") : "");
    });
    s.el("notes").textContent = majors[index] + " 大调 · " + notes.join(" ");
    s.el("degrees").textContent =
      "主、下属、属、主 · " + [0, 3, 4, 0].map((i) => notes[i]).join(" – ");
  }
  majors.forEach((_, i) => s.click("tone" + i, () => draw(i)));
  s.click("next", () => draw(index + 1));
  s.click("prev", () => draw(index - 1));
  s.click("listen", () =>
    phrase(s, sequence(scales[0][1].map((n) => root() + n)), {
      bpm: 160,
      key: "listen",
    }),
  );
  s.click("minor", () =>
    phrase(s, sequence(scales[1][1].map((n) => root() - 3 + n)), {
      bpm: 160,
      key: "minor",
    }),
  );
  s.click("cadence", () =>
    phrase(
      s,
      [0, 5, 7, 0].flatMap((d, i) =>
        [0, 4, 7].map((n) => ({
          n: root() + d + n - 12,
          at: i * 2,
          len: 1.94,
          gain: 0.36,
        })),
      ),
      { key: "cadence" },
    ),
  );
  draw(0);
}
function fret(s) {
  const tuning = [64, 59, 55, 50, 45, 40];
  s.html(`<div class="pane">${toolbar(select("root", "根音", pitchNames), select("shape", "标记范围", ["只看根音", "大调", "自然小调", "小调五声", "大三和弦", "小三和弦"]))}
 <div class="scrollBox"><div class="fretboard">${seq(13, (i) => `<span>${i || "空弦"}</span>`).join("")}${tuning.map((n, i) => seq(13, (k) => `<button data-fret="${n + k}" aria-label="第 ${i + 1} 弦 ${k} 品 ${pitch(n + k)}">${pitch(n + k, false)}</button>`).join("")).join("")}</div></div>
 <div class="result" data-id="info">点击任意品位</div>${note("从上至下为第一弦到第六弦。每向右一品升高一个半音，深色表示根音。")}</div>`);
  function draw() {
    const notes = [
      [0],
      scales[0][1],
      scales[1][1],
      scales[5][1],
      chords[0][2],
      chords[1][2],
    ][s.num("shape")];
    s.all("[data-fret]").forEach((b) => {
      const i = mod(+b.dataset.fret - s.num("root"));
      b.classList.toggle("root", i === 0);
      b.classList.toggle("part", notes.includes(i));
    });
  }
  s.all("[data-fret]").forEach((b) =>
    s.click(b, () => {
      s.el("info").textContent = b.ariaLabel;
      return phrase(s, sequence([+b.dataset.fret], 1, 2.1, 9));
    }),
  );
  s.on("root", "change", draw);
  s.on("shape", "change", draw);
  draw();
}
function move(s) {
  s.html(`<div class="pane"><label for="inputChords">和弦或音名</label><textarea data-id="text" id="inputChords" spellcheck="false">Cmaj7 Am7 | F G/B</textarea>
 ${toolbar(range("steps", "半音", -12, 12, 2), accidentals, btn("reset", "回到原调"))}
 <div class="result" data-id="result"></div>${note("保留和弦后缀和低音。这里仅显示音名，移动十二个半音仍是同名音。")}</div>`);
  function draw() {
    try {
      s.el("result").textContent = transpose(
        s.val("text"),
        s.num("steps"),
        s.num("spelling") === 1,
      );
    } catch (err) {
      s.el("result").textContent = err.message;
    }
  }
  s.on(s.root, "input", draw);
  s.click("reset", () => {
    s.el("steps").value = 0;
    s.el("steps").dispatchEvent(new Event("input", { bubbles: true }));
  });
  draw();
}
export const views = {
  staff: staffLab,
  reading: staffLab,
  interval: atlas,
  chords: atlas,
  scales: atlas,
  circle,
  identify: chordSearch,
  fret,
  transpose: move,
};
