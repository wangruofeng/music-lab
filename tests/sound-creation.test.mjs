import { topics, topicBySlug } from "../src/sounds/topics.js";
import {
  artist,
  locationOf,
  recordingChanges,
  licenses,
  catalogURL,
} from "../src/sounds/recording.js";
import { pathFor } from "../src/routes.js";
import { keywords, searchCatalog } from "../src/search.js";
import test from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
  canUse,
  requireSound,
  soundById,
  sounds,
} from "../src/sounds/catalog.js";
import notes from "../src/sounds/notes.json" with { type: "json" };
import sources from "../src/sounds/library/credits.json" with { type: "json" };
import { policy } from "../src/sounds/rights.js";
import { soundCredits, materialSource } from "../src/sounds/attribution.js";
import {
  makeClip,
  validClip,
  maxClips,
  soundIdea,
  issueFor,
  playbackRate,
} from "../src/sounds/clips.js";
import { soundBrief, combineRefs, promptIdea } from "../src/sounds/brief.js";
import {
  questionFor,
  readPair,
  alternative,
  suggestions,
} from "../src/sounds/explore.js";
import {
  defaults,
  applyIdea,
  checkProject,
  projectScore,
} from "../src/studio/project.js";
import { makeMix } from "../src/studio/score.js";
import { attributionText } from "../src/studio/credits.js";
import { initialMix } from "../src/sounds/scene-audio.js";
import { sceneIdea, sceneText } from "../src/sounds/scene-export.js";
import { collections } from "../src/sounds/collections.js";
import { synthesize, designs } from "../src/sounds/synthesis.js";
import { wav } from "../src/studio/music.js";

const get = (slug) => soundById.get("sound:" + slug);
const reference = get("gentle-rain"),
  by = get("windshield-rain"),
  dry = get("rain-by-window"),
  synth = get("hard-toggle");

test("发布文件版本逐条绑定来源，独立录音、可生成配方和试听版不重复", () => {
  const rows = sounds.filter((s) => sources[s.slug]);
  assert.equal(rows.length, 352);
  assert.equal(new Set(rows.map((s) => sources[s.slug].file)).size, 352);
  assert.equal(new Set(rows.map((s) => sources[s.slug].sha256)).size, 352);
  assert.equal(sounds.filter((s) => s.source === "by").length, 4);
  assert.equal(sounds.filter((s) => s.source === "cc0").length, 348);
  assert.equal(sounds.filter((s) => s.source === "sound").length, 120);
  assert.equal(sounds.filter((s) => s.source === "program").length, 32);
  assert.equal(sounds.filter((s) => canUse(s, "edit")).length, 384);
  const versions = new Set();
  for (const s of sounds) {
    const data = readFileSync("public" + s.src);
    const digest = createHash("sha256").update(data).digest("hex");
    assert.equal(s.version, digest.slice(0, 16), s.name);
    assert.ok(!versions.has(s.version));
    versions.add(s.version);
    assert.ok(canUse(s, "preview") && canUse(s, "prompt"));
    assert.equal(canUse(s, "original"), !!designs[s.slug]);
    for (const action of ["project", "edit", "export", "download"])
      assert.equal(canUse(s, action), s.source !== "sound");
    const card = materialSource(s);
    assert.ok(
      card.includes(s.version) && card.includes(policy(s.source).label),
    );
    if (sources[s.slug]) {
      const c = sources[s.slug];
      assert.equal(c.license, s.source);
      assert.ok(c.author && c.title && c.user);
      for (const field of [
        c.title,
        artist(c),
        locationOf(c),
        recordingChanges(c),
        licenses[c.license],
        catalogURL,
      ])
        assert.ok(
          data.includes(Buffer.from(field)),
          s.slug + " MP3 缺少署名 " + field,
        );
      assert.ok(card.includes("https://freesound.org/s/" + c.file + "/"));
    }
  }
});
test("192 对可创作声音双向连通，新旧条目的 A/B 提示和关联入口完整", () => {
  const pairs = new Set();
  for (const s of sounds) {
    if (!s.contrast) {
      assert.ok(canUse(alternative(s), "edit"));
      continue;
    }
    const mate = get(s.contrast);
    assert.equal(mate.contrast, s.slug);
    assert.equal(readPair("?a=" + s.id).b, mate.id);
    assert.equal(questionFor(s.id, mate.id), notes[s.slug].listen);
    assert.equal(suggestions(s).similar[0].item, mate);
    assert.notEqual(notes[s.slug].ideas[0], notes[mate.slug].ideas[0]);
    pairs.add([s.slug, mate.slug].sort().join(","));
  }
  assert.equal(pairs.size, 192);
});
test("未核实、仅试听或失效版本不能凭工程自述获得剪辑和导出权限", () => {
  assert.equal(policy("unknown").allows("preview"), false);
  assert.equal(policy("__proto__").allows("edit"), false);
  const bad = { ...reference, source: "program", src: by.src };
  assert.equal(canUse(bad, "edit"), false);
  assert.throws(() => makeClip(bad));
  assert.throws(() => requireSound({ ...by, version: dry.version }, "project"));
  assert.throws(() => soundCredits([{ ref: bad }]));
  const blocked = {
    ...makeClip(by),
    id: reference.id,
    version: reference.version,
  };
  assert.ok(issueFor(blocked));
  assert.throws(() =>
    applyIdea(defaults(), { type: "sound", clips: [blocked] }),
  );
  assert.equal(
    requireSound({ ...dry, src: "https://example.com/track" }, "project"),
    dry,
  );
});
test("旧工程升级保留乐谱和速度，参数有界，引用缺失可恢复，其余轨仍存在", () => {
  const original = defaults();
  original.bpm = 123;
  original.enabled[1] = false;
  const clone = structuredClone(original);
  const c = makeClip(by, {
    from: 10.1,
    to: 81,
    tune: 12,
    rate: 150,
    reverse: true,
    loop: true,
    at: 25,
    pan: -60,
    volume: 34,
    effect: { index: 2, values: [440, 26, 40] },
  });
  const idea = soundIdea([c]);
  const next = applyIdea(original, idea);
  assert.deepEqual(original, clone);
  assert.ok(checkProject(original));
  assert.equal(next.bpm, 123);
  assert.equal(next.version, 2);
  assert.deepEqual(next.enabled, original.enabled);
  assert.deepEqual(next.notes, original.notes);
  assert.equal(playbackRate(c), 3);
  assert.deepEqual(projectScore(next).at(-1).clip, c);
  assert.ok(checkProject(JSON.parse(JSON.stringify(next))));
  assert.ok(!checkProject({ ...next, version: 1 }));
  assert.ok(!checkProject({ ...original, version: 2 }));
  for (const values of [
    { from: -1 },
    { to: 10 },
    { to: 102 },
    { at: 64 },
    { rate: 0 },
    { rate: 1e6 },
    { mute: 1 },
    { pan: 101 },
    { reverse: null },
    { id: "http://invalid" },
    { src: "file:/test" },
    { effect: { index: 0, values: [100, 3] } },
    { effect: { index: 2, values: [100, 99, 5] } },
    { effect: { index: 61, values: [] } },
  ]) {
    assert.equal(validClip({ ...c, ...values }), false, JSON.stringify(values));
    assert.ok(!checkProject({ ...next, clips: [{ ...c, ...values }] }));
  }
  const missing = { ...c, id: "sound:no-longer-here" };
  const stale = { ...c, version: "old" };
  const p = { ...next, clips: [missing, c, stale] };
  assert.ok(checkProject(p) && issueFor(missing) && issueFor(stale));
  assert.equal(projectScore(p).length, 7);
  assert.deepEqual(projectScore(p).slice(0, 4), projectScore(original));
  assert.throws(() => applyIdea(next, soundIdea(Array(maxClips).fill(c))));
});
test("声音描述覆盖每条的中英名称、质感、空间、用途，重复引用归并", () => {
  for (const sound of sounds) {
    const [ref] = promptIdea([sound]).refs;
    const brief = soundBrief(ref);
    assert.ok(
      brief.zh.includes(sound.name) && brief.zh.includes(sound.texture),
    );
    assert.ok(brief.en.includes(sound.en.toLowerCase()));
    assert.doesNotMatch(brief.en, /undefined|[\u4e00-\u9fa5]/);
    assert.doesNotMatch(brief.zh, /undefined/);
    assert.deepEqual(combineRefs([ref], [ref, null, {}]), [ref]);
  }
});
test("工作台署名按实际混音列入来源、版本、许可和变更，静音、零音量和失效轨除外", async () => {
  const a = makeClip(by, {
    from: 10,
    reverse: true,
    rate: 85,
    effect: { index: 1, values: [1.4, 25] },
  });
  const p = applyIdea(
    defaults(),
    soundIdea([a, makeClip(dry), makeClip(synth)]),
  );
  const parts = projectScore(p);
  const mix = makeMix(parts.length);
  mix[4].solo = true;
  const text = await attributionText("test", parts, mix);
  for (const word of [
    "geodylabs",
    by.version,
    "CC BY 3.0",
    "https://freesound.org/s/122795/",
    "https://creativecommons.org/licenses/by/3.0/",
    "FSD50K",
    "10%",
    "85%",
    "反向",
    "混响",
  ])
    assert.ok(text.includes(word), word);
  assert.ok(!text.includes(dry.version) && !text.includes(synth.version));
  mix[4].solo = false;
  mix[4].mute = true;
  mix[5].volume = 0;
  const onlySynth = await attributionText("test", parts, mix);
  assert.ok(
    onlySynth.includes(synth.version) &&
      !onlySynth.includes(by.version) &&
      !onlySynth.includes(dry.version),
  );
  assert.ok(!onlySynth.includes("FSD50K"));
});
test("6 个可创作场景的有效声层按比例进入四小节，24 个仅试听场景不开放音轨", async () => {
  assert.equal(collections.filter((s) => s.group === "创作").length, 6);
  for (const scene of collections) {
    const mix = initialMix(scene);
    if (scene.group !== "创作") {
      assert.throws(() => sceneIdea(scene, mix));
      await assert.rejects(sceneText(scene, mix));
      continue;
    }
    const idea = sceneIdea(scene, mix);
    assert.equal(idea.clips.length, 4);
    assert.ok(checkProject(applyIdea(defaults(), idea)));
    mix[1].solo = true;
    mix[1].pan = 25;
    const [clip, ...others] = sceneIdea(scene, mix).clips;
    assert.equal(others.length, 0);
    assert.equal(clip.id, scene.layers[1].id);
    assert.equal(clip.pan, 25);
    const text = await sceneText(scene, mix);
    assert.ok(
      text.includes(clip.version) && !text.includes(idea.clips[0].version),
    );
    mix[1].mute = true;
    assert.throws(() => sceneIdea(scene, mix));
  }
});
test("全部 32 个合成音效能重建，WAV 注释不改变 PCM 内容或 RIFF 对齐", () => {
  for (const slug of Object.keys(designs)) {
    const buf = synthesize(slug);
    const bytes = Buffer.from(wav(buf));
    assert.deepEqual(bytes, Buffer.from(wav(synthesize(slug))));
    const samples = buf.getChannelData(0);
    assert.ok(samples.every((n) => Number.isFinite(n) && Math.abs(n) < 0.9));
    assert.ok(
      samples.some((n) => Math.abs(n) > 0.01),
      slug,
    );
    const memo = "样例 · " + slug;
    const withCredit = Buffer.from(wav(buf, memo));
    assert.equal(withCredit.length, withCredit.readUInt32LE(4) + 8);
    assert.equal(withCredit.length % 2, 0);
    assert.equal(withCredit.readUInt32LE(40), bytes.length - 44);
    assert.deepEqual(bytes.subarray(44), withCredit.subarray(44, bytes.length));
    assert.ok(withCredit.subarray(bytes.length).includes(Buffer.from(memo)));
  }
});
test("灵感专题复用已有素材和工具，可从全站搜索定位", () => {
  assert.equal(topicBySlug.size, 8);
  for (const t of topics) {
    assert.equal(t.ids.length, new Set(t.ids).size);
    assert.ok(t.task && t.ids.length >= 2);
    const result = searchCatalog(keywords(t.name));
    for (const id of t.ids) {
      assert.ok(soundById.has(id));
      assert.ok(result.some((x) => x.item.id === id));
    }
    if (t.next) assert.ok(pathFor(t.next[0]));
    if (t.effect)
      assert.ok(
        validClip(makeClip(soundById.get(t.ids[0]), { effect: t.effect })),
      );
  }
});

test("制作说明与方式统计一致，合成配方都有具体解释", () => {
  const summary = readFileSync("docs/素材与谱例.md", "utf8");
  const methods = sounds.filter((s) => notes[s.slug].method);
  assert.equal(methods.length, 60);
  assert.ok(
    sounds
      .filter((s) => s.source === "program")
      .every((s) => notes[s.slug].method),
  );
  for (const k of [...new Set(sounds.map((s) => s.kind))]) {
    assert.ok(
      summary.includes(
        sounds.filter((s) => s.kind === k).length +
          " 条" +
          (k === "AI 生成" ? " " : "") +
          k,
      ),
      k,
    );
  }
  assert.equal(sounds.length, new Set(sounds.map((s) => s.en)).size);
});
