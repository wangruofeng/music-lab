import { pitch } from "../src/studio/music.js";
import assert from "node:assert/strict";
import { drills, challenges } from "../src/practice/catalog.js";
import { questions } from "../src/practice/questions.js";
import { challengeKey, sketch } from "../src/practice/challenges.js";
import { pathFor } from "../src/routes.js";
export async function checkPractice({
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
  download,
}) {
  await p.goto(url);
  const ready = () =>
    p.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
  const load = (key) =>
    p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const set = (key, value) =>
    p.evaluate(
      ([k, v]) => localStorage.setItem(k, JSON.stringify(v)),
      [key, value],
    );
  const choose = async (q, answers) => {
    if (q.kind === "drums") {
      for (const [i, v] of answers.entries())
        if (v) await p.click('[data-cell="' + i + '"]');
    } else
      for (const v of answers) {
        const selector = ["melody", "bass"].includes(q.kind)
          ? '[data-key="' + v + '"]'
          : '[data-pick="' + v + '"]';
        const b = p.locator(selector);
        await b.click({
          position: { x: 12, y: (await b.boundingBox()).height - 9 },
        });
      }
  };
  const old = await load("musicQuiz-pitchQuiz");
  for (const [i, d] of drills.entries()) {
    if (d.slug === "sing") continue;
    await check("训练 · " + d.name, async () => {
      await size(i % 2 === 0 ? 390 : 1280);
      const key = "musicPractice-" + d.slug;
      const q = questions(d.slug, 0)[0];
      await set(key, { wrong: [q.id], attempts: 1, correct: 0 });
      await go("12-" + (i + 6));
      await click("review");
      assert.equal(await p.locator(".notice:not([hidden])").count(), 0);
      if (["melody", "bass"].includes(d.slug))
        assert.match(await id("answer").innerText(), /可选白键/);
      await click("submit");
      assert.match(await id("status").innerText(), /请先听/);
      if (d.slug === "mix") await sound(() => click("dry"));
      await click("slow");
      await sound(() => click("listen"));
      const wrong = [...q.target];
      wrong[0] = q.options ? q.options[1] : false;
      if (q.kind === "drums") wrong[1] = true;
      await choose(q, wrong);
      await sound(() => click("mine"));
      await click("submit");
      assert.equal((await load(key)).attempts, 2);
      assert.deepEqual((await load(key)).wrong, [q.id]);
      assert.ok((await id("feedback").innerText()).length > 3);
      if (d.slug === "drums")
        assert.match(await id("feedback").innerText(), /漏敲[\s\S]*多敲/);
      if (d.slug === "bass") await sound(() => click("lowOnly"));
      await p.reload();
      await click("review");
      await sound(() => click("listen"));
      await choose(q, q.target);
      await click("submit");
      assert.equal(await id("status").innerText(), "全部正确");
      assert.equal((await load(key)).correct, 1);
      assert.deepEqual((await load(key)).wrong, []);
      assert.equal(await id("review").isDisabled(), true);
      await click("redo");
      await select("difficulty", 2);
      await sound(() => click("listen"));
      await p.keyboard.press("Escape");
      await click("refresh");
      assert.deepEqual(await load("musicQuiz-pitchQuiz"), old);
    });
  }
  await check("视唱 · 示范、麦克风权限、检测与释放", async () => {
    await size(390);
    await go("12-13");
    assert.ok(
      await p.evaluate(
        () => navigator.mediaDevices.getUserMedia === window.fakeMicrophone,
      ),
    );
    await sound(() => click("first"));
    await sound(() => click("listen"));
    await p.evaluate(() => (window.testAudio.denied = true));
    await click("mic");
    await p.waitForSelector(".notice:not([hidden])");
    assert.match(await p.locator(".notice").innerText(), /麦克风/);
    await p.evaluate(() => (window.testAudio.denied = false));
    const start = await p.evaluate(() => window.testAudio.stops);
    await click("mic");
    await p.waitForFunction(
      () =>
        document.querySelector("[data-id=status]").textContent.includes("A4"),
      null,
      { timeout: 6000 },
    );
    await id("feedback").waitFor({ timeout: 7500 });
    assert.match(await id("feedback").innerText(), /音分/);
    assert.ok(await p.evaluate((n) => window.testAudio.stops > n, start));
    await click("redo");
    await select("octave", -12);
    await click("mic");
    await p.waitForFunction(() => window.testAudio.input === "active");
    await p.keyboard.press("Escape");
    assert.equal(await id("mic").getAttribute("aria-pressed"), "false");
    await click("mic");
    await go("12-6");
    await p.waitForFunction((n) => window.testAudio.stops >= n + 3, start);
  });
  const normal = await load("studioDraft");
  for (const [i, c] of challenges.entries()) {
    await check("挑战 · " + c.name, async () => {
      await size(390);
      await p.evaluate((k) => localStorage.removeItem(k), challengeKey(i));
      await go("17-" + i);
      await sound(() => click("listen"));
      await p.locator("[data-part]").first().click();
      assert.equal(
        await p.locator("[data-part][aria-pressed=true]").count(),
        1,
      );
      await click("all");
      await click("personal");
      await ready();
      await click("reference");
      await ready();
      await click("listen");
      await id("reflection").fill("记录一次实验");
      await p.locator("article a[href*='?challenge=']").first().click();
      await id("taskResult").waitFor();
      if (i >= 2 && (await p.locator("#editSettings[hidden]").count()))
        await click("settings");
      await ready();
      assert.ok(!(await id("taskResult").innerText()).includes("已满足"));
      if (i === 0) {
        for (let bar = 1; bar < 4; bar++) {
          await click("bar" + bar);
          for (const [k, key] of (bar === 3 ? ["C4"] : ["C4", "D4"]).entries())
            await p.click(
              '.step[aria-label="' + key + " 第 " + (k * 4 + 1) + ' 格"]',
            );
        }
      } else if (i === 1) {
        for (const [slug, at] of [
          ["room-clap", 5],
          ["paper-ball", 11],
        ]) {
          await click("addClip");
          await select("pickSound", "sound:" + slug);
          await click("confirmSound");
          await range("at" + (at === 5 ? 1 : 2), at);
        }
      } else if (i === 2) {
        await select("chord2", "C");
        for (const k of [0, 1]) {
          await click("bar" + k);
          await p.click('.step[aria-label="E4 第 1 格"]');
        }
      } else {
        // 仅通过工作台控件把起始稿改成参考稿，检查每项都可以实际完成。
        const a = sketch(i),
          b = sketch(i, true);
        if (a.bpm !== b.bpm) await range("tempo", b.bpm);
        if (a.gate !== b.gate) await range("gate", b.gate);
        for (let bar = 0; bar < 4; bar++) {
          if (a.chords[bar] !== b.chords[bar])
            await select("chord" + bar, b.chords[bar]);
          const cells = [];
          for (let k = 0; k < 16; k++) {
            if (a.notes[bar][k] !== b.notes[bar][k])
              cells.push([pitch(b.notes[bar][k] ?? a.notes[bar][k]), k]);
            for (const [r, name] of ["底鼓", "军鼓", "踩镲"].entries()) {
              if (a.drums[bar][r][k] !== b.drums[bar][r][k])
                cells.push([name, k]);
            }
          }
          if (!cells.length) continue;
          await click("bar" + bar);
          for (const [name, k] of cells)
            await p.click(
              '.step[aria-label="' + name + " 第 " + (k + 1) + ' 格"]',
            );
        }
        // 配器题允许多种旋律答案，最后撤销必需的音色选择。
        if (a.voice !== b.voice) await select("voice", b.voice);
        assert.deepEqual(await load(challengeKey(i)), b);
      }
      await ready();
      assert.match(await id("taskResult").innerText(), /已满足/);
      const completed = await load(challengeKey(i));
      await click("undo");
      await ready();
      assert.notDeepEqual(await load(challengeKey(i)), completed);
      assert.doesNotMatch(await id("taskResult").innerText(), /已满足/);
      await click("redo");
      await ready();
      assert.deepEqual(await load(challengeKey(i)), completed);
      assert.match(await id("taskResult").innerText(), /已满足/);
      await sound(() => click("listen"));
      await click("listen");
      await download("wav", "RIFF");
      await p.reload();
      await ready();
      assert.match(await id("taskResult").innerText(), /已满足/);
      await p
        .locator('article a[href="' + pathFor("17-" + i) + '"]')
        .first()
        .click();
      await ready();
      assert.equal(await id("reflection").inputValue(), "记录一次实验");
      assert.match(await id("report").innerText(), /已满足/);
      await click("personal");
      await ready();
      await sound(() => click("listen"));
      await click("listen");
      assert.deepEqual(await load("studioDraft"), normal);
      if (c.slug === "theme-variation") {
        await p.locator("article a[href*='?challenge=']").first().click();
        await click("pairSong");
        await click("makePair");
        await click("accept");
        const song = await load("musicSongDraft");
        assert.deepEqual(
          song.sections.map((s) => s.name),
          ["主题", "变奏"],
        );
        assert.deepEqual(song.sections[0].project.notes, sketch(i).notes);
        assert.deepEqual(song.sections[1].project.notes, sketch(i, true).notes);
      }
    });
  }
  await check("训练与挑战布局及键盘焦点", async () => {
    for (const route of ["12-6", "12-7", "12-8", "12-13", "17-1"]) {
      await go(route);
      if (route.startsWith("12")) await select("difficulty", 2);
      for (const width of [320, 390, 640, 641, 768, 1280]) {
        await size(width);
        await id("listen").focus();
        await verify(route + " " + width);
        if (route === "12-7")
          assert.ok(
            await p
              .locator(".prGrid")
              .evaluateAll((rows) =>
                rows.every((r) => r.scrollWidth <= r.clientWidth + 1),
              ),
          );
      }
    }
  });
}
