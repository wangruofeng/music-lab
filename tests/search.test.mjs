import test from "node:test";
import assert from "node:assert/strict";
import {
  highlight,
  keywords,
  searchCatalog,
  searchIndex,
} from "../src/search.js";

const find = (q) => searchCatalog(keywords(q));
const ids = (q) => find(q).map(({ item }) => item.id);

test("空搜索不构建索引，首次输入后复用同一份索引", () => {
  let calls = 0;
  const query = searchIndex(["piano", "guitar"], (name) => {
    calls++;
    return [name];
  });
  assert.equal(query([]).length, 2);
  assert.equal(calls, 0);
  assert.equal(query(["piano"])[0].item, "piano");
  assert.equal(calls, 2);
  assert.equal(query(["guitar"])[0].item, "guitar");
  assert.equal(calls, 2);
});

test("名称精确匹配优先，其次是名称包含，再到正文", () => {
  assert.equal(ids("节奏")[0], "0-2");
  const piano = ids("钢琴");
  assert.ok(piano.indexOf("6-0") < piano.indexOf("5-0"));
  assert.ok(piano.slice(0, 5).includes("6-0"));
  assert.equal(new Set(piano).size, piano.length);
});

test("中英混合、多关键词和音乐元数据检索", () => {
  assert.deepEqual(ids("  钢琴  爵士 钢琴 "), ids("爵士 钢琴"));
  assert.ok(ids("爵士 钢琴").includes("5-23"));
  assert.deepEqual(ids("钢琴 工具箱"), ["6-0"]);
  assert.ok(ids("木管 Flute").includes("2-14"));
  assert.ok(ids("bEEthoven").includes("14-1"));
  assert.ok(ids("adagio").includes("6-1"));
  assert.ok(ids("LoFi").includes("5-12"));
  assert.ok(ids("ｆｕｒ elise").includes("14-0"));
  assert.deepEqual(ids("无此词条"), []);
});

test("高亮保留原字形并转义特殊字符", () => {
  assert.equal(highlight("Lo-Fi", keywords("lofi")), "<mark>Lo-Fi</mark>");
  assert.equal(
    highlight("Für Elise", keywords("fur")),
    "<mark>Für</mark> Elise",
  );
  assert.equal(highlight("R&B", keywords("r&b")), "<mark>R&amp;B</mark>");
  assert.equal(highlight("<script>", keywords("[")), "&lt;script&gt;");
  assert.deepEqual(keywords("  "), []);
});

test("公开页面和任务搜索优先于介绍文字，保留原条目且不重复", () => {
  for (const [term, first] of [
    ["灵感板", "boards"],
    ["我的作品", "projects"],
    ["视频配乐", "9-2"],
    ["零基础", "g0"],
    ["做一首歌", "11-5"],
    ["录音", "11-6"],
    ["声音图鉴", "sounds"],
    ["节拍器", "6-1"],
    ["编曲", "goal3"],
  ]) {
    const found = ids(term);
    assert.equal(found[0], first, term);
    assert.equal(new Set(found).size, found.length);
  }
  assert.deepEqual(ids("编曲").slice(0, 3), ["goal3", "11-1", "11-7"]);
  assert.equal(find("我的作品")[0].item.href, "/library?tab=projects");
  assert.equal(find("编曲")[0].item.href, "/library?goal=3");
});
