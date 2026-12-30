// Standard MIDI File 0/1。读取分轨与通道，保留复音、时值、力度及休止。
export function parseMidi(bytes) {
  const invalid = () => {
    throw new Error("MIDI 文件损坏或事件不完整，请检查原文件。");
  };
  const input = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let p = 0,
    end = input.length;
  const byte = () => {
    if (p >= end) invalid();
    return input[p++];
  };
  const word = () => byte() * 256 + byte();
  const size = () => word() * 65536 + word();
  const tag = () => String.fromCharCode(byte(), byte(), byte(), byte());
  const read = (n) => {
    if (p + n > end) invalid();
    const a = input.subarray(p, p + n);
    p += n;
    return a;
  };
  function variable() {
    let v = 0;
    for (let i = 0; i < 4; i++) {
      const x = byte();
      v = v * 128 + (x & 127);
      if (x < 128) return v;
    }
    invalid();
  }
  if (tag() !== "MThd") invalid();
  const header = size();
  if (header < 6) invalid();
  const type = word(),
    count = word(),
    ppq = word();
  if (type > 1 || !ppq || ppq & 0x8000)
    throw new Error("支持格式 0、1 且按拍计时的 MIDI 文件。");
  if (!count || count > 256 || (!type && count !== 1)) invalid();
  read(header - 6);
  const tracks = [],
    tempos = [];
  let events = 0,
    unmatched = 0;
  for (let t = 0; t < count; t++) {
    end = input.length;
    if (tag() !== "MTrk") invalid();
    const length = size();
    if (length > end - p) invalid();
    end = p + length;
    const channels = new Map(),
      active = new Map();
    let tick = 0,
      status = 0,
      name = "";
    while (p < end) {
      if (++events > 250000) throw new Error("MIDI 事件过多，请先拆分文件。");
      tick += variable();
      if (tick / ppq > 1000000) invalid();
      if (input[p] >= 128) status = byte();
      else if (!status) invalid();
      if (status === 255) {
        status = 0;
        const meta = byte(),
          data = read(variable());
        if (meta === 3)
          name = new TextDecoder().decode(data.subarray(0, 120)).trim();
        if (meta === 81 && data.length === 3) {
          const us = data[0] * 65536 + data[1] * 256 + data[2];
          if (us) tempos.push({ tick, us });
        }
        if (meta === 47) {
          p = end;
          break;
        }
        continue;
      }
      if (status === 240 || status === 247) {
        read(variable());
        status = 0;
        continue;
      }
      if (status >= 240) invalid();
      const op = status >> 4,
        ch = status & 15,
        a = byte(),
        b = op === 12 || op === 13 ? 0 : byte();
      if (a >= 128 || b >= 128) invalid();
      if (op !== 9 && op !== 8) continue;
      const key = ch * 128 + a;
      if (op === 9 && b > 0) {
        if (!active.has(key)) active.set(key, []);
        active.get(key).push({ tick, gain: b / 180 });
      } else {
        const start = active.get(key)?.pop();
        if (!start) {
          unmatched++;
          continue;
        }
        if (!channels.has(ch)) channels.set(ch, []);
        channels
          .get(ch)
          .push({
            at: start.tick / ppq,
            len: Math.max(1, tick - start.tick) / ppq,
            n: a,
            gain: start.gain,
          });
      }
    }
    for (const pending of active.values()) unmatched += pending.length;
    for (const [ch, notes] of channels) {
      notes.sort((a, b) => a.at - b.at || a.n - b.n);
      tracks.push({
        name: (name || "音轨 " + (t + 1)) + " · 通道 " + (ch + 1),
        drums: ch === 9,
        notes,
      });
    }
  }
  if (!tracks.length) throw new Error("未找到完整的 MIDI 音符。");
  tempos.sort((a, b) => a.tick - b.tick);
  const initial = tempos.find((e) => e.tick === 0)?.us ?? 500000;
  return {
    tracks,
    bpm: Math.round(60000000 / initial),
    variable: tempos.some((e) => e.us !== initial),
    unmatched,
  };
}
