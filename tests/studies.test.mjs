import assert from "node:assert/strict";
import test from "node:test";
import { pieces } from "../src/studio/dissection/pieces.js";
import { chordsFor, leadFor } from "../src/studio/dissection/score.js";
import { sectionDraft } from "../src/studio/dissection/draft.js";
import { harmony, plain, rich, arrangement } from "../src/studio/score.js";
import { connected, distance } from "../src/studio/voice-leading.js";
import { forms, formScore } from "../src/studio/forms.js";
import { fromForm } from "../src/song/form-draft.js";
import { checkSong } from "../src/song/model.js";
import { checkProject, projectScore } from "../src/studio/project.js";
import { sceneProject, treatments } from "../src/studio/scene-studies.js";
import {
  boardTemplates,
  fromTemplate,
  assemble,
  validRow,
} from "../src/elements/boards.js";
import { descriptor } from "../src/space/schema.js";

test("解剖室的 56 个四小节改写副本独立保留主奏与当前和声", () => {
  for (const p of pieces) {
    const old = JSON.stringify(p);
    for (let i = 0; i < 4; i++) {
      const keys = chordsFor(p);
      keys[4 * i] = "G7";
      const d = sectionDraft(p, i, keys, leadFor(p), 93);
      assert.ok(checkProject(d), p.slug);
      assert.equal(d.chords[0], "G7");
      assert.equal(d.voice, leadFor(p));
      assert.equal(d.bpm, 93);
      assert.ok(
        projectScore(d).some((r, n) => d.enabled[n] && r.events.length),
      );
      d.notes[0].fill(63);
      d.chords[1] = "C";
    }
    assert.equal(JSON.stringify(p), old);
  }
});
test("就近连接保留各音级数量，低音和主奏不变，总移动量不增加", () => {
  for (const changes of [
    plain,
    rich,
    ["Dm7", "G7", "Cmaj7", "Am7"],
    ["C", "F", "G7", "C"],
  ]) {
    const source = changes.map((ch) => harmony[ch]),
      v = connected(source);
    const classes = (row) => row.map((n) => n % 12).sort((a, b) => a - b);
    assert.deepEqual(v.map(classes), source.map(classes));
    assert.ok(distance(v) <= distance(source));
    const original = arrangement({ changes }),
      alt = arrangement({ changes, voicings: v });
    assert.deepEqual(original[0], alt[0]);
    assert.deepEqual(original[2], alt[2]);
    if (changes === plain) assert.notDeepEqual(original[1], alt[1]);
  }
});
test("12 套曲式的顺序、小节数与编辑副本一致", () => {
  assert.equal(forms.length, 12);
  for (const [, keys, , bpm] of forms) {
    const order = keys.split(" "),
      song = fromForm(order, bpm);
    assert.ok(checkSong(song));
    assert.deepEqual(
      song.sections.map((x) => [x.name, x.bars]),
      formScore(order).map((x) => [x.label, x.bars]),
    );
    assert.ok(
      song.sections.every((x) =>
        projectScore(x.project).some(
          (part, k) =>
            x.project.enabled[k] && part.events.some((e) => e.at < x.bars * 4),
        ),
      ),
    );
  }
});
test("19 组配乐各只调整一个参数或一组音符", () => {
  assert.equal(treatments.length, 19);
  treatments.forEach((_, i) => {
    const a = sceneProject(i),
      b = sceneProject(i, true);
    assert.ok(checkProject(a) && checkProject(b));
    assert.equal(
      Object.keys(a).filter(
        (k) => JSON.stringify(a[k]) !== JSON.stringify(b[k]),
      ).length,
      1,
    );
  });
});
test("六个模板独立创建，素材可用且无鼓主题可备份、可编辑", () => {
  const boards = boardTemplates.map((_, i) => fromTemplate(i));
  assert.equal(boards.length, 6);
  assert.ok(descriptor("musicBoards").test({ active: 0, boards }));
  for (const b of boards) {
    assert.ok(b.rows.every(validRow));
    const { project, status } = assemble(b);
    assert.ok(checkProject(project));
    assert.equal(project.enabled[3], !b.noDrums);
    assert.ok(![...status.values()].includes("仅试听"));
    assert.equal(
      project.voice,
      Number(b.rows.find((r) => r.id.startsWith("2-")).id.slice(2)),
    );
  }
});
