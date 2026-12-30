import { compareLesson } from "./compare-lessons.js";
// 速记直达时不增加串行请求。乐器列表也会同步使用 orchestra。
import { views as recorder } from "./views/recorder.js";
import { views as orchestra } from "./views/orchestra.js";

const immediate = { ...recorder, ...orchestra };
const loaders = new Map();
function register(types, load) {
  for (const type of types.split(" ")) loaders.set(type, load);
}

// 同一实验的变体共享入口，按稳定的 type 分派，不依赖栏目顺序。
register("propagation fullKeys frequencyMap", () => import("./views/acoustics.js"));
register("anatomy", () => import("./views/anatomy.js"));
register("arrange stems blend mixer", () => import("./views/arrange.js"));
register("arranger", () => import("./views/arranger.js"));
register("biographies", () => import("./views/biographies.js"));
register("challenge", () => import("./views/challenge.js"));
register("brief describe vocabulary", () => import("./views/creative.js"));
register("dissect", () => import("./views/dissection.js"));
register("sequencer progression feel contour", () => import("./views/editor.js"));
register("effects sampler analysis", () => import("./views/files.js"));
register("drumKit", () => import("./views/kit.js"));
register("course glossary knowledge", () => import("./views/learning.js"));
register(
  "compareStyles echo genresQuiz instrumentQuiz pitchQuiz intervalQuiz chordQuiz scaleQuiz",
  () => import("./views/listening.js"),
);
register("history genresGraph moods scenes", () => import("./views/maps.js"));
register("practice", () => import("./views/practice.js"));
register("buildSong workflow", () => import("./views/projects.js"));
register("time tap poly swing compound values pads", () => import("./views/rhythm.js"));
register("scope tuner string partials synth", () => import("./views/sound.js"));
register("timeline forms sections", () => import("./views/structure.js"));
register("staff reading interval chords scales circle identify fret transpose", () => import("./views/theory.js"));
register("classic", () => import("./views/works.js"));

export async function mount(s, item, restoreTop) {
  if (Object.hasOwn(immediate, item.type)) return immediate[item.type](s, item);
  const load = loaders.get(item.type);
  if (!load) throw new Error("未找到该实验，请刷新后重试。");

  function offerRetry(message) {
    s.html(`<div class="tools"><span role="alert">${message}</span>
      <button data-id="retryView">重新加载</button></div>`);
    s.click("retryView", () => location.reload());
  }

  let module;
  s.root.setAttribute("aria-busy", "true");
  const slow = setTimeout(() => s.html('<p role="status">正在打开实验…</p>'), 500);
  const timeout = setTimeout(() => offerRetry("加载时间较长，可以继续等待或重新加载。"), 10000);
  function clearTimers() {
    clearTimeout(slow);
    clearTimeout(timeout);
  }
  s.dispose(clearTimers);
  try {
    module = await load();
  } catch {
    if (!s.signal.aborted) offerRetry("实验加载失败，请检查网络后重试。");
    return;
  } finally {
    clearTimers();
    s.root.removeAttribute("aria-busy");
  }
  if (s.signal.aborted) return;
  module.views[item.type](s, item);
  compareLesson(s,item);
  if (restoreTop) scrollTo(0, restoreTop);
}
