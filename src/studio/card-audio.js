import { elementById } from "../elements/catalog.js";
import { byId } from "../data.js";
import { phrase, instrumentUrl, trackUrl, registerMedia } from "./audio.js";
import { icon, studioSession } from "./ui.js";
import { soundById, canUse } from "../sounds/catalog.js";
import { remember } from "../sounds/shelf.js";

export const previewItem = (id) => byId.get(id) ?? soundById.get(id);

export function previewUrl(item) {
  if (item.g === 2) return instrumentUrl(item.i);
  if (item.g === 5) return trackUrl(item.i);
  // 首页与搜索也通过此函数判断普通学习卡片是否有试听。
  return canUse(item, "preview") ? soundById.get(item.id).src : undefined;
}

export function previewButton(item) {
  return `<button class="cardListen" data-preview="${item.id}" type="button" aria-pressed="false" aria-label="试听${item.name}" title="试听${item.name}">${icon("play")}</button>`;
}
// 列表按点击加载原始 MP3，避免预先解码数十个音频缓冲区。
export function cardAudio(root, pause) {
  let current;
  function end() {
    if (!current) return;
    const { player, button, detach, label, session } = current;
    current = null;
    const row = button.closest("[data-sound]");
    if (row) {
      row.querySelector("[data-seek]").value = 0;
      row.style.removeProperty("--played");
    }
    session?.close();
    if (player) {
      player.pause();
      player.removeAttribute("src");
      player.load();
      detach();
    }
    button.innerHTML = icon("play");
    button.ariaPressed = "false";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.style.removeProperty("--elapsed");
  }
  root.addEventListener("click", (event) => {
    const loop = event.target.closest("[data-loop]");
    if (loop) {
      const on = loop.ariaPressed !== "true";
      loop.ariaPressed = String(on);
      if (current?.button.closest("[data-sound]")?.contains(loop))
        current.player.loop = on;
    }
    const b = event.target.closest("[data-preview]");
    if (b) start(b);
  });
  root.addEventListener("input", (event) => {
    const seek = event.target.closest("[data-sound] [data-seek]");
    if (!seek) return;
    start(
      seek.closest("[data-sound]").querySelector("[data-preview]"),
      Number(seek.value),
    );
  });
  async function start(b, position) {
    if (b === current?.button) {
      if (position != null) {
        current.seek(position);
        return;
      }
      end();
      return;
    }
    pause();
    const element = elementById.get(b.dataset.preview);
    if (element) {
      const session = studioSession(b.parentElement);
      current = { session, button: b, label: "试听" + element.name };
      b.title = "停止试听" + element.name;
      b.setAttribute("aria-label", b.title);
      b.innerHTML = icon("stop");
      b.ariaPressed = "true";
      try {
        const { excerpt } = await import("../elements/preview.js");
        if (session.signal.aborted) return;
        const { events, span } = excerpt(element);
        await phrase(session, events, {
          bpm: element.bpm,
          beats: span,
          onEnd: () => {
            if (current?.session === session) end();
          },
        });
      } catch {
        if (current?.session !== session) return;
        end();
        b.title = "加载失败，重试试听" + element.name;
        b.setAttribute("aria-label", b.title);
      }
      return;
    }
    const item = previewItem(b.dataset.preview);
    const url = item && previewUrl(item);
    if (!url) return;
    const player = new Audio(url);
    const row = b.closest("[data-sound]");
    if (row)
      player.loop = row.querySelector("[data-loop]").ariaPressed === "true";
    function seek(seconds) {
      if (player.readyState) player.currentTime = seconds;
      else
        player.onloadedmetadata = () => {
          player.currentTime = seconds;
        };
    }
    if (position != null) seek(position);
    const detach = registerMedia(player);
    const label = "试听" + item.name;
    current = { player, button: b, detach, label, seek };
    b.title = "停止试听" + item.name;
    b.setAttribute("aria-label", b.title);
    b.innerHTML = icon("stop");
    b.ariaPressed = "true";
    player.onended = () => {
      if (current?.player !== player)return;
      end();
      b.dispatchEvent(new Event("preview-ended",{bubbles:true}));
    };
    player.ontimeupdate = () => {
      if (current?.player !== player || !player.duration) return;
      const progress = (100 * player.currentTime) / player.duration + "%";
      b.style.setProperty("--elapsed", progress);
      if (row) {
        row.style.setProperty("--played", progress);
        row.querySelector("[data-seek]").value = player.currentTime;
      }
    };
    try {
      await player.play();
      if (current?.player === player && soundById.has(item.id))
        remember(item.id);
    } catch {
      if (current?.player !== player) return;
      end();
      b.innerHTML = icon("reset");
      b.title = "加载失败，重试" + label;
      b.setAttribute("aria-label", b.title);
    }
  }
  // 切换筛选、收藏标签时，正在播放的卡片可能从列表中移除。
  function cleanup() {
    if (current && !current.button.isConnected) end();
  }
  root.addEventListener("change", cleanup);
  root.addEventListener("reset", () => queueMicrotask(cleanup));
  root.addEventListener("click", cleanup);
  return end;
}
