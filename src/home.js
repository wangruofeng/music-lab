import { byId } from "./data.js";
import { pathFor } from "./routes.js";
import { goalURL } from "./journey.js";
import { goals, route, training } from "./space/paths.js";
import { read } from "./studio/ui.js";
import { recent, done } from "./studio/shelf.js";
import { soundById } from "./sounds/catalog.js";
import { elementById } from "./elements/catalog.js";
import { previewButton } from "./studio/card-audio.js";
import { challenges } from "./practice/catalog.js";

function resumeLinks() {
  const goal = read("musicGoal", -1);
  const days = read("musicDays", []);
  const latest = recent.find((id) => !done.has(id));
  const links = [];
  if (goals[goal]) {
    const boards = read("musicBoards", {}).boards;
    const data = {
      musicGoal: goal,
      musicProgress: done,
      musicRecent: recent,
      soundFavorites: read("soundFavorites", []),
      musicBoards: {
        boards: Array.isArray(boards)
          ? boards.filter(
              (b) =>
                Array.isArray(b?.rows) &&
                b.rows.every((r) => typeof r?.id === "string"),
            )
          : [],
      },
    };
    for (const { key } of training) data[key] = read(key, {});
    const { name, path, suggestion } = route(data);
    if (suggestion.wrong) links.push(["/library", "复习错题", suggestion.name]);
    else if (path.some((x) => !x.done))
      links.push([
        goalURL(suggestion.id, goal),
        "继续学习 · " + name,
        suggestion.name,
      ]);
  }
  if (!links.length && days.length && days.length < 30)
    links.push([pathFor("13-1"), "继续学习", "30 天音乐通识"]);
  const drafts = [
    ["11-7", "musicSongDraft"],
    ["11-1", "studioDraft"],
    ...challenges.map((c, i) => ["17-" + i, "practiceProject-" + c.slug]),
  ].filter(([, key]) => read(key, null));
  const draft =
    recent.find((id) => drafts.some(([key]) => key === id)) ?? drafts[0]?.[0];
  if (!links.length && latest && latest !== draft)
    links.push([pathFor(latest), "继续学习", byId.get(latest).name]);
  if (draft && !links.some(([href]) => href.split("?")[0] === pathFor(draft)))
    links.push([pathFor(draft), "继续创作", byId.get(draft).name]);
  if (!links.length) return "";
  return `<div class="resumes">${links
    .map(
      ([url, label, title]) =>
        `<a href="${url}"><small>${label}</small><strong>${title}</strong></a>`,
    )
    .join("")}</div>`;
}

const starts = [
  [
    "听懂一首歌",
    "拆听副歌的五个声部",
    pathFor("16-0"),
    "M3 9v6m4-10v14m5-11v8m5-13v18m4-12v6",
  ],
  [
    "练耳与乐理",
    "听两个音，判断高低",
    goalURL("12-0", 2),
    "M5 16V6l14-3v12M5 17a3 2 0 1 1-6 0a3 2 0 1 1 6 0m14-2a3 2 0 1 1-6 0a3 2 0 1 1 6 0",
  ],
  [
    "找声音和灵感",
    "挑两段声音做对比",
    goalURL("sounds", 5),
    "M3 7h6m5 0h7M3 17h12m4 0h2M9 4v6m6 4v6",
  ],
  [
    "写一段音乐",
    "用三个音写四小节",
    pathFor("17-0"),
    "M3 17h5m2-5h5m1-5h5M5 7h4m7 10h3",
  ],
];

export function home(cards) {
  const sound = soundById.get("sound:windshield-rain");
  const chord = elementById.get("element:chords-evening-cycle");
  const picks = [
    ["声音场景", "雨夜咖啡馆", "scene:rainy-cafe"],
    ["雨声 · 需署名", sound.name, sound.id, sound],
    ["和弦进行", chord.name, chord.id, chord],
    ["灵感板", "组合自己的雨夜", "boards"],
  ];
  const group = (ids) => cards(ids.map((id) => byId.get(id)));
  return `${resumeLinks()}
  <div class="hero"><div><small>音乐入门 · 第一课</small><h1>一首音乐，有几层？</h1><p>先听完整的四个声部，再关掉鼓组或低音。<br>你还能跟着音乐打拍子吗？</p><a class="link" href="${goalURL("0-0", 0)}">从第一课开始</a></div><div id="lab"></div></div>
  <div class="starts">${starts.map(([title, detail, href, d]) => `<a href="${href}"><svg viewBox="-2 0 26 24" aria-hidden="true"><path d="${d}"/></svg><strong>${title}</strong><small>${detail}</small></a>`).join("")}</div>
  <div class="homeLinks"><a href="/library">学习路径</a><a href="/learn/30-day-course">30 天音乐通识</a><a href="/elements">音乐元素</a><a href="/studio/recorder">灵感速记</a><a href="/studio/sequencer">四小节工作台</a><a href="/studio/arranger">作品编排</a></div>
  <div class="features">
  <h2>拆听一首歌<a href="/dissection">音乐解剖室</a></h2>
  ${group(["16-0", "16-1", "16-10", "16-13"])}
  <h2>雨夜的声音与和弦<a href="/sounds">声音图鉴</a></h2>
  <div class="picks">${picks.map(([kind, name, id, item]) => `<div><a href="${pathFor(id)}"><small>${kind}</small><strong>${name}</strong></a>${item ? previewButton(item) : ""}</div>`).join("")}</div>
  <h2>试一次创作挑战<a href="/challenges">全部挑战</a></h2>
  ${group(["17-0", "17-16", "17-20"])}
  </div>`;
}
