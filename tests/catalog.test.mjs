import { dirname, join } from "node:path";
import { readdirSync } from "node:fs";
import { drills } from "../src/practice/catalog.js";
import { questions } from "../src/practice/questions.js";
import { elements, families } from "../src/elements/catalog.js";
import { sounds, canUse } from "../src/sounds/catalog.js";
import { collections } from "../src/sounds/collections.js";
import { pieces } from "../src/studio/dissection/pieces.js";
import { maxBars, maxSections } from "../src/song/model.js";
import { goals } from "../src/space/paths.js";
import { topicBySlug } from "../src/sounds/topics.js";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import assert from "node:assert/strict";
import { idForPath, pathFor } from "../src/routes.js";
import { inGroup, items, groups, byId } from "../src/data.js";
import {
  chronology,
  composers,
  portraitSrc,
  authorFor,
} from "../src/studio/composers.js";
import { works, toolLinks } from "../src/studio/catalog.js";
import { classical, excerpt } from "../src/studio/classics.js";
import { instrumentGroups, compass } from "../src/studio/instruments.js";
import { diagramNotes } from "../src/theory.js";
import { staff } from "../src/studio/keys.js";
import { sections, directory } from "../src/navigation.js";
import { related } from "../src/studio/shelf.js";
import { checkProject, defaults, applyIdea } from "../src/studio/project.js";
import { midi } from "../src/studio/music.js";
import { registers, registerFor } from "../src/studio/registers.js";
import { performance as interpret } from "../src/studio/recital.js";
import { soundProfile, nearestTracks } from "../src/studio/similarity.js";
import catalog from "../src/studio/listening-index.json" with { type: "json" };
const read = (file) => readFileSync(file, "utf8");

test("README 栏目名、数量和文档链接跟随目录", () => {
  const readme = read("README.md");
  assert.ok(readme.includes(`${groups.length} 个栏目、${items.length} 个条目`));
  const tables = readme
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) => line.split("|").map((cell) => cell.trim()));
  const rows = tables.filter((row) => /^\d+$/.test(row[2]));
  assert.deepEqual(
    rows.map((row) => [row[1], Number(row[2])]),
    groups.map((g, i) => [g, inGroup(i).length]),
  );
  const ledger = read("docs/素材与谱例.md");
  assert.ok(ledger.includes(`${Object.keys(compass).length} 件具有参考音域`));
  for (const [i, row] of classical.entries()) {
    const line = ledger
      .split("\n")
      .find((str) => str.includes("`" + pathFor("14-" + i) + "`"));
    assert.ok(line?.includes(works[i][0]), "缺少作品 " + works[i][0]);
    assert.ok(row[1].match(/\b1[789]\d{2}\b/), "应标明早期版本");
  }
});
test("六期入口、素材与配方统计跟随实际目录", () => {
  const readme = read("README.md");
  const questionsCount = drills.flatMap((d) =>
    [0, 1, 2].flatMap((level) => questions(d.slug, level)),
  ).length;
  const categories = new Set(sounds.map((s) => s.category));
  for (const phrase of [
    `${pieces.length} 首原创教学小曲`,
    `${families.length} 类、${elements.length} 条配方`,
    `${drills.length} 项听写、听辨与视唱练习共有 ${questionsCount} 个题位`,
    `${goals.length} 条路径各有 5 步`,
    `${categories.size} 类、${sounds.length} 条声音`,
    `每类 ${sounds.length / categories.size} 条`,
    `可创作的 ${sounds.filter((s) => canUse(s, "project")).length} 条声音`,
    `${collections.length} 个场景`,
    `最多 ${maxSections} 段、${maxBars} 小节`,
  ])
    assert.ok(readme.includes(phrase), phrase);
  assert.ok(goals.every(([, steps]) => steps.length === 5));
  for (const pattern of [
    "/studio/sequencer",
    "/genre-lab/arrangements",
    "/dissection",
    "/elements",
    "/ear-training",
    "/challenges",
    "/studio/recorder",
    "/studio/arranger",
    "/library",
  ]) {
    assert.ok(
      readme.includes("https://music-lab.wangruofeng007.com" + pattern),
      pattern,
    );
  }
});

test("README、项目指引和所有中文文档的本地资源、站内路径与章节锚点有效", () => {
  const files = [
    "README.md",
    "AGENTS.md",
    ...readdirSync("docs")
      .filter((n) => n.endsWith(".md"))
      .map((n) => "docs/" + n),
  ];
  for (const file of files) {
    const source = read(file);
    const links = [
      ...source.matchAll(
        /\]\(([^)\s]+)\)|(?:href|src)="([^"]+)"|<(https?:\/\/[^> ]+)>/g,
      ),
    ];
    for (const match of links) {
      const raw = match[1] ?? match[2] ?? match[3];
      const context = file + " → " + raw;
      if (/^https?:/.test(raw)) {
        const link = new URL(raw);
        if (
          !["127.0.0.1", "music-lab.wangruofeng007.com"].includes(link.hostname)
        )
          continue;
        assert.notEqual(idForPath(link.pathname), undefined, context);
        if (link.searchParams.has("topic"))
          assert.ok(topicBySlug.has(link.searchParams.get("topic")), context);
        if (file === "README.md" && link.hostname === "127.0.0.1")
          assert.equal(link.pathname, "/", context);
      } else if (raw.startsWith(".") || raw.startsWith("#")) {
        const [part, fragment] = raw.split("#");
        const dest = part
          ? join(dirname(file), decodeURIComponent(part))
          : file;
        assert.ok(existsSync(dest), context);
        if (fragment) {
          const headings = [...read(dest).matchAll(/^#{1,6} (.+)$/gm)].map(
            ([, heading]) => heading.trim().toLowerCase().replaceAll(" ", "-"),
          );
          assert.ok(headings.includes(decodeURIComponent(fragment)), context);
        }
      }
    }
  }
});

test("15 张基础图、中央 C 的位置和高八度记号", () => {
  assert.deepEqual(diagramNotes(1), [57, 59, 60, 62, 64]);
  assert.deepEqual(diagramNotes(5), [60, 61, 62]);
  assert.deepEqual(diagramNotes(14), [64, 67, 72]);
  for (let i = 0; i < 15; i++) {
    const notes = diagramNotes(i);
    assert.ok(
      notes.length >= 2 &&
        notes.every((n, k) => n > 0 && (!k || n > notes[k - 1])),
    );
    assert.ok(notes.at(-1) - notes[0] <= 12);
  }
  for (const [n, count] of [
    [60, 0],
    [72, 1],
    [84, 2],
  ])
    assert.equal((staff([n]).match(/r="1.6"/g) || []).length, count);
});
test("作曲家、肖像与作品的双向对应", () => {
  const media = JSON.parse(read("src/studio/portraits.json"));
  assert.equal(composers.length, 10);
  assert.equal(media.length, composers.length);
  assert.deepEqual(
    chronology.map((i) => +composers[i][2].slice(0, 4)),
    composers.map((row) => +row[2].slice(0, 4)).sort((a, b) => a - b),
  );
  for (const [i, composer] of composers.entries()) {
    assert.ok(existsSync("public" + portraitSrc(i)));
    if (i !== 2)
      assert.ok(
        media[i][0] && media[i][1].startsWith("https://commons.wikimedia.org/"),
      );
    for (const work of composer[5]) assert.equal(works[work][2], composer[1]);
  }
  for (const [id, work] of works.entries()) {
    assert.equal(composers[authorFor(id)][1], work[2]);
    assert.ok(!classical[id][2].startsWith("技法练习"));
  }
});
test("目录覆盖全部栏目且没有重复，知识图谱仅列出可学习的栏目", () => {
  const destination = path => path === "/library?tab=projects" ? "projects" : idForPath(path);
  const ids = (html) => [...html.matchAll(/href="([^"]+)"/g)].map(([, path]) => destination(path));
  const courses = groups.map((_, i) => "g" + i);
  const all = [...courses, "sounds", "elements", "boards", "collections", "sound-compare",
    "library", "projects", "13-1", "11-6", "11-1", "11-7"];
  assert.deepEqual(ids(directory()).sort(), all.sort());
  const progress = directory({ progress: new Set(["0-0"]) });
  assert.deepEqual(ids(progress).sort(), courses.sort());
  assert.ok(progress.includes(`<small>1 / ${inGroup(0).length}</small>`));
  for (const current of sections.flatMap(([, keys]) => keys)) {
    const html = directory({ current });
    const selected = [...html.matchAll(/href="([^"]+)" aria-current="location"/g)];
    assert.deepEqual(selected.map(([, path]) => destination(path)), [
      typeof current === "number" ? "g" + current : current,
    ]);
  }
});
test("所有栏目均可到达，所有条目均有可用的关联学习入口", () => {
  assert.equal(new Set(toolLinks).size, toolLinks.length);
  assert.equal(
    instrumentGroups.flatMap((row) => row[1]).length,
    inGroup(2).length,
  );
  for (const item of items) {
    const ids = related(item);
    assert.ok(ids.length, item.id + " 缺少相关内容");
    assert.ok(ids.every((id) => id !== item.id && byId.has(id)));
    assert.equal(ids.length, new Set(ids).size);
  }
});
test("新旧工程兼容与 MIDI 声像及音量输出", () => {
  const p = defaults();
  assert.ok(checkProject({ ...p, enabled: [true, false, false, true] }));
  assert.ok(checkProject({ ...p, enabled: undefined }));
  assert.ok(!checkProject({ ...p, enabled: ["yes", false, false, true] }));
  const raw = Buffer.from(
    midi(
      [
        {
          volume: 45,
          pan: 100,
          events: [{ n: 60, at: 0, len: 0.5, gain: 0.5 }],
        },
      ],
      90,
      4,
    ),
  );
  assert.ok(raw.includes(Buffer.from([0, 176, 7, 57, 0, 176, 10, 127])));
});
test("分音区就近匹配，演奏时保持谱面的音高与起点", () => {
  const roots = { 0: 60, 5: 57, 6: 72, 7: 60, 17: 74 };
  for (const [id, zones] of Object.entries(registers)) {
    assert.ok(zones.length > 0);
    for (let n = 21; n <= 108; n++) {
      const root = registerFor(id, n, roots[id])?.[0] ?? roots[id];
      const closest = Math.min(
        ...[roots[id], ...zones.map((z) => z[0])].map((a) => Math.abs(a - n)),
      );
      assert.equal(Math.abs(n - root), closest);
    }
  }
  for (const [i, record] of classical.entries()) {
    const notes = excerpt(i).flatMap((t) => t.events);
    const performed = interpret(i, notes, record[3]);
    performed.forEach((e, k) => {
      assert.ok(e.gain > 0 && e.gain <= 1 && e.len >= notes[k].len);
      assert.equal(e.n, notes[k].n);
      assert.equal(e.at, notes[k].at);
    });
  }
});
test("相近试听使用声学特征，不依赖文件名，忽略短片段与静音", () => {
  const sr = 16000;
  const signal = Float32Array.from(
    { length: sr * 4 },
    (_, i) =>
      Math.sin((i * 440 * 2 * Math.PI) / sr) *
      (0.3 + 0.2 * Math.sin((i * 2 * Math.PI) / 8000)),
  );
  assert.equal(soundProfile(signal.slice(0, sr * 2), sr), null);
  assert.equal(soundProfile(new Float32Array(sr * 4), sr), null);
  const spec = soundProfile(signal, sr);
  assert.deepEqual(
    soundProfile(
      signal.map((v) => v * 0.5),
      sr,
    ),
    spec,
  );
  assert.equal(catalog.length, inGroup(5).length);
  for (const [i, { values }] of catalog.entries()) {
    assert.equal(values.length, spec.length);
    assert.equal(nearestTracks(values, catalog)[0].id, i);
  }
});
test("接入和弦、鼓点与旋律时保留其他轨道，原工程可撤销", () => {
  const original = defaults(),
    pattern = ["048c", "4c", "26ae"];
  const loop = applyIdea(original, { type: "pattern", pattern, bpm: 188 });
  assert.equal(loop.bpm, 188);
  assert.deepEqual(loop.notes, original.notes);
  assert.deepEqual(
    loop.drums[3][0].map((v, i) => (v ? i : null)).filter((n) => n !== null),
    [0, 4, 8, 12],
  );
  const next = applyIdea(loop, {
    type: "chords",
    chords: ["C", "F", "G7", "C"],
    bpm: 45,
  });
  assert.deepEqual(next.drums, loop.drums);
  assert.deepEqual(next.chords, ["C", "F", "G7", "C"]);
  const tune = applyIdea(next, {
    type: "melody",
    notes: [79, 69, 67, 60, 62, 64, 67, 60],
    bpm: 99,
    voice: 2,
  });
  assert.equal(tune.notes[0][0], 79);
  assert.equal(tune.notes[3][4], 64);
  assert.equal(tune.voice, 2);
  assert.deepEqual(original, defaults());
  assert.deepEqual(tune.drums, loop.drums);
});
