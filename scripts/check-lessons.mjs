import assert from "node:assert/strict";
import { inGroup } from "../src/data.js";
export async function checkLessons({ p, url, go, size, verify, check, sound }) {
  await p.goto(url);
  for (const group of [0, 1, 4]) {
    for (const item of inGroup(group)) {
      await check("对照 · " + item.name, async () => {
        await size(320);
        await go(item.id);
        assert.equal(await p.locator(".lessonCompare button").count(), 2);
        for (const version of [0, 1]) {
          const button = p.locator('[data-version="' + version + '"]');
          await sound(() => button.click());
          assert.equal(await button.getAttribute("aria-pressed"), "true");
          await verify(item.id + " 版本 " + version);
          await p.keyboard.press("Escape");
        }
        await size(1280);
        await verify(item.id + " 桌面");
      });
    }
  }
  await go("4-8");
  const cell = p.locator('.track [data-column="0"]').first();
  await cell.click();
  const before = await cell.getAttribute("aria-pressed");
  await p.click('[data-version="0"]');
  await p.getByRole("button", { name: "取回我的节奏" }).click();
  assert.equal(await cell.getAttribute("aria-pressed"), before);
  await p.keyboard.press("Escape");
}
