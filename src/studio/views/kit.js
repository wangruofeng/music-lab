import { inGroup } from "../../data.js";
import { playFile, instrumentUrl, phrase } from "../audio.js";
import {
  toolbar,
  player,
  note,
  range,
  check,
  select,
  btn,
  seq,
} from "../ui.js";
import { studyLink } from "../shelf.js";
const names = inGroup(2);
const kit = [
  [24, 50, 16, 22, "右脚踏板带动鼓槌敲击鼓皮。底鼓常与贝斯一起标出低频重音。"],
  [23, 32, 68, 24, "鼓底绷着一排响弦，敲击时会产生沙沙声。听第二拍和第四拍。"],
  [25, 12, 48, 18, "一上一下两片镲。左脚控制合拢程度，开合能改变尾音长度。"],
  [
    67,
    56,
    45,
    21,
    "通常没有军鼓的响弦，常用来演奏填充句。这里用一个通鼓代表一组通鼓。",
  ],
  [64, 83, 52, 29, "在镲面和镲帽敲出不同亮度的金属声，常用来保持连续拍点。"],
  [65, 25, 21, 21, "镲边受到击打后，响亮的余音会铺开。听它怎样标出段落开头。"],
  [53, 75, 17, 12, "中空的金属牛铃提供清楚的短音。试着跟着它拍出错开的节奏。"],
];
const grooves = [
  ["基础四拍", ["08a", "4c", "02468ace", "", "", "", ""]],
  ["舞池四拍", ["048c", "4c", "26ae", "", "", "0", ""]],
  ["加入通鼓", ["08", "4c", "", "9abdef", "02468", "0", "36"]],
  ["切分", ["036be", "4c", "02468ace", "", "", "", "036ad"]],
];
function drumKit(s) {
  let chosen = 1;
  const active = kit.map(() => true);
  const disk = ([id, x, y, w], i) =>
    `<button data-drum="${i}" class="${[25, 64, 65].includes(id) ? "metalTop" : id === 53 ? "bellTop" : "skinTop"}" style="left:${x}%;top:${y}%;width:${w}%" aria-label="${names[id].name}，敲击试听"><span>${names[id].name}</span></button>`;
  s.html(`<div class="pane">
 <div class="duo kitPair"><div class="drumDrawing">${kit.map(disk).join("")}<small>鼓手</small></div>
 <div><div class="stylePreview kitPreview"><img alt="" data-id="image"><div data-id="intro"></div></div>
 <p data-id="about"></p>${toolbar(btn("sample", "重听采样"), '<span data-id="more"></span>')}</div></div>
 <h3>跟着鼓点找位置</h3>
 ${toolbar(
   player(),
   select(
     "groove",
     "节奏",
     grooves.map(([label]) => label),
   ),
   range("tempo", "BPM", 60, 160, 96),
   check("loop", "循环", true),
 )}
 <div class="kitSequence">${kit.map(([id], i) => `<div><button data-id="use${i}" aria-pressed="true">${names[id].name}</button>${seq(16, () => "<i></i>").join("")}</div>`).join("")}</div>
 ${note("图中采用一种右手鼓组的简化布局，尺寸和位置可以改变。点击鼓面听原采样，点击下方行名关掉或恢复一件乐器。每四格一拍。")}</div>
 `);
  const rows = s.all(".kitSequence>div"),
    disks = s.all("[data-drum]");
  function choose(i) {
    s.pause();
    chosen = i;
    const [id, , , , about] = kit[i],
      item = names[id];
    disks.forEach((b, k) => (b.ariaPressed = String(i === k)));
    s.el("image").src = instrumentUrl(id).replace(".mp3", "-sm.webp");
    s.el("image").alt = item.name;
    s.el("intro").innerHTML =
      `<strong>${item.name}</strong><br><small>${item.en}</small>`;
    s.el("about").textContent = about;
    s.el("more").innerHTML = studyLink(item.id);
  }
  function sample() {
    return playFile(s, instrumentUrl(kit[chosen][0]), { key: "sample" });
  }
  disks.forEach((b, i) =>
    s.click(b, () => {
      choose(i);
      return sample();
    }),
  );
  s.click("sample", () =>
    s.el("sample").ariaPressed === "true" ? s.pause() : sample(),
  );
  const pattern = () => grooves[s.num("groove")][1];
  function render() {
    let sounding = false;
    rows.forEach((row, i) => {
      const steps = pattern()[i],
        b = s.el("use" + i);
      b.disabled = !steps;
      b.ariaPressed = String(active[i] && !!steps);
      if (steps && active[i]) sounding = true;
      [...row.querySelectorAll("i")].forEach((cell, j) =>
        cell.classList.toggle("noteOn", steps.includes(j.toString(16))),
      );
    });
    s.el("listen").disabled = !sounding;
  }
  function draw(position) {
    rows.forEach((row, i) => {
      [...row.querySelectorAll("i")].forEach((cell, k) =>
        cell.classList.toggle("beatNow", position === k),
      );
      disks[i].classList.toggle(
        "struck",
        position >= 0 &&
          active[i] &&
          pattern()[i].includes(position.toString(16)),
      );
    });
  }
  async function play() {
    const events = pattern().flatMap((steps, i) =>
      active[i]
        ? [...steps].map((step) => ({
            at: parseInt(step, 16) / 4,
            n: null,
            id: kit[i][0],
            gain: [0.8, 0.51, 0.43, 0.55, 0.36, 0.32, 0.42][i],
            len: [0.82, 0.45, 0.2, 0.5, 0.6, 2, 0.28][i],
          }))
        : [],
    );
    if (!events.length) return;
    let col = -1;
    const run = await phrase(s, events, {
      key: "listen",
      bpm: s.num("tempo"),
      beats: 4,
      repeat: s.el("loop").checked,
      onBeat: (t) => {
        const k = Math.floor(t * 4);
        if (col !== k) {
          col = k;
          draw(k);
        }
      },
    });
    run?.dispose(() => draw(-1));
  }
  function change() {
    const resume = s.el("listen").ariaPressed === "true";
    s.pause();
    render();
    if (resume) return play();
  }
  rows.forEach((row, i) =>
    s.click("use" + i, () => {
      active[i] = !active[i];
      return change();
    }),
  );
  s.click("listen", () =>
    s.el("listen").ariaPressed === "true" ? s.pause() : play(),
  );
  for (const key of ["tempo", "groove", "loop"])
    s.on(key, "change", () => {
      if (key === "groove") active.fill(true);
      return change();
    });
  choose(chosen);
  render();
}
export const views = { drumKit };
