// 对比整排控件，包含截图之间很快结束的导出。使用独立的本地站点和浏览器。
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { chromium, webkit } from "playwright";
import { createServer } from "vite";
import { pathFor } from "../src/routes.js";

const engine = process.argv.includes("--webkit") ? webkit : chromium;
const server = await createServer({ server: { host: "127.0.0.1", port: 0 } });
let browser;
try {
  await server.listen();
  browser = await engine.launch({
    channel:
      engine === chromium ? process.env.CHROME_CHANNEL || "chrome" : undefined,
    executablePath: process.env.MUSIC_BROWSER,
  });
  const page = await browser.newPage({ acceptDownloads: true });
  page.setDefaultTimeout(10000);
  const errors = [];
  let downloads = 0;
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("download", () => downloads++);
  const open = async (id, key) => {
    await page.goto(new URL(pathFor(id), server.resolvedUrls.local[0]).href);
    const button = page.locator(`[data-id="${key}"]`);
    await button.waitFor();
    await page.waitForFunction(
      (key) => !document.querySelector(`[data-id="${key}"]`).disabled,
      key,
    );
    return button;
  };
  const download = async (action) => {
    const [file] = await Promise.all([page.waitForEvent("download"), action()]);
    const bytes = await readFile(await file.path());
    assert.equal(bytes.toString("ascii", 0, 4), "RIFF");
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
    assert.ok(bytes.readUInt32LE(40) > 0);
    assert.ok(bytes.subarray(44, 44 + bytes.readUInt32LE(40)).some(Boolean));
  };

  // 只在慢路径挂起音频渲染。释放后仍用真实的离线音频和下载流程。
  async function inspect(button, width, slow, reduce) {
    await page.setViewportSize({ width, height: 940 });
    await page.emulateMedia({
      reducedMotion: reduce ? "reduce" : "no-preference",
    });
    await button.scrollIntoViewIfNeeded();
    await button.hover();
    await button.focus();
    await button.evaluate((el, slow) => {
      const nodes = [...el.parentElement.children];
      const sample = () =>
        nodes.flatMap((n) => {
          const r = n.getBoundingClientRect();
          return [r.x + scrollX, r.y + scrollY, r.width, r.height];
        });
      const start = sample(),
        html = el.innerHTML;
      const state = (window.exportCheck = {
        maxShift: 0,
        busy: false,
        changed: false,
        renders: 0,
      });
      function check() {
        state.maxShift = Math.max(
          state.maxShift,
          ...sample().map((v, i) => Math.abs(v - start[i])),
        );
        state.busy ||= el.getAttribute("aria-busy") === "true";
        state.changed ||= el.innerHTML !== html;
      }
      const observer = new MutationObserver(check);
      observer.observe(el, {
        attributes: true,
        childList: true,
        subtree: true,
      });
      const proto = OfflineAudioContext.prototype,
        render = proto.startRendering;
      const pending = new Promise((resolve) => {
        window.releaseExport = resolve;
      });
      proto.startRendering = async function () {
        state.renders++;
        if (slow) await pending;
        return render.call(this);
      };
      window.finishCheck = () => {
        observer.disconnect();
        proto.startRendering = render;
        check();
        return state;
      };
    }, slow);
    const before = downloads;
    await download(async () => {
      if (!slow) return button.click();
      await page.keyboard.press("Enter");
      await page.waitForFunction(() =>
        document.querySelector(".exportPending"),
      );
      assert.equal(await button.getAttribute("aria-disabled"), "true");
      assert.equal(await button.getAttribute("aria-label"), "正在导出");
      const pending = await button.evaluate((el) => {
        const icon = el.querySelector(".ui-icon");
        return {
          focused: document.activeElement === el,
          animation: icon && getComputedStyle(icon).animationName,
          shadow: getComputedStyle(el).boxShadow,
        };
      });
      assert.ok(pending.focused);
      if (pending.animation === null) assert.notEqual(pending.shadow, "none");
      else assert.equal(pending.animation, reduce ? "none" : "exportPulse");
      await page.keyboard.press("Space");
      await button.evaluate((el) => el.click());
      await page.evaluate(() => window.releaseExport());
    });
    const metrics = await button.evaluate((el) => {
      const m = window.finishCheck();
      return {
        ...m,
        focused: el === document.activeElement,
        cleared: !el.matches(
          "[aria-disabled],[aria-busy],[aria-label],.exportPending",
        ),
      };
    });
    assert.equal(downloads, before + 1);
    assert.equal(metrics.renders, 1);
    assert.ok(metrics.busy && metrics.cleared && !metrics.changed);
    assert.ok(metrics.maxShift < 0.5, "导出按钮或相邻控件发生位移");
    assert.ok(!slow || metrics.focused);
    assert.ok(await button.isEnabled());
    assert.ok(
      await page.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
    );
    console.log(
      engine.name(),
      new URL(page.url()).pathname,
      await button.getAttribute("data-id"),
      width,
      slow ? "慢导出" : "正常导出",
      "位移",
      metrics.maxShift,
    );
  }
  for (const [id, key] of [
    ["7-0", "wav"],
    ["7-2", "wav"],
    ["7-2", "singleTrack"],
    ["8-4", "wav"],
    ["11-0", "wav"],
    ["11-0", "singleTrack"],
    ["11-1", "wav"],
    ["15-1", "wav"],
    ["scene:parked-in-rain", "sceneWav"],
  ]) {
    const button = await open(id, key);
    for (const width of [1440, 768, 375, 320])
      await inspect(
        button,
        width,
        width === 768 || width === 320,
        width === 320,
      );
  }

  // 故障后可再次导出，不遗留失败提示。
  const single = await open("11-0", "singleTrack");
  await page.evaluate(() => {
    const proto = OfflineAudioContext.prototype,
      render = proto.startRendering;
    proto.startRendering = function () {
      proto.startRendering = render;
      return Promise.reject(new Error("测试渲染失败"));
    };
  });
  await single.click();
  const error = page.locator(".notice").filter({ hasText: "测试渲染失败" });
  await error.waitFor();
  assert.ok(await single.isEnabled());
  await download(() => single.click());
  assert.ok(!(await error.isVisible()));

  // 点击导出后再静音，当前下载遵循点击时的快照，结束后按钮仍应禁用。
  const scene = await open("scene:parked-in-rain", "sceneWav");
  await download(() =>
    scene.evaluate((el) => {
      el.click();
      for (const mute of document.querySelectorAll("[data-mute]")) mute.click();
    }),
  );
  assert.ok(
    await scene.evaluate((el) => el.disabled && !el.hasAttribute("aria-busy")),
  );
  await page.locator("[data-mute]").first().click();
  assert.ok(await scene.isEnabled());
  assert.deepEqual(errors, []);
  console.log("导出检查通过，实际下载", downloads, "次");
} finally {
  await browser?.close();
  await server.close();
}
