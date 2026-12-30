import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import originals from "../src/sounds/entries.json" with { type: "json" };
import credits from "../src/sounds/library/credits.json" with { type: "json" };
import { designs } from "../src/sounds/synthesis.js";
import { policy } from "../src/sounds/rights.js";
import { categories } from "../src/sounds/categories.js";

import { inGroup } from "../src/data.js";

const additions = Object.keys(categories).flatMap((category) =>
  JSON.parse(
    readFileSync("src/sounds/library/" + category + ".json", "utf8"),
  ).map((entry) => ({ ...entry, category })),
);
const entries = [...originals, ...additions];
const instruments = {},
  result = {},
  notes = {},
  inventory = [],
  hashes = new Set();
const bySlug = new Map(entries.map((e) => [e.slug, e]));
const credited = new Set(),
  generated = new Set();
for (const { listen, ideas, method, ...entry } of entries) {
  const { slug, category, name, source, kind, reference, contrast } = entry;
  assert.match(slug, /^[a-z]+(-[a-z]+)*$/);
  assert.ok(
    !result[slug] &&
      categories[category] &&
      name &&
      entry.en &&
      entry.space &&
      entry.texture &&
      kind &&
      listen &&
      ideas.length >= 2 &&
      policy(source).allows("preview"),
    slug,
  );
  if (reference || contrast) {
    assert.ok(
      bySlug.has(reference) &&
        bySlug.get(contrast)?.contrast === slug &&
        contrast !== slug &&
        bySlug.get(contrast)?.listen === listen,
      slug + " 对照关系无效",
    );
  }
  if (source === "cc0" || source === "by") {
    const credit = credits[slug];
    assert.ok(
      credit?.license === source &&
        Number.isInteger(credit.file) &&
        credit.file > 0 &&
        credit.author &&
        credit.title &&
        !credited.has(credit.file) &&
        credit.at >= 0 &&
        credit.length > 0 &&
        Number.isFinite(credit.gain),
      slug + " 缺少或重复来源",
    );
    assert.match(credit.sha256, /^[0-9a-f]{64}$/);
    credited.add(credit.file);
  }
  if (source === "program") {
    assert.ok(Object.hasOwn(designs, slug), slug);
    generated.add(slug);
  }
  const file = "public/sounds/" + slug + ".mp3";
  const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
  assert.ok(!hashes.has(hash), "重复音源 " + slug);
  hashes.add(hash);
  inventory.push({ ...entry, version: hash.slice(0, 16) });
  notes[slug] = { listen, ideas, method };
  result[slug] = profile(file);
}
assert.equal(credited.size, Object.keys(credits).length);
assert.equal(generated.size, Object.keys(designs).length);
for (const { id, i } of inGroup(2)) {
  instruments[id] = profile("public/instruments/" + i + ".mp3");
}

// 比较同一套试听原件。补静音只用于极短瞬态的响度估算，不改变时长或波形。
function loudness(file) {
  const r = spawnSync(
    "ffmpeg",
    [
      "-hide_banner",
      "-nostats",
      "-i",
      file,
      "-af",
      "apad=whole_dur=0.5,ebur128=framelog=verbose",
      "-f",
      "null",
      "-",
    ],
    { encoding: "utf8" },
  );
  const lufs = Number(r.stderr.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  assert.ok(r.status === 0 && Number.isFinite(lufs) && lufs > -70, file);
  return lufs;
}

function profile(file) {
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
  assert.ok(duration > 0.1 && duration <= 60, file);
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
  assert.ok(max > 100, "疑似静音 " + file);
  // 归一化起音、延音占比和相邻采样差分能量，供短音效的粗略听感排序。
  let power = 0,
    diff = 0;
  for (let i = 1; i < samples.length; i++) {
    power += samples[i] ** 2;
    diff += (samples[i] - samples[i - 1]) ** 2;
  }
  const attack =
    levels.findIndex((v) => v >= max * 0.75) -
    levels.findIndex((v) => v >= max * 0.1);
  const sustain = levels.filter((v) => v > max * 0.15).length;
  return {
    lufs: loudness(file),
    attack,
    sustain,
    brightness: Math.round(100 * Math.sqrt(diff / power)),
    duration: Number(duration.toFixed(3)),
    wave: levels.map((v) => Math.round(100 * (v / max) ** 0.7)),
  };
}
assert.equal(
  readdirSync("public/sounds").filter((x) => x.endsWith(".mp3")).length,
  entries.length,
);
for (const [name, data] of [
  ["inventory", inventory],
  ["notes", notes],
  ["waves", result],
  ["instrument-waves", instruments],
]) {
  const path = "src/sounds/" + name + ".json";
  const json = JSON.stringify(data) + "\n";
  if (process.argv.includes("--check"))
    assert.ok(
      readFileSync(path, "utf8") === json,
      path + " 已过期，请运行 npm run index:sounds",
    );
  else writeFileSync(path, json);
}
console.log(
  "声音图鉴校验通过 · " +
    entries.length +
    " 条声音、" +
    Object.keys(instruments).length +
    " 件乐器",
);
