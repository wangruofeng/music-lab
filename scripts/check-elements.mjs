import assert from "node:assert/strict";
import { elements, families } from "../src/elements/catalog.js";
import { pathFor } from "../src/routes.js";
export async function checkElements({
  p,
  id,
  click,
  select,
  range,
  check,
  sound,
  download,
  verify,
  size,
  url,
  all,
}) {
  const wait = () =>
    p.waitForFunction(() => !document.querySelector('#lab[aria-busy="true"]'));
  const open = async (path, key) => {
    await p.goto(new URL(path, url).href);
    await id(key).waitFor();
    await wait();
  };
  const draft = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("studioDraft")));
  await p.goto(url);
  await p.evaluate(() => {
    for (const key of ["studioDraft", "musicBoards", "musicBriefEdits"])
      localStorage.removeItem(key);
  });
  await check("元素目录、试听、筛选、搜索和返回", async () => {
    await size(390);
    await open("/elements", "query");
    assert.equal(await p.locator(".elRow").count(), 48);
    await sound(() => click(elements[0].slug));
    assert.equal(await id("amount").innerText(), "190 条");
    await click("filters");
    await click("typechords");
    await id("query").fill("Lo-Fi");
    await p.click('.elRow a[href="/elements/chords-evening-cycle"]');
    await id("send").waitFor();
    await p.goBack();
    await id("query").waitFor();
    assert.equal(await id("query").inputValue(), "Lo-Fi");
    await p.keyboard.press("/");
    await p.locator("#siteSearch input").fill("反拍切弦");
    await p
      .locator('#searchResults a[href="/elements/comp-upbeat-chops"]')
      .click();
    await id("send").waitFor();
  });
  await check("各类元素的独听、合奏、处理前与工作台", async () => {
    await size(1280);
    for (const f of families) {
      const e = elements.find((x) => x.family === f.key);
      await open(pathFor(e.id), "send");
      await sound(() => click("listen"));
      await click("full");
      await click("before");
      await wait();
      await click("full");
      await wait();
      await range("tempo", 119);
      if (e.track !== 3) await range("shift", 3);
      if (await id("voice").count()) await select("voice", 2);
      await wait();
      await click("listen");
      const previous = await draft();
      await click("send");
      await id("incoming").waitFor();
      await click("cancel");
      assert.deepEqual(await draft(), previous);
      await p.goBack();
      await id("send").waitFor();
      await range("tempo", 119);
      if (e.track !== 3) await range("shift", 3);
      if (await id("voice").count()) await select("voice", 2);
      await click("send");
      await click("apply");
      await wait();
      const payload = await draft();
      assert.equal(payload.elements[e.family], e.id);
      assert.equal(payload.bpm, 119);
      if (e.track !== 3) assert.equal(payload.elements.shift, 3);
      await click("undo");
      await click("redo");
      await wait();
      assert.deepEqual(await draft(), payload);
    }
    await sound(() => click("listen"));
    await click("listen");
    const json = JSON.parse((await download("project")).toString());
    assert.deepEqual(json, await draft());
    await download("midi", "MThd");
    await download("wav", "RIFF");
    await click("demo");
    await id("import").setInputFiles({
      name: "elements.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(json)),
    });
    await wait();
    assert.deepEqual(await draft(), json);
  });
  await check("灵感板多主题、笔记、排序、权限和工程", async () => {
    await size(390);
    await open("/boards", "rain");
    await click("rain");
    await wait();
    await sound(() => click("listen"));
    await click("listen");
    await id("title").fill("夜雨 <试验>");
    await id("notes").fill("留白和雨滴");
    await p.locator(".boardRow input").first().fill("远景");
    await p.locator('[data-move="1"]').first().click();
    await id("query").fill("窗外小雨");
    await p.locator('[data-add="sound:gentle-rain"]').click();
    await click("new");
    await select("board", 1);
    await p.reload();
    await id("rain").waitFor();
    await wait();
    assert.equal(await id("title").inputValue(), "夜雨 <试验>");
    assert.equal(
      await p.locator(".boardRow input").nth(1).inputValue(),
      "远景",
    );
    assert.match(await id("rows").innerText(), /仅试听/);
    await click("create");
    await click("apply");
    await wait();
    const result = await draft();
    assert.equal(result.bpm, 76);
    assert.equal(result.clips.length, 1);
    assert.equal(result.clips[0].id, "sound:windshield-rain");
    assert.equal(result.voice, 2);
    await sound(() => click("listen"));
    await click("listen");
    await download("wav", "RIFF");
    await p.evaluate(() =>
      localStorage.setItem(
        "musicBriefEdits",
        JSON.stringify({ zh: "手写", en: "draft" }),
      ),
    );
    await open("/boards", "prompt");
    await click("prompt");
    await click("apply");
    assert.match(await id("zh").inputValue(), /手写[\s\S]*留白和雨滴/);
    assert.match(await id("en").inputValue(), /draft[\s\S]*76 BPM/);
    await p.reload();
    await id("en").waitFor();
    assert.match(await id("en").inputValue(), /Evening cycle/);
  });
  await check("跨库加入、参数恢复与对比音量", async () => {
    for (const path of [
      "/genres/jazz-fusion",
      "/instruments/violin",
      "/sounds/heartbeat",
    ]) {
      await p.goto(new URL(path, url).href);
      await p.click("[data-pin]");
    }
    await open("/elements/motif-three-steps", "pin");
    await range("tempo", 123);
    await range("shift", -3);
    await select("voice", 2);
    await click("pin");
    await open("/sounds/compare", "pinPair");
    await p.locator("[data-level]").first().fill("44");
    await click("pinPair");
    await open("/boards", "new");
    for (const path of [
      "/genres/jazz-fusion",
      "/instruments/violin",
      "/sounds/heartbeat",
    ])
      assert.equal(
        await p.locator('.boardRow a[href="' + path + '"]').count(),
        1,
      );
    await p.locator('.boardRow a[href^="/sounds/compare"]').click();
    await id("pinPair").waitFor();
    assert.equal(await p.locator("[data-level]").first().inputValue(), "44");
    await p.goBack();
    await p.locator('.boardRow a[href^="/elements/motif-three-steps"]').click();
    await wait();
    assert.equal(await id("tempo").inputValue(), "123");
    assert.equal(await id("shift").inputValue(), "-3");
    assert.equal(await id("voice").inputValue(), "2");
  });
  await check("元素与灵感板的窄屏和断点", async () => {
    for (const [path, key] of [
      ["/elements", "query"],
      ["/elements/turn-octave-rise", "send"],
      ["/boards", "new"],
    ]) {
      await open(path, key);
      for (const w of [320, 390, 560, 561, 768, 810, 811, 1280]) {
        await size(w);
        await id(key).focus();
        await verify(path + " " + w);
      }
    }
  });
  if (all)
    await check("全部 190 条元素的真实音频输出", async () => {
      await size(320);
      for (const [i, e] of elements.entries()) {
        if (i % 30 === 0) {
          console.log("检查元素", i + 1);
          await p.goto(url);
        }
        await p.evaluate((path) => {
          const a = document.createElement("a");
          a.href = path;
          document.body.appendChild(a);
          a.click();
          a.remove();
        }, pathFor(e.id));
        await id("send").waitFor();
        await wait();
        assert.ok((await p.locator("section h1").innerText()) === e.name);
        await verify(e.name);
        await p.evaluate(() => (window.testAudio.peak = 0));
        await sound(() => id("listen").evaluate((b) => b.click()));
        await p.keyboard.press("Escape");
      }
    });
}
