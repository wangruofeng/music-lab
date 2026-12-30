import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { designs, synthesize } from "../src/sounds/synthesis.js";
import { wav } from "../src/studio/music.js";

mkdirSync("public/sounds", { recursive: true });
for (const id of Object.keys(designs)) {
  execFileSync(
    "ffmpeg",
    [
      "-v",
      "error",
      "-y",
      "-i",
      "pipe:0",
      "-codec:a",
      "libmp3lame",
      "-b:a",
      "128k",
      "public/sounds/" + id + ".mp3",
    ],
    { input: Buffer.from(wav(synthesize(id))) },
  );
}
console.log("已渲染 " + Object.keys(designs).length + " 条原创合成音效");
