import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { items } from "../src/data.js";
import { genres } from "../src/genres.js";
import profiles from "../src/studio/listening-index.json" with { type: "json" };

const list = items.filter((item) => item.g === 5);
assert.equal(list.length, genres.length);
assert.equal(
  profiles.length,
  list.length,
  "请运行 npm run index:audio 更新试听特征",
);
const hashes = new Set();
for (const { i, name } of list) {
  const d = genres[i];
  assert(Object.values(d).every(Boolean), name);
  for (const instrument of d.instruments.split(" ")) {
    assert(
      items.some((x) => x.g === 2 && x.name === instrument),
      instrument,
    );
  }
  for (const id of [
    `3-${d.theory}`,
    `4-${d.rhythm}`,
    ...d.related.split(" ").map((n) => "5-" + n),
  ]) {
    assert(
      items.some((x) => x.id === id),
      name + " → " + id,
    );
  }
  for (const suffix of [".webp", "-sm.webp", ".mp3"]) {
    const file = "public/genres/" + i + suffix;
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
    assert(!hashes.has(hash), "重复素材 " + file);
    hashes.add(hash);
    const {
      streams: [s],
      format,
    } = JSON.parse(
      execFileSync("ffprobe", [
        "-v",
        "error",
        "-show_streams",
        "-show_format",
        "-of",
        "json",
        file,
      ]),
    );
    if (suffix === ".mp3") {
      assert.equal(profiles[i].id, i);
      assert.equal(
        profiles[i].checksum,
        hash,
        "试听已更新，运行 npm run index:audio 后复查",
      );
      assert(
        s.codec_name === "mp3" &&
          format.duration >= 15 &&
          format.duration <= 30,
        file,
      );
    } else assert(s.width >= (suffix === ".webp" ? 1200 : 480), file);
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
  }
}
console.log(list.length + " 种曲风，" + hashes.size + " 个素材，检查通过");
