// 不替换按钮内容，不改原生 disabled。音轨重建、静音等业务状态由页面管理。
export async function withExportState(button, run) {
  if (
    button.disabled ||
    button.getAttribute("aria-disabled") === "true" ||
    button.getAttribute("aria-busy") === "true"
  )
    return;

  const previous = new Map();
  function set(name, value) {
    previous.set(name, button.getAttribute(name));
    button.setAttribute(name, value);
  }
  set("aria-busy", "true");
  set("aria-disabled", "true");
  const timer = setTimeout(() => {
    set("aria-label", "正在导出");
    button.classList.add("exportPending");
  }, 300);
  try {
    return await run();
  } finally {
    clearTimeout(timer);
    button.classList.remove("exportPending");
    for (const [name, value] of previous) {
      if (value == null) button.removeAttribute(name);
      else button.setAttribute(name, value);
    }
  }
}
