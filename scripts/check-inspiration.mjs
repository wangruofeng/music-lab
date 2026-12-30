import { topics } from "../src/sounds/topics.js";
import assert from "node:assert/strict";
import { soundById } from "../src/sounds/catalog.js";
import { collections } from "../src/sounds/collections.js";
import { pathFor } from "../src/routes.js";
import { defaults, applyIdea } from "../src/studio/project.js";
import { makeClip, soundIdea } from "../src/sounds/clips.js";
import { processing } from "../src/studio/effects.js";
import waves from "../src/sounds/waves.json" with { type: "json" };

const rain = soundById.get("sound:windshield-rain"),
  original = soundById.get("sound:hard-toggle");
function parseWave(bytes) {
  const channels = bytes.readUInt16LE(22),
    rate = bytes.readUInt32LE(24),
    size = bytes.readUInt32LE(40);
  assert.ok(size > 0 && size + 44 <= bytes.length);
  const power = Array(channels).fill(0);
  for (let j = 0; j < size / 2; j++)
    power[j % channels] += bytes.readInt16LE(44 + 2 * j) ** 2;
  return {
    seconds: size / (2 * channels * rate),
    channels,
    power,
    credits: bytes.subarray(44 + size).toString("utf8"),
  };
}
export async function checkInspiration({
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
}) {
  const open = async (route, selector) => {
    await p.goto(new URL(pathFor(route), url).href);
    await p.waitForSelector(selector);
  };
  const detail = async (slug) => open("sound:" + slug, ".soundSource");
  const ready = () =>
    p.waitForFunction(() => !document.querySelector('[aria-busy="true"]'));
  const project = async () =>
    JSON.parse((await download("project")).toString("utf8"));
  const text = async (key) => (await download(key)).toString("utf8");
  const wave = async (key) => parseWave(await download(key, "RIFF"));
  const upload = async (data) => {
    await id("import").setInputFiles({
      name: "draft.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  };
  const draft = () => p.evaluate(() => localStorage.getItem("studioDraft"));
  const setDraft = (data) =>
    p.evaluate(
      (data) => localStorage.setItem("studioDraft", JSON.stringify(data)),
      data,
    );
  const edited = makeClip(rain, {
    from: 15,
    to: 39,
    tune: 2,
    rate: 125,
    reverse: true,
    loop: true,
    pan: -47,
    volume: 72,
    at: 6,
    effect: { index: 2, values: [230, 38, 33] },
  });
  await check(
    "扩库筛选、制作方式、来源与可用范围，未点击不加载音频",
    async () => {
      const requested = [];
      const watch = (r) => {
        if (/\/sounds\/.*\.mp3/.test(r.url())) requested.push(r.url());
      };
      p.on("request", watch);
      try {
        await open("sounds", ".soundLibrary");
        const access = p.locator('select[name="access"]');
        const count = async (n) => {
          assert.equal(
            await p.locator("[data-sound]").count(),
            Math.min(n, 48),
          );
          assert.equal(
            await p.innerText(".soundSummary [role=status]"),
            n + " 条声音",
          );
        };
        await count(504);
        for (const [key, n] of [
          ["original", 32],
          ["reference", 120],
          ["create", 384],
          ["by", 4],
        ]) {
          await access.selectOption(key);
          await count(n);
        }
        await p.reload();
        await p.waitForSelector(".soundLibrary");
        await count(4);
        await p.locator(".soundMore summary").click();
        await p.selectOption('select[name="space"]', rain.space);
        await p.selectOption('select[name="texture"]', rain.texture);
        await p.selectOption('select[name="kind"]', rain.kind);
        await p.fill(".soundFilters input", "挡风玻璃");
        await count(1);
        await p.click(".soundName");
        await p.waitForSelector(".soundSource");
        await p.click(".soundSource summary");
        assert.match(await p.innerText(".soundSource"), /geodylabs/);
        assert.equal(
          await p.locator(".soundSource a").first().getAttribute("href"),
          "https://freesound.org/s/122795/",
        );
        assert.equal(await id("original").count(), 0);
        await p.click(".soundPair");
        await id("question").waitFor();
        assert.equal(
          new URL(p.url()).searchParams.get("b"),
          "sound:" + rain.contrast,
        );
        assert.match(await id("question").textContent(), /挡风玻璃/);
        await p.goBack();
        await p.waitForSelector(".soundSource");
        await p.goBack();
        await p.waitForSelector(".soundLibrary");
        await count(1);
        assert.equal(
          await p.inputValue('select[name="texture"]'),
          rain.texture,
        );
        await detail("gentle-rain");
        assert.equal(
          await p
            .locator(
              ".soundCreate [download],.soundCreate button:not([data-id=takePrompt])",
            )
            .count(),
          0,
        );
        assert.equal(requested.length, 0);
      } finally {
        p.off("request", watch);
      }
      await p.click(".soundUsage a");
      await id("takeSample").waitFor();
      await detail(original.slug);
      const file = await wave("original");
      assert.ok(Math.abs(file.seconds - waves[original.slug].duration) < 0.02);
      assert.match(await text("credit"), /Music Lab · 程序合成/);
      const pending = p.waitForEvent("download");
      await p.click(".soundDownloads a[download]");
      const d = await pending;
      assert.equal(d.suggestedFilename(), original.slug + ".mp3");
      assert.equal(await d.failure(), null);
    },
  );
  await check(
    "单侧失败、场景缺层和网络恢复可重试，过期缓存不会冒充当前版本",
    async () => {
      const failOnce = (r) => r.abort();
      await p.route("**/sounds/gentle-rain.mp3", failOnce, { times: 1 });
      await open("sound-compare", ".abDecks");
      await p.click('[data-play="A"]');
      await p.waitForSelector('[data-side="A"] .abError:not([hidden])');
      await sound(() => p.click('[data-play="B"]'));
      await sound(() => p.click('[data-play="A"]'));
      assert.ok(await p.locator('[data-side="A"] .abError').isHidden());
      await p.keyboard.press("Escape");
      await p.route("**/sounds/wet-road.mp3", failOnce, { times: 1 });
      await open("scene:parked-in-rain", ".sceneDesk");
      await sound(() => click("playScene"));
      await p.waitForSelector('[data-layer="1"] .sceneFailure:not([hidden])');
      await click("retry");
      await p.waitForSelector('[data-layer="1"] .sceneFailure[hidden]', {
        state: "attached",
      });
      await p.keyboard.press("Escape");
      await detail(rain.slug);
      await p.route(
        "**/sounds/windshield-rain.mp3?*",
        (r) =>
          r.fulfill({ contentType: "audio/mpeg", body: "stale test data" }),
        { times: 1 },
      );
      await click("takeSample");
      await click("apply");
      await p.waitForSelector(".notice:not([hidden])");
      assert.ok(await id("inside").isHidden());
      assert.ok(await id("incoming").isVisible());
      await click("apply");
      await id("sampleActions").waitFor();
    },
  );
  await check("8 个专题、网址恢复、成对试听、酒杯混响与旁通", async () => {
    await open("sounds", ".soundLibrary");
    await p.click("[data-topics]");
    for (const topic of topics) {
      await p.click('[data-topic="' + topic.slug + '"]');
      assert.equal(await p.locator("[data-sound]").count(), topic.ids.length);
      assert.equal(new URL(p.url()).searchParams.get("topic"), topic.slug);
      const href = await p
        .locator(".topicActions a")
        .first()
        .getAttribute("href");
      assert.equal(new URL(href, url).searchParams.get("b"), topic.ids[1]);
    }
    await p.click('[data-topic="effects"]');
    await p.reload();
    await p.waitForSelector("[data-demo]");
    await p.click("[data-demo]");
    await click("apply");
    await id("fxOrigin").waitFor();
    assert.equal(await id("effect").inputValue(), "1");
    assert.equal(await id("v0").inputValue(), "2.4");
    await sound(() => click("listen"));
    await click("bypass");
    assert.ok(await id("bypass").isChecked());
    await p.keyboard.press("Escape");
  });
  await check(
    "素材预览与取消、采样选区、反向变速、九种效果试听和导出",
    async () => {
      await detail(rain.slug);
      await click("takeSample");
      await id("apply").waitFor();
      assert.ok(await id("inside").isHidden());
      await sound(() => click("previewClip"));
      await click("cancel");
      assert.ok(await id("inside").isHidden());
      await detail(rain.slug);
      await click("takeSample");
      await click("apply");
      await id("sampleOrigin").waitFor();
      await range("from", 15);
      await range("to", 39);
      await range("rate", 125);
      await range("tune", 2);
      await click("backward");
      await sound(() => click("listen"));
      await p.keyboard.press("Escape");
      const sample = await wave("download");
      const duration =
        (waves[rain.slug].duration * 0.24) / (1.25 * 2 ** (2 / 12));
      assert.ok(Math.abs(sample.seconds - duration) < 0.02);
      assert.ok(sample.credits.includes(rain.version));
      const credits = await text("sampleCredits");
      assert.ok(sample.credits.includes(credits));
      assert.match(credits, /选区 15%–39%.*反向.*125%.*2 半音/);
      await click("toEffects");
      assert.match(await id("incoming").innerText(), /15%–39%/);
      await sound(() => click("previewClip"));
      await click("apply");
      await id("fxOrigin").waitFor();
      assert.equal(await id("source").inputValue(), "6");
      for (let i = 0; i < processing.length; i++) {
        await select("effect", i);
        await sound(() => click("listen"));
        await p.keyboard.press("Escape");
        const result = await wave("effectWav");
        assert.ok(result.credits.includes(processing[i][0]));
        assert.ok(result.seconds >= sample.seconds);
        if (i === 1 || i === 2) assert.ok(result.seconds > sample.seconds + 1);
        if (i === 7) assert.ok(result.power[0] > result.power[1] * 3);
      }
      await click("bypass");
      const dry = await wave("effectWav");
      assert.doesNotMatch(dry.credits, /Limiter/);
      await click("bypass");
      await select("effect", 2);
      await range("v0", 230);
      assert.match(await text("fxCredits"), /230 ms/);
      await select("source", 1);
      assert.ok(await id("fxActions").isHidden());
      await select("source", 6);
      await verify("效果器带入素材");
    },
  );
  await check(
    "应用前预览与原草稿隔离，工程音轨编辑、撤销和 JSON 往返",
    async () => {
      await setDraft({ ...defaults(), bpm: 116 });
      const before = await draft();
      await click("toStudio");
      await id("apply").waitFor();
      await ready();
      assert.equal(await draft(), before);
      await sound(() => click("previewTracks"));
      await click("apply");
      await p.waitForSelector(".clipTrack");
      await ready();
      assert.equal(await id("tempo").inputValue(), "116");
      await click("undo");
      await ready();
      assert.equal(await p.locator(".clipTrack").count(), 0);
      assert.equal(await draft(), before);
      await click("redo");
      await ready();
      await range("at0", 7);
      await range("volume0", 72);
      await range("pan0", -47);
      await click("repeat0");
      await ready();
      const data = await project(),
        c = data.clips[0];
      assert.equal(data.version, 2);
      assert.deepEqual(c, edited);
      assert.equal(await p.locator(".clipTrack").count(), 1);
      await click("save");
      await click("empty");
      await ready();
      assert.equal(await p.locator(".clipTrack").count(), 0);
      await upload(data);
      await p.waitForSelector(".clipTrack");
      await ready();
      await p.reload();
      await p.waitForSelector(".clipTrack");
      await ready();
      assert.deepEqual(await project(), data);
      await sound(() => click("listen"));
      await p.keyboard.press("Escape");
      const all = await wave("wav");
      const credit = await text("attribution");
      assert.ok(all.credits.includes(credit));
      assert.match(credit, /geodylabs/);
      assert.match(credit, /第 7 格入场.*循环.*72%.*-47/);
      const midiWith = await download("midi", "MThd");
      await p.click('[data-act="mute"]');
      await ready();
      assert.ok(!(await text("attribution")).includes(rain.version));
      assert.ok(!(await wave("wav")).credits.includes(rain.version));
      assert.deepEqual(await download("midi", "MThd"), midiWith);
      await p.click('[data-act="remove"]');
      await ready();
      await p.click("[data-load='0']");
      await ready();
      assert.deepEqual(await project(), data);
    },
  );
  await check(
    "未知素材、失效版本和受限引用提示替换，坏参数拒绝导入",
    async () => {
      // 单独准备工程。检查连续导入时直接读本机草稿，避免浏览器限流短时密集的下载。
      const source = applyIdea(defaults(), soundIdea([edited])),
        first = source.clips[0];
      await setDraft(source);
      await open("11-1", ".clipTrack");
      await ready();
      const damaged = {
        ...source,
        clips: [{ ...first, src: "https://example.invalid/import.mp3" }],
      };
      await upload(damaged);
      await p.waitForSelector(".notice:not([hidden])");
      assert.deepEqual(JSON.parse(await draft()), source);
      const ref = soundById.get("sound:gentle-rain");
      for (const [id, version, label] of [
        ["sound:not-found", rain.version, "素材已缺失"],
        [rain.id, "old", "原版本已缺失"],
        [ref.id, ref.version, "当前授权"],
      ]) {
        const data = { ...source, clips: [{ ...first, id, version }] };
        await upload(data);
        await p.waitForSelector(".clipProblem:text('" + label + "')");
        await ready();
        assert.deepEqual(JSON.parse(await draft()), data);
        await click("wav");
        await p.waitForSelector(".notice:text('先替换')");
      }
      await p.click('[data-act="replace"]');
      await id("clipSearch").fill("硬键扣合");
      await sound(() => click("trySound"));
      await click("confirmSound");
      await ready();
      assert.equal(await p.locator(".clipProblem").count(), 0);
      const newData = await project();
      assert.deepEqual(newData.clips[0], {
        ...first,
        id: original.id,
        version: original.version,
      });
      await click("addClip");
      await id("clipSearch").fill("不存在的音源");
      assert.ok(await id("confirmSound").isDisabled());
      await id("clipSearch").fill("挡风玻璃");
      await select("pickSound", rain.id);
      await click("confirmSound");
      await ready();
      assert.equal((await project()).clips.length, 2);
      await upload(defaults());
      await p.waitForSelector(".clipTrack", { state: "detached" });
      await ready();
      assert.deepEqual(await project(), defaults());
      const previous = await draft();
      await detail(original.slug);
      await click("takeProject");
      await click("cancel");
      assert.equal(await draft(), previous);
    },
  );
  await check("工作台缺一条音源时其余轨可播，重试后恢复导出", async () => {
    await setDraft(applyIdea(defaults(), soundIdea([makeClip(rain)])));
    await p.route("**/sounds/windshield-rain.mp3?*", (route) => route.abort(), {
      times: 1,
    });
    await open("11-1", ".clipRetry:not([hidden])");
    await ready();
    await sound(() => click("listen"));
    await p.keyboard.press("Escape");
    await click("wav");
    await p.waitForSelector(".notice:text('先替换')");
    assert.ok(!(await text("attribution")).includes(rain.version));
    await p.click('[data-act="retry"]');
    await ready();
    assert.ok(await p.locator(".clipRetry").isHidden());
    assert.ok((await wave("wav")).credits.includes(rain.version));
  });
  await check(
    "6 个场景实际渲染、独听和声像、署名、仅启用层带入工作台",
    async () => {
      await setDraft(defaults());
      await open("scene:rainy-cafe", ".sceneDesk");
      assert.equal(await id("sceneWav").count(), 0);
      await p.click("[data-group='创作']");
      assert.equal(await p.locator(".sceneList a:visible").count(), 6);
      for (const scene of collections.filter((c) => c.group === "创作")) {
        await open(scene.id, "[data-id=sceneWav]");
        const result = await wave("sceneWav");
        assert.equal(result.channels, 2);
        assert.equal(result.seconds, scene.duration);
        assert.ok(result.power.every((x) => x > 0));
        for (const layer of scene.layers)
          assert.ok(result.credits.includes(soundById.get(layer.id).version));
      }
      await open("scene:parked-in-rain", "[data-id=sceneWav]");
      await sound(() => p.click('[data-layer="0"] [data-solo]'));
      await p.locator('[data-layer="0"] [data-param="pan"]').fill("100");
      const mono = await wave("sceneWav");
      assert.ok(mono.power[0] < mono.power[1] * 1e-6);
      assert.ok(
        mono.credits.includes(rain.version) &&
          !mono.credits.includes("wet-road"),
      );
      assert.ok(mono.credits.includes(await text("sceneCredits")));
      await click("sceneProject");
      await click("apply");
      await ready();
      assert.equal((await project()).clips.length, 1);
      await open("scene:glass-airlock", "[data-id=sceneProject]");
      await click("sceneProject");
      await sound(() => click("previewTracks"));
      await click("apply");
      await ready();
      assert.equal((await project()).clips.length, 5);
      await click("undo");
      await ready();
      assert.equal((await project()).clips.length, 1);
    },
  );
  await check("实测独听导出的走钟间隔，接缝前后仍然一秒一拍", async () => {
    await open("scene:midnight-draft", ".sceneDesk");
    await p.click('[data-layer="0"] [data-solo]');
    const bytes = await download("sceneWav", "RIFF");
    const hz = bytes.readUInt32LE(24),
      end = 44 + bytes.readUInt32LE(40);
    const peaks = [];
    for (let pos = 44; pos < end; pos += 4) {
      if (Math.abs(bytes.readInt16LE(pos)) < 500) continue;
      const t = (pos - 44) / (4 * hz);
      if (!peaks.length || t - peaks.at(-1) > 0.15) peaks.push(t);
    }
    assert.equal(peaks.length, 17);
    assert.ok(
      peaks.slice(1).every((t, i) => Math.abs(t - peaks[i] - 1) < 0.025),
    );
  });
  await check(
    "声音和场景追加双语提示词，手写草稿可取消、去重、移除和刷新",
    async () => {
      await open("15-0", "#briefEN");
      await id("zh").fill("自己的草稿");
      await id("en").fill("My draft");
      await detail("gentle-rain");
      await click("takePrompt");
      await click("cancel");
      assert.equal(await id("en").inputValue(), "My draft");
      for (let i = 0; i < 2; i++) {
        await detail(rain.slug);
        await click("takePrompt");
        await click("apply");
        await p.reload();
        await id("zh").waitFor();
        assert.match(
          await id("zh").inputValue(),
          /^自己的草稿\n.*前挡风玻璃雨声.*细密/,
        );
        assert.match(
          await id("en").inputValue(),
          /^My draft\n.*windshield rain.*indoors/,
        );
        assert.equal(await p.locator("[data-forget]").count(), 1);
      }
      await p.click("[data-forget]");
      assert.equal(await id("en").inputValue(), "My draft");
      await open("scene:rainy-cafe", ".sceneDesk");
      await p.click('[data-layer="0"] [data-mute]');
      await click("scenePrompt");
      await click("apply");
      assert.equal(await p.locator("[data-forget]").count(), 3);
      assert.doesNotMatch(await id("zh").inputValue(), /窗外小雨/);
      await select("shape", 3);
      assert.match(await id("zh").inputValue(), /咖啡馆人声/);
    },
  );
  for (const width of [320, 390, 740, 768, 981, 1051, 1280]) {
    await check("声音库布局 " + width, async () => {
      await size(width);
      await open("sounds", ".soundLibrary");
      if (width <= 740) await p.click("[data-filters]");
      await p.click(".soundMore summary");
      await p.click("[data-topics]");
      await p.click('[data-topic="foley"]');
      await verify("声音筛选 " + width);
      await detail(rain.slug);
      await p.click(".soundSource summary");
      await verify("素材详情 " + width);
      await open("scene:parked-in-rain", ".sceneDesk");
      await verify("创作场景 " + width);
      await setDraft(applyIdea(defaults(), soundIdea([edited])));
      await open("11-1", ".clipTrack");
      await p.click('[data-act="replace"]');
      await verify("素材选择器 " + width);
    });
  }
}
