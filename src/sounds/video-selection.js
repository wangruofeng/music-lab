import { categories } from "./categories.js";
import waves from "./waves.json" with { type: "json" };

function drawCover(canvas, rows) {
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#103d35";
  ctx.fillRect(0, 0, 1920, 1080);
  const lime = "#d9f993";
  function text(value, y, size, color = "#fffdf4") {
    ctx.fillStyle = color;
    ctx.font = "bold " + size + 'px Arial, "PingFang SC", sans-serif';
    ctx.fillText(value, 128, y, 1664);
  }
  text("Music Lab     /     声音图鉴", 145, 56, lime);
  if (!rows.length) {
    text("请选择要导出的声音", 580, 104);
    return;
  }
  text(
    rows.length === 1 ? rows[0].name : rows.length + " 条声音收藏",
    415,
    180,
  );
  const names = rows
    .slice(0, 3)
    .map((s) => s.name)
    .join("  ·  ");
  text(
    rows.length === 1 ? rows[0].en : names + (rows.length > 3 ? "  …" : ""),
    552,
    66,
  );
  const colors = [lime, "#85dec7", "#ffc18a"];
  for (let i = 0; i < 144; i++) {
    const position = (i * rows.length) / 144;
    const wave = waves[rows[Math.floor(position)].slug].wave;
    const h = 12 + wave[Math.floor((position % 1) * wave.length)] * 2.9;
    ctx.fillStyle = colors[Math.floor(position) % colors.length];
    ctx.beginPath();
    ctx.roundRect(128 + i * 11.6, 815 - h / 2, 8, h, 4);
    ctx.fill();
  }
}

export function selectSounds(page, rows, onExport) {
  const dialog = document.createElement("dialog");
  dialog.className = "videoSelection";
  dialog.setAttribute("aria-labelledby", "videoTitle");
  dialog.innerHTML = `<h2 id="videoTitle">导出演示视频</h2>
    <div class="videoOptions">
      <section><label><input type="checkbox" checked>全选</label>
        <div class="videoChoices">${rows.map((s) => `<label><input type="checkbox" checked>${s.name}<small>${categories[s.category].name}</small></label>`).join("")}</div>
      </section>
      <div><canvas width="1920" height="1080" aria-label="视频封面预览"></canvas>
        <p>封面展示 2 秒，随后按列表顺序播放原声。</p>
        <small>MP4　·　1080p　·　30 fps</small></div>
    </div>
    <footer><span role="status"></span><button>取消</button><button>导出视频</button></footer>`;
  const [all, ...boxes] = dialog.querySelectorAll("input");
  const [cancel, confirm] = dialog.querySelectorAll("button");
  const canvas = dialog.querySelector("canvas");
  let selected;
  function update() {
    selected = rows.filter((_, i) => boxes[i].checked);
    all.checked = selected.length === rows.length;
    all.indeterminate = selected.length > 0 && !all.checked;
    confirm.disabled = !selected.length;
    dialog.querySelector("span").textContent =
      "已选 " + selected.length + " / " + rows.length;
    drawCover(canvas, selected);
  }
  all.onchange = () => boxes.forEach((box) => (box.checked = all.checked));
  dialog.onchange = update;
  cancel.onclick = () => dialog.close();
  confirm.onclick = () => {
    dialog.close();
    onExport(selected, canvas);
  };
  dialog.onclose = () => dialog.remove();
  page.append(dialog);
  update();
  dialog.showModal();
}
