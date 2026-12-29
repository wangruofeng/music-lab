import test from "node:test";
import assert from "node:assert/strict";
import { groups, items, inGroup } from "../src/data.js";
import { canonicalURL, groupPath, idForPath, pathFor } from "../src/routes.js";

const url = (path) => new URL(path, "http://localhost");

test("全部栏目、条目和个人页都有唯一的语义路径，旧书签可直接转换", () => {
  assert.equal(groupPath(-1), "/");
  assert.equal(pathFor("library"), "/library");
  assert.equal(pathFor("7-1"), "/genre-lab/compare");
  assert.equal(pathFor("2-5"), "/instruments/violin");
  assert.equal(pathFor("5-22"), "/genres/cool-jazz");
  for (const [g] of groups.entries()) {
    assert.match(groupPath(g), /^\/[a-z]+(?:-[a-z]+)*$/);
    assert.throws(() => pathFor(g + "-" + inGroup(g).length));
  }
  for (const { id, g } of items) {
    const path = pathFor(id);
    assert.ok(path.startsWith(groupPath(g) + "/"), path);
    assert.match(path, /^\/[a-z-]+\/[a-z0-9]+(?:-[a-z0-9]+)*$/);
    assert.doesNotMatch(path, /\/\d+-\d+$/);
  }
  const ids = [
    "",
    "library",
    ...groups.map((_, g) => "g" + g),
    ...items.map((x) => x.id),
  ];
  for (const id of ids) {
    const path = pathFor(id);
    assert.equal(idForPath(path), id);
    assert.equal(canonicalURL(url(path)), undefined);
    if (id) assert.equal(canonicalURL(url("/#" + id)), path);
  }
});

test("规范化保留查询参数、普通锚点，忽略未知路径与媒体文件", () => {
  assert.equal(
    canonicalURL(url("/?ref=share#7-1")),
    "/genre-lab/compare?ref=share",
  );
  assert.equal(
    canonicalURL(url("/genres/pop/?ref=test#lab")),
    "/genres/pop?ref=test#lab",
  );
  assert.equal(canonicalURL(url("/genres/pop#lab")), undefined);
  for (const path of [
    "/unknown",
    "/genres/0.mp3",
    "/instruments/2.webp",
    "/7-1",
  ]) {
    assert.equal(idForPath(path), undefined);
    assert.equal(canonicalURL(url(path)), undefined);
  }
});
