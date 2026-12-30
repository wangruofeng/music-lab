import assert from "node:assert/strict";
import { wav, midi } from "../src/studio/music.js";
import { parseMidi } from "../src/capture/midi.js";
import { pathFor } from "../src/routes.js";

export async function checkRecorder({
  p,
  url,
  go,
  check,
  verify,
  id,
  click,
  size,
  range,
  select,
  download,
  sound,
}) {
  const open = async () => {
    await p.goto(new URL(pathFor("11-6"), url).href);
    await id("record").waitFor();
  };
  const wait = () =>
    p.waitForFunction(() => !document.querySelector("[aria-busy=true]"));
  const stored = () =>
    p.waitForFunction(
      () =>
        document.querySelector("[data-id=saveState]")?.textContent ===
          "已保存到本机" &&
        !document.querySelector("[data-id=workspace]")?.inert,
    );
  const upload = (name, bytes) =>
    id("importTake").setInputFiles({
      name,
      mimeType: name.endsWith(".mid") ? "audio/midi" : "audio/wav",
      buffer: Buffer.from(bytes),
    });
  const local = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("studioDraft")));
  const saved = () => p.locator("[data-open]");
  const erase = async () => {
    const count = await saved().count();
    await p.locator("[data-delete]").first().click();
    await p.locator("[data-delete]").first().click();
    await p.waitForFunction(
      (n) => document.querySelectorAll("[data-open]").length < n,
      count,
    );
  };
  const recording = async () => {
    await click("record");
    await p.waitForFunction(() =>
      document.querySelector("[data-id=timer]").textContent.includes("0:01"),
    );
  };
  const notes = [60, 62, 64, 67];
  const samples = Float32Array.from(
    { length: 44100 * 2 },
    (_, i) =>
      0.25 *
      Math.sin(
        (2 *
          Math.PI *
          440 *
          2 ** ((notes[Math.floor(i / 22050)] - 69) / 12) *
          i) /
          44100,
      ),
  );
  const file = wav({
    length: samples.length,
    sampleRate: 44100,
    numberOfChannels: 1,
    getChannelData: () => samples,
  });
  await check(
    "灵感速记 · 麦克风拒绝、停止、原声下载、离线保存与删除",
    async () => {
      await open();
      await size(390);
      assert.ok(
        await p.evaluate(
          () => navigator.mediaDevices.getUserMedia === window.fakeMicrophone,
        ),
      );
      await p.evaluate(() => (window.testAudio.denied = true));
      await click("record");
      await p.waitForSelector(".notice:not([hidden])");
      assert.match(await p.locator(".notice").innerText(), /麦克风/);
      await p.evaluate(() => (window.testAudio.denied = false));
      const during = await p.evaluate(() => window.testAudio.stops);
      await recording();
      await click("record");
      await stored();
      await p.waitForSelector("[data-note]");
      assert.ok(await p.evaluate((n) => window.testAudio.stops > n, during));
      assert.match(await id("notes").innerText(), /A4/);
      await sound(() => click("original"));
      await p.keyboard.press("Escape");
      await download("source", "RIFF");
      await p.context().setOffline(true);
      try {
        await id("title").fill("离线测试");
        await id("title").blur();
        await stored();
        await p.locator(".recItem strong").getByText("离线测试").waitFor();
        await saved().first().click();
        await stored();
        assert.equal(await id("title").inputValue(), "离线测试");
        await erase();
      } finally {
        await p.context().setOffline(false);
      }
      await p.reload();
      await id("space").getByText(/0 份/).waitFor();
    },
  );
  await check("灵感速记 · 切页释放输入并保留原件", async () => {
    await open();
    assert.ok(
      await p.evaluate(
        () => navigator.mediaDevices.getUserMedia === window.fakeMicrophone,
      ),
    );
    const before = await p.evaluate(() => window.testAudio.stops);
    await recording();
    await go("11-2");
    await p.waitForFunction((n) => window.testAudio.stops > n, before);
    await go("11-6");
    await saved().first().waitFor();
    await saved().first().click();
    await stored();
    await sound(() => click("original"));
    await erase();
  });
  await check("灵感速记 · 分音、量化、手改、MIDI 与工作台", async () => {
    await open();
    await size(1280);
    await upload("四音短句.wav", file);
    await stored();
    await p.waitForFunction(
      () => document.querySelectorAll("[data-note]").length === 4,
    );
    const pitches = () => p.locator("[data-note]").allTextContents();
    assert.deepEqual(await pitches(), ["C4", "D4", "E4", "G4"]);
    await select("grid", 0.25);
    await click("up");
    await click("add");
    await click("remove");
    await click("undo");
    assert.equal((await pitches()).length, 5);
    await click("undo");
    await stored();
    assert.deepEqual(await pitches(), ["C♯4", "D4", "E4", "G4"]);
    await select("grid", 0);
    assert.equal((await pitches())[0], "C♯4");
    await select("grid", 0.25);
    await click("next");
    await click("previous");
    assert.equal(await id("pitch").inputValue(), "61");
    await select("voice", 2);
    await sound(() => click("instrument"));
    await p.keyboard.press("Escape");
    const mid = parseMidi(await download("exportMidi", "MThd"));
    assert.deepEqual(
      mid.tracks[0].notes.map((n) => n.n),
      [61, 62, 64, 67],
    );
    await p.reload();
    await saved().first().click();
    await stored();
    assert.equal((await pitches())[0], "C♯4");
    const old = await local();
    await click("send");
    await click("cancel");
    assert.deepEqual(await local(), old);
    await go("11-6");
    await saved().first().click();
    await stored();
    await click("send");
    await click("apply");
    await wait();
    assert.equal((await local()).voice, 2);
    assert.deepEqual(
      (await local()).notes[0].filter((n) => n !== null),
      [61, 62, 64, 67],
    );
    await click("undo");
    await wait();
  });
  await check(
    "个人采样 · 截取、效果器、工程、WAV、删除原件后阻止错误导出",
    async () => {
      await open();
      await saved().first().click();
      await stored();
      await click("sampler");
      await click("apply");
      await id("sampleActions").waitFor();
      await range("to", 65);
      await click("backward");
      await click("toEffects");
      await click("apply");
      await id("fxActions").waitFor();
      await sound(() => click("listen"));
      await p.keyboard.press("Escape");
      await click("toStudio");
      await click("apply");
      await wait();
      const data = await local(),
        last = data.clips.at(-1);
      assert.ok(last.id.startsWith("local:") && last.reverse && last.effect);
      assert.equal(last.to, 65);
      await sound(() => click("listen"));
      await click("listen");
      const output = await download("wav", "RIFF");
      assert.ok(output.includes(Buffer.from("个人录音")));
      assert.ok(!output.includes(Buffer.from(last.id)));
      await open();
      await saved().first().waitFor();
      await erase();
      await go("11-1");
      await wait();
      const track = p.locator("[data-track]").last();
      await track.locator(".clipRetry:not([hidden])").waitFor();
      await click("wav");
      await p.waitForSelector(".notice:not([hidden])");
      await track.locator("[data-act=remove]").click();
      await wait();
      assert.ok(!(await local()).clips.some((c) => c.id === last.id));
    },
  );
  await check("MIDI 导入 · 多轨、复音、鼓轨、参数保留和损坏文件", async () => {
    await open();
    const bytes = midi(
      [
        {
          events: [
            { n: 60, at: 0, len: 1 },
            { n: 64, at: 0, len: 2 },
            { n: 77, at: 17, len: 1 },
          ],
        },
        {
          drums: true,
          events: [
            { drum: 24, at: 0, len: 0.5 },
            { drum: 23, at: 1, len: 0.25 },
          ],
        },
      ],
      108,
      20,
    );
    await upload("两轨.mid", bytes);
    await stored();
    assert.equal(await id("speed").inputValue(), "108");
    assert.equal(await id("track").locator("option").count(), 2);
    assert.match(await id("gridInfo").innerText(), /合并 1/);
    const parsed = parseMidi(await download("exportMidi", "MThd"));
    assert.deepEqual(
      parsed.tracks[0].notes.map((n) => n.n),
      [60, 64, 77],
    );
    await select("track", 1);
    await sound(() => click("instrument"));
    await p.keyboard.press("Escape");
    assert.ok(parseMidi(await download("exportMidi", "MThd")).tracks[0].drums);
    await upload("bad.mid", bytes.slice(0, 20));
    await p.waitForSelector(".notice:not([hidden])");
    assert.equal(await id("title").inputValue(), "两轨");
    await click("send");
    await click("apply");
    await wait();
    const draft = await local();
    assert.ok(draft.drums[0][0][0] && draft.drums[0][1][4]);
  });
  await check("灵感速记 · 触控宽度、聚焦和布局", async () => {
    await open();
    await upload("四音短句.wav", file);
    await stored();
    await p.waitForSelector("[data-note]");
    for (const w of [320, 375, 390, 560, 641, 768, 980, 1280]) {
      await size(w);
      await id("up").focus();
      await id("down").hover();
      await verify("灵感速记 " + w);
    }
  });
}
