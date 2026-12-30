import assert from "node:assert/strict";
import { inGroup } from "../src/data.js";
import { boardTemplates } from "../src/elements/boards.js";
import { treatments } from "../src/studio/scene-studies.js";
import { pathFor } from "../src/routes.js";
export async function checkStudies({
  p,
  url,
  go,
  id,
  click,
  check,
  verify,
  sound,
  size,
  select,
}) {
  const ready = () =>
    p.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
  const visit = async (key, control) => {
    await p.goto(new URL(pathFor(key), url).href);
    await id(control).waitFor();
    await ready();
  };
  const draft = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("studioDraft")));
  await p.goto(url);
  await check("四种合成音色、四种地域曲风与搜索", async () => {
    await size(390);
    for (const g of [2, 5])
      for (const item of inGroup(g).slice(80)) {
        await go(item.id);
        if (g === 2) {
          assert.match(await p.innerText(".caption"), /合成音色/);
          await sound(() => p.click(".shortTune"));
        } else {
          await p.locator(".record audio").evaluate((a) => a.play());
          await p.waitForFunction(
            () => document.querySelector(".record audio").currentTime > 0,
          );
        }
        await verify(item.name);
        await p.click("#openSearch");
        await p.fill("#siteSearch input", item.en);
        assert.equal(
          await p.locator("#searchResults a").first().getAttribute("href"),
          pathFor(item.id),
        );
        await p.keyboard.press("Escape");
      }
    await go("7-3");
    assert.equal(await p.locator("[data-point]").count(), 84);
    await go("13-3");
    await click("place");
    await verify("地域坐标");
  });
  await check("解剖段落交给工作台，保留和弦、速度和音色", async () => {
    await go("16-10");
    await click("section2");
    await select("chord", "Dm7");
    await click("takeSection");
    await click("apply");
    await ready();
    const d = await draft();
    assert.equal(d.chords[0], "Dm7");
    assert.equal(d.bpm, 88);
    assert.equal(d.voice, 80);
    await sound(() => click("listen"));
  });
  await check("动机改写和声部就近连接", async () => {
    await size(320);
    await go("8-0");
    await sound(() => click("answerPhrase"));
    await verify("反向");
    await go("8-4");
    for (const key of ["closeChords", "openEnd", "resolveEnd", "baseChords"]) {
      await sound(() => click(key));
      await ready();
      await verify(key);
    }
    assert.equal(await id("chord3").inputValue(), "C");
  });
  await check("场景配乐同画面双版本试听与工作台交接", async () => {
    await go("9-2");
    for (let i = 0; i < treatments.length; i++) {
      await select("scene", i);
      for (const key of ["cutA", "cutB"]) {
        await sound(() => click(key));
        assert.ok(!(await id("cutInfo").innerText()).includes("undefined"));
        await p.keyboard.press("Escape");
      }
      await verify("画面" + i);
    }
    await click("editCut");
    await click("apply");
    await ready();
    assert.equal((await draft()).voice, 83);
  });
  await check("曲式拼排、改动前试听与确认新建", async () => {
    await go("10-2");
    await select("preset", 9);
    await click("load");
    await click("repeat");
    await sound(() => click("compareOrder"));
    await click("undo");
    await click("toSong");
    await click("makeForm");
    await click("accept");
    await ready();
    const song = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("musicSongDraft")),
    );
    assert.equal(song.sections.length, 5);
    assert.equal(song.sections[0].name, "副歌");
    await sound(() => click("listen"));
  });
  await check("六个灵感模板、原板保留与无鼓输出", async () => {
    await visit("boards", "template");
    const originalCount = await id("board").locator("option").count();
    for (let i = 0; i < boardTemplates.length; i++) {
      await select("template", i);
      await click("rain");
      await ready();
      assert.equal(await id("title").inputValue(), boardTemplates[i][0]);
      await sound(() => click("listen"));
      await click("listen");
      await verify("模板" + i);
    }
    await select("board", originalCount);
    await ready();
    await click("create");
    await click("apply");
    await ready();
    assert.equal((await draft()).enabled[3], false);
  });
}
