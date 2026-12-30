import assert from "node:assert/strict";
import { pieces } from "../src/studio/dissection/pieces.js";
import { chordsFor, leadFor } from "../src/studio/dissection/score.js";

export async function checkDissection({
  p,
  id,
  click,
  select,
  range,
  check,
  sound,
  verify,
  size,
  go,
  url,
}) {
  await p.goto(url);
  const ready = () =>
    p.waitForFunction(() => !document.querySelector('#lab[aria-busy="true"]'));
  const paused = () =>
    p.waitForFunction(
      () =>
        document.querySelector('[data-id="listen"]').ariaPressed === "false",
    );
  await check("从首页和搜索进入解剖室，收藏并标记进度", async () => {
    await p.locator('.cards a[href="/dissection/kite"]').first().click();
    await ready();
    await p.click("#keep");
    await p.click("#done");
    await p.reload();
    await p.waitForSelector(".dsDeck");
    assert.equal(await p.locator("#keep").getAttribute("aria-pressed"), "true");
    assert.equal(await p.locator("#done").getAttribute("aria-pressed"), "true");
    await p.click("#keep");
    await p.click("#done");
    await p.keyboard.press("/");
    await p.locator("#siteSearch input").fill("音乐解剖室 摇摆");
    await p.locator('#searchResults a[href="/dissection/late-table"]').click();
    await ready();
    await id("listen").waitFor();
  });
  await check("音源加载失败与重试、底噪降级恢复", async () => {
    await p.goto(url);
    await p.route("**/instruments/68.mp3", (r) => r.abort(), { times: 1 });
    await go("16-7");
    assert.match(await p.locator(".notice").innerText(), /加载失败/);
    await sound(() => click("listen"));
    await click("listen");
    await p.route("**/sounds/air-conditioner.mp3*", (r) => r.abort(), {
      times: 1,
    });
    await go("16-4");
    await id("retryBed").waitFor();
    await sound(() => click("listen"));
    await click("listen");
    await click("retryBed");
    await ready();
    assert.ok(await id("missing").isHidden());
    await click("solo4");
    await sound(() => click("listen"));
    await click("listen");
  });
  for (const [index, piece] of pieces.entries()) {
    await check("音乐解剖室 · " + piece.name, async () => {
      await size([320, 390, 768, 1280][index % 4]);
      await go("16-" + index);
      assert.equal(await p.locator(".dsRow").count(), 5);
      for (const [i, sec] of piece.sections.entries()) {
        await click("section" + i);
        assert.equal(await id("cue").innerText(), sec.cue);
        assert.equal(
          await id("measure").innerText(),
          "第 " + (4 * i + 1) + " 小节 · " + sec.chords[0],
        );
      }
      await click("section2");
      await sound(() => click("listen"));
      await p.waitForFunction(
        () => +document.querySelector('[data-id="seek"]').value > 50.2,
      );
      await click("listen");
      await paused();
      await click("solo0");
      await sound(() => click("listen"));
      await click("listen");
      assert.equal(await p.locator(".dsQuiet").count(), 4);
      await click("all");
      await click("mute1");
      assert.equal(await p.locator(".dsQuiet").count(), 1);
      await click("all");
      await click("bar8");
      const chord = chordsFor(piece)[8];
      const alt = chord === "F" ? "G" : "F";
      await select("chord", alt);
      await select("voice", leadFor(piece) === 0 ? 5 : 0);
      await ready();
      assert.equal(await id("measure").innerText(), "第 9 小节 · " + alt);
      await click("original");
      await ready();
      assert.equal(await id("measure").innerText(), "第 9 小节 · " + chord);
      await click("original");
      await ready();
      await sound(() => click("audition"));
      await click("resetScore");
      await ready();
      assert.equal(await id("original").isDisabled(), true);
      assert.equal(await id("listen").getAttribute("aria-pressed"), "true");
      await p.keyboard.press("Escape");
      await paused();
      await range("seek", 99.85);
      await click("listen");
      await paused();
      assert.equal(await id("seek").inputValue(), "0");
    });
  }
  await check("同段循环、跨段定位、变速与退出", async () => {
    await go("16-0");
    await click("loop");
    await range("seek", 49.8);
    await click("listen");
    await p.waitForFunction(
      () => +document.querySelector('[data-id="seek"]').value < 30,
    );
    assert.equal(await id("section1").getAttribute("aria-pressed"), "true");
    await click("section2");
    await range("tempo", 142);
    await ready();
    assert.equal(await id("section2").getAttribute("aria-pressed"), "true");
    assert.equal(await id("listen").getAttribute("aria-pressed"), "true");
    await click("rewind");
    await click("listen");
    await paused();
    await id("lane0").click({ position: { x: 2, y: 3 } });
    for (const width of [320, 375, 390, 600, 740, 741, 768, 981, 1280]) {
      await size(width);
      await id("solo1").hover();
      await id("solo0").focus();
      await verify("音乐解剖室 " + width);
    }
    await sound(() => click("listen"));
    await go("g16");
    await p.waitForTimeout(180);
    await p.evaluate(() => (window.testAudio.peak = 0));
    await p.waitForTimeout(160);
    assert.ok(await p.evaluate(() => window.testAudio.peak < 0.0001));
  });
}
