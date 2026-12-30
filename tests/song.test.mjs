import test from "node:test";
import assert from "node:assert/strict";
import {
  example,
  newSong,
  duplicate,
  resize,
  section,
  checkSong,
  importWork,
  layout,
  tracks,
  envelope,
  midiParts,
} from "../src/song/model.js";
import { defaults } from "../src/studio/project.js";
import { makeClip } from "../src/sounds/clips.js";
import { soundById } from "../src/sounds/catalog.js";
import { midi } from "../src/studio/music.js";
import { parseMidi } from "../src/capture/midi.js";
import {
  saveSong,
  currentSong,
  openSection,
  checkpoint,
  versions,
} from "../src/song/storage.js";
const sound = soundById.get("sound:windshield-rain");

test("旧版四小节保留速度、轨道参数、缺失引用，段落不共用可写对象", () => {
  const p = defaults();
  delete p.enabled;
  assert.deepEqual(importWork(p).project, p);
  p.bpm = 120;
  p.version = 2;
  p.clips = [{ ...makeClip(sound), id: "sound:removed" }];
  const song = newSong(importWork(p).project),
    first = song.sections[0];
  assert.deepEqual(first.project.enabled, [true, true, true, true]);
  assert.equal(song.bpm, 120);
  const copy = duplicate(first),
    variation = duplicate(first, true);
  copy.project.clips[0].pan = 40;
  copy.windows[0][0] = 2;
  assert.equal(p.clips[0].pan, 0);
  assert.equal(first.project.clips[0].pan, 0);
  assert.equal(first.windows[0][0], 1);
  assert.notDeepEqual(first.project.notes, variation.project.notes);
  assert.deepEqual(first.project.notes, p.notes);
  song.sections.push(copy, variation);
  assert.ok(checkSong(song));
  assert.deepEqual(importWork(JSON.parse(JSON.stringify(song))).song, song);
});

test("长度、声部区间、段落编号、淡化、版本不合法时拒绝导入", () => {
  const valid = example();
  for (const alter of [
    (s) => (s.version = 2),
    (s) => (s.bpm = 0),
    (s) => (s.title = " "),
    (s) => (s.sections[0].id = s.sections[1].id),
    (s) => (s.sections[0].windows[0] = [2, 1]),
    (s) => (s.sections[0].fadeOut = 9),
    (s) => (s.sections[0].repeat = 0),
    (s) => (s.sections[0].project.notes[0][0] = 120),
    (s) => (s.sections[0].id = '"><img>'),
    (s) => (s.sections = []),
    (s) =>
      (s.sections = Array.from({ length: 5 }, () => ({
        ...section(defaults(), "主歌"),
        repeat: 8,
      }))),
  ]) {
    const value = structuredClone(valid);
    alter(value);
    assert.throws(() => importWork(value));
  }
  assert.ok(checkSong(valid));
});

test("声部起止按遍生效，静音、零音量、段外引用不参与渲染与署名", () => {
  const song = newSong(),
    s = song.sections[0];
  s.project.version = 2;
  s.project.clips = [
    makeClip(sound, { at: 32 }),
    makeClip(sound, { mute: true }),
    makeClip(sound, { volume: 0 }),
    makeClip(sound, { at: 31 }),
  ];
  s.project.enabled = [true, false, false, false];
  s.windows[0] = [2, 3];
  resize(s, 2);
  s.repeat = 3;
  const { blocks, beats } = layout(song);
  assert.equal(beats, 24);
  const rows = tracks(blocks[0]);
  assert.deepEqual(
    rows.map((r) => r.i),
    [0, 7],
  );
  assert.ok(rows[0].part.events.every((e) => e.at >= 4 && e.at + e.len <= 8));
  const { parts } = midiParts(song);
  assert.equal(parts[0].events.length, 3 * rows[0].part.events.length);
  assert.ok(parts[0].events.every((e) => e.at % 8 >= 4));
  assert.ok(parts.slice(1).every((p) => !p.events.length));
});

test("首尾淡化贯穿整个段落，整曲 MIDI 分轨和起拍与时间线一致", () => {
  const song = example();
  const { blocks, beats } = layout(song);
  assert.deepEqual(
    blocks.map((b) => [b.start, b.end]),
    [
      [0, 8],
      [8, 24],
      [24, 56],
      [56, 64],
    ],
  );
  const chorus = blocks[2];
  chorus.s.fadeIn = 24;
  chorus.s.fadeOut = 8;
  assert.equal(envelope(chorus, 40), 2 / 3);
  assert.equal(envelope(chorus, 52), 0.5);
  assert.equal(envelope(chorus, 56), 0);
  const { parts } = midiParts(song);
  assert.deepEqual(
    parts[0].programs.map((p) => p.program),
    [0, 4, 0],
  );
  const decoded = parseMidi(midi(parts, 123, beats));
  assert.equal(decoded.unmatched, 0);
  assert.equal(decoded.bpm, 123);
  assert.equal(decoded.tracks.length, 4);
  assert.equal(decoded.tracks[3].notes[0].at, 16);
  assert.equal(decoded.tracks[0].notes[0].at, 8);
  assert.ok(
    decoded.tracks.every((t) =>
      t.notes.every((n) => n.at + n.len <= beats + 0.0001),
    ),
  );
});

test("版本只保留最近十份，段落编辑冲突时不覆盖更新的工程", () => {
  const data = new Map();
  const original = Object.getOwnPropertyDescriptor(globalThis, "localStorage");
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: { getItem: (k) => data.get(k), setItem: (k, v) => data.set(k, v) },
  });
  try {
    const song = example();
    saveSong(song);
    for (let i = 0; i < 12; i++) checkpoint(song, "版本" + i);
    assert.equal(versions().length, 10);
    assert.match(versions()[9].label, /^版本2 /);
    const id = song.sections[0].id;
    const editor = openSection(id),
      stale = openSection(id);
    editor.project.voice = 13;
    editor.update(editor.project);
    assert.throws(() => stale.update(stale.project), /未写回/);
    assert.equal(currentSong().sections[0].project.voice, 13);
    assert.equal(versions()[0].song.sections[0].project.voice, 0);
    assert.equal(openSection("unavailable"), null);
  } finally {
    if (original) Object.defineProperty(globalThis, "localStorage", original);
    else delete globalThis.localStorage;
  }
});
