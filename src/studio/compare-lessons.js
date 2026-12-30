import { icon } from "./ui.js";

// 两版直接驱动课内实验。鼓谱沿用十六进制格号，声部顺序为旋律、和弦、低音、鼓组。
const pair = (a, b, tip, left, right) => ({
  labels: [a, b],
  tip,
  values: [left, right],
});
function dial(key, a, b, tip, left, right) {
  return pair(a, b, tip, { [key]: left }, { [key]: right });
}
function rhythm(a, b, tip, left, right) {
  return pair(a, b, tip, { pattern: left }, { pattern: right });
}
export const lessons = {
  "0-0": dial(
    "mix",
    "四个声部",
    "关掉鼓组",
    "鼓停了，跟着低音打拍，再切回 A 核对。",
    "1111",
    "1110",
  ),
  "0-1": dial(
    "mix",
    "单听旋律",
    "放回合奏",
    "跟着 A 哼两拍。换到 B，还能找到同一条线吗？",
    "1000",
    "1111",
  ),
  "0-2": rhythm(
    "均匀四拍",
    "挪动第二击",
    "数到第二拍时，比一比底鼓是正好落下还是晚了半拍。",
    ["048c", "", ""],
    ["068c", "", ""],
  ),
  "0-3": dial(
    "set",
    "大三和弦",
    "小三和弦",
    "根音和最高音不动。看键盘中间的音往哪里走。",
    0,
    1,
  ),
  "0-4": dial(
    "shape",
    "圆润的正弦波",
    "明亮的锯齿波",
    "两版音高相同。把注意力放在声音的边缘。",
    0,
    3,
  ),
  "0-5": dial(
    "speed",
    "60 BPM",
    "120 BPM",
    "先每秒拍一下，再用同样的时间拍两下。",
    60,
    120,
  ),
  "0-6": dial(
    "power",
    "轻弹",
    "重弹",
    "听同一琴键的强弱。再拖动力度，自己弹一句。",
    24,
    90,
  ),
  "0-7": dial(
    "mix",
    "单线条",
    "加和弦与低音",
    "留意旋律停顿时，还有哪一层在响？",
    "1000",
    "1110",
  ),
  "0-8": rhythm(
    "两遍相同",
    "第二遍变尾",
    "每两拍是一句，听后半句的最后一击。",
    ["0368be", "", ""],
    ["0368bf", "", ""],
  ),
  "0-9": pair(
    "钢琴主奏",
    "木吉他主奏",
    "旋律、速度和伴奏保持不变，只听拨弦和击弦的开头。",
    { mix: "1111", lead: 0 },
    { mix: "1111", lead: 9 },
  ),
  "0-10": pair(
    "鼓与贝斯",
    "加入和弦与主旋律",
    "先数清底鼓落点，再听主旋律如何跨过它。",
    { stage: 1 },
    { stage: 3 },
  ),
  "1-0": dial(
    "hz",
    "220 Hz",
    "440 Hz",
    "频率加倍，波峰间距缩短一半。听听两个音相隔几度。",
    220,
    440,
  ),
  "1-1": dial(
    "vol",
    "振幅 20%",
    "振幅 60%",
    "音量变大时，波峰的位置有没有左右移动？",
    20,
    60,
  ),
  "1-2": dial(
    "shape",
    "正弦波",
    "三角波",
    "听纯音的平滑感，再看波形顶部如何变尖。",
    0,
    2,
  ),
  "1-3": dial(
    "shape",
    "正弦波",
    "方波",
    "波形变成平台后，听新增的高频成分。",
    0,
    1,
  ),
  "1-4": dial(
    "shape",
    "方波",
    "三角波",
    "两者都有奇次谐波，比较哪一个听起来更柔和。",
    1,
    2,
  ),
  "1-5": dial(
    "shape",
    "三角波",
    "锯齿波",
    "看斜坡怎样突然折返，再听明亮度的变化。",
    2,
    3,
  ),
  "1-6": pair(
    "低通 6500 Hz",
    "低通 450 Hz",
    "同一锯齿波，关小低通后，哪些高频消失了？图中显示滤波前的波形。",
    { shape: 3, cut: 6500 },
    { shape: 3, cut: 450 },
  ),
  "1-7": dial(
    "attack",
    "起音 10 ms",
    "起音 900 ms",
    "听按下后多久才达到最响，比较声音的前半段。",
    10,
    900,
  ),
  "1-8": dial(
    "release",
    "短尾 50 ms",
    "长尾 1200 ms",
    "两版都会自动松键。等尾音消失后再换另一版。",
    50,
    1200,
  ),
  "1-9": dial(
    "pan",
    "偏左",
    "偏右",
    "戴上耳机，听同一个音在左右两侧的位置。",
    -80,
    80,
  ),
  "1-10": pair(
    "干净的单频",
    "丰富的倍频",
    "切到频谱，看基频上方出现了几排峰。",
    { source: "osc", wave: 0 },
    { source: "osc", wave: 2 },
  ),
  "1-11": dial(
    "preset",
    "只有基音",
    "加入奇次谐波",
    "基频不动，加上第 3、5、7 次分量，听音色如何变厚。",
    0,
    1,
  ),
  "1-12": dial(
    "length",
    "长弦 80 cm",
    "短弦 40 cm",
    "张力和线密度不变。缩短一半，频率变成几倍？",
    80,
    40,
  ),
  "1-13": dial(
    "distance",
    "近墙 5 m",
    "远墙 85 m",
    "听直达声和回声能否分开，再观察往返时间。",
    5,
    85,
  ),
  "1-14": dial(
    "key",
    "低音 C3",
    "高音 C5",
    "跨过两个八度，比较两端能覆盖这个音的乐器。",
    48,
    72,
  ),
  "4-0": dial(
    "accent",
    "稳定四拍",
    "第四拍留空",
    "第四拍继续拍手，听下一轮第一拍有没有对齐。",
    "steady",
    "gap",
  ),
  "4-1": dial(
    "accent",
    "重音在一",
    "重音在三",
    "每拍间隔不变，只把突出的那一下往后移两拍。",
    0,
    2,
  ),
  "4-2": dial(
    "meter",
    "四拍一组",
    "两拍一组",
    "跟着高音数一、二，再听高音多久回来一次。",
    2,
    0,
  ),
  "4-3": dial(
    "meter",
    "两拍一组",
    "三拍一组",
    "保持脚下的拍速，听每组多出的那一拍。",
    0,
    1,
  ),
  "4-4": dial(
    "meter",
    "三拍一组",
    "四拍一组",
    "数出第一拍之后有几个轻拍。",
    1,
    2,
  ),
  "4-5": rhythm(
    "每拍一下",
    "每拍两下",
    "底鼓标出正拍。听两次底鼓之间多出的一下踩镲。",
    ["048c", "", "048c"],
    ["048c", "", "02468ace"],
  ),
  "4-6": rhythm(
    "每拍两下",
    "每拍四下",
    "底鼓不动，踩镲的密度翻倍。",
    ["08", "4c", "02468ace"],
    ["08", "4c", "0123456789abcdef"],
  ),
  "4-7": rhythm(
    "连续四拍",
    "第三拍休止",
    "第三拍全部停下，在心里数完再接第四拍。",
    ["08", "4c", "02468ace"],
    ["0", "4c", "0246ce"],
  ),
  "4-8": rhythm(
    "第三拍落地",
    "底鼓提前一格",
    "第 9 格的底鼓移到第 8 格，踩镲仍保持原速。",
    ["08", "4c", "02468ace"],
    ["07", "4c", "02468ace"],
  ),
  "4-9": rhythm(
    "正拍踩镲",
    "反拍踩镲",
    "听踩镲从与底鼓重合变为夹在两次底鼓之间。",
    ["048c", "4c", "048c"],
    ["048c", "4c", "26ae"],
  ),
  "4-10": dial(
    "meter",
    "三组各两下",
    "两组各三下",
    "都数六下，比较重音落在第几下。两版按各自的大拍计速。",
    1,
    0,
  ),
  "4-11": dial(
    "ratio",
    "平直 50%",
    "摇摆 67%",
    "注意每拍的第二下怎样往后靠。",
    50,
    67,
  ),
  "4-12": pair(
    "二对二",
    "三对二",
    "两行同时起步，听中间彼此错开的落点。",
    { left: 2, right: 2 },
    { left: 3, right: 2 },
  ),
  "4-13": dial(
    "groove",
    "基础四拍",
    "加入通鼓",
    "下半小节里找出滚动的低音，再单独敲响通鼓。",
    0,
    2,
  ),
};

export function compareLesson(
  s,
  item,
  { stop = () => s.pause(), apply = () => {} } = {},
) {
  const pair = lessons[item.id];
  if (!pair || s.root.closest(".hero")) return;
  const panel = document.createElement("div");
  panel.className = "lessonCompare";
  panel.innerHTML = `<div>${pair.labels.map((label, i) => `<button type="button" data-version="${i}" aria-pressed="false">${icon("play")} ${i ? "B" : "A"} · ${label}</button>`).join("")}</div><p>${pair.tip}</p>`;
  s.root.prepend(panel);
  const get = (key) => s.el(key) ?? s.$("#" + key);
  const inputs = Object.keys(pair.values[0]);
  for (const key of inputs) {
    get(key)?.closest("label")?.classList.add("listenFocus");
  }
  let timer;
  const cancel = () => clearTimeout(timer);
  s.dispose(cancel);
  const mark = (i) =>
    panel
      .querySelectorAll("button")
      .forEach((b, k) => (b.ariaPressed = String(k === i)));
  for (const event of ["input", "click"])
    s.on(
      s.root,
      event,
      (e) => {
        if (
          !panel.contains(e.target) &&
          !e.target.closest('[data-id="listen"]')
        )
          mark(-1);
      },
      { capture: true },
    );
  s.on(panel, "click", (e) => {
    const b = e.target.closest("[data-version]");
    if (!b) return;
    const i = +b.dataset.version;
    const values = pair.values[i];
    const playing =
      b.ariaPressed === "true" && s.el("listen")?.ariaPressed === "true";
    cancel();
    stop();
    if (playing) {
      mark(-1);
      return;
    }
    for (const [key, value] of Object.entries(values)) {
      const input = get(key);
      if (!input || !input.matches("select,input")) continue;
      input.value = value;
      for (const type of ["input", "change"])
        input.dispatchEvent(new Event(type, { bubbles: true }));
    }
    apply(values);
    if (values.stage != null) s.el("step" + values.stage).click();
    if (item.type === "keys") s.$("[data-key]").click();
    else if (item.type === "propagation") s.el("echo").click();
    else s.el("listen").click();
    mark(i);
    if (item.type === "wave")
      timer = setTimeout(() => {
        if (s.el("listen").ariaPressed === "true") s.el("listen").click();
      }, 1500);
  });
  if (item.type === "wave") s.on("listen", "click", cancel);
}
