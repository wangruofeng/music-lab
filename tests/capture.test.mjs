import test from "node:test";
import assert from "node:assert/strict";
import {
  segments,
  quantize,
  toGrid,
  noteEvents,
  transcribe,
} from "../src/capture/notes.js";
import { parseMidi } from "../src/capture/midi.js";
import { localRef, isLocal } from "../src/capture/store.js";
import { midi } from "../src/studio/music.js";
import {
  checkProject,
  defaults,
  applyIdea,
  projectScore,
} from "../src/studio/project.js";
import { makeClip, validClip, soundIdea } from "../src/sounds/clips.js";
import { soundCredits } from "../src/sounds/attribution.js";
import { soundById } from "../src/sounds/catalog.js";

test("从不同采样率的单音里识别休止、换音、重复音与静音", () => {
  for (const sr of [44100, 48000]) {
    const notes = [60, 62, 64, null, 64, 67];
    const samples = Float32Array.from({ length: sr * 3 }, (_, i) => {
      const n = notes[Math.floor((i * 2) / sr)];
      if (!n) return 0;
      const phase = (i * 2 * Math.PI * 440 * 2 ** ((n - 69) / 12)) / sr;
      return 0.3 * Math.sin(phase) + 0.12 * Math.sin(2 * phase);
    });
    const result = transcribe(samples, sr);
    assert.deepEqual(
      result.map((e) => e.n),
      [60, 62, 64, 64, 67],
    );
    assert.ok(Math.abs(result[3].at - 2) < 0.06);
    assert.ok(result.every((e) => Math.abs(e.len - 0.5) < 0.07));
  }
  assert.deepEqual(transcribe(new Float32Array(44100), 44100), []);
});
test("短音、音高偏移和量化误差触发待校对，自由拍位保留手改", () => {
  const frames = (midi, n) =>
    Array.from({ length: n }, () => ({ midi, confidence: 0.95 }));
  const data = segments([
    ...frames(60, 5),
    ...frames(64.4, 14),
    ...frames(69, 16),
  ]);
  assert.deepEqual(
    data.map((n) => n.uncertain),
    [true, true, false],
  );
  const source = [
    { at: 0.34, len: 0.44, n: 60 },
    { at: 1.31, len: 0.45, n: 64 },
  ];
  const edited = quantize(source, 1);
  assert.equal(edited[0].uncertain, true);
  edited[0].n = 62;
  assert.deepEqual(
    quantize(edited, 0).map((n) => [n.n, n.at]),
    [
      [62, 0.34],
      [64, 1.31],
    ],
  );
  assert.deepEqual(
    quantize(edited, 0.25, 1, true).map((e) => e.at),
    [0, 1],
  );
});
test("MIDI 复音、速度、时值、力度、鼓组键号往返", () => {
  const tune = [
    { at: 0, n: 60, len: 1.5, gain: 0.5 },
    { at: 0, n: 64, len: 0.5, gain: 0.4 },
    { at: 2.75, n: 70, len: 0.25, gain: 0.3 },
  ];
  const drums = [
    { at: 0, n: 36, len: 0.25, gain: 0.6 },
    { at: 1.5, n: 49, len: 0.25, gain: 0.5 },
  ];
  const file = midi(
    [{ events: tune }, { events: noteEvents(drums, 0, true), drums: true }],
    92,
    4,
  );
  const data = parseMidi(file);
  assert.equal(data.bpm, 92);
  assert.equal(data.tracks.length, 2);
  assert.deepEqual(data.tracks[0].notes, tune);
  assert.ok(data.tracks[1].drums);
  assert.deepEqual(data.tracks[1].notes, drums);
  for (const length of [0, 3, 13, 30, file.length - 1])
    assert.throws(() => parseMidi(file.slice(0, length)));
});
test("MIDI 0 型运行状态、零力度止音、速度变化和畸形数据", () => {
  const pack = (events) =>
    Uint8Array.from([
      77,
      84,
      104,
      100,
      0,
      0,
      0,
      6,
      0,
      0,
      0,
      1,
      0,
      96,
      77,
      84,
      114,
      107,
      0,
      0,
      0,
      events.length,
      ...events,
    ]);
  const { tracks, variable } = parseMidi(
    pack([0, 144, 60, 95, 96, 60, 0, 0, 255, 81, 3, 6, 26, 128, 0, 255, 47, 0]),
  );
  assert.equal(variable, true);
  assert.equal(tracks[0].notes[0].len, 1);
  for (const bad of [
    [0, 1, 2],
    [0, 144, 60, 128],
    [128, 128, 128, 128, 0],
    [0, 255, 1, 8, 0],
    [0, 255, 47, 0],
  ])
    assert.throws(() => parseMidi(pack(bad)));
});
test("四小节投影时先取最高音再折回音域，工程保留无关声部", () => {
  const selected = toGrid(
    [
      { at: 0, n: 60 },
      { at: 16, n: 78 },
      { at: 16, n: 84 },
      { at: 31.99, n: 36 },
      { at: 32, n: 64 },
    ],
    4,
  );
  assert.equal(selected.selected, 3);
  assert.equal(selected.collisions, 1);
  assert.equal(selected.grid[0][0], 72);
  assert.equal(selected.grid[3][15], 48);
  const old = defaults();
  const p = applyIdea(old, {
    type: "capture",
    voice: 2,
    bpm: 93,
    grid: selected.grid,
  });
  assert.deepEqual(p.drums, old.drums);
  assert.deepEqual(p.chords, old.chords);
  assert.ok(checkProject(p));
  const drums = toGrid(
    [
      { at: 0, n: 35 },
      { at: 0, n: 42 },
      { at: 1, n: 38 },
    ],
    0,
    true,
  );
  assert.ok(drums.grid[0][0][0] && drums.grid[0][2][0] && drums.grid[0][1][4]);
  assert.throws(() =>
    applyIdea(old, { type: "capture", voice: 2, bpm: 93, grid: [] }),
  );
});
test("本机录音与图鉴分开校验，工程只引用本地标识，署名不泄露本地标识", () => {
  const ref = localRef("a".repeat(32));
  assert.ok(isLocal(ref));
  const clip = makeClip(ref);
  assert.ok(validClip(clip));
  assert.ok(!validClip({ ...clip, src: "https://example.com/audio.mp3" }));
  assert.ok(!validClip({ ...clip, version: "b".repeat(32) }));
  assert.throws(() =>
    makeClip({ ...soundById.get("sound:gentle-rain"), source: "personal" }),
  );
  const p = applyIdea(defaults(), soundIdea([clip]));
  assert.ok(checkProject(p));
  assert.equal(projectScore(p).at(-1).clip.id, clip.id);
  const text = soundCredits([{ ref: clip, label: "采样器" }]);
  assert.match(text, /个人录音/);
  assert.ok(!text.includes(ref.version));
});
