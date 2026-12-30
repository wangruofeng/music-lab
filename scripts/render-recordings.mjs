// 只读取已有的 FSD50K WAV，不下载资源。默认写入忽略目录，检查后显式选择 --publish。
import { execFileSync } from "node:child_process";
import { readFileSync, mkdirSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import credits from "../src/sounds/library/credits.json" with { type: "json" };
import { categories } from "../src/sounds/categories.js";
import { policy } from "../src/sounds/rights.js";
import {
  artist,
  locationOf,
  licenses,
  datasetLines,
  recordingChanges,
} from "../src/sounds/recording.js";

const publish = process.argv.includes("--publish");
const selected = process.argv.slice(2).filter((x) => x !== "--publish");
const raw =
  process.env.MUSIC_LAB_ORIGINALS || ".sound-masters/expansion/recordings";
const target = ".sound-masters/rendered";
const named = new Map(
  Object.keys(categories)
    .flatMap((category) =>
      JSON.parse(
        readFileSync("src/sounds/library/" + category + ".json", "utf8"),
      ),
    )
    .map((s) => [s.slug, s]),
);
const keys = selected.length ? [...new Set(selected)] : Object.keys(credits);
mkdirSync(target, { recursive: true });
for (const slug of keys) {
  const c = credits[slug],
    item = named.get(slug);
  assert.ok(
    item &&
      c &&
      c.license === item.source &&
      Object.hasOwn(licenses, c.license),
    slug + " 未找到许可记录",
  );
  const src = join(raw, c.file + ".wav");
  assert.equal(
    createHash("sha256").update(readFileSync(src)).digest("hex"),
    c.sha256,
    src + " 与采编记录不符",
  );
  const duration = c.length;
  const intro = duration < 4 ? 0.006 : 0.075,
    outro = Math.min(duration * 0.13, duration < 4 ? 0.055 : 0.18);
  const filters = [
    "highpass=f=27",
    "volume=" + c.gain + "dB",
    "alimiter=limit=0.62:level=0:attack=4:release=60:latency=1",
    "afade=t=in:d=" + intro,
    "afade=t=out:st=" + (duration - outro) + ":d=" + outro,
  ];
  const tags = {
    artist: artist(c),
    title: c.title,
    album: "Music Lab · " + item.name,
    copyright: policy(c.license).label + " " + licenses[c.license],
    comment: [locationOf(c), recordingChanges(c), ...datasetLines].join("\n"),
  };
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-nostdin",
    "-y",
    "-ss",
    String(c.at),
    "-t",
    String(duration),
    "-i",
    src,
    "-af",
    filters.join(","),
    "-ac",
    "1",
    "-ar",
    "44100",
    "-map_metadata",
    "-1",
    ...Object.entries(tags).flatMap(([key, value]) => [
      "-metadata",
      key + "=" + value,
    ]),
    "-codec:a",
    "libmp3lame",
    "-b:a",
    "128k",
    join(target, slug + ".mp3"),
  ]);
}
if (publish) {
  for (const slug of keys)
    copyFileSync(join(target, slug + ".mp3"), "public/sounds/" + slug + ".mp3");
}
console.log(
  "已生成 " +
    keys.length +
    " 条录音选段 · " +
    (publish ? "public/sounds" : "仅在 " + target),
);
