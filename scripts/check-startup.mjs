import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";

export async function checkStartup({ p, url, check, id, size, go }) {
  const recorder = new URL("/studio/recorder", url).href;
  const panel = p.locator("#startup");
  const retry = panel.getByRole("button", { name: "重新加载" });
  const ready = async () => {
    await id("record").waitFor();
    assert.equal(p.url(), recorder);
    assert.ok(await id("record").isEnabled());
    assert.ok(await p.locator("#openSearch").isVisible());
    assert.equal(await panel.count(), 0);
  };
  await check("启动 · 正常打开后移除提示", async () => {
    await p.goto(recorder);
    await ready();
  });
  if (!process.env.MUSIC_LAB_TEST_URL) {
    await check("缓存 · 长期缓存规则仅覆盖当前构建的脚本与样式", async () => {
      const files = readdirSync("dist/assets").filter((name) => /\.(js|css)$/.test(name));
      assert.ok(files.length);
      const rules = readFileSync("dist/_headers", "utf8").trim().split("\n");
      assert.equal(rules.length, files.length * 2);
      for (const [index, name] of files.sort().entries()) {
        assert.match(name, /-[\w-]{8}\.(js|css)$/);
        assert.equal(rules[index * 2], "/assets/" + name);
        assert.equal(rules[index * 2 + 1].trim(), "Cache-Control: public, max-age=31536000, immutable");
      }
    });
  }

  // 用构建后的实际入口，避免预加载和模块导入分别发起请求。
  const entry = await p.locator('script[type="module"][src]').first().evaluate((s) => s.src);
  await check("启动 · 慢加载分级提示、窄屏重试与原地恢复", async () => {
    await size(320);
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await p.route(entry, async (route) => {
      await gate;
      await route.continue();
    }, { times: 1 });
    try {
      await p.goto(recorder, { waitUntil: "commit" });
      await panel.waitFor({ state: "attached" });
      assert.ok(await panel.isHidden());
      await panel.getByText("正在打开 Music Lab…").waitFor({ timeout: 6000 });
      assert.ok(await retry.isHidden());
      await retry.waitFor({ timeout: 10000 });
      assert.equal(await id("record").count(), 0);
      assert.ok(await p.locator("#openSearch").isHidden());
      assert.ok(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      await retry.focus();
      assert.ok(await retry.evaluate((el) => el === document.activeElement));
    } finally {
      release();
      await size(1280);
    }
    await ready();
  });

  await check("启动 · 入口下载失败后手动重试当前页面", async () => {
    await p.route(entry, (route) => route.abort(), { times: 1 });
    await p.goto(recorder);
    await panel.getByText(/页面加载失败/).waitFor();
    await retry.press("Enter");
    await ready();
  });

  const arranger = /\/assets\/arranger-[\w-]+\.js$/;
  await check("按需加载 · 首页和速记不下载编排，快速切页后旧请求不覆盖新界面", async () => {
    let requests = 0;
    const count = (request) => {
      if (arranger.test(request.url())) requests++;
    };
    p.on("request", count);
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    try {
      await p.goto(recorder);
      await ready();
      await p.goto(url);
      await p.waitForSelector(".hero");
      assert.equal(requests, 0);
      await p.route(arranger, async (route) => {
        await gate;
        await route.continue();
      }, { times: 1 });
      await p.locator('.shortcuts a[href="/studio/arranger"]').click();
      await p.locator('#lab[aria-busy="true"] [role="status"]').waitFor();
      assert.equal(requests, 1);
      await go("11-6");
      await ready();
      const finished = p.waitForResponse(arranger);
      release();
      await (await finished).finished();
      await go("11-7");
      await id("songTitle").waitFor();
      assert.equal(requests, 1);
      await go("11-6");
      await ready();
    } finally {
      release();
      p.off("request", count);
    }
  });

  await check("按需加载 · 编排模块失败时保留导航，重试后恢复当前实验", async () => {
    // 另开冷会话，避免命中前一项已加载的模块。预加载和 import 均可能发起请求。
    const cold = await p.context().browser().newPage();
    cold.setDefaultTimeout(5000);
    try {
      await cold.route(arranger, (route) => route.abort());
      await cold.goto(new URL("/studio/arranger", url).href);
      const button = cold.locator('[data-id="retryView"]');
      await button.waitFor();
      assert.ok(await cold.locator(".logo").isVisible());
      await cold.unroute(arranger);
      await button.click();
      await cold.locator('[data-id="songTitle"]').waitFor();
      assert.equal(await button.count(), 0);
    } finally {
      await cold.close();
    }
  });
}
