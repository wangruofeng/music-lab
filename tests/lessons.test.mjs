import test from "node:test";
import assert from "node:assert/strict";
import { inGroup } from "../src/data.js";
import { lessons } from "../src/studio/compare-lessons.js";
test("入门、声学和节奏各有一对独立示范", () => {
  const ids = [0, 1, 4].flatMap(inGroup).map((x) => x.id);
  assert.equal(ids.length, 40);
  assert.deepEqual(Object.keys(lessons), ids);
  for (const { labels, tip, values } of Object.values(lessons)) {
    assert.notEqual(labels[0], labels[1]);
    assert.ok(tip);
    assert.notDeepEqual(values[0], values[1]);
    for (const { pattern } of values)
      if (pattern) {
        assert.equal(pattern.length, 3);
        for (const row of pattern) {
          assert.match(row, /^[0-9a-f]*$/);
          assert.equal(row.length, new Set(row).size);
        }
      }
  }
});
test("切分只移动底鼓，反拍只移动踩镲，休止留下完整一拍", () => {
  const [a, b] = lessons["4-8"].values.map((x) => x.pattern);
  assert.deepEqual(a.slice(1), b.slice(1));
  assert.equal(a[0].replace("8", "7"), b[0]);
  const [c, d] = lessons["4-9"].values.map((x) => x.pattern);
  assert.deepEqual(c.slice(0, 2), d.slice(0, 2));
  assert.equal(d[2], "26ae");
  assert.ok(
    lessons["4-7"].values[1].pattern.every((row) => !/[89ab]/.test(row)),
  );
});
