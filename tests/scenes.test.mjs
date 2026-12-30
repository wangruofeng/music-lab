import test from "node:test";
import assert from "node:assert/strict";
import { collections, sceneById } from "../src/sounds/collections.js";
import { soundById } from "../src/sounds/catalog.js";
import { clipsFor, initialMix } from "../src/sounds/scene-audio.js";
import { pathFor, idForPath } from "../src/routes.js";
import { keywords, searchCatalog } from "../src/search.js";
import { gainFor } from "../src/studio/score.js";
import { byId } from "../src/data.js";
import waves from "../src/sounds/waves.json" with { type: "json" };

test("案例按独立地址搜索，不计入声音和课程，引用与入场时间有效", () => {
  assert.equal(collections.length, 30);
  assert.equal(sceneById.size, collections.length);
  assert.equal(idForPath("/sounds/collections"), "collections");
  assert.equal(
    searchCatalog(keywords("雨夜咖啡馆"))[0].item.id,
    "scene:rainy-cafe",
  );
  const groups = new Map();
  for (const c of collections) {
    assert.match(c.slug, /^[a-z]+(-[a-z]+)*$/);
    assert.equal(idForPath(pathFor(c.id)), c.id);
    assert.ok(!byId.has(c.id) && !soundById.has(c.id));
    assert.ok(c.prompt && c.description && c.duration > 0);
    assert.equal(new Set(c.layers.map((l) => l.id)).size, 4);
    assert.equal(c.layers.length, 4);
    groups.set(c.group, (groups.get(c.group) || 0) + 1);
    assert.ok(c.layers.some((l) => l.at === 0 && l.enabled && l.volume > 0));
    for (const l of c.layers) {
      const { duration } = waves[soundById.get(l.id).slug];
      assert.ok(
        l.at >= 0 &&
          l.at < c.duration &&
          l.volume > 0 &&
          l.volume <= 100 &&
          Math.abs(l.pan) <= 100,
      );
      const clips = clipsFor(l, duration, c.duration);
      assert.equal(clips[0].start, l.at);
      for (const clip of clips) {
        assert.ok(clip.end > clip.start && clip.end <= c.duration);
        assert.ok(clip.end - clip.start + clip.offset <= duration + 0.0001);
      }
      if (l.loop) {
        assert.equal(clips.at(-1).end, c.duration);
        for (const [i, clip] of clips.slice(1).entries()) {
          assert.ok(Math.abs(clips[i].end - clip.start - clip.fadeIn) < 1e-6);
          assert.equal(clip.fadeIn, clips[i].fadeOut);
        }
      } else {
        assert.equal(clips.length, 1);
        assert.ok(l.at + duration <= c.duration + 0.001, c.name);
      }
    }
  }
  assert.deepEqual([...groups.values()], [6, 6, 6, 6, 6]);
});
test("静音与独听只作用于当前混音，恢复默认时不修改场景档案", () => {
  const cafe = sceneById.get("scene:rainy-cafe");
  const mix = initialMix(cafe);
  mix[1].mute = true;
  assert.equal(gainFor(mix, 1), 0);
  mix[2].solo = true;
  assert.equal(gainFor(mix, 0), 0);
  assert.equal(gainFor(mix, 2), 0.3);
  mix[2].volume = 1;
  assert.equal(initialMix(cafe)[2].volume, 30);
  assert.equal(initialMix(cafe)[1].mute, false);
  const crowd = cafe.layers[1];
  assert.throws(() => clipsFor(crowd, crowd.offset, 22));
  assert.ok(clipsFor(crowd, 15, 22).every((c) => c.offset === 3.1));
});

test("走钟和心跳循环按完整拍点重复，不被环境交叉淡化缩短", () => {
  let count = 0;
  for (const scene of collections)
    for (const l of scene.layers) {
      if (!l.period) continue;
      count++;
      const { duration } = waves[soundById.get(l.id).slug];
      const clips = clipsFor(l, duration, scene.duration);
      for (let i = 1; i < clips.length; i++) {
        assert.ok(
          Math.abs(clips[i].start - clips[i - 1].start - l.period) < 1e-6,
        );
        assert.ok(clips[i].fadeIn < 0.013);
      }
      assert.throws(() =>
        clipsFor({ ...l, period: 0 }, duration, scene.duration),
      );
    }
  assert.equal(count, 4);
});
