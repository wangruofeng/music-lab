import test from "node:test";
import assert from "node:assert/strict";
import {
  drills,
  challenges,
  challengeGroups,
} from "../src/practice/catalog.js";
import {
  questions,
  eventsFor,
  scoreAnswer,
  materials,
  singingResult,
} from "../src/practice/questions.js";
import {
  report,
  hints,
  questions as reflections,
  evaluate,
  sketch,
  editorURL,
  suggested,
  rainIds,
} from "../src/practice/challenges.js";
import { checkProject, projectScore } from "../src/studio/project.js";
import { soundById, canUse } from "../src/sounds/catalog.js";
import { byId } from "../src/data.js";
import { pathFor } from "../src/routes.js";
test("每道练习都有稳定编号、有效音源和可作答的正确选项", () => {
  const seen = new Set();
  for (const [i, d] of drills.entries()) {
    assert.equal(pathFor("12-" + (i + 6)), "/ear-training/" + d.slug);
    d.links.forEach((id) => assert.ok(byId.has(id)));
    for (const level of [0, 1, 2]) {
      const cards = questions(d.slug, level);
      assert.ok(cards.length >= 4);
      for (const q of cards) {
        assert.ok(!seen.has(q.id));
        seen.add(q.id);
        if (q.options)
          assert.ok(
            q.target.every((v) => q.options.includes(v)),
            q.id,
          );
        assert.ok(scoreAnswer(q, q.target).perfect);
        const bad = [...q.target];
        bad[1 % bad.length] = null;
        assert.deepEqual(scoreAnswer(q, bad).wrong, [1 % bad.length]);
        if (q.kind === "material") {
          const item = soundById.get(
            "sound:" + materials[q.target[0]][1 + level],
          );
          assert.ok(canUse(item, "preview"));
        } else {
          const { span, events } = eventsFor(q);
          assert.ok(events.length);
          for (const e of events) {
            assert.ok(byId.has("2-" + e.id));
            assert.ok(
              e.at >= 0 &&
                e.at < span &&
                e.len > 0 &&
                (e.n === null || Number.isInteger(e.n)),
            );
          }
        }
      }
    }
  }
  assert.equal(seen.size, 128);
});
test("鼓点的每一击同时检查乐器和拍位，不把休止算作命中", () => {
  const q = questions("drums", 0)[0];
  const blank = Array(q.target.length).fill(false);
  assert.equal(scoreAnswer(q, blank).hits, 0);
  assert.equal(scoreAnswer(q, blank).total, 4);
  const answer = [...q.target];
  answer[0] = false;
  answer[1] = true;
  assert.deepEqual(scoreAnswer(q, answer), {
    hits: 3,
    total: 5,
    wrong: [0, 1],
    perfect: false,
  });
});
test("视唱只统计稳定段，能定位偏高、偏低、迟入和缺音", () => {
  const frames = [60, 62.6, 63.3, 65]
    .flatMap((midi, i) =>
      Array.from({ length: 8 }, (_, k) => ({
        beat: i + 0.18 + k * 0.09,
        midi,
      })),
    )
    .filter((f) => f.beat < 3 || f.beat >= 3.45);
  const report = singingResult([60, 62, 64, 65, 67], frames);
  assert.equal(report[0].ok, true);
  assert.equal(report[1].cents, 60);
  assert.equal(report[2].cents, -70);
  assert.equal(report[3].late, true);
  assert.equal(report[4], null);
  assert.deepEqual(
    report.slice(1, 4).map((f) => f.ok),
    [false, false, false],
  );
});
test("全部挑战的起始稿、可拆听参考与推荐入口都有效", () => {
  for (const [i, c] of challenges.entries()) {
    assert.equal(pathFor("17-" + i), "/challenges/" + c.slug);
    assert.equal(editorURL(i), "/studio/sequencer?challenge=" + c.slug);
    suggested[i].forEach((id) => assert.ok(pathFor(id)));
    const starter = sketch(i),
      reference = sketch(i, true);
    assert.ok(checkProject(starter) && checkProject(reference));
    assert.ok(evaluate(i, starter).some((r) => !r[1]));
    assert.ok(evaluate(i, reference).every((r) => r[1]));
    assert.ok(projectScore(reference).length >= 4);
  }
  for (const id of rainIds) assert.ok(canUse(soundById.get(id), "project"));
});
test("挑战核验忽略静音、无效版本和被编曲规则消去的声部", () => {
  const three = sketch(0, true);
  three.notes[0][1] = 69;
  assert.ok(!evaluate(0, three)[0][1]);
  three.enabled[0] = false;
  assert.ok(evaluate(0, three).every((r) => !r[1]));
  three.enabled[0] = true;
  three.elements = { arrange: "element:arrange-rhythm-skeleton" };
  assert.ok(!evaluate(0, three)[1][1]);
  const found = sketch(1, true);
  found.clips
    .filter((c) => c.id === "sound:room-clap")
    .forEach((c) => (c.volume = 0));
  assert.ok(!evaluate(1, found)[0][1]);
  const rain = sketch(2, true);
  assert.ok(!evaluate(2, rain, [4])[0][1]);
  rain.clips[0].mute = true;
  assert.ok(!evaluate(2, rain)[0][1]);
  rain.clips[0].mute = false;
  rain.clips[0].version = "old";
  assert.ok(!evaluate(2, rain)[0][1]);
  rain.enabled[1] = false;
  assert.ok(!evaluate(2, rain)[1][1]);
});

test("七组挑战完整覆盖，独立草稿和参考稿不共享可变内容", () => {
  const seen = new Set();
  assert.equal(challengeGroups.length, 7);
  assert.equal(challenges.length, 21);
  for (const [group, ids] of challengeGroups) {
    assert.equal(ids.length, 3);
    for (const i of ids) {
      const c = challenges[i];
      assert.equal(c.group, group);
      assert.ok(!seen.has(c.slug));
      seen.add(c.slug);
      const original = sketch(i, true),
        before = structuredClone(original);
      const copy = sketch(i, true);
      copy.notes[0].fill(74);
      copy.drums[0][0].fill(false);
      assert.deepEqual(original, before);
      assert.ok(reflections[i] && hints[i]);
      assert.doesNotMatch(report(i, original), /undefined|null|NaN/);
      const muted = {
        ...original,
        enabled: [false, false, false, false],
        clips: original.clips?.map((c) => ({ ...c, mute: true })),
      };
      assert.ok(
        evaluate(i, muted).some((r) => !r[1]),
        c.name,
      );
    }
  }
});
test("条件检查允许不同答案，识别提前进鼓、音符越界和改写原主题", () => {
  const late = sketch(18, true);
  late.drums[0][0][1] = true;
  assert.ok(!evaluate(18, late)[0][1]);
  const title = sketch(15, true);
  title.bpm = 45;
  assert.ok(!evaluate(15, title)[2][1]);
  const pair = sketch(20, true);
  pair.notes[2][8] = 71;
  assert.ok(evaluate(20, pair).every((x) => x[1]));
  pair.notes[0][1] = 67;
  assert.ok(!evaluate(20, pair)[1][1]);
  const question = sketch(3, true);
  question.notes[1][8] = 72;
  assert.ok(!evaluate(3, question)[1][1]);
});
