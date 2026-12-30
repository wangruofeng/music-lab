import assert from "node:assert/strict";
import { parseMidi } from "../src/capture/midi.js";
import { defaults } from "../src/studio/project.js";
import { newSong, duplicate, checkSong } from "../src/song/model.js";
import { makeClip } from "../src/sounds/clips.js";
import { soundById } from "../src/sounds/catalog.js";
import { localRef } from "../src/capture/store.js";
import { pathFor } from "../src/routes.js";

export async function checkArrangement({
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
  const open = async () => {
    await p.goto(new URL(pathFor("11-7"), url).href);
    await id("length").waitFor();
  };
  const state = () =>
    p.evaluate(() => JSON.parse(localStorage.getItem("musicSongDraft")));
  const upload = async (data) => {
    await id("importSong").setInputFiles({
      name: "旧片段.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(data)),
    });
  };
  const load = async (data) => {
    await upload(data);
    await click("accept");
  };
  const block = (i) => p.locator(`[data-block="${i}"]`);
  const waitPlaying = () =>
    p.locator("[data-id=listen][aria-pressed=true]").waitFor();
  await size(1280);
  await check("整曲 · 时间线、循环、暂停、定位与四档布局", async () => {
    await open();
    await click("example");
    await click("accept");
    assert.match(await id("length").innerText(), /16 小节/);
    await sound(() => click("listen"));
    await block(2).click();
    await id("loop").check();
    assert.match(await id("where").textContent(), /副歌/);
    await click("listen");
    await range("seek", 95);
    await sound(() => click("listen"));
    assert.match(await id("where").textContent(), /副歌/);
    await click("rewind");
    assert.match(await id("where").textContent(), /前奏/);
    await click("listen");
    await sound(() => click("listen"));
    await p.keyboard.press("Escape");
    await p.waitForFunction(
      () => document.querySelector("[data-id=listen]").ariaPressed === "false",
    );
    for (const w of [320, 390, 768, 1280]) {
      await size(w);
      await block(1).click();
      await block(2).hover();
      await id("track0").focus();
      await verify("作品编排 " + w);
      const gap = await p.locator(".songRow").evaluate((el) => {
        const list = [...el.querySelectorAll("button")];
        return Math.min(
          ...list
            .slice(1)
            .map(
              (b, i) =>
                b.getBoundingClientRect().left -
                list[i].getBoundingClientRect().right,
            ),
        );
      });
      assert.ok(gap >= 6);
    }
  });
  await check("整曲 · 工作台带入、独立回写、移段、变奏与版本往返", async () => {
    await open();
    await go("11-1");
    await select("voice", 13);
    await id("title").fill("我的旋律");
    const draft = () => p.evaluate(() => localStorage.getItem("studioDraft"));
    const original = await draft();
    await click("toSong");
    await click("append");
    assert.equal(await id("sectionName").inputValue(), "我的旋律");
    await click("copySection");
    await click("earlier");
    await click("editPart");
    await id("backSong").waitFor();
    assert.ok(await id("tempo").isDisabled());
    await select("voice", 9);
    await click("backSong");
    await id("sectionName").waitFor();
    assert.equal(await draft(), original);
    const copy = await state();
    const idx = copy.sections.findIndex((b) => b.name === "我的旋律 · 副本");
    assert.ok(idx >= 0);
    assert.equal(copy.sections[idx].project.voice, 9);
    assert.equal(copy.sections[idx + 1].project.voice, 13);
    await click("later");
    await id("sectionName").fill("新主歌");
    await click("variation");
    await select("bars", 2);
    await select("repeat", 3);
    await select("from0", 2);
    await select("fadeIn", 3);
    await select("fadeOut", 4);
    await click("track1");
    const saved = await state();
    const b = saved.sections[idx + 2];
    assert.deepEqual(b.windows[0], [2, 2]);
    assert.equal(b.project.enabled[1], false);
    assert.notDeepEqual(b.project.notes, copy.sections[idx].project.notes);
    await id("versionName").fill("测试版本".repeat(12));
    await click("checkpoint");
    assert.ok(
      await id("version").evaluate(
        (el) => Math.abs(el.offsetWidth - el.parentElement.offsetWidth) < 2,
      ),
    );
    await click("removeSection");
    await click("undo");
    assert.deepEqual(await state(), saved);
    await click("redo");
    await click("restore");
    await click("accept");
    await p.reload();
    await id("length").waitFor();
    assert.deepEqual(await state(), saved);
    const file = JSON.parse((await download("songFile")).toString());
    assert.ok(checkSong(file));
    assert.deepEqual(file, saved);
    await click("blank");
    await click("dismiss");
    assert.deepEqual(await state(), saved);
    await click("blank");
    await click("accept");
    await load(file);
    assert.deepEqual(await state(), saved);
    await upload({ format: "music-lab-song", version: 42 });
    await p.locator(".notice").waitFor();
    assert.deepEqual(await state(), saved);
    await load(defaults());
    assert.equal((await state()).sections.length, saved.sections.length + 1);
  });
  await check(
    "整曲 · 137 BPM 实测静音段、重复、MIDI 起拍、WAV 帧数和内嵌署名",
    async () => {
      await open();
      const song = newSong();
      const first = song.sections[0];
      first.bars = 1;
      first.windows = first.windows.map(() => [1, 1]);
      first.project.enabled.fill(false);
      const second = duplicate(first);
      second.project.enabled[0] = true;
      second.repeat = 3;
      song.sections.push(second);
      await load(song);
      await range("tempo", 137);
      // 捕获实际送到总线的整曲缓冲区，在两个声道跨段取样与下载的 PCM 对照。
      await p.evaluate(() => {
        const proto = AudioBufferSourceNode.prototype,
          start = proto.start;
        proto.start = function (...args) {
          if (
            this.context instanceof AudioContext &&
            this.buffer?.numberOfChannels === 2
          ) {
            const buffer = this.buffer;
            const samples = [];
            for (let ch = 0; ch < 2; ch++) {
              const data = buffer.getChannelData(ch);
              for (let i = 0; i < data.length; i += 521) {
                const sample = data[i];
                samples.push([
                  i * 4 + 2 * ch,
                  Math.round(sample * (sample < 0 ? 32768 : 32767)),
                ]);
              }
            }
            window.songPreview = {
              samples,
              frames: buffer.length,
              offset: args[1],
            };
            proto.start = start;
          }
          return start.apply(this, args);
        };
      });
      await block(1).click();
      await sound(() => click("listen"));
      await click("listen");
      const data = await download("wav", "RIFF");
      const bytes = data.readUInt32LE(40);
      assert.equal(bytes, 4 * Math.round((16 * 44100 * 60) / 137));
      const preview = await p.evaluate(() => window.songPreview);
      assert.equal(preview.frames * 4, bytes);
      assert.ok(Math.abs(preview.offset - 240 / 137) < 1 / 44100);
      for (const [offset, value] of preview.samples)
        assert.equal(data.readInt16LE(44 + offset), value || 0);
      assert.equal(
        data
          .subarray(44, 44 + 4 * Math.round((4 * 44100 * 60) / 137))
          .some(Boolean),
        false,
      );
      const text = (await download("attribution")).toString();
      assert.ok(text.includes("第 2 段") && !text.includes("第 1 段"));
      assert.ok(
        data
          .subarray(44 + bytes)
          .toString()
          .includes(text),
      );
      const parsed = parseMidi(await download("midi", "MThd"));
      assert.equal(parsed.bpm, 137);
      assert.equal(parsed.unmatched, 0);
      assert.equal(parsed.tracks.length, 1);
      for (const beat of [4, 8, 12])
        assert.ok(parsed.tracks[0].notes.some((n) => n.at === beat));
    },
  );
  await check(
    "整曲 · v2 失效引用与缺失录音、阻止导出、修复、动态署名",
    async () => {
      await open();
      const rain = soundById.get("sound:windshield-rain");
      const ref = makeClip(rain, { at: 2, pan: -37 });
      await load({
        ...defaults(),
        version: 2,
        clips: [
          { ...ref, id: "sound:not-found" },
          { ...ref, ...localRef("d".repeat(32)) },
        ],
      });
      await sound(() => click("listen"));
      await waitPlaying();
      await click("listen");
      assert.equal(await p.locator("[data-fix]").count(), 2);
      await click("wav");
      await p.locator(".notice").waitFor();
      await click("clip1");
      await click("repair0");
      await select("pickSound", rain.id);
      await click("confirmSound");
      assert.equal(await p.locator("[data-fix]").count(), 0);
      const current = (await state()).sections.find((b) => b.name === "旧片段");
      assert.deepEqual(current.project.clips[0], ref);
      const data = await download("wav", "RIFF");
      const text = data.subarray(44 + data.readUInt32LE(40)).toString();
      assert.ok(text.includes(rain.id) && !text.includes("local:"));
      await click("clip0");
      assert.ok(!(await download("attribution")).toString().includes(rain.id));
      await go("11-1");
    },
  );
}
