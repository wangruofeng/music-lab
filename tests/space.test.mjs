import assert from "node:assert/strict";
import test from "node:test";
import { pathFor, idForPath } from "../src/routes.js";
import { goals, route, performance, assessment } from "../src/space/paths.js";
import { rain, blank } from "../src/elements/boards.js";
import { questions } from "../src/practice/questions.js";
import { defaults } from "../src/studio/project.js";
import { newSong } from "../src/song/model.js";
import { localRef } from "../src/capture/store.js";
import { makeClip } from "../src/sounds/clips.js";
import { validate, descriptor } from "../src/space/schema.js";
import { pack, unpack } from "../src/space/archive.js";
import { issues } from "../src/space/references.js";
import { mapRecordings, merge } from "../src/space/restore.js";

const id = "9".repeat(32);
const take = {
  id,
  name: "我的录音",
  size: 3,
  bpm: 100,
  voice: 0,
  track: 0,
  updated: 100,
  type: "mic",
  ext: "wav",
  tracks: [{ name: "主旋律", drums: false, notes: [], raw: [] }],
};
const file = new Blob(["abc"], { type: "audio/wav" });
const captures = { takes: [take], files: new Map([[id, file]]) };
const project = { ...defaults(), version: 2, clips: [makeClip(localRef(id))] };
const song = newSong(project);
const record = {
  attempts: 5,
  correct: 2,
  wrong: [questions("melody", 0)[0].id],
};

test("六个目标都能逐项跳转，手动学完与练习表现分开", () => {
  assert.equal(goals.length, 6);
  for (const [i] of goals.entries()) {
    const input = { musicGoal: i };
    const { path, suggestion, reason } = route(input);
    assert.equal(path.length, 5);
    assert.ok(reason.length);
    assert.equal(suggestion.id, path[0].id);
    for (const step of path) assert.equal(idForPath(pathFor(step.id)), step.id);
  }
  const learned = { musicGoal: 1, musicProgress: ["3-0", "3-6"] };
  assert.equal(route(learned).suggestion.id, "3-7");
  assert.equal(assessment(performance(learned)), "尚未评估");
  assert.equal(assessment({ total: 4, correct: 4 }), "尚未评估");
  const data = { musicGoal: 2, "musicPractice-melody": record };
  assert.equal(route(data).suggestion.id, "12-6");
  assert.equal(assessment(performance(data)), "40% 答对");
  assert.equal(route({ ...data, musicGoal: 1 }).suggestion.id, "3-0");
  const inspiration = {
    musicGoal: 5,
    soundFavorites: ["sound:a", "sound:b"],
    musicBoards: { active: 0, boards: [rain()] },
  };
  assert.equal(route(inspiration).suggestion.id, "17-1");
});

test("跨模块清单仅接受白名单与有效结构，过期引用仍可恢复修复", () => {
  const data = {
    musicSongDraft: song,
    studioDraft: project,
    "musicPractice-melody": record,
    musicBoards: { active: 0, boards: [rain()] },
  };
  validate(data);
  assert.equal(descriptor("unknown"), undefined);
  for (const bad of [
    { unrelated: 1 },
    { musicGoal: -1 },
    { musicDays: [30] },
    { musicBoards: { active: 1, boards: [rain()] } },
    { "musicPractice-melody": { ...record, correct: 10 } },
    { musicSongDraft: { ...song, version: 2 } },
    { "musicQuiz-pitchQuiz": { total: 1, correct: 1, wrong: ["X"] } },
  ])
    assert.throws(() => validate(bad));
  assert.deepEqual(issues(data, []), ["本机录音 999999"]);
  assert.deepEqual(issues(data, [take]), []);
});

test("完整备份保存原始字节和音符，拒绝残缺、错版本和被改动的文件", async () => {
  const data = {
    musicSongDraft: song,
    studioDraft: project,
    "listeningNotes:随手记:12:0": [{ at: 1, text: "<我的笔记>" }],
  };
  const blob = await pack(data, captures),
    result = await unpack(blob);
  assert.deepEqual(result.data, data);
  assert.deepEqual(result.records[0].take, take);
  assert.equal(await result.records[0].file.text(), "abc");
  for (const pos of [0, 7, 12, 25, blob.size - 1]) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    bytes[pos] ^= 1;
    await assert.rejects(unpack(new Blob([bytes])));
  }
  await assert.rejects(unpack(blob.slice(0, blob.size - 1)));
  await assert.rejects(unpack(new Blob([blob, "尾部多余内容"])));
  await assert.rejects(pack(data, { takes: [take], files: new Map() }));
});

test("同编号不同音频不覆盖本机，所有导入的片段与版本改用新引用，重复恢复去重", async () => {
  const data = {
    studioDraft: project,
    studioProjects: [{ title: "我的", data: project }],
    musicSongDraft: song,
    musicSongVersions: [{ label: "第一版", song }],
    "practiceProject-three-notes": project,
  };
  const original = { records: [{ take, file: new Blob(["xyz"]) }], data };
  const { incoming, additions, copies } = await mapRecordings(
    captures,
    original,
  );
  assert.equal(copies, 1);
  const alternate = additions[0].take.id;
  assert.notEqual(alternate, id);
  assert.deepEqual(issues(incoming, [additions[0].take]), []);
  assert.equal(project.clips[0].version, id);
  assert.equal(
    incoming.musicSongVersions[0].song.sections[0].project.clips[0].id,
    "local:" + alternate,
  );
  const next = {
    takes: [take, additions[0].take],
    files: new Map([
      [id, file],
      [alternate, original.records[0].file],
    ]),
  };
  const again = await mapRecordings(next, original);
  assert.deepEqual(again.incoming, incoming);
  assert.equal(again.additions.length, 0);
});

test("合并学习和素材，训练不重复累加，版本达到上限时明确显示取舍", () => {
  const versions = Array.from({ length: 10 }, (_, i) => ({
    song,
    label: "版本" + i,
  }));
  const local = {
    musicSongVersions: versions,
    musicProgress: ["0-1"],
    musicBoards: { active: 0, boards: [blank()] },
    musicRhythmScores: [90, 40, 0],
    "musicPractice-melody": record,
    studioDraft: project,
  };
  const imported = {
    musicSongVersions: [{ song, label: "新版" }],
    musicProgress: ["0-1", "0-2"],
    musicBoards: { active: 0, boards: [rain()] },
    musicRhythmScores: [0, 85, 0],
    "musicPractice-melody": { ...record, attempts: 10 },
    studioDraft: defaults(),
  };
  const plan = merge(local, imported);
  assert.deepEqual(plan.data.musicProgress, ["0-1", "0-2"]);
  assert.equal(plan.data.musicBoards.boards.length, 2);
  assert.deepEqual(plan.data.musicRhythmScores, [90, 85, 0]);
  assert.equal(plan.data["musicPractice-melody"].attempts, 5);
  assert.equal(plan.conflicts.length, 3);
  assert.equal(plan.limits.length, 1);
  assert.deepEqual(plan.data.musicSongVersions, versions);
  const chosen = merge(
    local,
    imported,
    new Set(plan.conflicts.map((c) => c.key)),
  ).data;
  assert.equal(chosen.musicSongVersions[0].label, "新版");
  assert.equal(chosen.musicSongVersions.length, 10);
  assert.equal(chosen["musicPractice-melody"].attempts, 10);
  assert.deepEqual(chosen.studioDraft, defaults());
  assert.deepEqual(merge(chosen, imported).changes, []);
});
