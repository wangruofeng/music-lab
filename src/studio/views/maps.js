import { sceneProject, treatments, versionLabels } from "../scene-studies.js";
import { projectScore } from "../project.js";
import { inGroup } from "../../data.js";
import { genres } from "../../genres.js";
import { historyEdges } from "../relationships.js";
import {
  btn,
  toolbar,
  select,
  note,
  options,
  clamp,
  player,
  link,
  toggle,
} from "../ui.js";
import { trackUrl, playFile, phrase } from "../audio.js";
import { studyLink, recent } from "../shelf.js";
import { carry } from "../transfer.js";

const list = inGroup(5);
const distinct = (field) => [...new Set(genres.map((g) => g[field]))];
const families = distinct("family");
const regionCoords = {
  美国: [-98, 39],
  法国: [2, 46],
  英国: [-3, 55],
  牙买加: [-77, 18],
  巴西: [-47, -17],
  加勒比地区: [-65, 14],
  尼日利亚: [8, 9],
  加纳: [-2, 7],
  刚果地区: [16, -4],
  拉普拉塔河流域: [-57, -35],
  多米尼加: [-71, 19],
  哥伦比亚: [-74, 5],
  西班牙: [-4, 39],
  挪威: [9, 64],
  日本: [139, 36],
  欧洲: [20, 52],
};
function chooser(s, ids, chosen) {
  const slot = s.el("collection");
  if (!ids.length) {
    slot.innerHTML = note("没有匹配项，试试其他条件。");
    return;
  }
  slot.innerHTML = `<div class="tools genreChoices">${ids.map((i) => `<button data-index="${i}" aria-pressed="${i === chosen}">${list[i].name}</button>`).join("")}</div><div data-id="preview"></div>`;
  function show(id) {
    const g = genres[id];
    s.pause();
    slot
      .querySelectorAll("[data-index]")
      .forEach((b) => b.setAttribute("aria-pressed", +b.dataset.index === id));
    s.el("preview").innerHTML = `<div class="stylePreview">
  <img src="/genres/${id}-sm.webp" alt="">
  <div><strong>${list[id].name} · ${list[id].en}</strong><p>${g.listen}</p>${toolbar(player("试听"), link("5-" + id, "查看档案"))}</div></div>`;
    s.el("listen").onclick = () =>
      s.active() ? s.pause() : playFile(s, trackUrl(id)).catch(s.handle);
  }
  slot.onclick = (e) => {
    const b = e.target.closest("[data-index]");
    if (b) show(+b.dataset.index);
  };
  show(ids.includes(chosen) ? chosen : ids[0]);
}
function history(s) {
  const years = distinct("era").sort(),
    regions = distinct("region");
  s.html(`<div class="pane">
 ${toolbar(toggle("year", "时间轴", true), toggle("place", "世界地图"))}
 <div data-id="map"></div><div data-id="collection"></div>
 </div>${note("部分曲风跨越多个地域，互联网、国际与欧美单列。地图为示意，底图来自 " + '<a class="link" href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener">Natural Earth</a>。')}`);
  function draw(mode, chosen) {
    s.pause();
    const year = mode === "era",
      keys = year ? years : regions;
    s.el("year").setAttribute("aria-pressed", year);
    s.el("place").setAttribute("aria-pressed", !year);
    const matches = (k) =>
      list.filter((x) => genres[x.i][mode] === k).map((x) => x.i);
    s.el("map").innerHTML = year
      ? `<div class="eraBars">${keys.map((k, i) => `<button title="${k}" data-map="${i}" aria-pressed="${k === chosen}"><b>${matches(k).length}<span class="sr"> 种曲风，</span></b><i style="height:${6 + matches(k).length * 7}px"></i>${k.slice(0, 4)}<span class="sr">${k.slice(4)}</span></button>`).join("")}</div>`
      : `<div class="world">${keys
          .map((k, i) => {
            const coords = regionCoords[k];
            if (!coords) return "";
            return `<button style="left:${(coords[0] + 180) / 3.6}%;top:${(90 - coords[1]) / 1.8}%" data-map="${i}" aria-label="${k}" title="${k}" aria-pressed="${k === chosen}"></button>`;
          })
          .join(
            "",
          )}</div>${toolbar(...keys.map((k, i) => `<button data-map="${i}" aria-pressed="${k === chosen}">${k}</button>`))}`;
    s.el("map").insertAdjacentHTML(
      "beforeend",
      `<h3>${chosen} · ${matches(chosen).length} 种</h3>`,
    );
    if (year) {
      const bars = s.$(".eraBars"),
        b = bars.querySelector("[aria-pressed=true]");
      bars.scrollLeft =
        b.offsetLeft -
        bars.offsetLeft -
        bars.clientWidth / 2 +
        b.offsetWidth / 2;
    }
    s.el("map").onclick = (e) => {
      const target = e.target.closest("[data-map]");
      if (target) draw(mode, keys[+target.dataset.map]);
    };
    chooser(s, matches(chosen));
  }
  s.click("year", () => draw("era", "1970 年代"));
  s.click("place", () => draw("region", "巴西"));
  draw("era", "1970 年代");
}
const palette = [
  "#327964",
  "#8a5775",
  "#ad6940",
  "#4e69a6",
  "#32738a",
  "#816194",
];
function genresGraph(s) {
  const filters = [
    ["family", "分类"],
    ["era", "年代"],
    ["region", "地区"],
  ];
  s.html(`<div class="pane genreNetwork">
 ${toolbar(
   ...filters.map(([field, label]) =>
     select(
       field,
       label,
       [
         ["", "全部"],
         ...distinct(field)
           .sort()
           .map((v) => [v, v]),
       ],
       "",
     ),
   ),
   btn("clear", "清空筛选"),
 )}
 <div class="tools graphTop">${select(
   "focus",
   "定位曲风",
   list.map((x) => x.name),
   5,
 )}${btn("zoomOut", "缩小")}${btn("zoomIn", "放大")}${btn("home", "复位")}</div>
 <div class="mapSurface"><svg class="network" role="group" aria-label="曲风关系图" viewBox="0 0 960 550"><g class="viewport"></g></svg></div>
 <div class="legend"><span>● 曲风</span><span>— 对比听听</span><span>→ 历史线索</span><span data-id="count"></span></div>
 <div data-id="inspector"></div></div>
 ${note("点击分类名放大该组，点击圆点查看曲风。可以拖动节点和画布。虚线连接适合对比的曲风，箭头表示有资料支持的历史线索。")}
 <details><summary>查看全部历史线索与资料</summary><div data-id="references"></div></details>`);
  let active = recent[1]?.startsWith("5-") ? Number(recent[1].slice(2)) : 5,
    ids = [],
    scale = 1,
    dx = 0,
    dy = 0,
    drag = null,
    width = 960,
    height = 550;
  const svg = s.$(".network"),
    layer = s.$(".viewport");
  const positions = new Map();
  const project = (e) =>
    new DOMPoint(e.clientX, e.clientY).matrixTransform(
      svg.getScreenCTM().inverse(),
    );
  function transform() {
    layer.setAttribute("transform", `translate(${dx} ${dy}) scale(${scale})`);
  }
  function zoom(f, x = width / 2, y = height / 2) {
    const next = clamp(scale * f, 0.7, 6);
    dx = x - ((x - dx) * next) / scale;
    dy = y - ((y - dy) * next) / scale;
    scale = next;
    transform();
  }
  function refs(edges) {
    return edges
      .map(
        ([a, b, type, why, [source, url]]) =>
          `<div class="origin"><div>${studyLink("5-" + a)} → ${studyLink("5-" + b)} <small>${type}</small></div><p>${why} <a class="link" target="_blank" rel="noopener" href="${url}">${source}</a></p></div>`,
      )
      .join("");
  }
  s.el("references").innerHTML = refs(historyEdges);
  function layout() {
    positions.clear();
    const groups = families
      .map((family, i) => ({
        family,
        i,
        keys: ids.filter((id) => genres[id].family === family),
      }))
      .filter((g) => g.keys.length);
    const compact = svg.clientWidth < 650;
    const cols =
      groups.length <= 1
        ? 1
        : groups.length <= 4
          ? 2
          : compact || groups.length <= 9
            ? 3
            : 5;
    const rows = Math.max(1, Math.ceil(groups.length / cols));
    width = compact ? 498 : 960;
    height = compact ? Math.max(400, rows * 146) : 550;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    const labels = [];
    for (const [index, { family, keys, i }] of groups.entries()) {
      const cx = (((index % cols) + 0.5) * width) / cols,
        cy = ((Math.floor(index / cols) + 0.5) * height) / rows;
      const size = compact ? 19 : 15;
      labels.push(
        `<text data-family="${family}" x="${cx}" y="${cy + 5}" text-anchor="middle" fill="${palette[i % 6]}" font-size="${size}" font-weight="600">${family}</text>`,
      );
      keys.forEach((key, k) => {
        const a = (k * Math.PI * 2) / keys.length - Math.PI / 2;
        const rx = Math.min((width / cols) * 0.4, 170),
          ry = Math.min((height / rows) * 0.4, 140);
        positions.set(key, {
          x: cx + Math.sin(a) * rx,
          y: cy + Math.cos(a) * ry,
          color: palette[i % 6],
        });
      });
    }
    layer.innerHTML = `<g class="connections"></g>${labels.join("")}<g class="points"></g><g class="tags"></g>`;
    s.$(".points").innerHTML = ids
      .map(
        (id) =>
          `<g data-point="${id}"><title>${list[id].name}</title><circle r="12" fill="transparent"/><circle r="7" stroke="white" stroke-width="1.5" fill="${positions.get(id).color}"/></g>`,
      )
      .join("");
    for (const node of s.all("[data-point]")) {
      const { x, y } = positions.get(+node.dataset.point);
      node.setAttribute("transform", `translate(${x} ${y})`);
    }
  }
  function drawEdges() {
    const p = positions.get(active);
    if (!p) return;
    const neighbors = genres[active].related.split(" ").map(Number);
    const historical = historyEdges.filter(
      ([a, b]) => a === active || b === active,
    );
    const lines = [];
    function connect(a, b, arrow) {
      const u = positions.get(a),
        v = positions.get(b);
      if (!u || !v) return;
      const angle = Math.atan2(v.y - u.y, v.x - u.x);
      const x = v.x - 13 * Math.cos(angle),
        y = v.y - 13 * Math.sin(angle);
      lines.push(
        `<path d="M${u.x} ${u.y} L${x} ${y}" stroke="${arrow ? "#276c58" : "#888"}" stroke-width="${arrow ? 2 : 1.5}" ${arrow ? "" : 'stroke-dasharray="5 3"'}/>`,
      );
      if (arrow)
        lines.push(
          `<path transform="translate(${x} ${y}) rotate(${(angle * 180) / Math.PI})" fill="#276c58" d="M0 0L-9 -4V4Z"/>`,
        );
    }
    for (const b of neighbors)
      if (!historical.some(([x, y]) => x === b || y === b))
        connect(active, b, false);
    for (const [x, y] of historical) connect(x, y, true);
    s.$(".connections").innerHTML = lines.join("");
    s.all("[data-point]").forEach((el) => {
      const id = +el.dataset.point;
      el.classList.toggle("focus", id === active);
      el.classList.toggle(
        "near",
        neighbors.includes(id) ||
          historical.some(([x, y]) => id === x || id === y),
      );
    });
    const size = width < 650 ? 20 : 14,
      label = list[active].name,
      w = label.length * size + 24,
      x = clamp(p.x, 0.5 * w + 5, width - 5 - 0.5 * w),
      y = p.y < 55 ? p.y + 34 : p.y - 32;
    s.$(".tags").innerHTML =
      `<rect x="${x - w / 2}" y="${y - 19}" width="${w}" height="35" rx="7" fill="#243831"/><text x="${x}" y="${y + 5}" fill="white" font-size="${size}" text-anchor="middle">${label}</text>`;
  }
  function focus(id, recenter = false) {
    s.pause();
    active = id;
    s.el("focus").value = active;
    drawEdges();
    if (recenter && (scale > 1 || dx || dy)) {
      const p = positions.get(active);
      dx = width / 2 - p.x * scale;
      dy = height / 2 - p.y * scale;
      transform();
    }
    const d = genres[id],
      links = historyEdges.filter(([a, b]) => a === id || b === id);
    const nearby = [
      ...new Set([
        ...d.related.split(" ").map(Number),
        ...links.flatMap(([a, b]) => [a, b]),
      ]),
    ].filter((i) => i !== id);
    s.el("inspector").innerHTML =
      `<div class="stylePreview"><img src="/genres/${id}-sm.webp" alt="">
  <div><strong>${list[id].name} · ${d.family} · ${d.era} · ${d.region}</strong><p>${d.history}</p>
  ${toolbar(player("试听"), link("5-" + id, "打开档案"))}</div></div>
  <div class="tools">相邻节点 ${nearby.map((i) => `<button data-go="${i}">${list[i].name}</button>`).join("")}</div>${refs(links)}`;
    s.el("listen").onclick = () =>
      s.active() ? s.pause() : playFile(s, trackUrl(id)).catch(s.handle);
  }
  function reset() {
    scale = 1;
    dx = dy = 0;
    layout();
    transform();
  }
  function filter() {
    ids = list
      .filter((x) =>
        filters.every(
          ([key]) => !s.val(key) || s.val(key) === genres[x.i][key],
        ),
      )
      .map((x) => x.i);
    reset();
    s.pause();
    s.el("count").textContent = ids.length + " / " + list.length;
    s.el("focus").innerHTML = options(ids.map((id) => [id, list[id].name]));
    s.el("focus").disabled = !ids.length;
    if (!ids.length) {
      s.el("inspector").innerHTML = note(
        "没有符合这些条件的曲风。请清空筛选再试。",
      );
      return;
    }
    focus(ids.includes(active) ? active : ids[0]);
  }
  function clear() {
    filters.forEach(([k]) => {
      s.el(k).value = "";
    });
    filter();
  }
  s.on("inspector", "click", (e) => {
    const b = e.target.closest("[data-go]");
    if (!b) return;
    const id = +b.dataset.go;
    if (!ids.includes(id)) clear();
    focus(id, true);
  });
  filters.forEach(([key]) => s.on(key, "change", filter));
  s.on("focus", "change", () => focus(s.num("focus"), true));
  s.click("zoomIn", () => zoom(1.35));
  s.click("zoomOut", () => zoom(1 / 1.35));
  s.click("home", () => {
    reset();
    drawEdges();
  });
  s.click("clear", clear);
  s.on(
    svg,
    "wheel",
    (e) => {
      e.preventDefault();
      const p = project(e);
      zoom(Math.exp(-e.deltaY * 0.002), p.x, p.y);
    },
    { passive: false },
  );
  s.on(svg, "pointerdown", (e) => {
    if (drag) return;
    const family = e.target.closest("[data-family]")?.dataset.family;
    if (family) {
      s.el("family").value = s.val("family") === family ? "" : family;
      filter();
      return;
    }
    const hit = e.target.closest("[data-point]");
    drag = { id: e.pointerId, point: project(e), node: hit };
    svg.setPointerCapture(e.pointerId);
    if (hit) focus(+hit.dataset.point);
  });
  s.on(svg, "pointermove", (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const p = project(e),
      diffX = p.x - drag.point.x,
      diffY = p.y - drag.point.y;
    if (drag.node) {
      const pos = positions.get(active);
      pos.x = clamp(pos.x + diffX / scale, 10, width - 10);
      pos.y = clamp(pos.y + diffY / scale, 10, height - 10);
      drag.node.setAttribute("transform", `translate(${pos.x} ${pos.y})`);
      drawEdges();
    } else {
      dx += diffX;
      dy += diffY;
      transform();
    }
    drag.point = p;
  });
  s.on(svg, "lostpointercapture", () => (drag = null));
  s.on(window, "resize", () => {
    if (svg.clientWidth < 650 !== width < 650) {
      reset();
      drawEdges();
    }
  });
  filter();
}
const moods = [
  ["紧张", 14, 15],
  ["热烈", 65, 12],
  ["活泼", 85, 24],
  ["冷峻", 16, 37],
  ["明快", 72, 44],
  ["怀旧", 32, 60],
  ["温柔", 80, 65],
  ["梦幻", 55, 68],
  ["平静", 43, 87],
  ["松弛", 73, 88],
];
function moodMap(s) {
  s.html(`<div class="pane">
 <div class="axisTop">高能量</div><div class="moodPlane">${moods.map(([m, x, y], i) => `<button data-id="m${i}" style="left:${x}%;top:${y}%">${m}</button>`).join("")}
 <span>沉重</span><span>明朗</span></div><div class="axisTop">低能量</div>
 <div data-id="collection"></div></div>
 ${note("情绪标签是听辨练习的示例。同一种曲风也可能有完全不同的情绪，试试换一首再判断。")}`);
  function show(i) {
    moods.forEach((_, j) =>
      s.el("m" + j).setAttribute("aria-pressed", i === j),
    );
    chooser(
      s,
      genres.flatMap((g, id) => (g.mood === moods[i][0] ? [id] : [])),
    );
  }
  moods.forEach((_, i) => s.click("m" + i, () => show(i)));
  show(6);
}
export const scenes = [
  ["科技产品发布", 63, 6, "在功能揭晓处增加脉冲层，避免旁白与高频主奏竞争。"],
  ["AI 产品演示", 64, 73, "操作演示留出空拍。用重复的键盘和弦衔接同一组步骤。"],
  ["品牌宣传", 0, 61, "用短动机贯穿不同地点，在标志出现时让和声落稳。"],
  ["旅行 Vlog", 46, 44, "保留几处环境声。扫弦的重音适合做行进镜头的切点。"],
  ["纪录片", 45, 19, "讲述时弱化鼓点，用持续音连接跨度大的画面。"],
  ["自然风光", 78, 16, "让长音越过转场，把鸟鸣和水声留在前景。"],
  ["城市夜景", 61, 63, "用低音的八度运动呼应车流，空镜换成稀疏的分解和弦。"],
  ["太空探索", 19, 79, "低频铺底配合缓慢推镜。扩展混响尾音，暗示空间尺度。"],
  ["运动混剪", 7, 53, "大动作落在重拍，慢镜头可保留半速感的军鼓。"],
  ["游戏战斗", 50, 8, "用短循环维持动作节奏，阶段变化时增加低音或铜管层。"],
  ["悬疑剧情", 74, 79, "延后解决和弦，在揭晓前让低频短暂消失。"],
  ["阅读与学习", 12, 73, "保持稳定的重复，减少抢注意力的高音变化。"],
  ["冥想与睡眠", 19, 78, "减少突发强音，拉开乐句间隔，使用平缓的淡入淡出。"],
  ["咖啡馆", 25, 16, "把键盘和吉他放在对话后方，保留松弛的律动。"],
  [
    "复古怀旧",
    11,
    10,
    "用合成器音色或迪斯科弦乐建立年代感，在副段换一组配器。",
  ],
  ["街头舞步", 80, 81, "让吉他空隙对着脚步，比较两种律动的密度。"],
  ["手艺访谈", 45, 78, "开头给工具特写配一个短句，随后让给讲述者。"],
  ["集市漫游", 82, 83, "跟着手风琴切换摊位，镜头切点对齐鼓声。"],
  ["节庆开场", 34, 38, "留意主奏和人群声交接的时机，避免整段都挤在高音区。"],
];
function sceneGuide(s) {
  s.html(
    `<div class="pane">${toolbar(
      select(
        "scene",
        "画面",
        scenes.map((x) => x[0]),
      ),
    )}<h3>同一画面，换一个条件</h3>
    <p data-id="brief"></p>
    ${toolbar(toggle("cutA", "A"), toggle("cutB", "B"), btn("editCut", "带到工作台"))}
    <div data-id="cutRoll" class="cutRoll"></div>
    <p class="explain" data-id="cutInfo"></p></div>
    <div class="pane"><h3>两种曲风参考</h3><div data-id="sceneInfo"></div><div data-id="collection"></div>${toolbar(btn("send", "为这一版写提示词"))}</div>`,
  );
  let alt = false;
  function showCut() {
    const i = s.num("scene"),
      [, , key, hint] = treatments[i];
    const p = sceneProject(i, alt);
    s.el("brief").textContent = hint;
    ["cutA", "cutB"].forEach((keyId, k) => {
      const b = s.el(keyId);
      b.textContent = (k ? "B · " : "A · ") + versionLabels[key][k];
      b.ariaPressed = String(Boolean(k) === alt);
    });
    s.el("cutInfo").textContent =
      (alt ? "B" : "A") +
      " 版 · " +
      inGroup(2)[p.voice].name +
      " · " +
      p.bpm +
      " BPM · 四小节 " +
      (960 / p.bpm).toFixed(1) +
      " 秒";
    const parts = projectScore(p);
    const roll = s.el("cutRoll");
    roll.style.setProperty("--time", "0%");
    roll.innerHTML = parts
      .map(
        (part, k) =>
          `<div><small>${part.name}</small><div class="cutLane">${p.enabled[k] ? part.events.map((e) => `<i style="left:${e.at * 6.25}%;width:${Math.min(16 - e.at, e.len) * 6.25}%;top:${e.n == null ? 45 : Math.min(82, Math.max(4, 48 - ((e.n - 60) % 12) * 3))}%"></i>`).join("") : ""}</div></div>`,
      )
      .join("");
    return { p, parts };
  }
  for (const key of ["cutA", "cutB"])
    s.click(key, () => {
      const stop = s.el(key).querySelector('[data-icon="stop"]');
      s.pause();
      if (stop) {
        showCut();
        return;
      }
      alt = key === "cutB";
      const { p, parts } = showCut();
      return phrase(
        s,
        parts.flatMap((part, i) => (p.enabled[i] ? part.events : [])),
        {
          key,
          bpm: p.bpm,
          beats: 16,
          onBeat: (t) =>
            s.el("cutRoll").style.setProperty("--time", t * 6.25 + "%"),
          onEnd: () => showCut(),
        },
      );
    });
  s.click("editCut", () =>
    carry("11-1", {
      type: "project",
      name: scenes[s.num("scene")][0] + (alt ? " · B" : " · A"),
      summary: "载入当前四小节配乐方案",
      project: sceneProject(s.num("scene"), alt),
    }),
  );
  function update() {
    s.pause();
    alt = false;
    showCut();
    const [, a, b, idea] = scenes[s.num("scene")];
    s.el("sceneInfo").innerHTML =
      `<p>${idea}</p>${[a, b].map((id) => `<p><strong>${list[id].name}</strong>　${genres[id].mood} · ${genres[id].instruments} · ${genres[id].bpm}${/\d/.test(genres[id].bpm) ? " BPM" : ""}</p>`).join("")}`;
    chooser(s, [a, b]);
  }
  s.click("send", () =>
    carry("15-0", {
      kind: "genre",
      scene: s.num("scene"),
      genre: +s.$("[data-index][aria-pressed=true]").dataset.index,
    }),
  );
  s.on("scene", "change", update);
  update();
}
export const views = {
  history,
  genresGraph,
  moods: moodMap,
  scenes: sceneGuide,
};
