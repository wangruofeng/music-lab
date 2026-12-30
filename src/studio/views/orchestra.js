import { assets } from "../credits.js";
import { pathFor } from "../../routes.js";
import { pieces } from "../dissection/pieces.js";
import { inGroup } from "../../data.js";
import { instrumentGroups, familyOf, compass } from "../instruments.js";
import { pitch } from "../music.js";
import { btn, toolbar, select, player, note, options } from "../ui.js";
import { playFile, instrumentUrl, phrase, sequence } from "../audio.js";
import { studyLink, recent } from "../shelf.js";

const instruments = inGroup(2);
const names = (ids) => ids.map((id) => [id, instruments[id].name]);
let familyFilter = "";
export function instrumentList(page, list, cards) {
  page.innerHTML = `<h1 class="listTitle">乐器图鉴 · <span aria-live="polite"></span></h1>${toolbar(select("family", "家族", [["", "全部乐器"], ...instrumentGroups.map(([name, ids]) => [name, name + " · " + ids.length])], familyFilter), studyLink("13-6"), studyLink("13-4"), studyLink("13-5"), studyLink("6-6"), studyLink("12-3"))}<div class="collection"></div>`;
  const filter = page.querySelector("select");
  const render = () => {
    familyFilter = filter.value;
    const matches = list.filter(
      (x) => !filter.value || filter.value === familyOf(x.i),
    );
    page.querySelector("h1 span").textContent = matches.length;
    page.querySelector(".collection").innerHTML = cards(matches);
  };
  filter.onchange = render;
  render();
}
export function instrumentMeta(page, item) {
  const { i } = item,
    range = compass[i];
  const other = instrumentGroups
    .find(([, ids]) => ids.includes(i))[1]
    .filter((n) => n !== i)
    .sort((a, b) => (i >= 80 ? Number(b >= 80) - Number(a >= 80) : 0));
  const demo = pieces.findIndex((p) => p.lead === i);
  const origin = page.querySelector("#lab");
  origin.insertAdjacentHTML(
    "afterend",
    `<dl class="facts"><dt>乐器家族</dt><dd>${familyOf(i)}</dd>
 ${demo >= 0 ? `<dt>独听主奏</dt><dd>${studyLink("16-" + demo)}</dd>` : ""}
 ${range ? `<dt>音域示意</dt><dd>${pitch(range[0])} – ${pitch(range[1])}（${assets[i].synthetic ? "合成示范的建议试奏区间" : "实音，依型号和奏法而异"}）</dd>` : ""}
 ${
   other.length
     ? `<dt>同组试听</dt><dd>${other
         .slice(0, 5)
         .map((n) => studyLink("2-" + n))
         .join("")}</dd>`
     : ""
 }</dl>`,
  );
}
const seating = [
  ["打击乐", [59, 23, 27, 43, 58, 26, 60], 370, [-55, 55]],
  ["铜管", [21, 19, 20, 36, 22], 280, [-56, 56]],
  ["木管", [15, 14, 17, 16, 34, 30], 196, [-60, 60]],
  ["弦乐", [5, 6, 7, 8], 113, [-62, 62]],
];
function orchestra(s) {
  let current = 5,
    group = 3;
  const seats = seating
    .map(([, ids, r, span], k) =>
      ids
        .map((id, j) => {
          const angle =
            ((span[0] + ((span[1] - span[0]) * j) / (ids.length - 1)) *
              Math.PI) /
            180;
          const x = 395 + r * Math.sin(angle),
            y = 420 - r * Math.cos(angle);
          return `<button class="seat section${k}" data-seat="${id}" data-zone="${k}" style="left:${x / 7.9}%;top:${y / 4.6}%">${instruments[id].name}</button>`;
        })
        .join(""),
    )
    .join("");
  s.html(`<div class="pane">
 ${toolbar(
   select(
     "family",
     "乐器组",
     seating.map(([name]) => name),
     3,
   ),
   select("item", "乐器", names(seating[group][1]), current),
   player("听采样"),
   btn("ensemble", "听本组配合"),
 )}
 <div class="scrollBox stageScroll"><div class="stage">
 <svg viewBox="0 0 790 460" aria-hidden="true">${seating.map(([, , r]) => `<path d="M${395 - r * 0.9} ${420 - r * 0.436}A${r} ${r} 0 0 1 ${395 + r * 0.9} ${420 - r * 0.436}" fill="none" stroke="#e5ebe7" stroke-width="38"/>`).join("")}</svg>
 ${seats}<strong>指挥</strong></div></div>
 <div data-id="seatInfo"></div>
 ${note("示意图按听众视角压缩排列，每个位置只代表一种乐器。分组示范为单音采样重新编排的短句，配器与实际乐团可能不同。")}</div>`);
  function choose(id) {
    s.pause();
    current = id;
    group = seating.findIndex(([, ids]) => ids.includes(id));
    s.el("family").value = group;
    s.el("item").innerHTML = options(names(seating[group][1]), id);
    for (const b of s.all("[data-seat]"))
      b.setAttribute("aria-pressed", id === +b.dataset.seat);
    const x = instruments[id];
    s.el("seatInfo").innerHTML =
      `<div class="stylePreview"><img style="object-fit:contain;background:white" src="/instruments/${id}-sm.webp" alt="${x.name}"><div><strong>${x.name} · ${x.en}</strong><p>${x.tip}</p>${studyLink(x.id)}</div></div>`;
    const wrap = s.$(".stageScroll"),
      seat = s.$('[data-seat="' + id + '"]');
    wrap.scrollLeft =
      seat.offsetLeft - wrap.clientWidth / 2 + seat.offsetWidth / 2;
  }
  const listen = () => playFile(s, instrumentUrl(current));
  s.click("listen", () =>
    s.el("listen").ariaPressed === "true" ? s.pause() : listen(),
  );
  s.on("family", "change", () => choose(seating[s.num("family")][1][0]));
  s.on("item", "change", () => choose(s.num("item")));
  s.on(s.$(".stage"), "click", (e) => {
    const button = e.target.closest("button");
    if (button) {
      choose(+button.dataset.seat);
      return listen();
    }
  });
  s.click("ensemble", async () => {
    if (s.el("ensemble").ariaPressed === "true") {
      s.pause();
      return;
    }
    const demo = [
      [
        [59, [null, null]],
        [23, [null, null, null, null]],
        [27, [null, null]],
        [58, [null]],
      ],
      [
        [19, [60, 64, 67, 72]],
        [21, [55, 53, 55, 60]],
        [20, [48, 45, 47, 48]],
        [22, [36, 41, 43, 36]],
      ],
      [
        [14, [72, 76, 74, 72]],
        [17, [67, 69, 71, 67]],
        [16, [64, 65, 67, 64]],
        [30, [48, 41, 43, 48]],
      ],
      [
        [5, [67, 72, 71, 72]],
        [6, [64, 65, 62, 64]],
        [7, [55, 57, 55, 55]],
        [8, [36, 41, 43, 36]],
      ],
    ][group];
    const events = demo.flatMap(([id, ns], i) =>
      ns.map((n, j) => ({
        id,
        n,
        at: (j * 8) / ns.length + (group === 0 ? [0, 1, 0.5, 6][i] : 0),
        len: group === 0 ? 0.8 : 1.92,
        gain: group === 0 ? 0.46 : 0.31,
      })),
    );
    const run = await phrase(s, events, {
      key: "ensemble",
      bpm: 108,
      onBeat: (t) =>
        s.all(".seat").forEach((b) =>
          b.classList.toggle(
            "sounding",
            events.some(
              (e) => e.id === +b.dataset.seat && t >= e.at && t < e.at + e.len,
            ),
          ),
        ),
    });
    run?.dispose(() =>
      s.all(".seat").forEach((b) => b.classList.remove("sounding")),
    );
  });
  const previous = recent[1]?.startsWith("2-")
    ? Number(recent[1].slice(2))
    : null;
  choose(seating.some(([, ids]) => ids.includes(previous)) ? previous : 5);
}
function ranges(s) {
  const candidates = instruments.filter((x) => compass[x.i]);
  const previous = recent[1]?.startsWith("2-")
    ? Number(recent[1].slice(2))
    : null;
  const first = compass[previous] ? previous : 5;
  s.html(`<div class="pane">
 ${toolbar(select("first", "乐器 A", names(candidates.map((x) => x.i)), first), select("second", "乐器 B", names(candidates.map((x) => x.i)), first === 7 ? 5 : 7))}
 <div class="tessitura"></div><p data-id="overlap" class="readout"></p>
 ${toolbar(btn("a", "听 A 的原采样"), btn("b", "听 B 的原采样"), btn("low", "用钢琴听重叠区间"))}
 <h3>比较更多乐器</h3>${toolbar(select("family", "家族", [["", "全部"], ...instrumentGroups.filter(([, ids]) => ids.some((n) => compass[n])).map(([f]) => [f, f])], ""))}
 <div class="scaleList"></div></div>
 ${note("取常见实音范围的教学示意，非乐器极限，因型号和演奏法而异。未列入无固定音高或音域不确定的乐器。" + '<a class="link" href="https://www.andrewhugill.com/OrchestraManual/ranges/woodwind.html" target="_blank" rel="noopener">音域资料</a>')}`);
  const bar = (id) => {
    const [a, b] = compass[id];
    return `<div class="compass"><span>${instruments[id].name}</span><i><b style="left:${((a - 21) / 88) * 100}%;width:${((b - a + 1) / 88) * 100}%"></b></i><span>${pitch(a)} – ${pitch(b)}</span></div>`;
  };
  const intersection = () => {
    const a = compass[s.num("first")],
      b = compass[s.num("second")];
    return [Math.max(a[0], b[0]), Math.min(a[1], b[1])];
  };
  function render() {
    s.pause();
    const [lo, hi] = intersection();
    s.$(".tessitura").innerHTML = bar(s.num("first")) + bar(s.num("second"));
    s.el("overlap").textContent =
      lo > hi
        ? "示意范围没有重叠"
        : "共同音区 " +
          pitch(lo) +
          " – " +
          pitch(hi) +
          " · " +
          (hi - lo + 1) +
          " 个半音键";
    s.el("low").disabled = lo > hi;
    s.$(".scaleList").innerHTML = candidates
      .filter((x) => !s.val("family") || familyOf(x.i) === s.val("family"))
      .map((x) => `<a href="${pathFor(x.id)}">${bar(x.i)}</a>`)
      .join("");
  }
  s.all("select").forEach((b) => s.on(b, "change", render));
  ["a", "b"].forEach((key, i) =>
    s.click(key, () =>
      s.el(key).ariaPressed === "true"
        ? s.pause()
        : playFile(s, instrumentUrl(s.num(i ? "second" : "first")), { key }),
    ),
  );
  s.click("low", () =>
    phrase(s, sequence(intersection(), 1.6, 1.5), { key: "low" }),
  );
  render();
}
export const views = { orchestra, ranges };
