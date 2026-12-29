import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { items, groups, inGroup, byId } from "../src/data.js";
import { genres } from "../src/genres.js";
import { toolLinks, works } from "../src/studio/catalog.js";
import { instrumentGroups, compass } from "../src/studio/instruments.js";
import { historyEdges } from "../src/studio/relationships.js";
import { classical, excerpt, references } from "../src/studio/classics.js";
import { forms, formScore } from "../src/studio/forms.js";
import { course, terms, promptTerms } from "../src/studio/guide.js";
import { arrangement, styles, makeMix, gainFor } from "../src/studio/score.js";
import { defaults, checkProject, projectScore } from "../src/studio/project.js";
import {
  freq,
  pitch,
  identify,
  scales,
  chords,
  spelling,
  inversion,
  transpose,
  midi,
  wav,
} from "../src/studio/music.js";
import {
  detectPitch,
  estimateTempo,
  analyzeBuffer,
} from "../src/studio/dsp.js";
import { staffNote } from "../src/studio/keys.js";
test("目录、链接、旧编号和课程引用", () => {
  assert.equal(groups.length, 16);
  assert.equal(items.length, byId.size);
  assert.equal(inGroup(5).length, 80);
  for (const item of items) {
    assert.ok(item.name && item.en && item.tip && item.type);
    assert.equal(item.id, item.g + "-" + item.i);
    assert.ok(!item.type.includes("undefined"));
  }
  for (const [id, name] of Object.entries({
    "0-0": "音乐的层次",
    "2-29": "鼓机",
    "3-14": "转位",
    "5-79": "暗黑氛围",
    "6-0": "虚拟钢琴",
    "6-6": "乐器对比器",
    "7-0": "一段旋律，十种曲风",
  }))
    assert.equal(byId.get(id)?.name, name);
  assert.equal(course.length, 30);
  for (const id of [
    ...course.flatMap((d) => d[1].split(" ")),
    ...toolLinks,
    ...terms.map((row) => row.at(-1)),
    ...promptTerms.map((row) => row.at(-1)),
    ...classical.map((row) => row.at(-1)),
  ])
    assert.ok(byId.has(id), id);
  for (const [a, b, type, desc, [source, url]] of historyEdges) {
    assert.ok(
      genres[a] &&
        genres[b] &&
        a !== b &&
        type &&
        desc &&
        source &&
        url.startsWith("https://"),
    );
  }
});
test("图鉴每件乐器有独立素材及署名", () => {
  const media = ["src/media.json", "src/studio/media-extra.json"].flatMap((p) =>
    JSON.parse(readFileSync(p)),
  );
  assert.equal(media.length, inGroup(2).length);
  assert.equal(inGroup(2).length, 80);
  const ids = instrumentGroups.flatMap(([, ids]) => ids).sort((a, b) => a - b);
  assert.deepEqual(
    ids,
    inGroup(2).map((i) => i.i),
  );
  for (let i = 0; i < media.length; i++) {
    const { photo, sound, label } = media[i];
    assert.ok(
      photo[0] && photo[1] && photo[3] && sound.every(Boolean) && label,
      i + " 署名",
    );
    for (const ext of [".mp3", ".webp", "-sm.webp"])
      assert.ok(existsSync("public/instruments/" + i + ext), i + ext);
  }
  for (const [a, b] of Object.values(compass))
    assert.ok(a >= 21 && a < b && b <= 108);
});
test("校准音高、和弦转位、反查及移调", () => {
  assert.equal(freq(69), 440);
  assert.equal(pitch(60), "C4");
  assert.equal(staffNote(60).step, 0);
  assert.equal(staffNote(61, true).text, "D♭");
  assert.equal(staffNote(67).step, 4);
  assert.equal(spelling(65, 5, 3), "B♭");
  assert.equal(spelling(66, 11, 6), "E♯");
  assert.equal(transpose("Cmaj7 Am7 | F G/B", 2), "Dmaj7 Bm7 | G A/C♯");
  assert.equal(transpose("F#dim Gsus4 B7", 1, true), "Gdim A♭sus4 C7");
  assert.throws(() => transpose("<img>", 1));
  assert.deepEqual(inversion([0, 4, 7], 2), [7, 12, 16]);
  assert.ok(identify([64, 67, 72]).some((c) => c.symbol === "C/E"));
  for (const [, suffix, notes] of chords)
    assert.ok(identify(notes).some((c) => c.symbol === "C" + suffix));
  for (const [, steps] of scales) {
    assert.equal(steps.at(-1), 12);
    assert.equal(steps[0], 0);
  }
});
test("十个编曲共享同一旋律音高和拍点，每条声部可独立演奏", () => {
  assert.equal(styles.length, 10);
  const render = (i) => arrangement({ choices: Array(5).fill(i) });
  const notes = (part) => part.events.map(({ at, n }) => [at, n]);
  const original = notes(render(0)[0]);
  for (const st of styles) {
    const tracks = render(st.i);
    assert.equal(tracks.length, 5);
    assert.deepEqual(notes(tracks[0]), original);
    for (const part of tracks) {
      assert.ok(part.events.length > 0);
      for (const e of part.events) {
        assert.ok(
          e.at < 16 &&
            e.at >= 0 &&
            e.len > 0 &&
            Number.isInteger(e.id) &&
            e.gain > 0 &&
            e.gain <= 1,
        );
        assert.ok(e.n === null || Number.isInteger(e.n));
      }
    }
  }
  const mix = makeMix();
  mix[0].solo = true;
  mix[2].solo = true;
  mix[2].mute = true;
  assert.equal(gainFor(mix, 1), 0);
  assert.equal(gainFor(mix, 2), 0);
  assert.ok(gainFor(mix, 0) > 0);
});
test("工程输入、MIDI 轨道与 WAV 格式", () => {
  const data = defaults();
  assert.ok(checkProject(data));
  for (const bad of [
    { ...data, notes: [] },
    { ...data, bpm: 0 },
    { ...data, voice: 999 },
    { ...data, chords: ["C", "constructor", "G", "C"] },
    { ...data, drums: [false] },
  ])
    assert.equal(checkProject(bad), false);
  const parts = projectScore(data);
  assert.equal(parts.length, 4);
  const file = Buffer.from(midi(parts, 104, 16));
  assert.equal(file.toString("ascii", 0, 4), "MThd");
  assert.equal(file.readUInt16BE(10), 4);
  let index = 14;
  for (let i = 0; i < 4; i++) {
    assert.equal(file.toString("ascii", index, index + 4), "MTrk");
    index += 8 + file.readUInt32BE(index + 4);
    assert.deepEqual([...file.subarray(index - 3, index)], [255, 47, 0]);
  }
  assert.equal(index, file.length);
  const wave = Buffer.from(
    wav({
      numberOfChannels: 2,
      sampleRate: 44100,
      length: 3,
      getChannelData: () => [-1, 0, 1],
    }),
  );
  assert.equal(wave.toString("ascii", 0, 4), "RIFF");
  assert.equal(wave.readUInt32LE(24), 44100);
  assert.equal(wave.readInt16LE(44), -32768);
  assert.equal(wave.readInt16LE(54), 32767);
});
test("段落时钟和作品事件", () => {
  assert.equal(classical.length, works.length);
  assert.equal(references.length, works.length);
  for (const [i, c] of classical.entries()) {
    assert.match(references[i], /^https:\/\/imslp.org/);
    assert.ok(c[6].length >= 3);
    for (const part of excerpt(i))
      for (const ev of part.events)
        assert.ok(Number.isInteger(ev.n) && ev.at >= 0 && ev.len > 0);
  }
  for (const [, order] of forms) {
    const list = formScore(order.split(" "));
    let at = 0;
    for (const seg of list) {
      assert.equal(seg.first, at);
      at += seg.bars;
      assert.ok(seg.events.length > 0);
      for (const e of seg.events)
        assert.ok(e.at >= 0 && e.at + e.len <= seg.bars * 4 + 1e-6);
    }
    if (order.startsWith("blues1")) assert.equal(at, 12);
  }
});
test("信号分析识别基频、静音以及 120 BPM 脉冲", () => {
  for (const sr of [44100, 48000])
    for (const hz of [55, 82.407, 110, 196, 261.626, 440, 987.767]) {
      const arr = Float32Array.from(
        { length: 4096 },
        (_, i) => 0.3 * Math.sin((i * 2 * Math.PI * hz) / sr),
      );
      const result = detectPitch(arr, sr);
      assert.ok(Math.abs(result.hz - hz) < 0.2);
      assert.ok(Math.abs(result.cents) <= 1);
    }
  assert.equal(detectPitch(new Float32Array(4096), 44100), null);
  const rate = 8000,
    arr = Float32Array.from({ length: rate * 10 }, (_, i) =>
      i % 4000 < 100 ? 0.8 : 0,
    );
  assert.equal(estimateTempo(arr, rate).bpm, 120);
  const result = analyzeBuffer({
    length: arr.length,
    numberOfChannels: 1,
    sampleRate: rate,
    getChannelData: () => arr,
  });
  assert.ok(result.rms > 0 && result.peak < 1);
  assert.equal(result.levels.length, 64);
  assert.equal(result.tempo.bpm, 120);
});
