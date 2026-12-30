import test from "node:test";
import assert from "node:assert/strict";
import {
  compose,
  inspectSong,
} from "../skills/rf-music-lab/scripts/song-tools.mjs";
test("可复现的原创乐句与分段时间", () => {
  const a = compose({ title: "回声", bpm: 96 });
  assert.deepEqual(
    a.sections[0].project,
    compose({ title: "回声" }).sections[0].project,
  );
  const t = inspectSong(a);
  assert.equal(t.duration, 30);
  assert.equal(t.events.find((x) => x.id === "section-2").time, 20);
  assert.ok(t.events.some((e) => e.pitch));
});
test("拒绝错误工程与无来源采样", () => {
  assert.throws(() => inspectSong({}));
  assert.throws(() =>
    compose({
      title: "test",
      sections: [{ name: "intro", samples: [{ id: "missing" }] }],
    }),
  );
});
