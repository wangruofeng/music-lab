import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
const cli = fileURLToPath(
  new URL("../skills/rf-music-lab/scripts/music.mjs", import.meta.url),
);
const cwd = mkdtempSync(join(tmpdir(), "ml-timeline-"));
const run = (...args) =>
  JSON.parse(
    execFileSync(process.execPath, [cli, ...args], {
      cwd,
      encoding: "utf8",
      timeout: 90000,
    }),
  );
try {
  const demo = fileURLToPath(
    new URL("../skills/rf-music-lab/references/rain.json", import.meta.url),
  );
  const action = fileURLToPath(
    new URL(
      "../skills/rf-music-lab/references/interface.json",
      import.meta.url,
    ),
  );
  const tests = [
    JSON.parse(readFileSync(demo)),
    JSON.parse(readFileSync(action)),
    {
      duration: 5,
      rate: 44100,
      tracks: [
        { id: "scene:glass-airlock" },
        { id: "sound:windshield-rain", loop: true, offset: 13, db: -15 },
      ],
    },
  ];
  for (const [i, test] of tests.entries()) {
    const dir = join(cwd, "take-" + i);
    writeFileSync(join(cwd, "plan.json"), JSON.stringify(test));
    const result = run("render", "plan.json", "--out", dir);
    const read = (k) => readFileSync(join(dir, k));
    const mix = read(result.mix.file),
      frames = Math.round(test.duration * test.rate);
    assert.equal(mix.readUInt32LE(24), test.rate);
    assert.equal(mix.readUInt32LE(40), frames * 4);
    assert.equal(mix.readUInt16LE(22), 2);
    assert.ok(result.mix.peak > 0 && result.mix.peak <= 0.940001);
    assert.ok(mix.subarray(44 + frames * 4).includes(read("credits.txt")));
    const rebuilt = new Int32Array(frames * 2);
    const { effects } = JSON.parse(read("effects.json"));
    for (const [n, e] of effects.entries()) {
      const wav = read(e.file),
        at = Math.round(e.at * test.rate) * 2;
      assert.equal(e.at, test.tracks[n].at ?? 0);
      if (test.tracks[n].sync === "onset") {
        assert.ok(Math.abs(result.stems[n].onsetAt - e.at) < 0.001);
        assert.ok(result.stems[n].trimmedFrames > 0);
      }
      for (
        let j = 0;
        j < wav.readUInt32LE(40) / 2 && at + j < rebuilt.length;
        j++
      )
        rebuilt[at + j] += wav.readInt16LE(44 + j * 2);
    }
    let max = 0;
    for (let j = 0; j < rebuilt.length; j++)
      max = Math.max(max, Math.abs(mix.readInt16LE(44 + 2 * j) - rebuilt[j]));
    assert.ok(max <= 2, "PCM 重建偏差 " + max);
    console.log(
      test.duration +
        " 秒 · " +
        test.rate +
        " Hz · " +
        effects.length +
        " 轨 · 最大偏差 " +
        max,
    );
  }
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
