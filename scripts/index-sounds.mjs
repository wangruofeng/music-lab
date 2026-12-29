import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import entries from "../src/sounds/entries.json" with { type: "json" };
import { categories } from "../src/sounds/categories.js";

const result = {},
  hashes = new Set();
for (const { slug, category, name, source, ideas } of entries) {
  assert.match(slug, /^[a-z]+(-[a-z]+)*$/);
  assert.ok(
    !result[slug] && categories[category] && name && source && ideas.length,
    slug,
  );
  const file = "public/sounds/" + slug + ".mp3";
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
  assert.ok(!hashes.has(hash), "重复音源 " + slug);
  hashes.add(hash);
  const bytes = execFileSync(
    "ffmpeg",
    [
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
    ],
    { maxBuffer: 8 * 1024 * 1024 },
  );
  const samples = new Int16Array(
    bytes.buffer,
    bytes.byteOffset,
    bytes.length / 2,
  );
  const duration = samples.length / 16000;
  assert.ok(duration > 0.1 && duration <= 60, slug);
  // 峰值与均方根共同保留瞬态和持续声纹理。只把缩略波形发给浏览器。
  const columns = 128;
  const levels = Array.from({ length: columns }, (_, i) => {
    const start = Math.floor((i * samples.length) / columns);
    const end = Math.floor(((i + 1) * samples.length) / columns);
    let peak = 0,
      power = 0;
    for (let j = start; j < end; j++) {
      peak = Math.max(peak, Math.abs(samples[j]));
      power += samples[j] ** 2;
    }
    return peak * 0.3 + Math.sqrt(power / (end - start));
  });
  const max = Math.max(...levels);
  assert.ok(max > 100, "疑似静音 " + slug);
  result[slug] = {
    duration: Number(duration.toFixed(3)),
    wave: levels.map((v) => Math.round(100 * (v / max) ** 0.7)),
  };
}
assert.equal(
  readdirSync("public/sounds").filter((x) => x.endsWith(".mp3")).length,
  entries.length,
);
const path = "src/sounds/waves.json";
const json = JSON.stringify(result) + "\n";
if (process.argv.includes("--check"))
  assert.ok(
    readFileSync(path, "utf8") === json,
    "波形已过期，请运行 npm run index:sounds",
  );
else writeFileSync(path, json);
console.log("声音图鉴校验通过 · " + entries.length + " 条");
