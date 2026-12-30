import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import {
  cpSync,
  appendFileSync,
  mkdirSync,
  mkdtempSync,
  writeFileSync,
  existsSync,
  rmSync,
  readFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { items } from "../src/data.js";
import { terms } from "../src/studio/guide.js";
import { sounds, canUse, soundById } from "../src/sounds/catalog.js";
import { collections } from "../src/sounds/collections.js";
import { elements } from "../src/elements/catalog.js";
import { idForPath } from "../src/routes.js";
import { checkProject } from "../src/studio/project.js";
import { parseMidi } from "../src/capture/midi.js";
import {
  catalog,
  describe,
  find,
  usable,
} from "../skills/rf-music-lab/scripts/catalog.mjs";
import { verifyIndex } from "../skills/rf-music-lab/scripts/index-check.mjs";
import {
  compile,
  creditsFor,
  musicFile,
} from "../skills/rf-music-lab/scripts/plan.mjs";

const cli = fileURLToPath(
  new URL("../skills/rf-music-lab/scripts/music.mjs", import.meta.url),
);
test("Music Lab 技能随当前目录变化，链接、可创作范围与说明一致", async () => {
  verifyIndex();
  assert.equal(
    catalog.size,
    items.length +
      terms.length +
      sounds.length +
      elements.length +
      collections.length,
  );
  for (const x of catalog.values()) {
    const d = describe(x, true);
    assert.ok(d.name && d.tip, x.id);
    assert.notEqual(idForPath(new URL(d.url).pathname), undefined, x.id);
    if (!usable(x)) assert.throws(() => compile({ tracks: [{ id: x.id }] }));
  }
  for (const s of sounds) {
    assert.equal(
      usable(s),
      canUse(s, "project") && canUse(s, "edit") && canUse(s, "export"),
    );
    if (!usable(s)) continue;
    const cue = compile({ tracks: [{ id: s.id }] }).cues[0];
    assert.ok((await creditsFor(cue)).includes(s.version));
  }
  for (const scene of collections) {
    assert.equal(
      usable(scene),
      scene.layers.every((l) => usable(soundById.get(l.id))),
    );
  }
  assert.equal(find("Syncopation", { type: "term" }).results[0].name, "切分");
  assert.ok(find("雨声", { usable: true, type: "sound" }).results.length);
  assert.equal(
    find("", { type: "sound", source: "sound", usable: true }).matched,
    0,
  );
});
test("每项音乐元素均可生成可编辑四小节、非空 MIDI 和采样来源", async () => {
  for (const e of elements) {
    const [cue] = compile({ tracks: [{ id: e.id }] }).cues;
    assert.ok(checkProject(cue.project), e.id);
    assert.equal(cue.project.elements[e.family], e.id);
    assert.equal(cue.project.bpm, e.bpm);
    assert.ok(
      parseMidi(musicFile(cue.project)).tracks.some((t) => t.notes.length),
      e.id,
    );
    const text = await creditsFor(cue);
    assert.ok(text.includes(e.id) && text.includes("https://"), e.id);
  }
});
test("用途、版本和时间轴参数有误时拒绝生成", () => {
  const id = "sound:soft-notice";
  for (const t of [
    { id, version: "old" },
    { id, at: -1 },
    { id, length: 300 },
    { id, pan: 200 },
    { id, fadeIn: 1, fadeOut: 1 },
    { id, loop: true, sync: "onset" },
    { id, url: "other" },
    { id: "sound:missing" },
    { id: "element:beat-back-seat", bpm: 20 },
    { elements: ["element:beat-back-seat", "element:beat-back-seat"] },
  ]) {
    assert.throws(() => compile({ duration: 12, tracks: [t] }));
  }
  const plan = compile({ duration: 8, tracks: [{ id, at: 7.5 }] });
  assert.equal(plan.cues[0].length, 0.5);
});
test("跨工作目录导出，失败时保留原目录，署名跟随实际文件", (t) => {
  const cwd = mkdtempSync(join(tmpdir(), "ml-cli-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const run = (...args) =>
    spawnSync(process.execPath, [cli, ...args], { cwd, encoding: "utf8" });
  const read = (name) => readFileSync(join(cwd, name));
  const out = run(
    "export",
    "sound:windshield-rain",
    "sound:soft-notice",
    "--out",
    "素材包",
  );
  assert.equal(out.status, 0, out.stderr);
  assert.match(read("素材包/credits.txt").toString(), /geodylabs/);
  assert.deepEqual(
    read("素材包/windshield-rain.mp3"),
    readFileSync("public/sounds/windshield-rain.mp3"),
  );
  assert.equal(
    read("素材包/soft-notice.wav").subarray(0, 4).toString(),
    "RIFF",
  );
  assert.notEqual(
    run("export", "sound:soft-notice", "--out", "素材包").status,
    0,
  );
  assert.notEqual(
    run("export", "sound:soft-notice", "sound:gentle-rain", "--out", "禁止")
      .status,
    0,
  );
  assert.ok(!existsSync(join(cwd, "禁止")));
  writeFileSync(
    join(cwd, "片段.json"),
    JSON.stringify({
      tracks: [
        {
          elements: ["element:chords-evening-cycle", "element:beat-back-seat"],
          bpm: 96,
          tone: 2,
        },
      ],
    }),
  );
  const score = run("score", "片段.json", "--out", "片段");
  assert.equal(score.status, 0, score.stderr);
  assert.ok(checkProject(JSON.parse(read("片段/01.project.json"))));
  assert.equal(parseMidi(read("片段/01.mid")).bpm, 96);
});

test("独立副本新增词条后无需重新安装，目录过期时提示重建", (t) => {
  const root = mkdtempSync(join(tmpdir(), "ml-update-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const skill = "skills/rf-music-lab";
  mkdirSync(join(root, "skills"));
  for (const path of ["src", skill])
    cpSync(path, join(root, path), { recursive: true });
  writeFileSync(join(root, "package.json"), '{"type":"module"}');
  const run = () =>
    spawnSync(
      process.execPath,
      [
        join(root, skill, "scripts/music.mjs"),
        "find",
        "迭代测试词条",
        "--type",
        "term",
      ],
      { encoding: "utf8" },
    );
  assert.equal(JSON.parse(run().stdout).matched, 0);
  appendFileSync(
    join(root, "src/studio/guide.js"),
    '\nterms.push(["迭代测试词条","update test","示例","0-0"]);\n',
  );
  assert.equal(JSON.parse(run().stdout).results[0].tip, "示例");
  const file = join(root, "src/sounds/entries.json");
  const data = JSON.parse(readFileSync(file));
  data[0].listen += "新";
  writeFileSync(file, JSON.stringify(data));
  const result = run();
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /index:sounds/);
});
