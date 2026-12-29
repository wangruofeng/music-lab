import {
  chronology,
  composers,
  portraitAlt,
  portraitSrc,
  authorFor,
} from "../composers.js";
import portraits from "../portraits.json" with { type: "json" };
import { toolbar, select, esc, link, player } from "../ui.js";
import { studyLink, recent } from "../shelf.js";
import { excerpt, classical } from "../classics.js";
import { recital } from "../recital.js";
import { works } from "../catalog.js";
export function credit(index) {
  const entry = portraits[index];
  if (!entry)
    return `<small>这里用${link("2-3", "管风琴")}代表他的演奏生涯。<a class="link" href="https://commons.wikimedia.org/wiki/File:JohannChristophPachelbel.jpg" target="_blank" rel="noopener">关于常见肖像的误认</a></small>`;
  const [author, url] = entry;
  return `<small>${index === 6 ? "传为维瓦尔第的肖像，作者未详" : "肖像"} · <a class="link" href="${esc(url)}" target="_blank" rel="noopener">${esc(author)}</a> · 公有领域，已缩放转码</small>`;
}
function biographies(s) {
  const last = recent[1]?.startsWith("14-") ? Number(recent[1].slice(3)) : 0;
  let current = authorFor(last),
    work = last;
  s.html(`<div class="portraitStrip">${chronology.map((idx) => `<button data-artist="${idx}"><img src="${portraitSrc(idx)}" alt=""><span>${composers[idx][1]}</span><small>${composers[idx][2]}</small></button>`).join("")}</div>
 <div class="pane biography"></div>`);
  function draw() {
    s.pause();
    const [en, name, dates, location, tip, ids] = composers[current];
    if (!ids.includes(work)) work = ids[0];
    s.all("[data-artist]").forEach((b) =>
      b.setAttribute("aria-pressed", +b.dataset.artist === current),
    );
    s.$(".biography").innerHTML =
      `<img class="portrait ${current === 2 ? "organ" : ""}" src="${portraitSrc(current)}" alt="${portraitAlt(current)}">
  <div><h3>${name} · ${en}</h3><small>${dates}　${location}</small><p>${tip}</p>
  ${toolbar(...ids.map((i) => studyLink("14-" + i)))}
  ${toolbar(
    ids.length > 1
      ? select(
          "piece",
          "选曲",
          ids.map((i) => [i, works[i][0]]),
          work,
        )
      : "",
    player("听示例"),
  )}
  <p class="dim" data-id="caption"></p>${credit(current)}</div>`;
    s.el("caption").textContent = classical[work][2];
    if (s.el("piece"))
      s.el("piece").onchange = () => {
        s.pause();
        work = s.num("piece");
        s.el("caption").textContent = classical[work][2];
      };
    s.el("listen").onclick = () =>
      s.active()
        ? s.pause()
        : recital(
            s,
            work,
            excerpt(work).flatMap((t) => t.events),
            { bpm: classical[work][3], key: "listen" },
          ).catch(s.handle);
  }
  s.all("[data-artist]").forEach((button) =>
    s.click(button, () => {
      current = +button.dataset.artist;
      draw();
    }),
  );
  draw();
}
export const views = { biographies };
