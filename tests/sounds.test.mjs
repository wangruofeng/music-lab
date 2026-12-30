import { collections } from "../src/sounds/collections.js";
import notes from "../src/sounds/notes.json" with { type: "json" };
import { readFileSync } from "node:fs";
import waves from "../src/sounds/waves.json" with { type: "json" };
import { test } from "node:test";
import assert from "node:assert/strict";
import { sounds, sources, soundById } from "../src/sounds/catalog.js";
import { categories } from "../src/sounds/categories.js";
import { byId, items } from "../src/data.js";
import { pathFor, idForPath } from "../src/routes.js";
import { keywords, searchSounds, searchCatalog } from "../src/search.js";
import { previewUrl } from "../src/studio/card-audio.js";
import {
  favorites,
  listened,
  toggleFavorite,
  remember,
  mergeSounds,
} from "../src/sounds/shelf.js";

test("声音不进入学习进度，每条有独立路径、音频、波形与创作提示", () => {
  assert.equal(soundById.size, sounds.length);
  assert.equal(pathFor("sounds"), "/sounds");
  const keys = Object.keys(categories);
  assert.equal(keys.length, 12);
  assert.equal(sounds.length, 504);
  assert.equal(new Set(sounds.map((s) => s.name)).size, sounds.length);
  for (const category of keys) {
    assert.equal(
      sounds.filter((s) => s.category === category).length,
      42,
      category,
    );
  }
  for (const file of ["README.md", "docs/素材与谱例.md"]) {
    assert.ok(
      readFileSync(file, "utf8").includes(
        `${keys.length} 类、${sounds.length} 条声音`,
      ),
      file,
    );
  }
  for (const s of sounds) {
    assert.ok(!byId.has(s.id));
    assert.equal(pathFor(s.id), "/sounds/" + s.slug);
    assert.equal(idForPath(pathFor(s.id)), s.id);
    assert.equal(previewUrl(s), s.src);
    const { duration, wave } = waves[s.slug];
    assert.ok(duration > 0 && wave.length === 128 && Math.max(...wave) === 100);
    assert.ok(
      notes[s.slug].listen &&
        notes[s.slug].ideas.length >= 2 &&
        sources[s.source],
    );
  }
});
test("声音搜索可以组合分类、英文和标签，全站能找到同一条声音", () => {
  for (const search of [searchSounds, searchCatalog]) {
    assert.equal(
      search(keywords("天气 rain 平静"))[0].item.id,
      "sound:gentle-rain",
    );
    assert.equal(
      search(keywords("低频 机械 压迫感"))[0].item.id,
      "sound:engine-idle",
    );
  }
});
test("声音记录独立去重，兼容不含声音的旧版备份", () => {
  Object.defineProperty(globalThis, "localStorage", {
    value: { setItem() {} },
    configurable: true,
  });
  const [a, b] = sounds.map((s) => s.id);
  toggleFavorite(a);
  remember(a);
  remember(b);
  remember(a);
  mergeSounds({});
  mergeSounds({
    soundFavorites: [a, b, b, "0-1"],
    soundHistory: ["unknown", b],
  });
  assert.deepEqual([...favorites], [a, b]);
  assert.deepEqual(listened, [a, b]);
});

test("首页与全站搜索可检查所有卡片的试听能力，非音源条目和未知版本不应发起请求", () => {
  for (const item of [...items, ...collections]) {
    if (item.g === 2 || item.g === 5) assert.ok(previewUrl(item));
    else assert.equal(previewUrl(item), undefined, item.name);
  }
  assert.equal(previewUrl({ ...sounds[0], version: "missing" }), undefined);
  assert.equal(
    previewUrl({ ...sounds[0], src: "https://example.invalid" }),
    sounds[0].src,
  );
});
