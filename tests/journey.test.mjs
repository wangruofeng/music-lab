import test from "node:test";
import assert from "node:assert/strict";
import { byId } from "../src/data.js";
import { goals, route } from "../src/space/paths.js";
import { course } from "../src/studio/guide.js";
import { journey, lessonFooter } from "../src/journey.js";
import { pathFor } from "../src/routes.js";

test("六条目标路径和每日通识均可按顺序走完并返回", () => {
  function check(ids, query, back) {
    ids.forEach((id, i) => {
      const step = journey(id, new URLSearchParams(query));
      assert.equal(step.back, back);
      assert.equal(step.position, i + 1);
      assert.equal(
        step.prev?.href,
        i ? pathFor(ids[i - 1]) + "?" + query : undefined,
      );
      assert.equal(
        step.next?.href,
        i + 1 < ids.length
          ? pathFor(ids[i + 1]) +
              "?" +
              query +
              (query === "day=30"
                ? ({ "17-0": "&bring=three-notes", "11-1": "&bring=workbench" }[
                    id
                  ] ?? "")
                : "")
          : undefined,
      );
    });
  }
  goals.forEach(([, rows], i) =>
    check(
      rows.map(([id]) => id),
      "goal=" + i,
      "/library?goal=" + i,
    ),
  );
  course.forEach(([, links], i) =>
    check(
      links.split(" "),
      "day=" + (i + 1),
      pathFor("13-1") + "?day=" + (i + 1),
    ),
  );
});
test("自由浏览和无效路径不跨栏目", () => {
  for (const q of ["", "goal=99", "day=0", "goal=1", "day=oops"])
    assert.equal(journey("0-0", new URLSearchParams(q)), undefined);
  assert.match(lessonFooter(byId.get("0-0")), /basics\/melody/);
  assert.doesNotMatch(lessonFooter(byId.get("11-7")), /ear-training/);
});
test("灵感路径需要同一块板上的节奏、声音和用途", () => {
  const board = { rows: [{ id: "element:beat-back-seat" }], notes: "雨天" };
  const data = {
    musicGoal: 5,
    soundFavorites: ["a", "b"],
    musicBoards: { boards: [board] },
  };
  assert.equal(route(data).suggestion.id, "boards");
  board.rows.push({ id: "sound:windshield-rain" });
  assert.equal(route(data).suggestion.id, "17-1");
});
