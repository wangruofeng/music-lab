import { byId } from "../data.js";
import { instrumentUrl, trackUrl, registerMedia } from "./audio.js";
import { icon } from "./ui.js";

export function previewButton(item) {
  return `<button class="cardListen" data-preview="${item.id}" type="button" aria-pressed="false" aria-label="试听${item.name}" title="试听${item.name}">${icon("play")}</button>`;
}
// 列表按点击加载原始 MP3，避免预先解码数十个音频缓冲区。
export function cardAudio(root, pause) {
  let current;
  function end() {
    if (!current) return;
    const { player, button, detach, label } = current;
    current = null;
    player.pause();
    player.removeAttribute("src");
    player.load();
    detach();
    button.innerHTML = icon("play");
    button.ariaPressed = "false";
    button.title = label;
    button.setAttribute("aria-label", label);
    button.style.removeProperty("--elapsed");
  }
  root.addEventListener("click", async (event) => {
    const b = event.target.closest("[data-preview]");
    if (!b) return;
    if (b === current?.button) {
      end();
      return;
    }
    pause();
    const item = byId.get(b.dataset.preview);
    const player = new Audio(
      item.g === 2 ? instrumentUrl(item.i) : trackUrl(item.i),
    );
    const detach = registerMedia(player);
    const label = "试听" + item.name;
    current = { player, button: b, detach, label };
    b.title = "停止试听" + item.name;
    b.setAttribute("aria-label", b.title);
    b.innerHTML = icon("stop");
    b.ariaPressed = "true";
    player.onended = () => {
      if (current?.player === player) end();
    };
    player.ontimeupdate = () => {
      if (current?.player === player && player.duration)
        b.style.setProperty(
          "--elapsed",
          (100 * player.currentTime) / player.duration + "%",
        );
    };
    try {
      await player.play();
    } catch {
      if (current?.player !== player) return;
      end();
      b.innerHTML = icon("reset");
      b.title = "加载失败，重试" + label;
      b.setAttribute("aria-label", b.title);
    }
  });
  // 切换筛选、收藏标签时，正在播放的卡片可能从列表中移除。
  function cleanup() {
    if (current && !current.button.isConnected) end();
  }
  root.addEventListener("change", cleanup);
  root.addEventListener("reset", () => queueMicrotask(cleanup));
  root.addEventListener("click", cleanup);
  return end;
}
