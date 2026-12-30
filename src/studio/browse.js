import { icon } from "./ui.js";
import { addPin, pin } from "../elements/boards.js";

// 返回时先重建此前展开的批次，再由路由恢复滚动位置。
export function batches(list, render, afterAppend) {
  const size = 48;
  const more = document.createElement("button");
  more.className = "loadMore";
  list.after(more);
  let items = [],
    shown = 0,
    initial = true;
  function append(limit) {
    const start = shown;
    shown = Math.min(limit, items.length);
    list.insertAdjacentHTML(
      "beforeend",
      items
        .slice(start, shown)
        .map((x, i) => render(x, start + i))
        .join(""),
    );
    more.hidden = shown === items.length;
    more.textContent =
      "再显示 " +
      Math.min(size, items.length - shown) +
      " 条 · 已显示 " +
      shown +
      " / " +
      items.length;
    history.replaceState({ ...history.state, shown }, "");
    afterAppend?.();
  }
  more.onclick = () => {
    const start = shown;
    append(shown + size);
    list.children[start]
      ?.querySelector("button")
      ?.focus({ preventScroll: true });
  };
  return {
    reset(rows, empty) {
      // 从长列表中段改筛选时，第一条新结果应出现在固定筛选栏下方。
      if (!initial && list.getBoundingClientRect().top < 0) {
        const controls = list.parentElement.querySelector(
          ".soundControls, .elementFilters",
        );
        if (controls && getComputedStyle(controls).position === "sticky") {
          const first = list.getBoundingClientRect().top;
          window.scrollBy(0, first - controls.offsetHeight - 48);
        }
      }
      items = rows;
      list.innerHTML = items.length ? "" : empty;
      shown = 0;
      append(
        initial ? Math.max(size, Number(history.state?.shown) || 0) : size,
      );
      initial = false;
    },
    at(i) {
      if (i < 0 || i >= items.length) return;
      if (i >= shown) append(Math.ceil((i + 1) / size) * size);
      return list.children[i].querySelector("button");
    },
    get length() {
      return items.length;
    },
  };
}

export function quickButton(item) {
  const label = "加入灵感板 · " + item.name;
  return `<button data-quick="${item.id}" aria-label="${label}" title="${label}">${icon("plus")}</button>`;
}
export function quickPin(button, status) {
  const result = addPin(pin(button.dataset.quick), button);
  button.innerHTML = icon("check");
  button.ariaLabel = button.title = result;
  status.textContent = result;
}
