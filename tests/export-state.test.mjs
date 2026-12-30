import test from "node:test";
import assert from "node:assert/strict";
import { withExportState } from "../src/studio/export-state.js";
function button() {
  const attrs = new Map(),
    classes = new Set();
  return {
    disabled: false,
    hasAttribute: (k) => attrs.has(k),
    setAttribute: (k, v) => attrs.set(k, v),
    getAttribute: (k) => attrs.get(k),
    removeAttribute: (k) => attrs.delete(k),
    classList: {
      add: (k) => classes.add(k),
      remove: (k) => classes.delete(k),
      contains: (k) => classes.has(k),
    },
  };
}
test("快速导出保留按钮内容，拒绝重复导出，出错后解除锁定", async () => {
  const b = button();
  await assert.rejects(
    withExportState(b, async () => {
      assert.equal(b.getAttribute("aria-busy"), "true");
      assert.ok(!b.classList.contains("exportPending"));
      await withExportState(b, () => assert.fail("重复导出"));
      throw new Error("失败");
    }),
    /失败/,
  );
  assert.equal(b.hasAttribute("aria-busy"), false);
  assert.equal(b.hasAttribute("aria-disabled"), false);
  assert.equal(await withExportState(b, () => 42), 42);
});
test("较慢的导出保留原布局并提示进度，不覆盖业务禁用状态", async () => {
  const b = button();
  await withExportState(b, async () => {
    await new Promise((resolve) => setTimeout(resolve, 330));
    assert.ok(b.classList.contains("exportPending"));
    assert.equal(b.getAttribute("aria-label"), "正在导出");
    b.disabled = true;
  });
  assert.ok(!b.classList.contains("exportPending"));
  assert.equal(b.hasAttribute("aria-label"), false);
  assert.equal(b.disabled, true);
});
test("尊重原生禁用和已有的无障碍状态，慢导出失败也还原原名", async () => {
  const b = button();
  b.disabled = true;
  await withExportState(b, () => assert.fail("禁用按钮不应导出"));
  b.disabled = false;
  b.setAttribute("aria-disabled", "true");
  await withExportState(b, () => assert.fail("逻辑禁用时不应导出"));
  b.setAttribute("aria-disabled", "false");
  b.setAttribute("aria-busy", "false");
  b.setAttribute("aria-label", "导出旋律");
  await assert.rejects(
    withExportState(b, async () => {
      await new Promise((resolve) => setTimeout(resolve, 320));
      assert.equal(b.getAttribute("aria-label"), "正在导出");
      throw new Error("渲染中断");
    }),
    /渲染中断/,
  );
  assert.equal(b.getAttribute("aria-label"), "导出旋律");
  assert.equal(b.getAttribute("aria-busy"), "false");
  assert.equal(b.getAttribute("aria-disabled"), "false");
  assert.ok(!b.classList.contains("exportPending"));
});
