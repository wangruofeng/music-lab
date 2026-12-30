import { checkContinuity } from "./check-continuity.mjs";
import { checkStudies } from "./check-studies.mjs";
import { checkLessons } from "./check-lessons.mjs";
import { checkJourney } from "./check-journey.mjs";
import { checkStartup } from "./check-startup.mjs";
import { checkSpace } from "./check-space.mjs";
import {checkArrangement} from "./check-song.mjs";
import {checkRecorder} from "./check-recorder.mjs";
import {checkPractice} from "./check-practice.mjs";
import {checkElements} from "./check-elements.mjs";
import { checkDissection } from "./check-dissection.mjs";
import { checkInspiration } from "./check-inspiration.mjs";
import { idForPath, pathFor } from "../src/routes.js";
// 本地构建回归测试。独立浏览器上下文，模拟音频输入，不读取真实麦克风或个人浏览器资料。
import { chromium, webkit } from "playwright";
import { preview } from "vite";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import assert from "node:assert/strict";
import { sounds } from "../src/sounds/catalog.js";
import { collections } from "../src/sounds/collections.js";
import { items, groups, byId, inGroup } from "../src/data.js";
const argv = process.argv.slice(2);
const base = process.env.MUSIC_LAB_TEST_URL;
const out = process.env.MUSIC_LAB_SHOTS;
if (out) mkdirSync(out, { recursive: true });
if (!base && !existsSync("dist/index.html"))
  throw new Error("请先运行 npm run build");
const server = base
  ? null
  : await preview({ preview: { host: "127.0.0.1", port: 5198, open: false } });
const url = base ?? server.resolvedUrls.local[0];
if (!["localhost", "127.0.0.1"].includes(new URL(url).hostname))
  throw new Error("仅对本地站点执行");
const engine = argv.includes("--webkit") ? webkit : chromium;
const browser = await engine.launch({
  channel:
    engine === chromium ? process.env.CHROME_CHANNEL || "chrome" : undefined,
  headless: true,
  executablePath: process.env.MUSIC_BROWSER,
});
const failures = [];
const seen = new Set();
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 880 },
  acceptDownloads: true,
});
await ctx.addInitScript(() => {
  const Audio = window.AudioContext;
  window.testAudio = { peak: 0, stops: 0 };
  const nativePlay = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function () {
    window.testAudio.player = this;
    return nativePlay.call(this);
  };
  const analysers = [];
  let activeContext;
  const create = Audio.prototype.createDynamicsCompressor;
  Audio.prototype.createDynamicsCompressor = function () {
    activeContext = this;
    const result = create.call(this);
    const meter = this.createAnalyser();
    meter.fftSize = 1024;
    result.connect(meter);
    analysers.push(meter);
    return result;
  };
  const data = new Float32Array(1024);
  setInterval(() => {
    for (const meter of analysers) {
      meter.getFloatTimeDomainData(data);
      const peak = Math.max(...data.map(Math.abs));
      window.testAudio.peak = Math.max(window.testAudio.peak, peak);
    }
  }, 35);
  // 使用合成的 440 Hz 测试信号；即便浏览器已经获得权限，也不调用硬件。
  window.testDevices = navigator.mediaDevices;
  window.fakeMicrophone = async () => {
    try {
      window.testAudio.input = "opening";
      if (window.testAudio.denied)
        throw new DOMException("Test denial", "NotAllowedError");
      const ac = activeContext || new Audio(),
        osc = ac.createOscillator(),
        dest = ac.createMediaStreamDestination();
      osc.frequency.value = 440;
      // 模拟麦克风留出录音余量，原始 WAV 不经过混音限幅器。
      const signal=ac.createGain();
      signal.gain.value=.25;
      osc.connect(signal).connect(dest);
      osc.start();
      await ac.resume();
      const stream = dest.stream;
      stream.getTracks().forEach((track) => {
        const stop = track.stop.bind(track);
        track.stop = () => {
          window.testAudio.stops++;
          osc.stop();
          stop();
          if (ac !== activeContext) ac.close();
        };
      });
      window.testAudio.input = "active";
      return stream;
    } catch (e) {
      window.testAudio.input = e.message;
      throw e;
    }
  };
  if (window.testDevices)
    Object.defineProperty(window.testDevices, "getUserMedia", {
      value: window.fakeMicrophone,
    });
});
const p = await ctx.newPage();
p.setDefaultTimeout(4500);
p.on("pageerror", (e) => failures.push(p.url() + " " + e.stack));
p.on("response", (r) => {
  if (r.status() >= 400)
    failures.push(p.url() + " HTTP " + r.status() + " " + r.url());
});
p.on("dialog", async (d) => {
  failures.push("意外弹窗 " + d.message());
  await d.dismiss();
});
const id = (key) => p.locator('[data-id="' + key + '"]');
const click = async (key) => id(key).click();
const select = async (key, value) => id(key).selectOption(String(value));
const range = async (key, value) =>
  id(key).evaluate((el, n) => {
    el.value = n;
    for (const type of ["input", "change"])
      el.dispatchEvent(new Event(type, { bubbles: true }));
  }, value);
async function shot(name) {
  if (out)
    await p.screenshot({
      path: join(out, name + ".jpg"),
      quality: 82,
      fullPage: true,
    });
}
async function size(width) {
  await p.setViewportSize({ width, height: 860 });
}
async function go(routeId) {
  const path = pathFor(routeId);
  await p.evaluate((path) => {
    const link = document.createElement("a");
    link.href = path;
    document.body.append(link);
    link.click();
    link.remove();
  }, path);
  assert.equal(new URL(p.url()).pathname, path);
  if (byId.has(routeId))
    await p
      .waitForFunction(
        (title) => document.querySelector("section h1")?.textContent === title,
        byId.get(routeId).name,
      )
      .catch(async (e) => {
        console.error(routeId, await p.title(), p.url(), failures.slice(-3));
        throw e;
      });
  else if (/^g\d+$/.test(routeId))
    await p.waitForFunction(
      (title) =>
        document.querySelector("article h1")?.textContent.startsWith(title),
      groups[Number(routeId.slice(1))],
    );
  else if (routeId === "sounds") await p.waitForSelector(".soundLibrary");
  else if (routeId === "library") await p.waitForSelector("#shelf");
  else await p.waitForSelector(".hero");
  await p.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
}
async function verify(label) {
  const errors = await p.evaluate(() => {
    const messages = [];
    if (document.body.scrollWidth > innerWidth + 1)
      messages.push(
        "页面溢出 " + document.body.scrollWidth + " > " + innerWidth,
      );
    const message = document.querySelector(
      ".notice:not([hidden])",
    )?.textContent;
    if (message) messages.push(message);
    const lab = document.querySelector("#lab");
    if (lab && !lab.children.length) messages.push("实验区没有内容");
    for (const node of document.querySelectorAll("article img")) {
      if (node.complete && node.currentSrc && !node.naturalWidth)
        messages.push("图片失败 " + node.currentSrc);
    }
    for (const el of document.querySelectorAll(
      "article button,article a,article label",
    )) {
      if (!el.clientWidth || el.closest(".scrollBox,.eraBars,.mapSurface"))
        continue;
      if (
        el.scrollWidth > el.clientWidth + 4 &&
        el.offsetWidth > 20 &&
        !el.closest(".staff")
      )
        messages.push("控件溢出 " + el.outerHTML.slice(0, 95));
    }
    const ids = [...document.querySelectorAll("[id]")].map((n) => n.id);
    for (const piano of document.querySelectorAll(".piano")) {
      const white = piano.querySelector(".key:not(.acc)"),
        black = piano.querySelector(".acc");
      if (
        !white ||
        !black ||
        white.offsetHeight < 100 ||
        black.offsetHeight >= white.offsetHeight ||
        getComputedStyle(black).position !== "absolute"
      )
        messages.push("黑白琴键几何错误");
    }
    for (const button of document.querySelectorAll(".cards .cardListen")) {
      if (!button.offsetWidth) continue;
      const image = button.parentElement
          .querySelector("img")
          .getBoundingClientRect(),
        r = button.getBoundingClientRect();
      if (
        r.bottom > image.bottom + 1 ||
        r.top < image.top - 1 ||
        r.right > image.right + 1
      )
        messages.push("试听按钮超出图片 " + button.dataset.preview);
    }
    for (const area of document.querySelectorAll(
      ".sketch,.drumDrawing,.moodPlane,.stage,.mindMap,.fifths",
    )) {
      const circles = area.matches(".sketch,.drumDrawing,.fifths");
      const buttons = [...area.querySelectorAll("button,.hub")];
      for (const [i, button] of buttons.entries()) {
        const box = button.getBoundingClientRect();
        for (const other of buttons.slice(0, i)) {
          const r = other.getBoundingClientRect();
          const distance = circles
            ? Math.hypot(
                box.x + box.width / 2 - r.x - r.width / 2,
                box.y + box.height / 2 - r.y - r.height / 2,
              ) -
              (box.width + r.width) / 2
            : Math.max(
                box.left - r.right,
                r.left - box.right,
                box.top - r.bottom,
                r.top - box.bottom,
              );
          if (distance < 2)
            messages.push(
              "独立控件间距不足 " +
                button.textContent +
                " / " +
                other.textContent,
            );
        }
      }
    }
    if (new Set(ids).size !== ids.length) messages.push("重复 id");
    return {
      messages,
      links: [...document.querySelectorAll("a[href]")]
        .filter((a) => a.origin === location.origin && !a.target && !a.download)
        .map((a) => a.getAttribute("href")),
    };
  });
  for (const link of errors.links)
    if (idForPath(new URL(link, url).pathname) === undefined)
      errors.messages.push("无效站内链接 " + link);
  for (const error of errors.messages) {
    if (!seen.has(error)) {
      seen.add(error);
      failures.push(label + " " + error);
    }
  }
}
async function playNative(selector) {
  await p.locator(selector).evaluate((a) => {
    a.muted = true;
    a.play().catch((e) => (a.dataset.failure = e.message));
  });
  await p.waitForFunction((selector) => {
    const a = document.querySelector(selector);
    return a && !a.paused && a.currentTime > 0;
  }, selector);
}
async function sweep() {
  await size(320);
  for (const routeId of ["", ...groups.map((_, i) => "g" + i), "library"]) {
    await go(routeId);
    await verify(routeId);
  }
  const widths = argv.includes("--all-widths")
    ? [320, 390, 768, 1280]
    : [320, 1280];
  for (const width of widths) {
    await p.goto(url + "?width=" + width);
    await size(width);
    for (const x of items) {
      if (
        !argv.includes("--all-widths") &&
        width !== 320 &&
        !x.studio &&
        x.i > 0 &&
        [2, 5].includes(x.g)
      )
        continue;
      // 每次跳转会写入两次历史。分批巡检，避免触发浏览器的频率限制。
      if (x.i % 40 === 0) await p.goto(new URL(pathFor(x.id), url).href);
      if (x.i === 0) console.log(width, x.id);
      await go(x.id);
      if (width === 320 && x.g === 2) {
        await p.waitForFunction(
          () => document.querySelector(".photo img")?.naturalWidth > 0,
        );
        await p.locator(".sample").click();
        await p.waitForFunction(
          () =>
            window.testAudio.player?.currentTime > 0 &&
            document.querySelector(".sample")?.textContent.includes("停止"),
        );
      }
      if (width === 320 && x.g === 5) {
        await p.waitForFunction(
          () => document.querySelector(".record img")?.naturalWidth > 0,
        );
        await playNative(".record audio");
      }
      await verify(x.id + " " + width);
    }
    console.log("页面巡检", width);
  }
}
async function check(label, fn) {
  try {
    await fn();
    await verify(label);
    console.log("通过", label);
  } catch (e) {
    console.error(
      "失败",
      label,
      e.stack?.slice(0, 850) ?? e.message.slice(0, 340),
    );
    failures.push(label + " " + e.message.slice(0, 460));
    await shot("failed-" + failures.length);
    await p.goto(url);
  }
}
async function sound(action) {
  await p.evaluate(() => (window.testAudio.peak = 0));
  await action();
  await p
    .waitForFunction(() => window.testAudio.peak > 0.0005, null, {
      timeout: 4300,
    })
    .catch(() => {
      throw new Error("没有检测到播放信号 " + p.url());
    });
}
async function checkTouch() {
  const device = await browser.newContext({
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
    viewport: { width: 390, height: 844 },
  });
  const screen = await device.newPage();
  screen.setDefaultTimeout(5500);
  screen.on("pageerror", (e) =>
    failures.push("触摸 " + screen.url() + " " + e.message),
  );
  const tap = (key) => screen.locator('[data-id="' + key + '"]').tap();
  const open = async (routeId, selector) => {
    await screen.goto(new URL(pathFor(routeId), url).href);
    await screen.waitForSelector(selector);
    assert.ok(
      await screen.evaluate(
        () => innerWidth === 390 && document.body.scrollWidth <= 391,
      ),
      routeId + " 触屏宽度错误",
    );
  };
  try {
    await open("sounds", ".soundLibrary");
    await screen.tap("[data-topics]");
    await screen.tap('[data-topic="foley"]');
    await screen.tap('[data-sound="sound:snow-foley"] .soundName');
    await tap("takeSample");
    await tap("apply");
    await screen.waitForSelector('[data-id="sampleActions"]');
    await tap("toStudio");
    await tap("apply");
    await screen.waitForSelector(".clipTrack");
    await screen.tap('[data-act="replace"]');
    await screen.fill('[data-id="clipSearch"]', "前挡风玻璃");
    await tap("confirmSound");
    await screen.waitForSelector('.clipTrack a:text("前挡风玻璃雨声")');
    assert.ok(await screen.evaluate(() => document.body.scrollWidth <= 391));
    await open("collections", ".sceneDesk");
    await tap("browseScenes");
    await screen.tap('[data-group="自然"]');
    await screen.tap('[data-kind="自然"]');
    await screen.waitForSelector('.sceneTitle h1:text("清晨森林")');
    await screen.tap('[data-layer="3"] [data-solo]');
    await screen.waitForSelector('[data-layer="3"].sounding');
    await tap("stopScene");
    await open("g5", ".filterToggle");
    await screen.tap("#openSearch");
    await screen.tap('[data-query="爵士"]');
    const query = screen.locator("#siteSearch input");
    assert.equal(await query.inputValue(), "爵士");
    await query.fill("钢琴");
    await screen.tap('[data-scope="工具"]');
    assert.ok(
      await screen
        .locator('#searchResults a[href="/tools/virtual-piano"]')
        .isVisible(),
    );
    await screen.tap("#clearSearch");
    assert.equal(await query.inputValue(), "");
    await screen.tap("#closeSearch");
    await screen.waitForSelector("#siteSearch", { state: "hidden" });
    await screen.keyboard.press("/");
    await query.waitFor();
    await screen.keyboard.press("Escape");
    await screen.tap(".filterToggle");
    await screen.selectOption('[name="family"]', { label: "电子" });
    assert.equal(await screen.locator("#results a").count(), 17);
    await screen.tap("form button[type=reset]");
    await screen.tap('[data-preview="5-0"]');
    await screen.waitForSelector(".cardListen[aria-pressed=true]");
    await open("6-0", ".piano");
    await screen.tap('[data-key="60"]');
    assert.match(await screen.locator("[data-id=read]").textContent(), /C4/);
    await open("6-13", ".drumPads");
    await tap("record");
    await tap("pad0");
    await tap("pad1");
    await tap("record");
    assert.match(await screen.locator("[data-id=stats]").textContent(), /2 次/);
    await open("11-1", ".roll");
    await tap("empty");
    await screen.tap('[data-r="3"][data-col="14"]');
    await screen.waitForSelector(
      '[data-r="3"][data-col="14"][aria-pressed=true]',
    );
    await tap("undo");
    assert.ok(
      await screen
        .locator('[data-r="3"][data-col="14"][aria-pressed=false]')
        .count(),
    );
    await open("7-3", ".network");
    await tap("zoomIn");
    await tap("home");
    await screen.tap("#browse");
    await screen.tap('#directory a[href="/studio"]');
    await screen.waitForSelector('article [href="/studio/sequencer"]');
    await open("15-3", "[data-id=sample]");
    await tap("sample");
    await screen.waitForSelector(".matchesList");
    assert.ok(
      await screen.evaluate(() => document.body.scrollWidth <= innerWidth + 1),
    );
    if (out)
      await screen.screenshot({
        path: join(out, "touch.jpg"),
        quality: 82,
        fullPage: true,
      });
    console.log("通过 触屏筛选、试听、琴键、打鼓、横滑网格、导航和分析");
  } finally {
    await device.close();
  }
}
async function download(key, magic) {
  const [d] = await Promise.all([
    p.waitForEvent("download", { timeout: 10000 }),
    click(key),
  ]);
  const path = await d.path();
  const bytes = readFileSync(path);
  if (magic) assert.equal(bytes.subarray(0, magic.length).toString(), magic);
  if (magic === "RIFF") {
    assert.equal(bytes.readUInt32LE(4) + 8, bytes.length);
    let max = 0;
    for (let i = 44; i < 44 + bytes.readUInt32LE(40); i += 2)
      max = Math.max(max, Math.abs(bytes.readInt16LE(i)));
    assert.ok(max > 200 && max < 32767, "导出的 WAV 峰值 " + max);
  }
  if (out) await d.saveAs(join(out, d.suggestedFilename()));
  return bytes;
}
async function checkSite() {
  await p.goto(url);
  await p.waitForSelector(".hero");
  await check("旧书签、语义路径、刷新和历史导航", async () => {
    await p.goto(url + "?from=bookmark#7-1");
    await p.waitForSelector('[data-id="genre0"]');
    const compare = new URL("/genre-lab/compare?from=bookmark", url).href;
    assert.equal(p.url(), compare);
    await p.reload();
    await p.waitForSelector('[data-id="genre0"]');
    await p.click('footer a[rel="next"]');
    assert.equal(new URL(p.url()).pathname, "/genre-lab/breakdown");
    await p.goBack();
    await p.waitForSelector('[data-id="genre0"]');
    assert.equal(p.url(), compare);
    await p.goForward();
    await p.waitForSelector("section h1");
    assert.equal(await p.textContent("section h1"), byId.get("7-2").name);
    await p.goto(new URL("/genres/cool-jazz/", url).href);
    await p.waitForSelector(".record");
    assert.equal(new URL(p.url()).pathname, "/genres/cool-jazz");
    await p.goto(url);
  });
  if (!argv.includes("--fast")) await sweep();
  await size(1280);
  await p.goto(url + "?actions");
  await check("全站搜索、试听、键盘选择和历史恢复", async () => {
    const search = p.locator("#siteSearch input");
    const results = p.locator("#searchResults a");
    await p.keyboard.press("/");
    await search.waitFor();
    await search.press("ArrowDown");
    assert.ok(
      await results
        .first()
        .evaluate((a) => a.parentElement.classList.contains("isSelected")),
    );
    await search.fill("不存在的曲风");
    await p.click('.searchEmpty [data-query="钢琴"]');
    assert.ok(
      (await results.allTextContents())
        .slice(0, 5)
        .some((x) => x.includes("虚拟钢琴")),
    );
    await search.fill("三角钢琴");
    await search.press("Alt+Enter");
    await p.waitForSelector(
      '#siteSearch [data-preview="2-0"][aria-pressed=true]',
    );
    await search.press("Alt+Enter");
    await p.waitForSelector(
      '#siteSearch [data-preview="2-0"][aria-pressed=false]',
    );
    await search.fill("钢琴");
    await p.click('#siteSearch [data-preview="2-0"]');
    await p.waitForSelector(
      '#siteSearch [data-preview="2-0"][aria-pressed=true]',
    );
    await p.click('[data-scope="曲风"]');
    assert.ok(await p.evaluate(() => window.testAudio.player.paused));
    await search.press("ArrowUp");
    const last = await results.last().getAttribute("href");
    const top = await p.locator(".searchBody").evaluate((el) => el.scrollTop);
    assert.ok(top > 0);
    await search.press("Enter");
    await p.waitForSelector(".record");
    assert.equal(new URL(p.url()).pathname, last);
    await p.goBack();
    await search.waitFor();
    assert.equal(await search.inputValue(), "钢琴");
    assert.equal(
      await p.getAttribute('[data-scope="曲风"]', "aria-pressed"),
      "true",
    );
    assert.equal(
      await p.locator(".searchBody").evaluate((el) => el.scrollTop),
      top,
    );
    await search.press("Escape");
    await p.waitForSelector("#siteSearch", { state: "hidden" });
    await p.keyboard.press("Control+k");
    await search.fill("爵士 钢琴");
    const before = await results.count();
    await search.evaluate((el) => {
      el.value = "gang";
      el.dispatchEvent(new InputEvent("input", { isComposing: true }));
      el.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "Enter",
          bubbles: true,
          isComposing: true,
        }),
      );
    });
    assert.equal(await results.count(), before);
    await search.evaluate((el) => {
      el.value = "钢琴";
      el.dispatchEvent(new CompositionEvent("compositionend"));
    });
    assert.ok(
      await p.locator('#searchResults a[href="/tools/virtual-piano"]').count(),
    );
    await p.mouse.click(40, 90);
    await p.waitForSelector("#siteSearch", { state: "hidden" });
  });
  await check("首页、目录、搜索与收藏", async () => {
    await go("");
    await shot("home");
    await p.click("#browse");
    assert.equal(await p.locator("#directory a").count(), groups.length + 11);
    await p.keyboard.press("Escape");
    await p.click("#openSearch");
    await p.locator("header input[type=search]").fill("钢琴");
    await p.locator('#searchResults a[href="/tools/virtual-piano"]').click();
    await p.click("#keep");
    await p.click("#done");
    await p.reload();
    await p.waitForSelector("#done");
    assert.equal(await p.locator("#keep").getAttribute("aria-pressed"), "true");
    await go("library");
    await p.waitForSelector('#shelf a[href="/tools/virtual-piano"]');
    await p.click(".storageTools summary");
    const exported = JSON.parse(await download("export", "{"));
    exported.saved.push("8-1", "8-1", "invalid");
    await id("import").setInputFiles({
      name: "progress.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(exported)),
    });
    await p.waitForSelector('#shelf a[href="/melody-and-harmony/chords"]');
    assert.equal(await p.locator("#shelf .cards a").count(), 2);
  });
  await check("声音图鉴、波形定位、独立收藏与历史恢复", async () => {
    await go("sounds");
    const progress = await p.textContent("#progress");
    assert.equal(await p.locator("[data-sound]").count(), 48);
    assert.equal(
      await p.innerText(".soundSummary [role=status]"),
      sounds.length + " 条声音",
    );
    if (await p.locator("[data-filters]").isVisible())
      await p.click("[data-filters]");
    for (const category of await p.locator(".soundCategories button").all()) {
      await category.click();
      const key = await category.getAttribute("data-category");
      assert.equal(
        await p.locator("[data-sound]").count(),
        sounds.filter((x) => x.category === key).length,
      );
    }
    await p.click('[data-category="weather"]');
    await p.fill(".soundFilters input", "平静 rain");
    assert.ok((await p.locator("[data-sound]").count()) > 1);
    assert.equal(
      await p.locator("[data-sound]").first().getAttribute("data-sound"),
      "sound:gentle-rain",
    );
    await p.click("[data-save]");
    await p.click("[data-loop]");
    await p.click("[data-seek]");
    await p.waitForFunction(
      () =>
        window.testAudio.player?.loop &&
        window.testAudio.player.currentTime > 5 &&
        window.testAudio.player.readyState >= 3 &&
        !window.testAudio.player.seeking &&
        localStorage.getItem("soundHistory")?.includes("sound:gentle-rain"),
    );
    await p.click(".soundName");
    await p.waitForSelector(".soundDetail");
    assert.equal(await p.textContent("#progress"), progress);
    assert.ok(await p.evaluate(() => window.testAudio.player.paused));
    await p.goBack();
    await p.waitForSelector(".soundLibrary");
    assert.equal(await p.inputValue(".soundFilters input"), "平静 rain");
    await p.click('[data-tab="recent"]');
    await p.waitForSelector('[data-sound="sound:gentle-rain"]');
    await p.click('[data-tab="saved"]');
    await p.reload();
    await p.waitForSelector('[data-save][aria-pressed="true"]');
    await p.click("[data-save]");
    assert.equal(await p.locator("[data-sound]").count(), 0);
    await p.click("[data-all]");
    await p.click("[data-random]");
    await p.waitForSelector(".soundRow [data-preview][aria-pressed=true]");
    await p.keyboard.press("Escape");
    await p.click("#openSearch");
    await p.fill("#siteSearch input", "窗外小雨");
    await p.keyboard.press("Alt+Enter");
    await p.waitForSelector("#searchResults [data-preview][aria-pressed=true]");
    await p.keyboard.press("Escape");
  });
  await check("跨库对比、音量、短音重播、分享与返回筛选", async () => {
    await go("sounds");
    await p.fill(".soundFilters input", "窗外小雨");
    await p.click(".soundName");
    await p.waitForSelector(".soundSuggestions");
    assert.equal(
      await p.locator(".soundSuggestions [data-preview]").count(),
      5,
    );
    await p.locator(".soundSuggestions .studyLink").first().click();
    await p.waitForSelector(".abDecks");
    assert.equal(new URL(p.url()).searchParams.get("b"), "2-50");
    await sound(() => p.keyboard.press("a"));
    await p.keyboard.press("b");
    await p.keyboard.press("a");
    assert.equal(await p.locator("[data-play][aria-pressed=true]").count(), 1);
    await click("match");
    const levels = () =>
      p
        .locator("[data-level]")
        .evaluateAll((nodes) => nodes.map((x) => x.valueAsNumber));
    assert.ok((await levels()).some((v) => v < 100));
    await click("reset");
    assert.deepEqual(await levels(), [100, 100]);
    await p.keyboard.press("Escape");
    assert.equal(await p.locator("[data-play][aria-pressed=true]").count(), 0);
    await p.click("[data-pick=A]");
    await id("query").fill("按键确认音");
    await p.keyboard.press("Enter");
    await p.reload();
    await p.waitForSelector(".abDecks");
    assert.equal(new URL(p.url()).searchParams.get("a"), "sound:button-beep");
    await sound(() => click("sequence"));
    await p.waitForSelector("[data-play=B][aria-pressed=true]");
    await p.waitForSelector("[data-play=B][aria-pressed=false]");
    await sound(() => p.click("[data-play=A]"));
    await p.goBack();
    await p.waitForSelector(".soundDetail");
    await p.goBack();
    await p.waitForSelector(".soundLibrary");
    assert.equal(await p.inputValue(".soundFilters input"), "窗外小雨");
  });
  await check("灵感案例、场景播放、独听与恢复混音", async () => {
    await go("sounds");
    const progress = await p.textContent("#progress");
    await p.click('.soundHeading a[href="/sounds/collections"]');
    await p.waitForSelector(".sceneDesk");
    assert.equal(await p.locator(".sceneList a").count(), collections.length);
    await sound(() => click("playScene"));
    await p.click('[data-layer="1"] [data-mute]');
    await p.click('[data-layer="2"] [data-solo]');
    await p.waitForSelector('[data-layer="2"].sounding');
    assert.equal(await p.locator(".sceneLayer.sounding").count(), 1);
    assert.ok(Number(await id("scenePosition").inputValue()) >= 5);
    await click("playScene");
    const position = await id("scenePosition").inputValue();
    await p.waitForTimeout(80);
    assert.equal(await id("scenePosition").inputValue(), position);
    const volume = p.locator('[data-layer="2"] [data-param=volume]');
    const pan = p.locator('[data-layer="2"] [data-param=pan]');
    await volume.fill("73");
    await pan.fill("-50");
    await click("resetMix");
    assert.equal(await volume.inputValue(), "30");
    assert.equal(await pan.inputValue(), "41");
    assert.equal(await p.locator(".sceneLayer [aria-pressed=true]").count(), 0);
    await sound(() => click("playScene"));
    await range("scenePosition", 16);
    await p.waitForSelector('[data-layer="1"].sounding');
    await p.keyboard.press("Escape");
    assert.equal(await id("scenePosition").inputValue(), "0");
    await p.click("#openSearch");
    await p.fill("#siteSearch input", "电影预告片");
    await p.click('#searchResults a[href="/sounds/collections/movie-trailer"]');
    await p.waitForSelector('.sceneTitle h1:text("电影预告片")');
    await p.reload();
    await p.waitForSelector(".sceneDesk");
    assert.equal(await p.textContent("#progress"), progress);
    await p.locator(".sceneSource a").first().click();
    await p.waitForSelector(".soundDetail");
    assert.ok(
      await p
        .locator(
          '.soundDescriptors a[href="/sounds/collections/movie-trailer"]',
        )
        .count(),
    );
  });
  await check("卡片速听、筛选、音量与退出清理", async () => {
    await go("g2");
    await p.click('[data-preview="2-0"]');
    await p.waitForFunction(() => window.testAudio.player.currentTime > 0);
    await p.click("#mute");
    assert.equal(await p.evaluate(() => window.testAudio.player.muted), true);
    await p.click("#mute");
    assert.equal(await p.evaluate(() => window.testAudio.player.muted), false);
    await select("family", "弓弦");
    assert.equal(await p.locator(".collection a").count(), 5);
    assert.equal(await p.evaluate(() => window.testAudio.player.paused), true);
    await p.click('.collection [href="/instruments/cello"]');
    await go("2-7");
    await p.click('.more a[href="/tools/compare-instruments"]');
    await go("6-6");
    assert.equal(await p.locator("#ins0").inputValue(), "7");
    await sound(() => click("tune0"));
    await go("g2");
    assert.equal(await id("family").inputValue(), "弓弦");
    await select("family", "");
    for (const n of [17, 67, 71]) {
      await go("2-" + n);
      await p.click(".angles button[aria-pressed=false]");
      await p.locator(".photo img").evaluate((img) => img.decode());
      await p.click(".angles button:first-child");
      await p.locator(".photo img").evaluate((img) => img.decode());
      assert.ok(
        await p
          .locator(".photo img")
          .evaluate(
            (img) => Math.max(img.naturalWidth, img.naturalHeight) >= 1280,
          ),
      );
    }
    await sound(() => click("scale0"));
    await go("2-24");
    await sound(() => click("tune0"));
    assert.ok(await id("scale0").isHidden());
    await go("g5");
    await p.click('[data-preview="5-4"]');
    await p.click('[data-preview="5-5"]');
    await p.waitForFunction(() => window.testAudio.player.currentTime > 0);
    assert.equal(await p.locator(".cardListen[aria-pressed=true]").count(), 1);
    await p.keyboard.press("Escape");
    assert.equal(await p.evaluate(() => window.testAudio.player.paused), true);
    await go("5-4");
    await p.click('.more a[href="/genre-lab/compare"]');
    await go("7-1");
    assert.equal(await id("genre0").inputValue(), "4");
    await go("g2");
    await p
      .locator('.collection [href="/instruments/erhu"]')
      .scrollIntoViewIfNeeded();
    const top = await p.evaluate(() => scrollY);
    assert.ok(top > 800);
    await p.click('.collection [href="/instruments/erhu"]');
    await p.waitForSelector(".photo");
    await p.goBack();
    await p.waitForSelector(".collection");
    await p.waitForFunction((y) => Math.abs(scrollY - y) < 20, top);
  });
  await check("首页分轨、钢琴、节拍器、鼓机和乐理图", async () => {
    await go("");
    await sound(() => click("listen"));
    await p.locator(".mix button").first().click();
    await p.keyboard.press("Escape");
    assert.equal(await id("listen").getAttribute("aria-pressed"), "false");
    await go("6-0");
    await sound(() => p.keyboard.press("a"));
    assert.match(await id("read").textContent(), /C4/);
    await select("octave", 0);
    await select("voice", 2);
    await p.locator(".key.acc").first().click();
    assert.match(await id("read").textContent(), /C♯3/);
    await go("6-1");
    await select("meter", 3);
    assert.equal(await p.locator("#dots b").count(), 6);
    await sound(() => click("listen"));
    await p.waitForSelector("#dots .now");
    await go("6-2");
    await select("preset", 5);
    await click("clear");
    await p.locator(".track [data-column='0']").first().click();
    await range("speed", 134);
    await p.reload();
    await id("speed").waitFor();
    assert.equal(await id("speed").inputValue(), "134");
    assert.equal(await p.locator(".track [aria-pressed=true]").count(), 1);
    await sound(() => click("listen"));
    await go("3-1");
    await sound(() => p.click(".theoryChart button"));
    await p.waitForSelector(".theoryChart .current");
    await go("3-19");
    assert.equal(await p.locator(".key").count(), 88);
    assert.equal(await p.locator(".key.acc").count(), 36);
    await click("low");
    assert.match(await id("current").textContent(), /A0/);
    await click("high");
    assert.match(await id("current").textContent(), /C8/);
    await click("center");
    await p.locator(".key[data-key='60']").press("ArrowRight");
    assert.match(await id("current").textContent(), /C♯4/);
  });
  await check("七步编曲、发声结构和声音传播", async () => {
    await go("0-10");
    await sound(() => click("listen"));
    for (let i = 1; i < 7; i++) await click("step" + i);
    await p.waitForFunction(() =>
      document.querySelector('[data-id="where"]').textContent.includes("/ 12"),
    );
    await click("toggle3");
    await click("listen");
    await go("1-13");
    await range("distance", 100);
    assert.match(await id("flight").textContent(), /583/);
    await sound(() => click("echo"));
    await sound(() => click("listen"));
    await range("frequency", 660);
    await click("listen");
    await go("1-14");
    await range("key", 60);
    assert.match(await id("pitch").textContent(), /261.63/);
    await sound(() => p.locator("[data-band]").first().click());
    await go("4-13");
    await p.locator('[data-drum="4"]').click();
    await select("groove", 3);
    await click("use1");
    await sound(() => click("listen"));
    await go("13-6");
    for (let i = 0; i < 6; i++) {
      await click("item" + i);
      await click("next");
      await p.locator(".sketch [data-part='2']").click();
      assert.ok(await id("explain").textContent());
    }
    await sound(() => click("listen"));
    await go("11-5");
    await id("title").fill("编曲小练习");
    await id("plan").fill("在第二小节留下空拍");
    await id("ready").check();
    await p.reload();
    await id("title").waitFor();
    await click("step0");
    assert.match(await id("plan").inputValue(), /空拍/);
    await download("download");
  });
  await check("十种曲风与声部同步切换", async () => {
    await go("7-0");
    await shot("arrange");
    await sound(() => click("listen"));
    await id("lock").check();
    await range("seek", 35);
    for (let i = 0; i < 10; i++) {
      await click("pick" + i);
      await p.waitForFunction(
        () => !document.querySelector('[aria-busy="true"]'),
      );
      assert.equal(await id("tempo").inputValue(), "104");
      assert.equal(await id("listen").getAttribute("aria-pressed"), "true");
    }
    await select("only", 2);
    await click("pick6");
    await p.waitForFunction(
      () => !document.querySelector('[aria-busy="true"]'),
    );
    assert.ok((await id("source1").textContent()).includes("Funk"));
    await click("solo2");
    await click("mute2");
    await click("resetMix");
    await click("listen");
    await download("midi", "MThd");
    await download("wav", "RIFF");
  });
  await check("分轨导出、混音记忆和静音检查", async () => {
    await go("7-2");
    await click("layer0");
    assert.equal(await p.locator(".stem.quiet").count(), 4);
    await sound(() => click("listen"));
    await click("layer3");
    assert.equal(await p.locator(".stem.quiet").count(), 1);
    await click("listen");
    await select("trackSelect", 4);
    await download("singleTrack", "RIFF");
    const credits = await download("attribution");
    assert.ok(
      credits.toString().includes("Lars Muldjord") &&
        credits.toString().includes("creativecommons.org/licenses/by/4.0/"),
    );
    await go("11-0");
    await range("pan0", 100);
    await click("remember");
    await range("pan0", -100);
    await click("recall");
    assert.equal(await id("pan0").inputValue(), "100");
    await click("recall");
    assert.equal(await id("pan0").inputValue(), "-100");
    await click("solo0");
    await range("room", 0);
    const audio = await download("wav", "RIFF");
    let left = 0,
      right = 0;
    for (let k = 44; k < audio.length; k += 4) {
      left += Math.abs(audio.readInt16LE(k));
      right += Math.abs(audio.readInt16LE(k + 2));
    }
    assert.ok(left > 50 * right);
    await click("mute0");
    await click("wav");
    await p.waitForSelector(".notice:not([hidden])");
    assert.match(await p.locator(".notice").textContent(), /静音/);
    await click("resetMix");
    await click("listen");
    await click("listen");
  });
  await check("切换曲风与多条件筛选", async () => {
    await go("g5");
    await p.selectOption('[name="family"]', { label: "电子" });
    assert.equal(await p.locator("#results a").count(), 17);
    await p.click("form button[type=reset]");
    assert.equal(await p.locator("#results a").count(), inGroup(5).length);
    await go(inGroup(5).at(-1).id);
    await playNative(".record audio");
    await p.keyboard.press("ArrowRight");
    await p.waitForFunction(
      () =>
        location.pathname === "/genres/pop" &&
        !document.querySelector(".record audio").paused,
    );
    await p.click("#play");
    assert.ok(await p.locator("audio").evaluate((a) => a.paused));
    await go("7-1");
    await select("genre0", 20);
    await sound(() => click("listen0"));
    await range("seek", 30);
    await click("swap");
    await p.waitForFunction(
      () => document.querySelector('[data-id="now"]').textContent === "B",
    );
    assert.ok(+(await id("seek").inputValue()) >= 29);
    await click("listen1");
  });
  await check("图谱与地图", async () => {
    await go("7-3");
    assert.equal(await p.locator("[data-point]").count(), inGroup(5).length);
    await click("zoomIn");
    await click("home");
    await select("family", "爵士");
    assert.equal(await p.locator("[data-point]").count(), 8);
    await click("clear");
    await select("focus", 9);
    await sound(() => click("listen"));
    await go("13-3");
    await click("place");
    await p.locator(".world button").first().click();
    await go("9-0");
    await click("m8");
    await sound(() => click("listen"));
    await go("9-2");
    await select("scene", 10);
    await sound(() => click("listen"));
    await go("13-0");
    await p.locator("[data-hop]").first().click();
    await click("last");
    await click("mode2");
    await select("status", 0);
  });
  await check("听觉训练、记录与复习", async () => {
    for (const h of ["7-4", "12-0", "12-1", "12-2", "12-3", "12-5"]) {
      await go(h);
      await select("level", 2);
      await sound(() => click("listen"));
      await p.locator("button[data-choice]").first().click();
      assert.ok(await id("feedback").textContent());
      await click("next");
    }
    await go("7-4");
    await click("again");
    for (let i = 0; i < 5; i++) {
      await click("listen");
      await p.locator("[data-choice]").first().click();
      await click("next");
    }
    assert.ok((await id("count").textContent()).includes("结束"));
    await p.reload();
    await id("summary").waitFor();
    if (await id("review").isEnabled()) {
      await click("review");
      await click("listen");
      await p.locator("[data-choice]").last().click();
    }
  });
  await check("节奏模仿与手指鼓", async () => {
    await go("12-4");
    await range("tempo", 150);
    await click("listen");
    await id("tap").click();
    for (let i = 0; i < 3; i++) await click("tap");
    assert.match(await id("report").textContent(), /分/);
    await go("6-13");
    await click("record");
    await sound(() => click("pad1"));
    await p.keyboard.press("d");
    await click("record");
    await sound(() => click("listen"));
    for (const id of ["4-10", "4-11", "4-12", "3-16"]) {
      await go(id);
      await sound(() => click("listen"));
      await click("listen");
    }
  });
  await check("合成、频谱与效果器", async () => {
    await go("11-2");
    const plot = await id("envelope").boundingBox();
    const x =
      plot.x +
      38 +
      ((plot.width - 98 - Math.max(34, plot.width * 0.18)) / 3) *
        Math.sqrt(10 / 1495);
    await p.mouse.move(x, plot.y + 34);
    await p.mouse.down();
    await p.mouse.move(x + 65, plot.y + 34, { steps: 6 });
    await p.mouse.up();
    assert.ok(+(await id("attack").inputValue()) > 15, "包络点没有改变起音");
    await select("preset", 2);
    await sound(() => click("listen"));
    await range("cut", 1800);
    await click("listen");
    await go("1-10");
    await sound(() => click("listen"));
    for (let i = 0; i < 4; i++) await click("v" + i);
    await shot("spectrum");
    for (const h of ["1-11", "1-12"]) {
      await go(h);
      await sound(() => click("listen"));
      await click("listen");
    }
    await go("11-3");
    await sound(() => click("listen"));
    for (let i = 0; i < 9; i++) {
      await select("effect", i);
      await range("v0", 1);
      await id("bypass").check();
      await id("bypass").uncheck();
      await verify("效果器 " + i);
    }
  });
  await check("模拟麦克风与离开时释放", async () => {
    await go("6-8");
    assert.equal(
      await p.evaluate(
        () => navigator.mediaDevices.getUserMedia === window.fakeMicrophone,
      ),
      true,
      "未成功注入麦克风模拟，禁止使用真实设备",
    );
    await click("listen");
    await p
      .waitForFunction(
        () => document.querySelector('[data-id="name"]')?.textContent === "A4",
      )
      .catch(async (e) => {
        console.log(
          await p.evaluate(() => [
            window.testAudio,
            document.querySelector(".notice")?.textContent,
            document.querySelector("[data-id=name]").textContent,
          ]),
        );
        throw e;
      });
    await go("1-0");
    assert.ok(await p.evaluate(() => window.testAudio.stops > 0));
    await go("6-8");
    await p.evaluate(() => (window.testAudio.denied = true));
    await click("listen");
    await p.waitForSelector(".notice:not([hidden])");
    assert.match(await p.locator(".notice").textContent(), /麦克风/);
    await p.evaluate(() => (window.testAudio.denied = false));
    await click("listen");
    await p.waitForFunction(
      () => document.querySelector('[data-id="name"]')?.textContent === "A4",
    );
    await p.click("#openSearch");
    await p.fill("header [type=search]", "鼓");
    assert.ok(await p.evaluate(() => window.testAudio.stops >= 2));
    await p.keyboard.press("Escape");
    await go("6-1");
  });
  await check("乐理、和声与乐器", async () => {
    await go("3-15");
    await p.locator('[data-key="69"]').click();
    assert.match(await id("info").textContent(), /440/);
    await go("3-17");
    await p.locator('[data-key="65"]').click();
    await go("8-0");
    await click("up");
    await sound(() => click("listen"));
    assert.equal(await id("listen").getAttribute("aria-pressed"), "true");
    for (const routeId of ["3-18", "8-1", "8-2"]) {
      await go(routeId);
      await select("root", 11);
      await sound(() => click("spread"));
    }
    await go("8-3");
    await click("next");
    await sound(() => click("cadence"));
    await go("6-11");
    await click("example");
    assert.match(await id("answer").textContent(), /Cmaj7/);
    await go("6-10");
    await p.locator("[data-fret]").first().click();
    await go("6-12");
    await range("steps", 3);
    assert.match(await id("result").textContent(), /D♯/);
    await go("13-4");
    await shot("orchestra");
    for (let i = 0; i < 4; i++) {
      await select("family", i);
      await sound(() => click("ensemble"));
    }
    await go("13-5");
    await select("first", 2);
    await sound(() => click("low"));
  });
  await check("乐谱编辑与工程往返", async () => {
    await go("11-1");
    await shot("editor");
    await click("empty");
    await p.click('[data-r="2"][data-col="1"]');
    await click("copyBar");
    await click("undo");
    await click("redo");
    await click("save");
    const json = await download("project", "{");
    await click("demo");
    await id("import").setInputFiles({
      name: "test.json",
      mimeType: "application/json",
      buffer: json,
    });
    await p.waitForSelector('[data-r="2"][data-col="1"][aria-pressed="true"]');
    assert.equal(await id("enabled1").getAttribute("aria-pressed"), "false");
    await p.click("#openSearch");
    await p.fill("header input[type=search]", "钢琴");
    await p.keyboard.press("Escape");
    await id("import").setInputFiles({
      name: "invalid.json",
      mimeType: "application/json",
      buffer: Buffer.from('{"version":1}'),
    });
    await p.waitForSelector(".notice:not([hidden])");
    assert.match(await p.locator(".notice").textContent(), /当前草稿已保留/);
    assert.deepEqual(
      JSON.parse(await download("project", "{")),
      JSON.parse(json),
    );
    await click("demo");
    await range("tempo", 110);
    await p.reload();
    await id("tempo").waitFor();
    assert.equal(await id("tempo").inputValue(), "110");
    await download("wav", "RIFF");
    await download("midi", "MThd");
    await go("11-0");
    await range("pan1", 55);
    await click("solo1");
    await sound(() => click("listen"));
    await download("wav", "RIFF");
    await go("15-1");
    await select("style1", 2);
    assert.ok((await id("brief").textContent()).includes("摇滚"));
    await go("9-1");
    await click("b");
    await sound(() => click("listen"));
    await select("variable", 6);
    await click("b");
    await go("8-4");
    await click("set3");
    await sound(() => click("listen"));
  });
  await check("本地导入、裁切和分析", async () => {
    await go("11-4");
    await click("sample");
    await range("from", 10);
    await range("to", 40);
    await id("backward").check();
    await sound(() => click("listen"));
    await download("download", "RIFF");
    await go("15-3");
    await id("file").setInputFiles("public/genres/2.mp3");
    await id("features").waitFor({ state: "visible" });
    await id("comment").fill("<img src=x> 鼓点");
    await click("add");
    assert.equal(await p.locator(".memo img").count(), 0);
    assert.equal(await p.locator(".matchesList img").count(), 3);
    assert.match(
      await p.locator(".matchesList strong").first().textContent(),
      /放克/,
    );
    await sound(() => click("ref2"));
    await click("original");
    assert.equal(await id("listen").getAttribute("aria-pressed"), "true");
    await click("listen");
    await download("download");
    await sound(() => click("listen"));
    await p.click("[data-jump]");
    await p.click("[data-remove]");
  });
  await check("段落与作品导听", async () => {
    for (const h of ["10-0", "10-1", "10-2"]) {
      await go(h);
      await sound(() => click("listen"));
      await p.locator(".partsLine button").nth(1).click();
      if (h === "10-1") for (let i = 1; i < 9; i++) await select("preset", i);
      if (h === "10-2") {
        await click("add");
        await click("prev");
        await click("undo");
        await click("remove");
      }
    }
    await go("14-12");
    await p.locator("[data-artist]").first().click();
    await sound(() => click("listen"));
    for (const work of inGroup(14).filter((x) => x.type === "classic")) {
      await go(work.id);
      await click("part2");
      await click("answer1");
      await sound(() => click("listen"));
    }
    await go("14-9");
    await click("track0");
    assert.equal(+(await id("seek").inputValue()), 50);
    await sound(() => click("listen"));
    await range("seek", 78);
    await click("listen");
    assert.ok(+(await id("seek").inputValue()) >= 77);
    await go("14-12");
    assert.match(await p.locator(".biography h3").textContent(), /柴可夫斯基/);
  });
  await check("通识计划和创作助手", async () => {
    await go("13-1");
    await click("finish");
    await p.reload();
    await id("summary").waitFor();
    assert.match(await id("summary").textContent(), /1 \/ 30/);
    await go("13-2");
    await id("query").fill("Adagio");
    assert.ok((await p.locator(".dictionary").textContent()).includes("慢板"));
    await id("query").press("/");
    assert.equal(await id("query").inputValue(), "Adagio/");
    await id("query").press("Escape");
    assert.equal(await id("query").inputValue(), "");
    await id("query").fill("jazz 冷");
    assert.ok((await p.locator(".dictionary mark").count()) >= 2);
    await go("15-0");
    await select("genre", 5);
    assert.ok((await id("en").inputValue()).includes("House"));
    await download("file");
    await go("15-4");
    await id("search").fill("warm piano");
    await p.locator("[data-word]").first().click();
    assert.ok(await id("phrase").inputValue());
    await id("search").fill("没有此词组");
    await click("resetQuery");
    assert.ok(await p.locator('[data-word][aria-pressed="true"]').count());
    await go("15-2");
    await id("description").fill("键盘的短句");
    await click("reveal");
    await download("download");
  });
  await check("实验内容带入工作台，保留与撤销", async () => {
    await go("6-2");
    await select("preset", 5);
    await click("sendGrid");
    await id("apply").waitFor();
    const previous = await id("tempo").inputValue();
    await click("apply");
    assert.equal(await id("tempo").inputValue(), "124");
    await click("undo");
    assert.equal(await id("tempo").inputValue(), previous);
    await go("8-4");
    await click("set3");
    await click("send");
    await click("apply");
    assert.equal(await id("chord0").inputValue(), "Am");
    await go("8-0");
    await select("voice", 9);
    await click("send");
    await click("apply");
    assert.equal(await id("voice").inputValue(), "9");
    assert.equal(await id("chord0").inputValue(), "Am");
    await go("6-2");
    await click("sendGrid");
    await click("cancel");
    assert.equal(await id("voice").inputValue(), "9");
  });
  await check("带入双语描述与保留手改文案", async () => {
    await go("15-0");
    await id("en").fill("A quiet test");
    await p.reload();
    await id("en").waitFor();
    assert.equal(await id("en").inputValue(), "A quiet test");
    await go("15-1");
    await click("send");
    await click("cancel");
    assert.equal(await id("en").inputValue(), "A quiet test");
    await go("15-1");
    await range("tempo", 87);
    await click("send");
    await click("apply");
    assert.match(await id("en").inputValue(), /87 BPM/);
    assert.match(await id("zh").inputValue(), /分轨风格/);
    await click("unlink");
    await go("9-2");
    await select("scene", 10);
    await click("send");
    await click("apply");
    assert.equal(await id("scene").inputValue(), "10");
    await go("15-4");
    await p.locator("[data-word]").last().click();
    const words = await id("phrase").inputValue();
    await click("send");
    await click("apply");
    assert.ok((await id("en").inputValue()).includes(words));
    await go("15-3");
    await click("sample");
    await click("take2");
    await click("apply");
    assert.equal(await id("genre").inputValue(), "2");
  });
  await checkTouch();
  if (out) {
    await size(390);
    for (const [routeId, key] of [
      ["", "home"],
      ["7-0", "arrange"],
      ["11-1", "editor"],
      ["13-1", "course"],
      ["15-0", "prompt"],
    ]) {
      await go(routeId);
      await shot(key + "-mobile");
    }
  }
}
try {
  console.log("浏览器已启动", engine.name());
  const scope=["--site","--studies","--lessons","--journey","--startup","--inspiration","--dissection","--elements","--practice","--recorder","--song","--space"].find(x=>argv.includes(x));
  const api={p,id,click,select,range,check,sound,verify,size,go,url,download};
  if(!scope||scope==="--startup")await checkStartup(api);
  if(!scope||scope==="--journey") {
    await checkJourney(api);
    await checkContinuity(api);
  }
  if(!scope||scope==="--lessons")await checkLessons(api);
  if(!scope||scope==="--site")await checkSite();
  if(!scope||scope==="--dissection")await checkDissection(api);
  if(!scope||scope==="--practice")await checkPractice(api);
  if(!scope||scope==="--recorder")await checkRecorder(api);
  if(!scope||scope==="--song")await checkArrangement(api);
  if(!scope||scope==="--elements")await checkElements({...api,all:argv.includes("--all-elements")});
  if(!scope||scope==="--inspiration")await checkInspiration(api);
  if(!scope||scope==="--space")await checkSpace(api);
  if(!scope||scope==="--studies")await checkStudies(api);
} finally {
  await browser.close();
  await server?.close();
}
if (failures.length) {
  console.error([...new Set(failures)].slice(0, 20));
  process.exitCode = 1;
} else console.log("全部浏览器检查通过");
