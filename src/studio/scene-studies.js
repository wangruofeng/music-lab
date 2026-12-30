import { defaults } from "./project.js";

// 两版始终使用同一画面的基础工程，B 版只改表中标出的一个条件。
export const treatments = [
  [112, 28, "entry", "发布前先藏住鼓，第二个镜头再推出产品。"],
  [98, 2, "space", "中间两小节给解说和鼠标操作留位置。"],
  [106, 0, "end", "标志停住时，试着让末尾和声落稳。"],
  [116, 9, "pace", "用相同旋律试走路与骑行的镜头速度。"],
  [80, 6, "space", "让同期声接过中间一句。"],
  [78, 82, "stretch", "山景拉远时，让笛音跨过切点。"],
  [110, 28, "entry", "前半空镜与后半车流之间只改变鼓组。"],
  [72, 2, "register", "低一个八度，比较远景的重量。"],
  [134, 10, "pace", "加快动作切点，注意最后一下重拍。"],
  [145, 28, "entry", "敌人出现的一刻让鼓加入。"],
  [84, 0, "end", "比较悬着的属七和弦和解答之后的落点。"],
  [94, 2, "register", "降低主奏音区，听它是否还在争夺注意力。"],
  [64, 13, "stretch", "拉长余音，听音与音之间是否还留有空隙。"],
  [96, 9, "space", "让聊天声在中间两小节靠前。"],
  [104, 28, "color", "把合成器换成电钢琴，比较两种年代感。"],
  [102, 81, "entry", "第一组舞步由拨弦引导，再让节拍加入。"],
  [90, 80, "space", "讲述人开始说话时让古筝暂时停下。"],
  [108, 4, "pace", "同一段手风琴配合不同步速的街头镜头。"],
  [124, 83, "register", "同一句唢呐旋律换低音区，听远景和近景的距离。"],
];
export const versionLabels = {
  entry: ["全程有鼓", "第三小节进鼓"],
  space: ["旋律贯穿", "中间留白"],
  pace: ["原速", "加快 20 BPM"],
  register: ["原音区", "低八度"],
  end: ["停在 G7", "回到 C"],
  stretch: ["短奏", "连奏"],
  color: ["合成器", "电钢琴"],
};
export function sceneProject(index, alt = false) {
  const [bpm, voice, key] = treatments[index];
  const p = defaults();
  p.voice = voice;
  p.bpm = bpm;
  p.chords = index % 2 ? ["Am", "F", "C", "G"] : ["C", "Am", "F", "G"];
  p.notes = p.notes.map((row, i) =>
    row.map((n, k) => {
      if (n == null) return null;
      if ((index % 3 === 0 || key === "space") && k > 9) return null;
      return n + (index % 3 === 1 && i === 2 ? 2 : 0);
    }),
  );
  if (["stretch", "space", "register"].includes(key)) p.enabled[3] = false;
  if (key === "stretch") p.gate = 32;
  if (key === "end") p.chords = ["C", "F", "G", "G7"];
  if (alt)
    switch (key) {
      case "entry":
        p.drums
          .slice(0, 2)
          .flat()
          .forEach((r) => r.fill(false));
        break;
      case "space":
        p.notes.slice(1, 3).forEach((r) => r.fill(null));
        break;
      case "pace":
        p.bpm += 20;
        break;
      case "register":
        p.notes = p.notes.map((row) =>
          row.map((n) => (n == null ? null : n - 12)),
        );
        break;
      case "end":
        p.chords[3] = "C";
        break;
      case "stretch":
        p.gate = 108;
        break;
      case "color":
        p.voice = 2;
        break;
    }
  return p;
}
