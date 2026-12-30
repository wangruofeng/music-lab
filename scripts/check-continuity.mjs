import assert from "node:assert/strict";

// 每个测试使用全新存储，避免覆盖其它用例的作品。
export async function checkContinuity({ p, url, check }) {
  function run(label, test) {
    return check(label, async () => {
      const tab = await p
        .context()
        .browser()
        .newPage({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true,
        });
      tab.setDefaultTimeout(6500);
      const errors = [];
      tab.on("pageerror", (e) => errors.push(e.message));
      const id = (k) => tab.locator('[data-id="' + k + '"]');
      const click = (k) => id(k).click();
      const visit = (path) => tab.goto(new URL(path, url).href);
      const read = (k) =>
        tab.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
      try {
        await test({ tab, id, click, visit, read });
        assert.deepEqual(errors, []);
        assert.ok(
          await tab.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
        );
      } finally {
        await tab.close();
      }
    });
  }
  await run(
    "第 30 天 · 双草稿、回访小节、取消、备份与整曲交接",
    async ({ tab, id, click, visit, read }) => {
      await visit("/studio/arranger");
      await id("songTitle").fill("保留这首歌");
      await id("songTitle").blur();
      const song = await read("musicSongDraft");
      assert.equal(song.title, "保留这首歌");
      await visit("/studio/sequencer");
      await click("enabled2");
      const draft = await read("studioDraft");
      const challenge = "/studio/sequencer?challenge=three-notes&day=30";
      await visit(challenge);
      const c4 = tab.locator('.step[aria-label="C4 第 1 格"]');
      await c4.waitFor();
      assert.ok((await c4.boundingBox()).y < 800);
      assert.equal(await tab.locator(".roll b").count(), 6);
      await click("expand");
      await click("keyboard");
      assert.ok((await tab.locator(".roll b").count()) > 6);
      await click("keyboard");
      await click("secondHalf");
      assert.ok(
        await tab.locator(".rollBox").evaluate((b) => b.scrollLeft > 0),
      );
      await click("firstHalf");
      await tab.keyboard.press("Escape");
      assert.ok(!(await tab.locator(".isFull").count()));
      await click("bar1");
      await c4.tap();
      const task = await read("practiceProject-three-notes");
      assert.equal(task.notes[1][0], 60);
      await visit("/");
      await tab.locator('.resumes a[href*="challenge=three-notes"]').click();
      await id("bar1").waitFor();
      assert.equal(await id("bar1").getAttribute("aria-pressed"), "true");
      assert.equal(await c4.getAttribute("aria-pressed"), "true");
      await tab.click(".trail a:last-child");
      assert.match(await id("incoming").innerText(), /102 BPM/);
      await click("cancel");
      assert.deepEqual(await read("studioDraft"), draft);
      await tab.goBack();
      await tab.click("footer [rel=next]");
      await id("incoming").waitFor();
      await tab.reload();
      await click("apply");
      assert.deepEqual((await read("studioProjects"))[0].data, draft);
      assert.deepEqual(await read("studioDraft"), task);
      await tab.keyboard.press("ArrowRight");
      await id("incoming").waitFor();
      assert.match(
        await id("incoming").innerText(),
        /只用三个音写旋律 · 102 BPM/,
      );
      await click("cancel");
      assert.deepEqual(await read("musicSongDraft"), song);
      await tab.goBack();
      await tab.click(".trail a:last-child");
      await click("append");
      const appended = await read("musicSongDraft");
      assert.equal(appended.sections.length, song.sections.length + 1);
      assert.deepEqual(appended.sections[1].project, task);
      await tab.goBack();
      await tab.click(".trail a:last-child");
      await click("fromIncoming");
      await click("accept");
      const next = await read("musicSongDraft");
      assert.equal(next.bpm, 102);
      assert.equal(next.sections[0].project.notes[1][0], 60);
      assert.deepEqual((await read("musicSongVersions"))[0].song, appended);
      assert.deepEqual(await read("practiceProject-three-notes"), task);
    },
  );
  await run(
    "解剖室 · 自然跨段、锁段、恢复跟随和刷新接收",
    async ({ tab, id, click, visit, read }) => {
      await visit("/dissection/paper-lanterns");
      await click("section1");
      const count = await tab.locator(".dsSections button").count();
      await id("seek").evaluate((input, n) => {
        input.value = String(199 / n);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }, count);
      assert.equal(await id("excerpt").inputValue(), "1");
      await click("listen");
      await tab.waitForFunction(
        () => document.querySelector('[data-id="excerpt"]').value === "2",
      );
      await click("listen");
      assert.match(await id("takeSection").innerText(), /倒影.*9–12/);
      await id("excerpt").selectOption("1");
      await click("section0");
      assert.match(await id("takeSection").innerText(), /水面.*5–8/);
      await click("section2");
      await id("followExcerpt").check();
      assert.equal(await id("excerpt").inputValue(), "2");
      await id("chord").selectOption("Dm7");
      await click("takeSection");
      await id("incoming").waitFor();
      await tab.reload();
      assert.match(await id("incoming").innerText(), /倒影/);
      await click("apply");
      assert.equal((await read("studioDraft")).chords[0], "Dm7");
      await tab.reload();
      await id("listen").waitFor();
      assert.equal(await id("incoming").count(), 0);
    },
  );
  await run(
    "长期目标、通识任务、跨批试听、返回定位与快速加入",
    async ({ tab, id, click, visit, read }) => {
      await visit("/library");
      await click("goal3");
      await visit("/sounds?goal=5");
      const rows = tab.locator(".soundRow");
      await rows.first().waitFor();
      assert.ok((await rows.first().boundingBox()).y < 750);
      assert.equal(await read("musicGoal"), 3);
      await tab.click("[data-chain]");
      await rows.nth(47).locator("[data-preview]").click();
      await rows
        .nth(47)
        .locator("[data-seek]")
        .evaluate((input) => {
          input.value = input.max;
          input.dispatchEvent(new Event("input", { bubbles: true }));
        });
      await rows
        .nth(48)
        .locator('[data-preview][aria-pressed="true"]')
        .waitFor();
      await tab.click("[data-chain]");
      await rows.nth(55).locator("[data-quick]").click();
      const y = await tab.evaluate(() => scrollY);
      await rows.nth(55).locator("a").click();
      await tab.waitForSelector(".soundDetail");
      await tab.goBack();
      await rows.nth(55).waitFor();
      assert.ok(Math.abs((await tab.evaluate(() => scrollY)) - y) < 60);
      await tab.tap("[data-filters]");
      assert.ok((await tab.locator(".soundCategories").boundingBox()).y >= 0);
      await visit("/elements");
      await tab.waitForSelector(".elRow");
      await tab.evaluate(() => scrollTo(0, 2500));
      await click("filters");
      assert.ok((await tab.locator(".filterSet").boundingBox()).y >= 0);
      await id("minBpm").fill("120");
      await id("maxBpm").fill("120");
      assert.equal(await id("amount").innerText(), "7 条");
      await click("filters");
      const first = tab.locator(".elRow [data-quick]").first();
      await first.click();
      await first.click();
      await visit("/learn/30-day-course?day=24");
      await tab.waitForSelector("[data-day='23'][aria-pressed=true]");
      await visit("/");
      await tab.waitForSelector('.resumes a[href$="day=24"]');
      await tab.click('.resumes a[href^="/boards"]');
      await tab.waitForSelector(".boardRow");
      assert.equal(await tab.locator(".boardRow").count(), 2);
      assert.equal(await read("musicGoal"), 3);
    },
  );
}
