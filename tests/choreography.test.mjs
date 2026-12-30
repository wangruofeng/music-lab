import test from "node:test";
import assert from "node:assert/strict";
import { choreography } from "../skills/rf-music-lab/scripts/choreography.mjs";
import { compose } from "../skills/rf-music-lab/scripts/song-tools.mjs";
test("乐谱生成重复段落的格子动作，尊重静音", () => {
  const song = compose({ title: "清晨", bpm: 96 });
  song.sections[0].repeat = 2;
  const a = choreography(song);
  assert.equal(a.duration, 40);
  const notes = a.events.filter((e) => e.index === 0 && e.type === "note");
  assert.ok(notes.length);
  assert.equal(notes[notes.length / 2].frame - notes[0].frame, 250);
  assert.match(notes[0].expect, /aria-pressed/);
  assert.ok(!a.events.some((e) => e.index === 0 && e.type === "drum"));
  assert.throws(() => choreography({}));
});
