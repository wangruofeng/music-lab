import test from "node:test";
import assert from "node:assert/strict";
import { sounds, soundById } from "../src/sounds/catalog.js";
import { traits } from "../src/sounds/traits.js";
import { byId, inGroup } from "../src/data.js";
import { pathFor, idForPath } from "../src/routes.js";
import { previewItem } from "../src/studio/card-audio.js";
import {
  materials,
  themeId,
  profileOf,
  readPair,
  comparePath,
  suggestions,
  matchedVolumes,
  presets,
  questionFor,
} from "../src/sounds/explore.js";

test("对比页预留路径、双向预设、无效或重复引用恢复", () => {
  assert.equal(idForPath("/sounds/compare"), "sound-compare");
  assert.equal(pathFor("sound-compare"), "/sounds/compare");
  assert.equal(idForPath("/sounds/collections"), "collections");
  assert.equal(presets.length, 15);
  for (const { a, b, question } of presets) {
    assert.equal(questionFor(b, a), question);
    assert.deepEqual(
      readPair(new URL(comparePath(a, b), "http://localhost").search),
      { a, b, recovered: false },
    );
  }
  for (const q of [
    "?a=unknown&b=5-12",
    "?a=2-43&b=2-43",
    "?a=0-1",
    "?b=sound:missing",
  ]) {
    const { a, b, recovered } = readPair(q);
    assert.ok(recovered && a !== b && previewItem(a) && previewItem(b));
  }
});
test("每条素材能带入 A，B 有有效候选，峰值与整段响度分开处理", () => {
  assert.equal(materials.length, sounds.length + inGroup(2).length);
  for (const item of materials) {
    const { a, b, recovered } = readPair("?a=" + item.id);
    assert.equal(a, item.id);
    assert.ok(!recovered && a !== b);
    const pair = [item, previewItem(b)];
    const gain = matchedVolumes(...pair);
    const adjusted = pair.map((x, i) => {
      const p = profileOf(x);
      assert.ok(
        p.duration > 0 && p.wave.length === 128 && Math.max(...p.wave) === 100,
      );
      assert.ok(
        [p.lufs, p.attack, p.sustain, p.brightness].every(Number.isFinite),
      );
      return p.lufs + 20 * Math.log10(gain[i] / 100);
    });
    assert.equal(Math.max(...gain), 100);
    assert.ok(Math.abs(adjusted[0] - adjusted[1]) < 1, item.name);
  }
});
test("听辨主题覆盖短音效，推荐区分相似与搭配，引用不重复", () => {
  for (const theme of traits) {
    assert.equal(byId.get(theme.instrument).g, 2);
    assert.ok(
      theme.ids.every((id) => soundById.has(id)),
      theme.name,
    );
  }
  for (const item of sounds) {
    assert.ok(
      traits.some((t) => t.ids.includes(themeId(item))),
      item.name,
    );
    const { similar, pairings } = suggestions(item);
    assert.equal(similar.length, 3);
    assert.ok(similar.some((x) => x.item.g === 2));
    assert.ok(similar.some((x) => soundById.has(x.item.id)));
    assert.ok(pairings.length && pairings.every((x) => x.item.g === 5));
    const seen = new Set([item.id]);
    for (const x of [...similar, ...pairings]) {
      assert.ok(x.reason && !seen.has(x.item.id), item.name);
      seen.add(x.item.id);
    }
  }
  const rain = suggestions(previewItem("sound:gentle-rain"));
  assert.deepEqual(
    rain.pairings.map((x) => x.item.id),
    ["5-12", "5-19"],
  );
  assert.equal(rain.similar[0].item.id, "2-50");
});
