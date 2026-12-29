import { phrase, sequence } from "./studio/audio.js";
import { icon } from "./studio/ui.js";
const diagrams = [
  ["白键音名", "C D E F G A B C", "七个音名循环出现，右端回到 C。"],
  ["中央 C 的位置", "A3 B3 C4 D4 E4", "C4 位于 B3 和 D4 之间。"],
  ["半音", "E F", "E 和 F 之间没有黑键。"],
  ["全音", "C C♯ D", "从 C 到 D 经过两个半音。"],
  ["八度", "C4 G4 C5", "两端相距 12 个半音。"],
  ["同一个琴键", "C C♯/D♭ D", "中间的黑键有两种写法。"],
  ["纯五度", "C D E F G", "数音名包含两端，共五个。"],
  [
    "C 大调",
    "C D E F G A B C",
    "相邻音的距离依次为 2、2、1、2、2、2、1 个半音。",
  ],
  [
    "C 自然小调",
    "C D E♭ F G A♭ B♭ C",
    "和 C 大调相比，第三、六、七级各低半音。",
  ],
  ["C 大调五声音阶", "C D E G A C", "E 到 G 和 A 到 C 各跨三个半音。"],
  ["半音阶", "C C♯ D E♭ E F F♯ G A♭ A B♭ B C", "每一步都走一个半音。"],
  ["C 大三和弦", "C E G", "下方四个半音，上方三个半音。"],
  ["C 小三和弦", "C E♭ G", "下方三个半音，上方四个半音。"],
  ["C 大七和弦", "C E G B", "把 B 降低半音就得到 C 属七和弦。"],
  ["C 大三和弦第一转位", "E G C", "E 在最低处，C 移到最高处。"],
];
export function diagramNotes(i) {
  const labels = diagrams[i][1].split(" ");
  let last = -1;
  return labels.map((name) => {
    const [, letter, sign, octave] = name.match(/^([A-G])([♯♭]?)([0-9]?)/);
    let n =
      (Number(octave || 4) + 1) * 12 +
      [0, 2, 4, 5, 7, 9, 11]["CDEFGAB".indexOf(letter)] +
      (sign === "♯" ? 1 : sign === "♭" ? -1 : 0);
    if (!octave && n < last) n += 12;
    last = n;
    return n;
  });
}
export function diagram(s, i) {
  const [title, text, tip] = diagrams[i],
    labels = text.split(" "),
    notes = diagramNotes(i);
  const span = notes.at(-1) - notes[0];
  const y = (k) => 112 - (notes[k] - notes[0]) * Math.min(48, 78 / span);
  const width = Math.max(370, labels.length * 43);
  const x = (k) => 30 + (k * (width - 60)) / (notes.length - 1);
  const picture = labels
    .map((name, k) => {
      const gap = k ? notes[k] - notes[k - 1] : 0;
      const a = x(k),
        b = y(k);
      return `<path d="M${a} 126V${b}" stroke="#ddd" stroke-dasharray="3 3"/>
    ${
      k
        ? `<path d="M${x(k - 1)} ${y(k - 1)} H${a}V${b}" fill="none" stroke="#9bb9a8" stroke-width="2"/>
    <text x="${(x(k - 1) + a) / 2}" y="${y(k - 1) + 18}" text-anchor="middle" font-size="13" fill="#51675c">${gap}${labels.length <= 6 ? " 半音" : ""}</text>`
        : ""
    }
    <g><circle cx="${a}" cy="${b}" r="5" fill="#39644c"/><text text-anchor="middle" x="${a}" y="${b - 12}" font-size="17">${name}</text></g>`;
    })
    .join("");
  const figure = document.createElement("figure");
  figure.className = "theoryChart";
  figure.innerHTML = `<div class="sectionHeading"><strong>${title}</strong><button>${icon("play")}听图中音符</button></div>
 <div class="scrollBox"><svg viewBox="0 0 ${width} 144" style="min-width:${Math.max(255, labels.length * 36)}px" role="img" aria-label="${text}">${picture}</svg></div>
 <figcaption>${labels.length > 6 ? "数字表示相邻两音相隔的半音数。" : ""}${tip}</figcaption>`;
  s.root.after(figure);
  const b = figure.querySelector("button"),
    symbols = figure.querySelectorAll("g");
  s.click(b, async () => {
    if (b.ariaPressed === "true") {
      s.pause();
      return;
    }
    const run = await phrase(s, sequence(notes, 1, 0.98), {
      bpm: labels.length > 5 ? 112 : 80,
      onBeat: (t) =>
        symbols.forEach((g, k) =>
          g.classList.toggle("current", k === Math.floor(t)),
        ),
    });
    if (!run?.valid) return;
    b.ariaPressed = "true";
    b.innerHTML = icon("stop") + "停止";
    run.dispose(() => {
      b.ariaPressed = "false";
      b.innerHTML = icon("play") + "听图中音符";
      symbols.forEach((g) => g.classList.remove("current"));
    });
  });
}
