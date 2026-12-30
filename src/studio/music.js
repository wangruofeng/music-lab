// 所有音高均为实音 MIDI 编号，四分音符为 1 拍。
export const pitchNames = "C C♯ D E♭ E F F♯ G A♭ A B♭ B".split(" ");
export const mod = (n, m = 12) => ((n % m) + m) % m;
export const freq = (midi) => 440 * 2 ** ((midi - 69) / 12);
export const midiFor = (hz) => 69 + 12 * Math.log2(hz / 440);
export const pitch = (n, oct = true) =>
  pitchNames[mod(n)] + (oct ? Math.floor(n / 12) - 1 : "");
export const naturals = [0, 2, 4, 5, 7, 9, 11];
export function spelling(root, offset, degree) {
  const base = pitch(root, false);
  const letter = "CDEFGAB".indexOf(base[0]);
  const delta =
    naturals[letter] +
    (base.includes("♯") ? 1 : base.includes("♭") ? -1 : 0) +
    offset;
  const index = letter + degree;
  const diff = delta - naturals[mod(index, 7)] - 12 * Math.floor(index / 7);
  return (
    "CDEFGAB"[mod(index, 7)] + (diff < 0 ? "♭" : "♯").repeat(Math.abs(diff))
  );
}
export const chords = [
  ["大三和弦", "", [0, 4, 7], "三音距根音四个半音。"],
  ["小三和弦", "m", [0, 3, 7], "听比大三和弦低半音的三音。"],
  ["减三和弦", "dim", [0, 3, 6], "两个小三度叠在一起，外侧相隔三全音。"],
  ["增三和弦", "aug", [0, 4, 8], "两个大三度均分八度中的八个半音。"],
  ["大七和弦", "maj7", [0, 4, 7, 11], "七音距离高八度的根音仅差半音。"],
  ["小七和弦", "m7", [0, 3, 7, 10], "小三和弦上方多了一个小七度。"],
  ["属七和弦", "7", [0, 4, 7, 10], "三音与七音相隔三全音，常向主和弦解决。"],
  [
    "挂四和弦",
    "sus4",
    [0, 5, 7],
    "用四度音替代三音，试试把它下移到三音。",
    [0, 3, 4],
  ],
  [
    "加九和弦",
    "add9",
    [0, 4, 7, 14],
    "保留三音，加入高八度的二级音，不含七音。",
    [0, 2, 4, 8],
  ],
  [
    "挂二和弦",
    "sus2",
    [0, 2, 7],
    "二度取代三度，听它与根音的距离。",
    [0, 1, 4],
  ],
  ["半减七和弦", "m7♭5", [0, 3, 6, 10], "减三和弦加小七度，常见于小调的二级。"],
  ["减七和弦", "dim7", [0, 3, 6, 9], "小三度连续叠置，音高在八度内均匀分布。"],
  [
    "大六和弦",
    "6",
    [0, 4, 7, 9],
    "与关系小调的小七和弦共享音高，低音会改变听觉重心。",
    [0, 2, 4, 5],
  ],
  ["小六和弦", "m6", [0, 3, 7, 9], "小三和弦上加入大六度。", [0, 2, 4, 5]],
];
export const scales = [
  [
    "大调",
    [0, 2, 4, 5, 7, 9, 11, 12],
    "从第三级到第四级、第七级到主音各走半音。",
  ],
  [
    "自然小调",
    [0, 2, 3, 5, 7, 8, 10, 12],
    "比较同主音大调的第三级、第六级和第七级。",
  ],
  [
    "和声小调",
    [0, 2, 3, 5, 7, 8, 11, 12],
    "第六级到升高的第七级之间有三个半音。",
  ],
  [
    "旋律小调上行",
    [0, 2, 3, 5, 7, 9, 11, 12],
    "与自然小调相比，六、七级均升高半音。",
  ],
  [
    "大调五声",
    [0, 2, 4, 7, 9, 12],
    "去掉大调中的四、七级。",
    [0, 1, 2, 4, 5, 7],
  ],
  [
    "小调五声",
    [0, 3, 5, 7, 10, 12],
    "保留小调的一、三、四、五、七级。",
    [0, 2, 3, 4, 6, 7],
  ],
  ["多利亚", [0, 2, 3, 5, 7, 9, 10, 12], "小三度和大六度并存。"],
  ["弗里几亚", [0, 1, 3, 5, 7, 8, 10, 12], "刚离开主音就只走半音。"],
  ["利底亚", [0, 2, 4, 6, 7, 9, 11, 12], "相对大调升高第四级。"],
  ["混合利底亚", [0, 2, 4, 5, 7, 9, 10, 12], "相对大调降低第七级。"],
  ["洛克里亚", [0, 1, 3, 5, 6, 8, 10, 12], "主音上方的五度是减五度。"],
  ["全音阶", [0, 2, 4, 6, 8, 10, 12], "每两级之间都是全音。"],
  [
    "半音阶",
    Array.from({ length: 13 }, (_, n) => n),
    "逐一弹响八度内的每个琴键。",
  ],
];
export const intervals =
  "同度 小二度 大二度 小三度 大三度 纯四度 三全音 纯五度 小六度 大六度 小七度 大七度 纯八度".split(
    " ",
  );
export function inversion(notes, count) {
  const list = [...notes];
  for (let k = 0; k < count; k++) {
    let n = list.shift();
    while (n <= list.at(-1)) n += 12;
    list.push(n);
  }
  return list;
}
export function identify(notes) {
  if (!notes.length) return [];
  const keys = new Set(notes.map((n) => mod(n)));
  const bass = mod(Math.min(...notes));
  return [...keys]
    .flatMap((root) =>
      chords
        .filter(
          ([, , ns]) =>
            ns.length === keys.size && ns.every((n) => keys.has(mod(n + root))),
        )
        .map(([name, suffix]) => ({
          root,
          name,
          symbol:
            pitchNames[root] +
            suffix +
            (bass === root ? "" : "/" + pitchNames[bass]),
        })),
    )
    .sort((a, b) => Number(b.root === bass) - Number(a.root === bass));
}
export function transpose(text, steps, useFlats = false) {
  const names = useFlats
    ? "C D♭ D E♭ E F G♭ G A♭ A B♭ B".split(" ")
    : "C C♯ D D♯ E F F♯ G G♯ A A♯ B".split(" ");
  const move = (letter, sign) =>
    names[
      mod(
        naturals["CDEFGAB".indexOf(letter)] +
          (["#", "♯"].includes(sign) ? 1 : ["b", "♭"].includes(sign) ? -1 : 0) +
          steps,
      )
    ];
  return text
    .split(/([\s，,|]+)/)
    .map((token) => {
      if (!token || /^[\s，,|]+$/.test(token)) return token;
      const hit = token.match(
        /^([A-G])([#♯b♭]?)((?:(?:maj|min|sus|dim|aug|add|m|M|ø|Δ|[0-9+#♯b♭()°-]))*)(?:\/([A-G])([#♯b♭]?))?$/,
      );
      if (!hit)
        throw new Error(
          "无法识别「" + token + "」，请用空格分开和弦，音名使用大写 A 到 G。",
        );
      return (
        move(hit[1], hit[2]) +
        hit[3] +
        (hit[4] ? "/" + move(hit[4], hit[5]) : "")
      );
    })
    .join("");
}
// 将 16 位 PCM 写成标准小端 WAV。
export function wav(buffer, credits = "") {
  const channels = buffer.numberOfChannels,
    rate = buffer.sampleRate,
    samples = buffer.length;
  const size = channels * samples * 2;
  // 在 PCM 数据之后写入 RIFF INFO 注释，播放器可忽略。独立 TXT 供分发和转码时保留。
  const comment = credits ? new TextEncoder().encode(credits + "\0") : null;
  const padded = comment ? comment.length + (comment.length % 2) : 0;
  const view = new DataView(
    new ArrayBuffer(44 + size + (comment ? 20 + padded : 0)),
  );
  const str = (offset, value) =>
    [...value].forEach((v, i) => view.setUint8(offset + i, v.charCodeAt(0)));
  const u16 = (offset, value) => view.setUint16(offset, value, true);
  const u32 = (offset, value) => view.setUint32(offset, value, true);
  str(0, "RIFF");
  u32(4, view.byteLength - 8);
  str(8, "WAVEfmt ");
  u32(16, 16);
  u16(20, 1);
  u16(22, channels);
  u32(24, rate);
  u32(28, rate * channels * 2);
  u16(32, channels * 2);
  u16(34, 16);
  str(36, "data");
  u32(40, size);
  if (comment) {
    const at = 44 + size;
    str(at, "LIST");
    u32(at + 4, 12 + padded);
    str(at + 8, "INFOICMT");
    u32(at + 16, comment.length);
    new Uint8Array(view.buffer, at + 20).set(comment);
  }
  for (let c = 0; c < channels; c++) {
    const data = buffer.getChannelData(c);
    for (let i = 0; i < samples; i++) {
      const n = Math.max(-1, Math.min(1, data[i]));
      view.setInt16(
        44 + 2 * (i * channels + c),
        Math.round(n * (n < 0 ? 32768 : 32767)),
        true,
      );
    }
  }
  return view.buffer;
}
const u32 = (n) => [n >>> 24, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const ascii = (text) => Array.from(text, (c) => c.charCodeAt(0));
function variable(n) {
  const out = [n & 127];
  while (n >= 128) {
    n >>= 7;
    out.unshift((n & 127) | 128);
  }
  return out;
}
export function midi(parts, bpm, beats) {
  const tempo = Math.round(60000000 / bpm);
  const chunk = (name, body) => [...ascii(name), ...u32(body.length), ...body];
  const tracks = parts.map(
    (
      {
        events,
        programs = [],
        program = 0,
        drums = false,
        volume = 100,
        pan = 0,
      },
      i,
    ) => {
      const channel = drums ? 9 : i % 9;
      const control = 176 + channel;
      const data = [
        0,
        255,
        81,
        3,
        ...u32(tempo).slice(1),
        0,
        192 + channel,
        program,
        0,
        control,
        7,
        Math.round((volume * 127) / 100),
        0,
        control,
        10,
        Math.round(((pan + 100) * 127) / 200),
      ];
      const list = programs.map(({ at, program }) => [
        Math.round(at * 480),
        192 + channel,
        program,
      ]);
      for (const { at, n, len, gain = 0.4, drum, drumNote } of events) {
        const key = drums
          ? (drumNote ?? { 23: 38, 24: 36, 25: 42, 27: 81, 29: 36 }[drum] ?? 42)
          : n;
        const t = Math.round(at * 480);
        list.push(
          [
            t,
            144 + channel,
            key,
            Math.max(1, Math.min(127, Math.round(gain * 180))),
          ],
          [
            Math.min(
              beats * 480,
              Math.max(t + 1, Math.round((at + len) * 480)),
            ),
            128 + channel,
            key,
            0,
          ],
        );
      }
      // 同一时刻先关音，再切换音色，最后开音。
      const order = (row) =>
        row[1] >> 4 === 12 ? 1 : row[1] >> 4 === 8 ? 0 : 2;
      list.sort((a, b) => a[0] - b[0] || order(a) - order(b));
      let prev = 0;
      for (const [t, ...message] of list) {
        data.push(...variable(t - prev), ...message);
        prev = t;
      }
      data.push(
        ...variable(Math.max(0, Math.round(beats * 480) - prev)),
        255,
        47,
        0,
      );
      return chunk("MTrk", data);
    },
  );
  return new Uint8Array([
    ...chunk("MThd", [0, 1, 0, tracks.length, 1, 224]),
    ...tracks.flat(),
  ]);
}
