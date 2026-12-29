// 依次为实音 MIDI 编号、测得的音分偏差与原始采样名。图鉴录音单独保留。
export const registers = {
  0: [
    [24, -15, "Piano.mf.C1.aiff"],
    [31, -10, "Piano.mf.G1.aiff"],
    [36, -7, "Piano.mf.C2.aiff"],
    [43, -2, "Piano.mf.G2.aiff"],
    [48, 4, "Piano.mf.C3.aiff"],
    [55, 5, "Piano.mf.G3.aiff"],
    [60, 5, "Piano.mf.C4.aiff"],
    [64, 5, "Piano.mf.E4.aiff"],
    [67, 4, "Piano.mf.G4.aiff"],
    [72, 5, "Piano.mf.C5.aiff"],
    [79, 2, "Piano.mf.G5.aiff"],
    [84, 7, "Piano.mf.C6.aiff"],
    [91, 13, "Piano.mf.G6.aiff"],
    [96, 14, "Piano.mf.C7.aiff"],
    [103, -67, "Piano.mf.G7.aiff"],
    [108, -56, "Piano.mf.C8.aiff"],
  ],
  5: [
    [60, -6, "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_C4_f.wav"],
    [64, 4, "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_E4_f.wav"],
    [69, 6, "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_A4_f.wav"],
    [72, 0, "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_C5_f.wav"],
    [76, -3, "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_E5_f.wav"],
    [81, -3, "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_A5_f.wav"],
    [84, -10, "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_C6_f.wav"],
    [93, -4, "Strings/Solo Violin/Arco Vib/LLVln_ArcoVib_A6_f.wav"],
  ],
  6: [
    [48, 1, "Strings/Viola Section/susvib/ViolaEns_susvib_C2_v2_1.wav"],
    [55, 0, "Strings/Viola Section/susvib/ViolaEns_susvib_G2_v2_1.wav"],
    [62, -2, "Strings/Viola Section/susvib/ViolaEns_susvib_D3_v2_1.wav"],
    [79, 5, "Strings/Viola Section/susvib/ViolaEns_susvib_G4_v2_1.wav"],
  ],
  7: [
    [36, 0, "Strings/Cello Section/susvib/susvib_C1_v1_1.wav"],
    [43, 0, "Strings/Cello Section/susvib/susvib_G1_v1_1.wav"],
    [50, 2, "Strings/Cello Section/susvib/susvib_D2_v1_1.wav"],
    [57, -1, "Strings/Cello Section/susvib/susvib_A2_v1_1.wav"],
    [67, 0, "Strings/Cello Section/susvib/susvib_G3_v1_1.wav"],
  ],
  17: [
    [62, 1, "Woodwinds/Oboe/Sus/Oboe_Sus_D3_v1_Main.wav"],
    [70, -1, "Woodwinds/Oboe/Sus/Oboe_Sus_A#3_v1_Main.wav"],
    [77, 2, "Woodwinds/Oboe/Sus/Oboe_Sus_F4_v1_Main.wav"],
    [82, 1, "Woodwinds/Oboe/Sus/Oboe_Sus_A#4_v1_Main.wav"],
  ],
};

export function registerFor(id, n, original) {
  if (!Number.isFinite(n) || !registers[id]) return null;
  // 优先使用最接近的实录，同距离沿用图鉴里的原采样。
  let distance = Math.abs(n - original),
    best = null;
  for (const row of registers[id]) {
    const steps = Math.abs(row[0] - n);
    if (steps < distance || (row[0] === original && steps === distance)) {
      best = row;
      distance = steps;
    }
  }
  return best;
}
export const registerSource = (id) =>
  id === 0
    ? "https://theremin.music.uiowa.edu/MISpiano.html"
    : "https://github.com/sgossner/VSCO-2-CE/tree/52ceb8232052f43e60090dbdccc6eff7d0252ac2";
