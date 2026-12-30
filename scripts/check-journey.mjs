import assert from "node:assert/strict";

// 独立上下文保留干净的首次访问状态，不影响其它测试的草稿与进度。
export async function checkJourney({ p, url, check }) {
  await check("首页四个任务、路径翻页、回访与通识计划", async () => {
    const tab = await p.context().browser().newPage();
    tab.setDefaultTimeout(8000);
    try {
      const exact = async (path) => tab.waitForURL(new URL(path, url).href);
      const fits = async () =>
        assert.ok(
          await tab.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth + 1,
          ),
          tab.url(),
        );
      for (const width of [1280, 390, 320]) {
        await tab.setViewportSize({ width, height: 844 });
        await tab.goto(url);
        await tab.waitForSelector(".starts");
        assert.equal(await tab.locator(".starts a").count(), 4);
        await fits();
      }
      await tab.click(".hero .mix:last-child button");
      await tab.click(".hero a");
      await exact("/basics/layers?goal=0");
      assert.equal(
        await tab.getAttribute(".mix:last-child button", "aria-pressed"),
        "false",
      );
      await tab.click("#done");
      await tab.click('footer [rel="next"]');
      await exact("/basics/motif?goal=0");
      await fits();
      await tab.click(".trail a:first-child");
      await tab.waitForSelector(".spaceNext");
      assert.equal(await tab.innerText(".spaceNext h3"), "动机");
      await tab.goto(url);
      await tab.waitForSelector(".resumes");
      assert.equal(
        await tab.getAttribute(".resumes a", "href"),
        "/basics/motif?goal=0",
      );
      await tab.click('.homeLinks a[href="/learn/30-day-course"]');
      await tab.click('[data-day="23"]');
      await tab.click(".lessons a");
      await exact("/genre-lab/breakdown?day=24");
      await tab.click('footer [rel="next"]');
      await exact("/dissection/kite?day=24");
      await tab.click(".trail a:first-child");
      await tab.waitForSelector('[data-day="23"][aria-pressed=true]');
      await tab.goto(url);
      await tab.click('.starts a[href^="/sounds"]');
      await tab.click(".trail a:last-child");
      await tab.click(".elRow a");
      await tab.click(".trail a:last-child");
      await exact("/boards?goal=5");
      await fits();
      await tab.click("#openSearch");
      const input = tab.locator("#siteSearch input");
      await input.fill("晚风回环");
      await input.press("Alt+Enter");
      await tab.waitForSelector(
        '#searchResults [data-preview][aria-pressed="true"]',
      );
      await input.fill("我的作品");
      await input.press("Enter");
      await tab.waitForSelector('[data-id="creations"] h3');
      await fits();
      await tab.goBack();
      await input.waitFor();
      assert.equal(await input.inputValue(), "我的作品");
      await input.fill("编曲");
      await input.press("Enter");
      await tab.waitForSelector('[data-id="goal3"][aria-pressed="true"]');
      await fits();
      await tab.goto(new URL("/challenges", url).href);
      await tab.waitForSelector(".challengeFilters");
      assert.equal(await tab.locator(".challengeShelf .cards a").count(), 21);
      await tab.getByRole("link", { name: "视频配乐", exact: true }).click();
      assert.equal(await tab.locator(".challengeShelf .cards a").count(), 3);
      await fits();
      await tab.goto(new URL("/challenges/three-notes?goal=3", url).href);
      await tab.locator('article a[href*="?challenge="]').first().click();
      await tab.waitForSelector('[data-id="taskResult"]');
      assert.match(await tab.innerText(".trail"), /学习编曲/);
      await tab.click("#done");
      assert.deepEqual(
        await tab.evaluate(() => JSON.parse(localStorage.musicProgress)),
        ["0-0", "17-0"],
      );
      await tab.getByRole("link", { name: "返回拆听与复盘" }).click();
      await exact("/challenges/three-notes?goal=3");
    } finally {
      await tab.close();
    }
  });
}
