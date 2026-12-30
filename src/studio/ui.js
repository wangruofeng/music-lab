import { pathFor } from "../routes.js";
import { escapeHtml as esc, selectControl, selectOptions as options } from "../select-control.js";
// 标准控件与页面生命周期。用户文本只通过 textContent、value 或 esc 插入。
export const seq = (n, fn = (i) => i) =>
  Array.from({ length: n }, (_, i) => fn(i));
export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
export { esc, options };
export const time = (seconds) =>
  Math.floor(seconds / 60) +
  ":" +
  String(Math.floor(seconds % 60)).padStart(2, "0");
export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export function shuffle(values) {
  const list = [...values];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}
export const paths = {
  plus: "M12 4v16M4 12h16",
  search: "M17 10a7 7 0 1 1-14 0 7 7 0 0 1 14 0ZM15 15l6 6",
  enter: "M20 5v10H4m5-5-5 5 5 5",
  play: "M7 4L20 12 7 20Z",
  stop: "M5 5H19V19H5Z",
  pause: "M6 5H9V19H6ZM15 5H18V19H15Z",
  heart: "M12 20S3 14.5 3 8.5a5 5 0 0 1 9-3 5 5 0 0 1 9 3C21 14.5 12 20 12 20Z",
  bookmark: "M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17 6 21Z",
  grid: "M3 3H10V10H3ZM14 3H21V10H14ZM3 14H10V21H3ZM14 14H21V21H14Z",
  close: "M5 5L19 19M19 5L5 19",
  back: "M20 12H4M11 5L4 12 11 19",
  next: "M4 12H20M13 5L20 12 13 19",
  volume: "M3 9H7L12 5V19L7 15H3ZM16 9Q19 12 16 15M19 6Q25 12 19 18",
  muted: "M3 9H7L12 5V19L7 15H3ZM16 10L21 15M16 15L21 10",
  check: "M4 12L9.5 17.5 20 6.5",
  repeat:
    "M3 11V9Q3 5 7 5H20L17 2M21 13V15Q21 19 17 19H4L7 22M20 5L17 8M4 19L7 16",
  download: "M12 3V15M7 10L12 15L17 10M4 15V20H20V15",
  reset: "M4.4 15.6a8.4 8.4 0 1 0 .45-8L3.5 9.5M3.5 4.4v4.1q0 1 1 1h4.1",
};
export const icon = (name) =>
  `<svg class="ui-icon" data-icon="${name}" aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[name]}" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" fill="${["play", "pause", "stop"].includes(name) ? "currentColor" : "none"}"/></svg>`;
export const btn = (id, text, style = "") =>
  `<button type="button" data-id="${id}" class="${style}">${text}</button>`;
export const player = (text = "播放") =>
  btn("listen", icon("play") + text, "primary");
export function select(key, label, list, val = 0) {
  return `<label class="field">${label}${selectControl(list, { dataId: key, label, value: val })}</label>`;
}
export function range(key, label, min, max, val, step = 1, suffix = "") {
  return `<label class="knob"><span>${label}</span><input data-id="${key}" type="range" aria-label="${label}" min="${min}" max="${max}" step="${step}" value="${val}" data-unit="${suffix}"><output>${val}${suffix}</output></label>`;
}
export const check = (id, label, checked = false) =>
  `<label class="tick"><input type="checkbox" data-id="${id}" ${checked ? "checked" : ""}>${label}</label>`;
export const toolbar = (...content) =>
  `<div class="tools">${content.join("")}</div>`;
export const note = (text) => `<p class="explain">${text}</p>`;
export const link = (id, label) =>
  `<a class="studyLink" href="${pathFor(id)}">${esc(label)}</a>`;
export const panel = (title, content) =>
  `<div class="pane"><h3>${title}</h3>${content}</div>`;
export const controls = (...html) =>
  `<div class="adjust">${html.join("")}</div>`;
export const toggle = (id, label, on = false) =>
  `<button type="button" data-id="${id}" aria-pressed="${on}">${label}</button>`;
export function paintRange(input) {
  input.style.setProperty(
    "--range-position",
    ((+input.value - input.min) / (input.max - input.min)) * 100 + "%",
  );
  if (
    input.nextElementSibling?.tagName === "OUTPUT" &&
    input.hasAttribute("data-unit")
  )
    input.nextElementSibling.value = input.value + input.dataset.unit;
}
export function saveFile(name, body, type = "application/octet-stream") {
  const url = URL.createObjectURL(new Blob([body], { type }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
export async function copy(text, button) {
  try {
    await navigator.clipboard.writeText(text);
    const orig = button.innerHTML;
    button.innerHTML = icon("check") + "已复制";
    button.disabled = true;
    setTimeout(() => {
      button.innerHTML = orig;
      button.disabled = false;
    }, 1500);
  } catch {
    const area = document.createElement("textarea");
    area.readOnly = true;
    area.value = text;
    area.setAttribute("aria-label", "请手动复制选中文字");
    button.parentElement.after(area);
    area.select();
  }
}
const transient = new Map();
// 备份也要包含容量不足时暂存的草稿。恢复只允许向持久存储完整写入。
export function storageEntries(accept) {
  const entries = new Map();
  for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);
    if(accept(key))entries.set(key,localStorage.getItem(key));
  }
  for(const [key,value] of transient)if(accept(key))entries.set(key,value);
  return entries;
}
export function clearTransient(keys){
  for(const key of keys)transient.delete(key);
}
export function read(key, fallback) {
  try {
    const stored = transient.get(key) ?? localStorage.getItem(key);
    if (!stored) return fallback;
    const value = JSON.parse(stored);
    if (
      value === null ||
      typeof value !== typeof fallback ||
      Array.isArray(value) !== Array.isArray(fallback)
    )
      return fallback;
    return value;
  } catch {
    return fallback;
  }
}
export function write(key, value) {
  const data = JSON.stringify(value);
  try {
    localStorage.setItem(key, data);
    transient.delete(key);
    return true;
  } catch {
    transient.set(key, data);
    document.dispatchEvent(new Event("storage-unavailable"));
    return false;
  }
}
export function studioSession(root) {
  const life = new AbortController();
  let sound = null;
  const $ = (selector) => root.querySelector(selector);
  const el = (key) => $('[data-id="' + key + '"]');
  const all = (selector) => Array.from(root.querySelectorAll(selector));
  const pause = () => {
    const old = sound;
    sound = null;
    old?.abort();
  };
  const begin = () => {
    pause();
    const source = new AbortController();
    sound = source;
    const dispose = (fn) => {
      if (source.signal.aborted) fn();
      else source.signal.addEventListener("abort", fn, { once: true });
    };
    const finish = () => {
      if (sound === source) pause();
    };
    const frame = (fn) => {
      let id;
      function tick() {
        if (!source.signal.aborted) {
          fn();
          if (!source.signal.aborted) id = requestAnimationFrame(tick);
        }
      }
      id = requestAnimationFrame(tick);
      dispose(() => cancelAnimationFrame(id));
    };
    return {
      signal: source.signal,
      dispose,
      finish,
      frame,
      get valid() {
        return !source.signal.aborted && !life.signal.aborted;
      },
    };
  };
  function tell(message) {
    let output = $(".notice");
    if (!output) {
      output = document.createElement("div");
      output.className = "notice";
      output.setAttribute("role", "status");
      root.prepend(output);
    }
    output.textContent = message;
    output.hidden = !message;
  }
  const handle = (err) => {
    if (life.signal.aborted || err?.name === "AbortError") return;
    pause();
    tell(err?.message || "操作未完成，请重试。");
  };
  const on = (element, event, fn, opts = {}) => {
    const target = typeof element === "string" ? el(element) : element;
    target.addEventListener(
      event,
      (e) => {
        try {
          const result = fn(e, target);
          if (result?.catch) result.catch(handle);
        } catch (error) {
          handle(error);
        }
      },
      { ...opts, signal: life.signal },
    );
  };
  const html = (content) => {
    root.innerHTML = content;
    all("input[type=range]").forEach(paintRange);
  };
  on(
    root,
    "input",
    (e) => {
      if (e.target.type === "range") paintRange(e.target);
    },
    { capture: true },
  );
  return {
    root,
    html,
    $,
    el,
    all,
    on,
    tell,
    begin,
    pause,
    handle,
    signal: life.signal,
    click: (key, fn) => on(key, "click", fn),
    val: (key) => el(key).value,
    num: (key) => +el(key).value,
    active: () => !!sound,
    dispose: (fn) => life.signal.addEventListener("abort", fn, { once: true }),
    interrupt() {
      root.dispatchEvent(new Event("studio-pause"));
      pause();
    },
    close() {
      life.abort();
      pause();
    },
  };
}
export function listening(s, run, key = "listen", stopLabel = "停止") {
  const b = s.el(key);
  if (!b) return;
  const initial = b.innerHTML;
  b.innerHTML = icon(stopLabel === "暂停" ? "pause" : "stop") + stopLabel;
  b.setAttribute("aria-pressed", "true");
  run.dispose(() => {
    b.innerHTML = initial;
    b.setAttribute("aria-pressed", "false");
  });
}
export function canvas2d(canvas, height) {
  const w = Math.max(1, Math.floor(canvas.getBoundingClientRect().width)),
    scale = Math.min(devicePixelRatio || 1, 2);
  if (
    canvas.width !== Math.round(w * scale) ||
    canvas.height !== Math.round(height * scale)
  ) {
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(height * scale);
    canvas.style.height = height + "px";
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.clearRect(0, 0, w, height);
  return { ctx, w, h: height };
}
export function observe(s, node, draw) {
  const ro = new ResizeObserver(draw);
  ro.observe(node);
  s.dispose(() => ro.disconnect());
  draw();
}
export function peaks(
  canvas,
  buffer,
  color = "#387969",
  height = 58,
  from = 0,
  to = 1,
) {
  const { ctx, w, h } = canvas2d(canvas, height);
  const data = buffer.getChannelData(0);
  const stride = Math.max(1, ((to - from) * data.length) / w);
  ctx.fillStyle = color;
  for (let x = 0; x < w; x += 2) {
    const left = Math.floor(from * data.length + x * stride);
    let max = 0;
    for (let j = left; j < left + stride * 2 && j < data.length; j++)
      max = Math.max(max, Math.abs(data[j]));
    const size = Math.max(1, Math.min(1, max * 1.8) * (h - 3));
    ctx.fillRect(x, (h - size) / 2, 1.4, size);
  }
}
