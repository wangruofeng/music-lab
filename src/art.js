import { pieces } from "./studio/dissection/pieces.js";
export const colors = [
  "#e1ebfb",
  "#fbe5d4",
  "#dceee3",
  "#eae4fb",
  "#f7e2e6",
  "#f7edc9",
];
const inks = ["#365a90", "#9c522c", "#2f6858", "#69509a", "#99465e", "#8e6623"];
const series = (n, draw) =>
  Array.from({ length: n }, (_, k) => draw(k)).join("");
const box = (x, y, w, h, r = 3, color = "currentColor", opacity = 1) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${color}" opacity="${opacity}"/>`;
const circle = (x, y, r, color = "currentColor", opacity = 1) =>
  `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" opacity="${opacity}"/>`;
const stroke = (d, width = 2, color = "currentColor", opacity = 1) =>
  `<path d="${d}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" opacity="${opacity}"/>`;
const text = (x, y, str, size) =>
  `<text x="${x}" y="${y}" font-family="system-ui,sans-serif" font-weight="600" text-anchor="middle" fill="currentColor" font-size="${size}">${str}</text>`;
function wave(x, y, n, height, seed) {
  return series(n, (k) => {
    const a =
      height *
      (0.13 +
        0.87 *
          Math.abs(
            Math.sin(0.44 * k + seed) * Math.cos(0.13 * k + seed * 0.5),
          ));
    return box(
      x + k * 4,
      y - a / 2,
      2.8,
      a,
      1.4,
      "currentColor",
      0.6 + 0.4 * Math.abs(Math.cos(k * 0.15)),
    );
  });
}
function ring(n, r = 38, cx = 90, cy = 58, labels = false) {
  return series(n, (k) => {
    const x = cx + Math.sin((k * 2 * Math.PI) / n) * r,
      y = cy - Math.cos((k * 2 * Math.PI) / n) * r;
    return (
      circle(x, y, labels ? 9 : 5, "white") +
      circle(x, y, labels ? 8 : 4, "currentColor", k % 3 === 0 ? 1 : 0.28) +
      (labels && k % 3 === 0 ? circle(x, y, 3, "white") : "")
    );
  });
}
function score(index) {
  const seqs = [
    [4, 3, 4, 3, 4, 1, 3, 2, 0],
    [1, 3, 5, 1, 3, 5, 1, 3, 5],
    [4, 4, 4, 1, 3, 3, 3, 0],
    [6, 5, 4, 3, 2, 1, 2, 3],
    [1, 3, 3, 3, 2, 1, 0],
    [6, 5, 4, 3, 2, 1, 0],
    [2, 0, 2, 0, 2, 0, 2, 4, 6],
    [1, 3, 5, 5, 5, 2, 4, 6],
    [6, 4, 4, 3, 4, 3],
    [2, 3, 4, 5, 6, 4, 6],
    [1, 6, 5, 6, 5, 4],
    [7, 6, 5, 4, 5, 4, 3, 2],
  ];
  const notes = seqs[index % 12];
  return (
    series(5, (k) =>
      stroke(`M18 ${38 + k * 10}H162`, 1.3, "currentColor", 0.43),
    ) +
    notes
      .map((v, i) => {
        const x = 30 + (i * 120) / (notes.length - 1),
          y = 75 - v * 5;
        return (
          circle(x, y, 5) +
          stroke(`M${x + (v > 4 ? -4 : 4)} ${y}v${v > 4 ? 22 : -22}`, 2)
        );
      })
      .join("")
  );
}
function drawing({ type, g, i }) {
  if (type === "fullKeys")
    return (
      box(12, 32, 156, 56, 4, "white") +
      series(14, (k) =>
        box(21 + 10.4 * k, 32, 1, 56, 0, "currentColor", 0.28),
      ) +
      series(14, (k) =>
        ![2, 6].includes(k % 7) ? box(18 + k * 10.4, 32, 7, 34, 1) : "",
      )
    );
  if (type === "propagation")
    return (
      box(20, 47, 13, 26) +
      stroke("M33 47L49 32V88L33 73Z", 5) +
      series(4, (k) =>
        stroke(
          `M${69 + 18 * k} ${46 - 8 * k}q${15 + k * 5} ${14 + 8 * k} 0 ${28 + k * 16}`,
          4,
          "currentColor",
          1 - k * 0.16,
        ),
      )
    );
  if (type === "frequencyMap")
    return (
      series(6, (k) =>
        box(
          [35, 46, 20, 30, 95, 72][k],
          17 + k * 15,
          [61, 96, 73, 51, 60, 64][k],
          9,
          3,
          "currentColor",
          0.25 + 0.1 * k,
        ),
      ) + stroke("M80 10V110", 3)
    );
  if (type === "drumKit")
    return [
      [47, 36, 22],
      [132, 34, 18],
      [88, 52, 24],
      [42, 84, 15],
      [130, 85, 21],
      [82, 96, 13],
    ]
      .map(
        ([x, y, r], k) =>
          circle(x, y, r, "white") +
          circle(x, y, r - 3, "currentColor", 0.23 + k * 0.08) +
          circle(x, y, 3),
      )
      .join("");
  if (type === "anatomy")
    return (
      stroke(
        "M24 70Q21 37 50 41Q70 46 77 39Q98 23 107 48V75Q100 97 78 81Q65 76 46 88Q30 90 24 70Z",
        4,
      ) +
      circle(76, 61, 13) +
      box(108, 53, 50, 15) +
      series(4, (k) => stroke(`M49 ${56 + 4 * k}H156`, 1.4, "white"))
    );
  if (type === "arranger")
    return box(15, 16, 150, 88, 10, "white", 0.92) +
      series(4, (k) => box(27 + 33 * k, 30, 28, 9)) +
      series(3, (k) => box([60,27,93][k], 47 + k * 16, [94,127,61][k], 10, 4, "currentColor", .7)) +
      stroke("M83 23V96", 3);
  if (type === "recorder")
    return (
      box(19, 16, 142, 88, 10, "white", 0.92) +
      wave(31, 45, 30, 37, 1) +
      series(6, (k) => box(31 + 20 * k, [87, 79, 71, 79, 75, 68][k], 17, 6))
    );
  if (type === "workflow")
    return series(
      3,
      (k) =>
        box(19 + 49 * k, 40, 42, 42, 6, "white") +
        circle(40 + 49 * k, 61, 13, "currentColor", 0.4 + k * 0.25) +
        text(40 + 49 * k, 66, k + 1, 13),
    );
  if (type === "buildSong")
    return series(6, (k) =>
      box(20, 15 + 16 * k, 45 + 16 * k, 11, 3, "currentColor", 0.26 + k * 0.13),
    );
  if (type === "biographies")
    return series(
      3,
      (k) =>
        circle(44 + k * 45, 37, 14) +
        box(24 + 45 * k, 56, 40, 32, 12, "currentColor", 0.64),
    );
  if (type === "challenge") {
    return (
      box(18, 17, 144, 86, 9, "white", 0.9) +
      series(4, (r) =>
        series(8, (k) => {
          const active =
            [
              [85, 34, 68, 17],
              [17, 68, 170, 85],
              [65, 146, 36, 255],
              [36, 90, 129, 0], [24, 36, 66, 129],
              [170, 0, 0, 85], [192, 128, 136, 85],
              [7, 24, 96, 128], [51, 255, 255, 255], [255, 195, 60, 255],
              [17, 68, 34, 136], [18, 65, 132, 0], [3, 12, 48, 192],
              [0, 0, 68, 17], [21, 42, 0, 85],
              [4, 2, 1, 0], [129, 66, 255, 0], [0, 68, 17, 247],
              [17, 34, 240, 80], [160, 81, 162, 80], [68, 162, 17, 136],
            ][i][r] &
            (1 << k);
          return box(
            28 + k * 16,
            27 + r * 17,
            13,
            12,
            3,
            "currentColor",
            active ? 0.85 : 0.12,
          );
        }),
      )
    );
  }
  if (type === "practice") {
    if (i === 7) return ring(i, 39, 90, 58, true);
    if (i === 13 || i === 6 || i === 9) return score(i - 6);
    return box(19, 21, 142, 78, 10, "white", 0.9) + wave(30, 60, 31, 54, i * 2);
  }
  if (type === "dissect") {
    // 取第三段的实际旋律和全曲各段配器，缩成一张识别卡。
    const sections = pieces[i].sections;
    const line = sections[2].phrase.join("");
    const notes = series(line.length, (k) => {
      if (line[k] === "-" || line[k] === ".") return "";
      const y = 62 - parseInt(line[k], 12) * 3.5;
      let end = k + 1;
      while (line[end] === "-") end++;
      return box(26 + k * 4, y, 4 * (end - k) - 1, 5, 1.5);
    });
    return (
      box(14, 15, 152, 90, 9, "white", 0.9) +
      series(4, (k) =>
        stroke("M" + (26 + 32 * k) + " 24v70", 1, "currentColor", 0.14),
      ) +
      notes +
      series(4, (k) =>
        series(4, (r) =>
          box(
            26 + k * 32,
            67 + r * 7,
            29,
            5,
            2,
            "currentColor",
            sections[k].levels[r + 1] / 11 || 0.06,
          ),
        ),
      )
    );
  }
  if (g === 14) return score(i);
  if (type === "arrange")
    return series(
      3,
      (k) =>
        `<g transform="translate(${27 + 22 * k} ${36 - 9 * k}) rotate(${-9 + k * 5} 42 27)">${box(0, 0, 84, 59, 7, "white") + box(2, 2, 80, 55, 5, "currentColor", 0.18 + k * 0.3)}${series(5, (j) => box(10 + j * 13, [33, 24, 15, 27, 18][j], 11, 6, 2, k === 2 ? "white" : "currentColor"))}</g>`,
    );
  if (type === "compareStyles")
    return ["A", "B"]
      .map(
        (v, k) =>
          box(19 + k * 74, 20, 66, 80, 10, "white", 0.85) +
          wave(26 + k * 74, 53, 13, 48, 3 + k * 1.85) +
          text(52 + k * 74, 90, v, 14),
      )
      .join("");
  if (["mixer", "effects", "wave", "synth", "feel"].includes(type) && g !== 1)
    return (
      box(26, 18, 128, 84, 12, "white", 0.9) +
      series(
        5,
        (k) =>
          stroke(`M${46 + k * 22} 31V89`, 5, "currentColor", 0.25) +
          box(38 + k * 22, 32 + ((k * 37 + i * 15) % 47), 16, 12, 3),
      )
    );
  if (type === "stems" || type === "mix")
    return series(
      4,
      (k) =>
        circle(25, 27 + k * 22, 6, "currentColor", 0.4 + 0.2 * k) +
        box(40, 17 + k * 22, 121, 20, 5, "white", 0.64) +
        wave(45, 27 + k * 22, 28, 19, k + i),
    );
  if (["genresGraph", "knowledge", "moods"].includes(type)) {
    const points = [
      [20, 54],
      [49, 22],
      [58, 92],
      [104, 24],
      [127, 88],
      [156, 43],
    ];
    return (
      points
        .map(([x, y]) => stroke(`M90 61L${x} ${y}`, 2.4, "currentColor", 0.5))
        .join("") +
      stroke("M20 54L49 22 104 24 156 43 127 88", 1.5, "currentColor", 0.5) +
      points
        .map(
          ([x, y], i) =>
            circle(x, y, i % 2 ? 9 : 7, "white") +
            circle(x, y, i % 2 ? 6.5 : 5),
        )
        .join("") +
      circle(90, 61, 17) +
      circle(90, 61, 9, "white")
    );
  }
  if (type === "genresQuiz" || type === "describe")
    return (
      stroke("M42 67V56a48 46 0 0 1 96 0V67", 7) +
      box(27, 56, 29, 40, 10) +
      box(124, 56, 29, 40, 10) +
      box(49, 52, 10, 48, 5, "white") +
      box(121, 52, 10, 48, 5, "white") +
      text(90, 86, "?", 53)
    );
  if (
    type === "keys" ||
    type === "identify" ||
    type === "staff" ||
    type === "chords" ||
    type === "chord" ||
    type === "chordQuiz"
  ) {
    return (
      series(
        8,
        (k) =>
          box(14 + 19 * k, 22, 17, 76, 3, "white") +
          ([0, 2 + (i % 2), 4].includes(k) ? circle(22 + 19 * k, 86, 4) : ""),
      ) + [0, 1, 3, 4, 5].map((k) => box(27 + k * 19, 22, 11, 45, 2)).join("")
    );
  }
  if (
    ["scales", "scale", "reading", "scaleQuiz", "interval", "values"].includes(
      type,
    )
  )
    return score(i + g);
  if (type === "circle")
    return ring(12, 41, 90, 60, true) + text(90, 68, "C", 24);
  if (["pitchQuiz", "intervalQuiz", "instrumentQuiz"].includes(type))
    return (
      wave(16, 64, 14, 46, i) +
      wave(109, 64, 14, 72, 4 + i) +
      text(90, 72, "?", 22)
    );
  if (["sequencer", "progression", "contour", "transpose"].includes(type))
    return (
      series(4, (k) =>
        stroke(`M${30 + 40 * k} 17V103`, 1, "currentColor", 0.23),
      ) +
      series(8, (k) =>
        box(
          13 + 19 * k,
          32 + [2, 0, 3, 1, 4, 2, 5, 1][(k + i) % 8] * 10,
          17,
          8,
          2,
        ),
      ) +
      stroke("M72 12V108", 2, "#333")
    );
  if (["string", "partials", "scope"].includes(type) || g === 1) {
    return series(4, (k) =>
      stroke(
        series(
          81,
          (j) =>
            (j ? "L" : " ") +
            (10 + j * 2) +
            " " +
            (60 +
              (k + 1) *
                9 *
                Math.sin(((2 + (i % 4)) * Math.PI * j) / 40 + k * 0.43)),
        ),
        2.5,
        "currentColor",
        0.23 + 0.2 * k,
      ),
    );
  }
  if (
    ["timeline", "forms", "sections", "analysis", "sampler", "scenes"].includes(
      type,
    )
  )
    return (
      [42, 68, 28]
        .map(
          (w, k) =>
            box([15, 61, 133][k], 33, w, 54, 6, "white", 0.76) +
            box([15, 61, 133][k], 33, w, 8, 3, "currentColor", 0.36 + 0.3 * k),
        )
        .join("") +
      wave(19, 64, 35, 34, i) +
      stroke("M100 21V99", 3)
    );
  if (type === "beat" || type === "tap" || type === "tuner" || type === "time")
    return (
      stroke("M33 91A57 57 0 0 1 147 91", 8, "currentColor", 0.32) +
      series(9, (k) =>
        circle(
          90 - 42 * Math.cos((Math.PI * k) / 8),
          90 - 42 * Math.sin((Math.PI * k) / 8),
          2,
        ),
      ) +
      stroke(`M90 90L${61 + (i % 6) * 10} 28`, 4) +
      circle(90, 90, 8)
    );
  if (type === "course")
    return (
      box(37, 16, 106, 86, 8, "white") +
      box(37, 16, 106, 18, 6) +
      text(90, 85, "30", 51)
    );
  if (["history", "orchestra", "poly", "compound", "swing"].includes(type))
    return (
      series(3, (k) =>
        series(5 + 4 * k, (j) =>
          circle(
            90 +
              Math.sin((j * Math.PI) / (4 + 4 * k) - Math.PI / 2) *
                (26 + 21 * k),
            89 -
              Math.cos((j * Math.PI) / (4 + 4 * k) - Math.PI / 2) *
                (26 + 21 * k),
            5,
            "currentColor",
            0.4 + 0.24 * k,
          ),
        ),
      ) + circle(90, 89, 8)
    );
  if (
    type === "blend" ||
    type === "brief" ||
    type === "vocabulary" ||
    type === "glossary"
  )
    return series(
      3,
      (k) =>
        box(21 + 12 * k, 20 + k * 29, 114, 22, 5, "white", 0.84) +
        circle(34 + 12 * k, 31 + 29 * k, 5) +
        box(
          47 + 12 * k,
          28 + k * 29,
          72 - 11 * k,
          6,
          3,
          "currentColor",
          0.43 + 0.19 * k,
        ),
    );
  if (["grid", "pads", "fret", "echo"].includes(type))
    return series(32, (k) =>
      box(
        16 + (k % 8) * 19,
        23 + Math.floor(k / 8) * 19,
        15,
        15,
        3,
        "currentColor",
        (k * 17 + i * 5) % 13 < 5 ? 0.85 : 0.17,
      ),
    );
  return wave(16, 60, 38, 80, i + 0.45);
}
export function art(item) {
  const { g, i } = item;
  if (g === 5)
    return `<img class="genreCover" loading="lazy" alt="" src="/genres/${i}-sm.webp">`;
  if (g === 2)
    return `<img loading="lazy" class="instrument" alt="" src="/instruments/${i}-sm.webp">`;
  return `<svg aria-hidden="true" style="color:${inks[(i + g) % 6]}" viewBox="0 0 180 120">${drawing(item)}</svg>`;
}
