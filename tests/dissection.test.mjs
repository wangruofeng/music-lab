import assert from "node:assert/strict";
import test from "node:test";
import { pieces } from "../src/studio/dissection/pieces.js";
import {
  scoreFor,
  chordsFor,
  leadFor,
} from "../src/studio/dissection/score.js";
import { harmony } from "../src/studio/score.js";
import { byId, inGroup } from "../src/data.js";
import { pathFor } from "../src/routes.js";
import { issueFor } from "../src/sounds/clips.js";

test("解剖室十四首独立乐谱、段落和声部都能定位", () => {
  assert.equal(inGroup(16).length, 14);
  assert.equal(
    new Set(
      pieces.map((p) => p.sections.map((s) => s.phrase.join("")).join("")),
    ).size,
    14,
  );
  for (const [i, p] of pieces.entries()) {
    assert.equal(pathFor("16-" + i), "/dissection/" + p.slug);
    assert.equal(p.sections.length, 4);
    for (const id of p.links) assert.ok(byId.has(id));
    const parts = scoreFor(p);
    assert.equal(parts.length, 5);
    for (const part of parts) {
      if (part.clip) assert.equal(issueFor(part.clip), "");
      assert.ok(part.events.length || part.regions.length);
      for (const e of part.events) {
        assert.ok(byId.has("2-" + e.id));
        assert.ok(e.n === null || Number.isInteger(e.n));
        assert.ok(e.at >= 0 && e.len > 0 && e.at + e.len <= 64 && e.gain > 0);
      }
    }
    for (const [n, sec] of p.sections.entries()) {
      assert.ok(sec.cue && sec.mood && sec.name);
      assert.equal(sec.chords.length, 4);
      assert.equal(sec.phrase.length, 4);
      sec.phrase.forEach((m) => assert.match(m, /^[1-9ab.][1-9ab.-]{7}$/));
      sec.chords.forEach((c) => assert.ok(harmony[c]));
      parts.forEach((part, k) =>
        assert.equal(
          (part.regions || part.events).some(
            (e) => e.at >= 16 * n && e.at < 16 * (n + 1),
          ),
          sec.levels[k] > 0,
          p.slug + " " + sec.name + " " + part.name,
        ),
      );
    }
  }
});
test("换主奏只改变旋律音色，换和弦保留旋律和节拍，原谱不变", () => {
  for (const p of pieces) {
    const before = scoreFor(p);
    const chords = chordsFor(p);
    const lead = leadFor(p) === 0 ? 5 : 0;
    const alt = scoreFor(p, chords, lead);
    assert.deepEqual(before.slice(1), alt.slice(1));
    assert.ok(alt[0].events.every((e) => e.id === lead));
    chords[8] = chords[8] === "F" ? "G" : "F";
    const revoiced = scoreFor(p, chords);
    assert.deepEqual(revoiced[0], before[0]);
    const rhythm = (part) =>
      part.events.map(({ at, len, gain, id }) => [at, len, gain, id]);
    assert.deepEqual(rhythm(revoiced[3]), rhythm(before[3]));
    if (before[3].drums) assert.deepEqual(revoiced[3], before[3]);
    assert.notDeepEqual(revoiced[1], before[1]);
    assert.deepEqual(scoreFor(p), before);
  }
});
