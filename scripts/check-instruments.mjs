import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { inGroup } from "../src/data.js";
import { registers } from "../src/studio/registers.js";
import { composers, portraitSrc } from "../src/studio/composers.js";
import { assets } from "../src/studio/credits.js";
const instruments = inGroup(2);
const seen = new Set();
for (const item of instruments) {
  const alt = assets[item.i].alternate;
  if (alt)
    assert.ok(
      alt.photo[0] && alt.photo[1] && alt.photo[3] && alt.labels.length === 2,
    );
  for (const suffix of [
    ".webp",
    "-sm.webp",
    ".mp3",
    ...(alt ? ["-alt.webp"] : []),
  ]) {
    const path = "public/instruments/" + item.i + suffix;
    const sha = createHash("sha256").update(readFileSync(path)).digest("hex");
    assert.ok(!seen.has(sha), "重复素材 " + path);
    seen.add(sha);
    const {
      streams: [s],
      format,
    } = JSON.parse(
      execFileSync("ffprobe", [
        "-v",
        "error",
        "-of",
        "json",
        "-show_streams",
        "-show_format",
        path,
      ]),
    );
    if (suffix === ".mp3") {
      assert.ok(format.duration >= 0.08 && s.codec_name === "mp3", path);
      const pcm = execFileSync("ffmpeg", [
        "-v",
        "error",
        "-xerror",
        "-i",
        path,
        "-ar",
        "12000",
        "-ac",
        "1",
        "-f",
        "s16le",
        "-",
      ]);
      let peak = 0;
      for (let i = 0; i < pcm.length; i += 2)
        peak = Math.max(peak, Math.abs(pcm.readInt16LE(i)));
      assert.ok(peak > 500 && peak < 32767, "检查峰值 " + path + " " + peak);
    } else {
      const longEdge = Math.max(s.width, s.height);
      assert.ok(
        s.codec_name === "webp" &&
          longEdge >= (suffix === ".webp" ? 1280 : 400),
        path + " 实际长边 " + longEdge,
      );
      execFileSync("ffmpeg", [
        "-v",
        "error",
        "-xerror",
        "-i",
        path,
        "-f",
        "null",
        "-",
      ]);
    }
  }
}
console.log(instruments.length + " 件乐器，" + seen.size + " 个素材，检查通过");
let notes = 0,
  portraits = 0;
for (const [id, rows] of Object.entries(registers)) {
  assert.ok(instruments[id]);
  let previous = 0;
  for (const [n, cents, source] of rows) {
    const file = `public/notes/${id}-${n}.mp3`;
    assert.ok(
      n > previous &&
        n <= 108 &&
        Math.abs(cents) < 100 &&
        /\.(wav|aiff)$/.test(source),
      file,
    );
    previous = n;
    const sha = createHash("sha256").update(readFileSync(file)).digest("hex");
    assert.ok(!seen.has(sha), "重复采样 " + file);
    seen.add(sha);
    const pcm = execFileSync("ffmpeg", [
      "-v",
      "error",
      "-xerror",
      "-i",
      file,
      "-ac",
      "1",
      "-ar",
      "16000",
      "-f",
      "s16le",
      "-",
    ]);
    let peak = 0,
      power = 0;
    for (let i = 0; i < pcm.length; i += 2) {
      const value = pcm.readInt16LE(i);
      peak = Math.max(peak, Math.abs(value));
      power += value ** 2;
    }
    assert.ok(
      pcm.length >= 32000 &&
        peak < 32767 &&
        Math.sqrt((2 * power) / pcm.length) > 100,
      file + " 采样异常",
    );
    notes++;
  }
}
for (let i = 0; i < composers.length; i++) {
  const file = "public" + portraitSrc(i);
  if (!file.startsWith("public/portraits/")) continue;
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-xerror",
    "-i",
    file,
    "-f",
    "null",
    "-",
  ]);
  portraits++;
}
assert.match(readFileSync("public/land.svg", "utf8"), /<svg[^>]+viewBox=/);
console.log(`${notes} 条分音区采样、${portraits} 张肖像和世界地图，检查通过`);
