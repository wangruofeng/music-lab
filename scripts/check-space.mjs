import assert from "node:assert/strict";
import { pathFor } from "../src/routes.js";
import { rain } from "../src/elements/boards.js";
import { defaults } from "../src/studio/project.js";
import { newSong } from "../src/song/model.js";
import { localRef } from "../src/capture/store.js";
import { makeClip } from "../src/sounds/clips.js";
import { midi, wav } from "../src/studio/music.js";
import { unpack, pack } from "../src/space/archive.js";

export async function checkSpace({
  p,
  id,
  click,
  go,
  url,
  verify,
  size,
  check,
  download,
  sound,
  select,
}) {
  const page = (target) => new URL(pathFor(target), url).href;
  const local = (key) =>
    p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
  const set = (values) =>
    p.evaluate((data) => {
      for (const [k, v] of Object.entries(data))
        localStorage.setItem(k, JSON.stringify(v));
    }, values);
  const home = async () => {
    await p.goto(page("library"));
    await id("goal0").waitFor();
  };
  const show = async () => {
    await home();
    await click("backupToggle");
  };
  const upload = async (bytes) =>
    id("importSpace").setInputFiles({
      name: "test.musiclab",
      mimeType: "application/octet-stream",
      buffer: bytes,
    });
  const review = async (bytes) => {
    await upload(bytes);
    await id("restoreSpace")
      .waitFor()
      .catch(async () => {
        throw Error(await id("fileStatus").innerText());
      });
    assert.match(await id("fileStatus").innerText(), /\d+(?:\.\d+)? (?:KB|MB)/);
  };
  const accept = async () => {
    await click("restoreSpace");
    await p
      .getByText(/恢复完成，记录/)
      .waitFor()
      .catch(async () => {
        throw Error(await id("fileStatus").innerText());
      });
    await id("goal0").waitFor();
  };
  const file = Buffer.from(
    wav({
      numberOfChannels: 1,
      sampleRate: 44100,
      length: 44100,
      getChannelData: () =>
        Float32Array.from(
          { length: 44100 },
          (_, i) => 0.3 * Math.sin((440 * i * 2 * Math.PI) / 44100),
        ),
    }),
  );
  const mid = Buffer.from(
    midi([{ events: [{ at: 0, len: 1, n: 60, gain: 0.5 }] }], 120, 4),
  );
  let archive, ref, original;
  await check("个人空间 · 六条路径、学习状态与错题复习", async () => {
    await size(1280);
    await home();
    await p.evaluate(() => {
      for (const k of Object.keys(localStorage))
        if (/^music(Practice-|Quiz-|Progress|Goal)|^sight-reading/.test(k))
          localStorage.removeItem(k);
    });
    await home();
    assert.match(await id("space1").innerText(), /尚未评估/);
    const routes = new Set();
    for (let i = 0; i < 6; i++) {
      await click("goal" + i);
      routes.add(await id("path").locator(".spaceNext h3").innerText());
      assert.equal(await id("path").locator("li a").count(), 5);
      await verify("学习路径 " + i);
    }
    assert.equal(routes.size, 6);
    await click("goal1");
    await home();
    assert.equal(await id("goal1").getAttribute("aria-pressed"), "true");
    await p.locator(".spaceNext a").click();
    await p.click("#done");
    await home();
    assert.match(await id("path").innerText(), /前 1 步/);
    assert.match(await id("space1").innerText(), /尚未评估/);
    await set({
      "musicPractice-melody": {
        attempts: 5,
        correct: 3,
        wrong: ["melody-0-0"],
      },
    });
    await home();
    await click("goal2");
    assert.match(await id("space1").innerText(), /60%/);
    assert.match(await id("path").innerText(), /1 道错题/);
    await id("path").locator("button").click();
    await id("counter").waitFor();
    assert.match(await id("counter").innerText(), /错题重练/);
  });
  await check(
    "个人空间 · 真实音频、MIDI、整曲、草稿、版本和灵感板统一备份",
    async () => {
      await p.goto(page("11-6"));
      await select("mode", 1);
      for (const [name, buffer] of [
        ["迁移.wav", file],
        ["旋律.mid", mid],
      ]) {
        await id("importTake").setInputFiles({
          name,
          mimeType: name.endsWith(".mid") ? "audio/midi" : "audio/wav",
          buffer,
        });
        await p
          .getByText(name.split(".")[0], { exact: true })
          .first()
          .waitFor();
      }
      await show();
      const snapshot = await unpack(
        new Blob([await download("exportSpace", "MLAB0001")]),
      );
      const rec = snapshot.records.find((r) => r.take.name === "迁移");
      assert.ok(rec);
      ref = rec.take.id;
      const project = {
        ...defaults(),
        version: 2,
        clips: [makeClip(localRef(ref))],
      };
      const song = newSong(project);
      song.title = "我的新歌";
      await set({
        musicBoards: { active: 0, boards: [rain()] },
        studioDraft: project,
        studioProjects: [{ title: "原声副本", data: project }],
        musicSongDraft: song,
        musicSongVersions: [{ song, label: "原始版本" }],
        musicProgress: ["3-0"],
        soundFavorites: ["sound:windshield-rain"],
        musicGoal: 3,
        unrelated: "不应写入备份",
      });
      await show();
      archive = await download("exportSpace", "MLAB0001");
      assert.match(
        await id("fileStatus").innerText(),
        /\d+(?:\.\d+)? (?:KB|MB)/,
      );
      original = await unpack(new Blob([archive]));
      assert.ok(
        original.references.catalog.some(
          (r) => r.id === "sound:windshield-rain" && r.usage,
        ),
      );
      assert.ok(!("unrelated" in original.data));
      assert.deepEqual(
        Buffer.from(
          await original.records
            .find((r) => r.take.id === ref)
            .file.arrayBuffer(),
        ),
        file,
      );
      assert.ok(
        original.records.some(
          (r) => r.take.name === "旋律" && r.take.tracks[0].notes[0].n === 60,
        ),
      );
      await click("space2");
      assert.match(await id("creations").innerText(), /原声副本/);
      await p.locator("[data-open-space=project]").first().click();
      await id("incoming").waitFor();
      await click("cancel");
      await home();
      await click("space2");
      await p.locator("[data-open-space=board]").first().click();
      await id("title").waitFor();
      assert.equal(await id("title").inputValue(), "雨夜城市");
      await home();
      await click("space2");
      await p.locator("[data-open-space=version]").first().click();
      await id("dismiss").waitFor();
      await click("dismiss");
      assert.equal((await local("musicSongDraft")).title, "我的新歌");
    },
  );
  await check(
    "个人空间 · 全新浏览器恢复原件并播放，二次导入不重复",
    async () => {
      const other = await p
        .context()
        .browser()
        .newContext({ acceptDownloads: true });
      try {
        const q = await other.newPage();
        q.setDefaultTimeout(6500);
        const el = (k) => q.locator('[data-id="' + k + '"]');
        await q.goto(page("library"));
        for (let i = 0; i < 2; i++) {
          await el("backupToggle").click();
          await el("importSpace").setInputFiles({
            name: "m.musiclab",
            mimeType: "application/octet-stream",
            buffer: archive,
          });
          await el("restoreSpace").waitFor();
          assert.match(
            await el("changes").innerText(),
            new RegExp(
              "新增 " + (i === 0 ? original.records.length : 0) + " 份原件",
            ),
          );
          await el("restoreSpace").click();
          await el("restorePreview").waitFor({ state: "hidden" });
        }
        assert.equal(
          await q.evaluate(
            () => JSON.parse(localStorage.musicSongVersions).length,
          ),
          1,
        );
        await el("space2").click();
        await q
          .locator(".spaceRow")
          .filter({ hasText: "迁移" })
          .locator("button")
          .first()
          .click();
        await el("workspace").waitFor();
        await el("original").click();
        await q.locator("[data-id=original][aria-pressed=true]").waitFor();
        const [d] = await Promise.all([
          q.waitForEvent("download"),
          el("source").click(),
        ]);
        const { readFileSync } = await import("node:fs");
        assert.deepEqual(readFileSync(await d.path()), file);
        await q.goto(page("11-7"));
        const [mix] = await Promise.all([
          q.waitForEvent("download"),
          el("wav").click(),
        ]);
        assert.ok(
          readFileSync(await mix.path()).includes(Buffer.from("个人录音")),
        );
      } finally {
        await other.close();
      }
    },
  );
  await check(
    "个人空间 · 损坏拒绝、取消无写入、预览过期、同名录音和工程冲突",
    async () => {
      await show();
      const damaged = Buffer.from(archive);
      damaged[damaged.length - 1] ^= 1;
      await upload(damaged);
      await p.getByText(/备份损坏/).waitFor();
      assert.equal(await id("restorePreview").isVisible(), false);
      const prior = newSong();
      prior.title = "本机作品";
      await set({
        musicProgress: ["0-0"],
        musicGoal: 0,
        musicSongDraft: prior,
      });
      const records = original.records.map(({ take }) =>
        take.id === ref ? { ...take, name: "第二版录音" } : take,
      );
      const incoming = Buffer.from(
        await (
          await pack(original.data, {
            takes: records,
            files: new Map(original.records.map((r) => [r.take.id, r.file])),
          })
        ).arrayBuffer(),
      );
      await review(incoming);
      assert.match(await id("restorePreview").innerText(), /另存 1 份/);
      await click("cancelRestore");
      assert.equal((await local("musicSongDraft")).title, prior.title);
      await review(incoming);
      await set({ musicGoal: 1 });
      await click("restoreSpace");
      await p.getByText(/本机数据已变更/).waitFor();
      await review(incoming);
      await p.locator("[data-prefer=musicSongDraft]").check();
      // 第二次持久化失败。前一次写入及事务中已排队的原件都必须回滚。
      const before = await p.evaluate(() => ({ ...localStorage }));
      await p.evaluate(() => {
        const original = Storage.prototype.setItem;
        let count = 0;
        Storage.prototype.setItem = function (key, value) {
          if (++count === 2) {
            Storage.prototype.setItem = original;
            throw new DOMException("空间不足", "QuotaExceededError");
          }
          return original.call(this, key, value);
        };
      });
      await click("restoreSpace");
      await p.getByText(/已撤销写入/).waitFor();
      assert.deepEqual(await p.evaluate(() => ({ ...localStorage })), before);
      await review(incoming);
      assert.match(await id("changes").innerText(), /新增 1 份原件/);
      await p.locator("[data-prefer=musicSongDraft]").check();
      for (const width of [320, 390, 768, 1280]) {
        await size(width);
        for (const key of ["space0", "space1", "space2"]) {
          await click(key);
          await verify("个人空间 " + width + " " + key);
        }
      }
      await accept();
      assert.equal(await local("musicGoal"), 1);
      assert.equal(await local("unrelated"), "不应写入备份");
      assert.deepEqual(await local("musicProgress"), ["0-0", "3-0"]);
      const restored = await local("musicSongDraft");
      assert.equal(restored.title, "我的新歌");
      assert.notEqual(restored.sections[0].project.clips[0].version, ref);
      assert.equal((await local("studioDraft")).clips[0].version, ref);
      await click("backupToggle");
      await review(incoming);
      assert.match(await id("changes").innerText(), /新增 0 份原件/);
      await click("cancelRestore");
      await click("space2");
      await p
        .locator(".spaceRow")
        .filter({ hasText: "第二版录音" })
        .locator("button")
        .click();
      await id("workspace").waitFor();
      await sound(() => click("original"));
    },
  );
}
