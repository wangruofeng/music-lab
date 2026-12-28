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
export function diagram(i) {
  const [title, text, tip] = diagrams[i];
  const notes = text.split(" ");
  const steps = notes.map((name, k) => {
    const pitch =
      [0, 2, 4, 5, 7, 9, 11]["CDEFGAB".indexOf(name[0])] +
      Number(name.includes("♯")) -
      Number(name.endsWith("♭"));
    return (
      pitch +
      (i === 1 && k < 2
        ? -12
        : k > 0 && name.startsWith("C") && !name.includes("♯")
          ? 12
          : 0)
    );
  });
  const y = (k) => 100 - (steps[k] - steps[0]) * 6;
  const x = (k) => 30 + (k * 460) / (notes.length - 1);
  return `<figure><strong>${title}</strong><svg viewBox="0 0 520 130" role="img" aria-label="${text}">${notes.map((name, k) => `<path d="M${x(k)} 119V${y(k)}" stroke="#ddd" stroke-dasharray="3 3"/>${k ? '<path d="M' + x(k - 1) + " " + y(k - 1) + "H" + x(k) + "V" + y(k) + '" fill="none" stroke="#9bb9a8" stroke-width="2"/>' : ""}<circle cx="${x(k)}" cy="${y(k)}" r="5" fill="#39644c"/><text text-anchor="middle" x="${x(k)}" y="${y(k) - 10}" font-size="17">${name}</text>`).join("")}</svg><figcaption>纵向高度表示音高。${tip}</figcaption></figure>`;
}
