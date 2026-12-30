import test from "node:test";
import assert from "node:assert/strict";
import { elements, elementById, families } from "../src/elements/catalog.js";
import {
  defaults,
  projectScore,
  applyIdea,
  checkProject,
} from "../src/studio/project.js";
import {
  assemble,
  pin,
  insert,
  rain,
  blank,
  describeBoard,
} from "../src/elements/boards.js";
import { idForPath, pathFor } from "../src/routes.js";
import { keywords, searchCatalog } from "../src/search.js";
import { midi } from "../src/studio/music.js";

const idea = (e) => ({
  ...e,
  type: "element",
  voice: e.track === 1 ? 9 : 0,
  shift: 0,
});
const fingerprint = (parts) =>
  JSON.stringify(
    parts.map((p) =>
      p.events.map(({ id, n, at, len, gain }) => [id, n, at, len, gain]),
    ),
  );
test("八类共 190 条独立可演奏的元素，逐条检索、对照基础版、转工程与 MIDI", () => {
  assert.equal(elementById.size, 190);
  assert.deepEqual(
    families.map((f) => elements.filter((e) => e.family === f.key).length),
    [30, 30, 30, 20, 20, 20, 20, 20],
  );
  const results = new Set();
  for (const e of elements) {
    assert.equal(idForPath(pathFor(e.id)), e.id);
    assert.ok(searchCatalog(keywords(e.name)).some((x) => x.item.id === e.id));
    assert.ok(e.genre && e.tip && e.en);
    if (["comp", "bass", "fill"].includes(e.family))
      assert.equal(e.pattern.length, 16, e.name);
    if (e.family === "motif") assert.match(e.pattern, /^[.1-8]{8}$/);
    const p = applyIdea(defaults(), idea(e)),
      parts = projectScore(p);
    assert.ok(checkProject(JSON.parse(JSON.stringify(p))));
    assert.ok(midi(parts, p.bpm, 16).byteLength > 60);
    const score = fingerprint(parts);
    assert.notEqual(
      score,
      fingerprint(
        projectScore({
          ...defaults(),
          elements: e.track === 1 ? { tone: 9 } : {},
        }),
      ),
      e.name,
    );
    results.add(score);
    assert.ok(
      e.track == null
        ? parts.some((t) => t.events.length)
        : parts[e.track].events.length,
      e.name,
    );
    for (const { events } of parts) {
      for (const n of events)
        assert.ok(
          n.at >= 0 &&
            n.len > 0 &&
            n.at + n.len <= 16.00001 &&
            n.gain > 0 &&
            (n.n === null || Number.isInteger(n.n)),
          e.name,
        );
    }
  }
  assert.equal(results.size, 190);
});
test("组合以排序决定取舍，保留参考音源但不混入创作轨", () => {
  const b = rain();
  const { project: p } = assemble(b);
  assert.ok(checkProject(p));
  assert.equal(p.bpm, 76);
  assert.equal(p.voice, 2);
  assert.equal(p.clips.length, 1);
  assert.equal(p.elements.beat, "element:beat-back-seat");
  const r = pin("sound:gentle-rain");
  insert(b, r);
  assert.equal(assemble(b).status.get(r), "仅试听");
  assert.ok(describeBoard(b).zh.includes("窗外小雨"));
  assert.ok(describeBoard(b).en.includes("76 BPM"));
  assert.equal(assemble(b).project.clips.length, 1);
  b.rows.unshift(pin(elements[0].id));
  assert.equal(assemble(b).project.elements.beat, elements[0].id);
  b.rows.find((x) => x.id === "sound:windshield-rain").version = "expired";
  assert.equal(assemble(b).project.clips, undefined);
});
test("变调保留鼓点，过门和节奏的加入次序互换不改变编排，拒绝异常配方", () => {
  const b = blank();
  const fill = elements.find((e) => e.family === "fill");
  b.rows = [pin(fill.id), pin(elements[0].id)];
  const p = assemble(b).project;
  b.rows.reverse();
  assert.deepEqual(assemble(b).project, p);
  assert.ok(p.drums[3][1].slice(12).every(Boolean));
  b.shift = 5;
  const a = projectScore(p),
    c = projectScore(assemble(b).project);
  assert.equal(c[0].events[0].n, a[0].events[0].n + 5);
  assert.deepEqual(c[3], a[3]);
  for (const elements of [
    { shift: 13 },
    { tone: 999 },
    { beat: fill.id },
    { motif: "missing" },
    { url: "unknown" },
    [],
  ])
    assert.ok(!checkProject({ ...p, elements }));
});
