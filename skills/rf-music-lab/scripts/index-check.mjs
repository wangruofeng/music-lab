// 网站和技能共用发布索引。若原始档案已变而索引仍旧，不按旧的用途记录交付。
import { readFileSync } from "node:fs";
import { isDeepStrictEqual } from "node:util";
import { categories } from "../../../src/sounds/categories.js";
import originals from "../../../src/sounds/entries.json" with { type: "json" };
import inventory from "../../../src/sounds/inventory.json" with { type: "json" };
import notes from "../../../src/sounds/notes.json" with { type: "json" };

export function verifyIndex() {
  const additions = Object.keys(categories).flatMap((category) => {
    const url = new URL(
      "../../../src/sounds/library/" + category + ".json",
      import.meta.url,
    );
    return JSON.parse(readFileSync(url, "utf8")).map((x) => ({
      ...x,
      category,
    }));
  });
  const records = new Map(inventory.map(({ version, ...x }) => [x.slug, x]));
  const source = [...originals, ...additions];
  if (
    records.size !== source.length ||
    source.some(({ listen, ideas, method, ...entry }) => {
      const note = notes[entry.slug];
      return (
        !isDeepStrictEqual(records.get(entry.slug), entry) ||
        !note ||
        note.listen !== listen ||
        !isDeepStrictEqual(ideas, note.ideas) ||
        method !== note.method
      );
    })
  )
    throw new Error(
      "声音档案与发布索引不同步。请在 Music Lab 根目录完成 npm run index:sounds 后重试。",
    );
}
