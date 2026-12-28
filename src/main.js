import { diagram } from "./theory";
import "./range-control.css";
import "./style.css";
import { groups, items } from "./data";
import { art, colors } from "./art";
import { lab, stop } from "./lab";
const main = document.querySelector("main"),
  search = document.querySelector("input[type=search]");
const done = new Set(JSON.parse(localStorage.musicProgress || "[]"));
function update() {
  document.querySelector("#progress").textContent =
    "已学 " + done.size + " / " + items.length;
}
function cards(list) {
  return (
    '<div class="cards">' +
    list
      .map(
        (x) =>
          `<a href="#${x.id}" style="--bg:${x.g === 2 ? "#fafafa" : colors[x.i % 6]}"><div>${art(x)}</div><strong>${x.name} ${done.has(x.id) ? "✓" : ""}</strong><small>${x.en}</small></a>`,
      )
      .join("") +
    "</div>"
  );
}
function render() {
  stop();
  document.onkeydown = null;
  update();
  const hash = location.hash.slice(1),
    q = search.value.trim().toLowerCase();
  const item = items.find((x) => x.id === hash),
    g = item?.g ?? groups.findIndex((_, i) => hash === "g" + i);
  document.title =
    (item?.name || groups[g] || "看见音乐，听懂音乐") + " · Music Lab";
  main.innerHTML =
    "<nav>" +
    ["探索", ...groups]
      .map(
        (name, k) =>
          `<a class="${!q && g === k - 1 ? "active" : ""}" href="#${k ? "g" + (k - 1) : ""}">${name}</a>`,
      )
      .join("") +
    "</nav><article></article>";
  document
    .querySelector(".active")
    ?.scrollIntoView({ inline: "center", block: "nearest" });
  const page = document.querySelector("article");
  if (q) {
    const list = items.filter((x) =>
      (x.name + x.en + x.tip + groups[x.g]).toLowerCase().includes(q),
    );
    page.innerHTML =
      "<h2>搜索结果 · " +
      list.length +
      "</h2>" +
      (list.length ? cards(list) : "换个词试试，例如「钢琴」或「节拍」。");
    return;
  }
  if (item) {
    const pos = items.indexOf(item);
    const draw = () => {
      document.querySelector("#done").textContent = done.has(hash)
        ? "✓ 已学完"
        : "标记学完";
      update();
    };
    page.innerHTML = `<section><a href="#g${g}">← ${groups[g]}</a><h1>${item.name}</h1><small>${item.en}</small><p>${item.tip}</p><div id="lab"></div><footer>${pos ? '<a href="#' + items[pos - 1].id + '">← 上一项</a>' : ""}<button id="done"></button>${pos + 1 < items.length ? '<a href="#' + items[pos + 1].id + '">下一项 →</a>' : ""}</footer></section>`;
    draw();
    document.querySelector("#done").onclick = () => {
      if (done.has(hash)) done.delete(hash);
      else done.add(hash);
      localStorage.musicProgress = JSON.stringify([...done]);
      draw();
    };
    lab(item);
    if (g === 3)
      document
        .querySelector("#lab")
        .insertAdjacentHTML("afterend", diagram(item.i));
    return;
  }
  if (g >= 0) {
    const list = items.filter((x) => x.g === g);
    page.innerHTML =
      "<h2>" + groups[g] + " · " + list.length + "</h2>" + cards(list);
    return;
  }
  page.innerHTML =
    `<div class="hero"><div><small>MUSIC LAB　 /　 01</small><h1>一首音乐，有几层？</h1><p>先听完整的四个声部，再关掉鼓组或低音。<br>你还能跟着音乐打拍子吗？</p><a class="link" href="#0-0">从第一课开始　→</a></div><div id="lab"></div></div>` +
    [
      [2, [0, 5, 9, 18, 23]],
      [6, [0, 2, 3, 4, 5]],
      [0, [1, 2, 3, 4, 5]],
      [5, [0, 1, 3, 5, 9]],
    ]
      .map(
        ([n, ids]) =>
          "<h2>" +
          groups[n] +
          '<a href="#g' +
          n +
          '">查看全部　→</a></h2>' +
          cards(ids.map((i) => items.find((x) => x.g === n && x.i === i))),
      )
      .join("");
  lab(items[0]);
}
window.onhashchange = () => {
  search.value = "";
  render();
  scrollTo(0, 0);
};
document.onclick = (e) => {
  if (e.target.closest("a")?.hash === location.hash && search.value) {
    search.value = "";
    render();
  }
};
search.oninput = render;
window.onpagehide = stop;
document.addEventListener("visibilitychange", () => {
  if (document.hidden) stop();
});
render();
