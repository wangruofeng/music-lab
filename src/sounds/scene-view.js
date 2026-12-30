import { sceneTools, bindSceneTools } from "./scene-export.js";
import { pathFor } from "../routes.js";
import { icon, copy, paintRange, time } from "../studio/ui.js";
import { gainFor } from "../studio/score.js";
import { collections } from "./collections.js";
import { soundById, soundIcon } from "./catalog.js";
import { clipsFor, initialMix, startScene } from "./scene-audio.js";
import waves from "./waves.json" with { type: "json" };
import "./scenes.css";

const tones = ["#337568", "#426fa0", "#a46424", "#865a90"];
const groups = [...new Set(collections.map((c) => c.group))];
const sound = (layer) => soundById.get(layer.id);
const profile = (layer) => waves[sound(layer).slug];
const endOf = (scene, layer) =>
  layer.loop
    ? scene.duration
    : Math.min(scene.duration, layer.at + profile(layer).duration);
const panLabel = (n) => (n === 0 ? "居中" : n < 0 ? "左 " + -n : "右 " + n);

// 所有声层共用一条时间轴。用每条素材的真实波形标注起点、重复与结束位置。
function strip(scene, layer) {
  const { duration, wave } = profile(layer);
  const clips = clipsFor(layer, duration, scene.duration);
  const bars = Array.from({ length: 180 }, (_, i) => {
    const t = ((i + 0.5) * scene.duration) / 180;
    const clip = clips.find((c) => t >= c.start && t < c.end);
    if (!clip) return "";
    const h = Math.max(
      4,
      wave[
        Math.floor(((clip.offset + t - clip.start) / duration) * wave.length)
      ],
    );
    return `M${3 * i + 1} ${50 - h / 2}v${h}`;
  }).join("");
  return `<svg viewBox="0 0 540 100" aria-hidden="true" preserveAspectRatio="none"><path stroke="currentColor" stroke-width="2" d="${bars}"/></svg>`;
}
function row(scene, l, i) {
  const name = sound(l).name;
  return `<div class="sceneLayer" data-layer="${i}" style="--tone:${tones[i % tones.length]}">
    <div class="sceneSource">
      <button data-mute aria-pressed="false" title="静音" aria-label="静音${name}">${icon("volume")}</button>
      <div><a href="${pathFor(l.id)}">${name}</a><small>${l.role} · ${l.loop ? "循环" : "单次"}</small></div>
    </div>
    <button class="sceneStrip" data-cue title="跳到 ${l.at} 秒" aria-label="从第 ${l.at} 秒试听${name}入场">${strip(scene, l)}<i></i></button>
    <div class="sceneMix">${["volume", "pan"].map((k) => `<label><span>${k === "volume" ? "音量" : "声像"}</span><input type="range" min="${k === "pan" ? -100 : 0}" max="100" data-param="${k}" value="${l[k]}" aria-label="${name}${k === "volume" ? "音量" : "声像"}"><output></output></label>`).join("")}</div>
    <button data-solo aria-label="独听${name}" aria-pressed="false">独听</button>
    <small class="sceneFailure" hidden>音源加载失败</small>
  </div>`;
}
function library(scene) {
  return `<aside class="sceneLibrary" aria-label="场景列表">
    <h2>灵感案例 <small>${collections.length}</small></h2>
    <div class="sceneFilters">${["全部", ...groups].map((g) => `<button data-group="${g}" aria-pressed="${g === "全部"}">${g}</button>`).join("")}</div>
    <div class="sceneList">${collections
      .map(
        (
          c,
        ) => `<a data-kind="${c.group}" href="${pathFor(c.id)}" ${c === scene ? 'aria-current="page"' : ""}>
      ${soundIcon(sound(c.layers[0]).category)}<span>${c.name}</span><small>${time(c.duration)}</small>
    </a>`,
      )
      .join("")}</div>
  </aside>`;
}

export function renderScene(s, scene) {
  const { layers, duration } = scene;
  const index = collections.indexOf(scene);
  const neighbor = (step) =>
    collections[(index + step + collections.length) % collections.length];
  let mix = initialMix(scene),
    at = 0,
    control = null,
    loading = false;
  let failed = layers.map(() => false);
  s.html(`<div class="scenePage">
    <div class="sceneTop"><a href="${pathFor("sounds")}">${icon("back")} 声音图鉴</a>
      <button data-id="browseScenes">${icon("grid")} 选案例</button>
      <button data-id="copyScene">复制链接</button></div>
    <div class="sceneLayout"><div class="sceneDesk">
      <div class="sceneTitle"><h1>${scene.name}</h1><small>${scene.group} · ${layers.length} 层</small></div>
      <p class="sceneDesc">${scene.description}</p>
      <div class="sceneTransport">
        <button data-id="playScene"></button>
        <button data-id="stopScene" title="停止并回到开头" aria-label="停止并回到开头">${icon("stop")}</button>
        <input data-id="scenePosition" aria-label="场景播放位置（秒）" type="range" min="0" step="0.01" max="${duration}" value="0">
        <span data-id="sceneClock"></span>
      </div>
      <div class="sceneToolbar"><span role="status" data-id="sceneStatus"></span>
        <button data-id="retry" hidden>重试</button>
        <button data-id="unsolo" hidden>听全部</button>
        <button data-id="resetMix">${icon("reset")} 恢复默认</button></div>
      <div class="sceneLayers">${layers.map((l, i) => row(scene, l, i)).join("")}</div>
      <p class="sceneTip"><strong>试着听</strong> ${scene.prompt}</p>
      ${sceneTools(scene)}
      <div class="scenePages">${[-1, 1].map((step) => `<a href="${pathFor(neighbor(step).id)}">${step < 0 ? icon("back") : ""} ${neighbor(step).name} ${step > 0 ? icon("next") : ""}</a>`).join("")}</div>
    </div>${library(scene)}</div>
  </div>`);
  const updateTools = bindSceneTools(s, scene, () =>
    mix.map((m, i) => (failed[i] ? { ...m, mute: true } : m)),
  );
  const rows = s.all("[data-layer]"),
    seek = s.el("scenePosition"),
    playBtn = s.el("playScene");
  const solo = () => mix.findIndex((m) => m.solo);
  const inClip = (i) => at >= layers[i].at && at < endOf(scene, layers[i]);
  const audible = (i) => !failed[i] && gainFor(mix, i) > 0;
  function position(value) {
    at = Math.min(duration, Math.max(0, value));
    seek.value = at;
    paintRange(seek);
    s.el("sceneClock").textContent = time(at) + " / " + time(duration);
    s.$(".sceneLayers").style.setProperty(
      "--cursor",
      (at / duration) * 100 + "%",
    );
    rows.forEach((r, i) =>
      r.classList.toggle("sounding", !!control && audible(i) && inClip(i)),
    );
  }
  function draw() {
    const active = s.active();
    const isolating = solo() !== -1;
    playBtn.innerHTML = loading
      ? icon("stop") + " 取消加载"
      : active
        ? icon("pause") + " 暂停"
        : icon("play") +
          (at > 0 ? "继续" : isolating ? "播放独听" : "播放全部");
    playBtn.ariaPressed = String(active);
    const n = failed.filter(Boolean).length;
    s.el("retry").hidden = !n || loading;
    s.el("unsolo").hidden = !isolating;
    s.el("sceneStatus").textContent = loading
      ? "正在加载声层…"
      : n
        ? `${n} 层加载失败`
        : isolating
          ? "独听 · " + sound(layers[solo()]).name
          : !mix.some((_, i) => audible(i))
            ? "所有声层已静音"
            : "点波形听这一层入场";
    rows.forEach((r, i) => {
      const m = mix[i],
        mute = r.querySelector("[data-mute]");
      mute.ariaPressed = String(m.mute);
      mute.title = m.mute ? "取消静音" : "静音";
      mute.innerHTML = icon(m.mute ? "muted" : "volume");
      const alone = r.querySelector("[data-solo]");
      alone.ariaPressed = String(m.solo);
      alone.disabled = failed[i];
      r.querySelector(".sceneFailure").hidden = !failed[i];
      r.classList.toggle("quiet", !audible(i));
      for (const slider of r.querySelectorAll("[data-param]")) {
        const k = slider.dataset.param;
        slider.value = m[k];
        paintRange(slider);
        const text = k === "pan" ? panLabel(m[k]) : m[k] + "%";
        slider.nextElementSibling.value = text;
        slider.setAttribute("aria-valuetext", text);
      }
    });
    updateTools();
    control?.apply(mix);
    position(at);
  }
  function stop() {
    s.pause();
    position(0);
    draw();
  }
  function play(start) {
    const run = s.begin();
    position(start >= duration ? 0 : start);
    loading = true;
    run.dispose(() => {
      control = null;
      loading = false;
      if (!s.signal.aborted) draw();
    });
    draw();
    return startScene(
      run,
      scene,
      () => mix,
      at,
      (status, playback) => {
        failed = status;
        if (failed[solo()]) mix.forEach((m) => (m.solo = false));
        control = playback;
        loading = false;
        draw();
      },
      (time) => {
        const i = solo();
        if (time >= duration || (i >= 0 && time >= endOf(scene, layers[i])))
          stop();
        else position(time);
      },
    );
  }
  s.click("playScene", () => {
    if (s.active()) return s.pause();
    const i = solo();
    return play(i >= 0 && !inClip(i) ? layers[i].at : at);
  });
  s.click("stopScene", stop);
  s.on(s.root, "studio-pause", stop);
  s.click("retry", () => play(at));
  s.click("copyScene", (_, b) =>
    copy(new URL(pathFor(scene.id), location.href).href, b),
  );
  s.click("resetMix", () => {
    mix = initialMix(scene);
    draw();
  });
  function unsolo() {
    mix.forEach((m) => (m.solo = false));
    draw();
  }
  s.click("unsolo", unsolo);
  s.on(seek, "input", () => {
    const t = Number(seek.value);
    if (
      solo() >= 0 &&
      (t < layers[solo()].at || t >= endOf(scene, layers[solo()]))
    )
      unsolo();
    if (t >= duration) return stop();
    if (s.active()) return play(t);
    position(t);
    draw();
  });
  rows.forEach((r, i) => {
    s.on(r, "input", ({ target }) => {
      mix[i][target.dataset.param] = Number(target.value);
      draw();
    });
    s.click(r.querySelector("[data-mute]"), () => {
      const m = mix[i];
      m.mute = !m.mute;
      if (m.mute) m.solo = false;
      draw();
    });
    s.click(r.querySelector("[data-solo]"), () => {
      if (mix[i].solo) return unsolo();
      mix.forEach((m, j) => (m.solo = i === j));
      mix[i].mute = false;
      if (!inClip(i)) return play(layers[i].at);
      if (!s.active()) return play(at);
      draw();
    });
    s.click(r.querySelector("[data-cue]"), () => {
      if (solo() !== -1 && solo() !== i) unsolo();
      mix[i].mute = false;
      return play(layers[i].at);
    });
  });
  const lib = s.$(".sceneLibrary"),
    list = s.$(".sceneList");
  const selected = list.querySelector("[aria-current]");
  function filter(group) {
    for (const b of s.all("[data-group]"))
      b.ariaPressed = String(b.dataset.group === group);
    for (const a of list.children)
      a.hidden = group !== "全部" && group !== a.dataset.kind;
    list.scrollTop = selected.hidden
      ? 0
      : selected.offsetTop - list.clientHeight / 2 + selected.offsetHeight / 2;
  }
  s.click("browseScenes", () => {
    lib.scrollIntoView({ block: "start" });
    lib.querySelector("[aria-pressed=true]").focus({ preventScroll: true });
  });
  s.on(lib, "click", (e) => {
    const b = e.target.closest("[data-group]");
    if (b) filter(b.dataset.group);
    const a = e.target.closest("a");
    if (a) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey) return;
      if (a === selected) {
        e.preventDefault();
        s.$(".sceneTitle").scrollIntoView({ block: "start" });
      } else {
        selectedGroup = lib.querySelector("[aria-pressed=true]").dataset.group;
      }
    }
  });
  filter(selectedGroup === scene.group ? selectedGroup : "全部");
  selectedGroup = null;
  draw();
}
let selectedGroup = null;
