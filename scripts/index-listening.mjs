// 从项目已有的教学片段重建相似试听索引。只写入汇总特征。
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { inGroup } from "../src/data.js";
import { soundProfile } from "../src/studio/similarity.js";
const out = "src/studio/listening-index.json";
const entries = inGroup(5).map(({ i: id }) => {
  const path = "public/genres/" + id + ".mp3";
  const audio = execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-xerror",
      "-i",
      path,
      "-t",
      "60",
      "-af",
      "pan=mono|c0=c0",
      "-ar",
      "44100",
      "-f",
      "f32le",
      "-",
    ],
    { maxBuffer: 12 * 1024 * 1024 },
  );
  const data = new Float32Array(
    audio.buffer,
    audio.byteOffset,
    audio.byteLength / 4,
  );
  const values = soundProfile(data, 44100);
  if (!values) throw new Error(path + " 没有足够的信号");
  return {
    id,
    checksum: createHash("sha256").update(readFileSync(path)).digest("hex"),
    values,
  };
});
writeFileSync(
  out,
  "[\n" +
    entries.map((row) => "  " + JSON.stringify(row)).join(",\n") +
    "\n]\n",
);
console.log("生成 " + entries.length + " 条试听特征");
