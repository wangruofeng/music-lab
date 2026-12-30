import { compareLesson } from "./studio/compare-lessons.js";
import { selectControl } from "./select-control.js";
import { keyboard, light } from "./studio/keys";
import { diagram } from "./theory.js";
import { context, master, registerMedia } from "./studio/audio";
import { items } from "./data";
import { assets as media } from "./studio/credits.js";
import { gridLab, pianoLab } from "./studio/foundations";
import { icon, studioSession } from "./studio/ui";
import { sequence, phrase } from "./studio/audio";
import { compass, familyOf } from "./studio/instruments";
import { recent } from "./studio/shelf";
import { registers, registerSource } from "./studio/registers.js";
let session;
let ctx, bus, voice, sample;
const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const seq = (n) => Array.from({ length: n }, (_, i) => i);
const notes = "C C♯ D E♭ E F F♯ G A♭ A B♭ B".split(" ");

function start() {
  $(".record audio")?.pause();
  ctx = context();
  if (!bus) {
    bus = ctx.createGain();
    bus.connect(master());
  }
}
export function stop(keepPreview = false) {
  if (keepPreview !== true) $(".record audio")?.pause();
  session?.pause();
  if (sample) {
    sample.pause();
    sample.unregister();
    sample = null;
    all(".sample").forEach((b) => (b.textContent = "▶  试听"));
  }
  if (voice) voice.o.stop(ctx.currentTime + 0.04);
  voice = null;
  if (bus) {
    const old = bus;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    setTimeout(() => old.disconnect(), 80);
    bus = null;
  }
  all(".now").forEach((b) => b.classList.remove("now"));
  if ($("#play")) {
    $("#play").innerHTML = icon("play") + "播放";
    $("#play").ariaPressed = "false";
  }
}
const play =
  '<button id="play" data-id="listen">' + icon("play") + "播放</button>";
const range = (id, label, min, max, v) =>
  `<label>${label}<input id="${id}" type="range" min="${min}" max="${max}" value="${v}"><output></output></label>`;
const select = (id, name, arr, index = 0) =>
  selectControl(arr, { id, label: name, value: index });
const val = (id) => +$("#" + id).value;
function bindRanges(change = () => {}) {
  all("#lab input[type=range]").forEach((e) => {
    e.oninput = () => {
      e.nextElementSibling.value = e.value;
      e.style.setProperty(
        "--range-position",
        (100 * (e.value - e.min)) / (e.max - e.min) + "%",
      );
      change();
    };
    e.oninput();
  });
}
export function lab(item) {
  renderLab(item);
  if (!["mix","grid","beat"].includes(item.type)) compareLesson(session,item,{stop});
}
function renderLab(item) {
  const { g, i, type } = item,
    box = $("#lab");
  session?.close();
  session = studioSession(box);
  if (g === 3) diagram(session, i);
  if (["mix", "grid", "beat"].includes(type) || (g === 5 && type !== "wave"))
    return gridLab(session, item);
  if (type === "keys" && g !== 2) return pianoLab(session, item);
  const show = (s) => {
    box.innerHTML = s;
  };
  if (g === 2 || type === "compare") {
    const list = items.filter((x) => x.g === 2);
    const last = recent[1]?.startsWith("2-")
      ? Number(recent[1].slice(2))
      : null;
    const ids = g === 2 ? [i] : [last ?? 0, last === 5 ? 0 : 5];
    show(
      '<div class="pair">' +
        ids
          .map(
            (id, k) => `<div class="player">
 <a class="photo" target="_blank" rel="noopener"><img></a>
 <div class="angles" hidden></div>
 <div class="row">${
   g === 2
     ? ""
     : select(
         "ins" + k,
         "乐器 " + (k + 1),
         list.map((x) => x.name),
         id,
       )
 }<button class="sample">▶  试听</button><button class="scaleDemo" data-id="scale${k}">听音阶</button><button class="shortTune" data-id="tune${k}">听短句</button></div>
 <small class="caption"></small>
 <details><summary>素材来源</summary><div class="credit"></div></details></div>`,
          )
          .join("") +
        "</div>",
    );
    all(".player").forEach((panel) => {
      const sel = panel.querySelector("select"),
        btn = panel.querySelector(".sample");
      const pic = panel.querySelector("img"),
        a = panel.querySelector("a");
      function update() {
        stop();
        const id = sel ? Number(sel.value) : i;
        const {
          photo: [url, license, terms, author],
          sound: [source, title, rights],
          label,
          alternate,
        } = media[id];
        const angles = panel.querySelector(".angles");
        angles.replaceChildren();
        angles.hidden = !alternate;
        function showPhoto(n) {
          a.href = pic.src = "/instruments/" + id + (n ? "-alt" : "") + ".webp";
          pic.alt =
            list[id].name +
            (alternate?.labels[n] || "实物照片") +
            "，点击查看高清图";
          Array.from(angles.children).forEach((button, index) =>
            button.setAttribute("aria-pressed", index === n),
          );
        }
        if (alternate)
          alternate.labels.forEach((title, n) => {
            const b = document.createElement("button");
            b.type = "button";
            b.textContent = title;
            b.onclick = () => showPhoto(n);
            angles.append(b);
          });
        showPhoto(alternate?.initial || 0);
        panel.querySelector(".caption").textContent = label;
        const tune = panel.querySelector(".shortTune"),
          scale = panel.querySelector(".scaleDemo");
        const tuning = compass[id];
        const playable = tuning && ![59, 75, 77].includes(id);
        const percussion =
          (!playable && ["定音打击", "节奏打击"].includes(familyOf(id))) ||
          id === 29;
        tune.hidden = !playable && !percussion;
        scale.hidden = !playable;
        tune.textContent = percussion ? "听节奏" : "听短句";
        function demo(button, events, bpm) {
          if (button.ariaPressed === "true") {
            stop();
            return;
          }
          stop();
          return phrase(session, events, { bpm, key: button.dataset.id }).catch(
            session.handle,
          );
        }
        if (playable) {
          const root =
            [36, 48, 60, 72, 84]
              .filter((n) => n >= tuning[0] && n + 12 <= tuning[1])
              .sort((a, b) => Math.abs(a - 60) - Math.abs(b - 60))[0] ??
            tuning[0];
          const pitches = (steps) =>
            sequence(
              steps.map((n) => root + n),
              1,
              0.96,
              id,
            );
          tune.onclick = () =>
            demo(tune, pitches([0, 4, 7, 9, 7, 4, 2, 0]), 148);
          scale.onclick = () =>
            demo(scale, pitches([0, 2, 4, 5, 7, 9, 11, 12]), 144);
          panel.querySelector(".caption").textContent +=
            " · 音阶与短句使用采样变调，依音域移位";
        } else if (percussion) {
          tune.onclick = () =>
            demo(
              tune,
              [0, 1, 1.5, 2.5, 3, 4, 5, 5.5, 6].map((at, i) => ({
                at,
                id,
                n: null,
                len: i === 8 ? 1.7 : 0.49,
                gain: [0.74, 0.55, 0.37][i % 3],
              })),
              108,
            );
        }
        const credit = panel.querySelector(".credit");
        credit.replaceChildren();
        function link(href, text) {
          const el = document.createElement("a");
          el.href = href;
          el.target = "_blank";
          el.rel = "noopener";
          el.textContent = text;
          credit.append(el);
        }
        link(url, (alternate?.labels[0] || "照片") + " · " + author);
        credit.append(" · ");
        if (terms) link(terms, license);
        else credit.append(license);
        if (alternate) {
          const [url2, license2, terms2, author2] = alternate.photo;
          credit.append(document.createElement("br"));
          link(url2, alternate.labels[1] + " · " + author2);
          credit.append(" · ");
          if (terms2) link(terms2, license2);
          else credit.append(license2);
        }
        credit.append(document.createElement("br"));
        link(source, "音源 · " + title);
        credit.append(" · ");
        if (rights === "CC BY 4.0")
          link("https://creativecommons.org/licenses/by/4.0/", rights);
        else if (rights === "CC0")
          link("https://creativecommons.org/publicdomain/zero/1.0/", rights);
        else credit.append(rights);
        credit.append(
          document.createElement("br"),
          "照片经缩放和 WebP 转码，沿用所列许可。" + (media[id].synthetic ? "音色由谐波与包络模型合成，仅供比较。" : "试听经裁切、响度调整、淡出并转为 MP3。"),
        );
        if (registers[id]) {
          credit.append(document.createElement("br"));
          link(
            registerSource(id),
            "分音区演奏 · " +
              (id === 0
                ? "爱荷华大学 MIS · Evan Mazunik"
                : "Versilian Studios · VSCO 2 CE"),
          );
          credit.append(" · 另有 " + registers[id].length + " 个单音采样");
        }
        btn.onclick = () => {
          const playing = sample && sample.button === btn;
          stop();
          if (playing) return;
          const audio = new Audio("/instruments/" + id + ".mp3");
          audio.unregister = registerMedia(audio);
          sample = audio;
          audio.button = btn;
          btn.textContent = "■  停止";
          audio.onended = () => {
            if (sample === audio) stop();
          };
          audio.play().catch(() => {
            if (sample === audio) {
              stop();
              btn.textContent = "重试试听";
            }
          });
        };
      }
      if (sel) sel.onchange = update;
      update();
    });
    return;
  }
  if (type === "wave") {
    const names = ["sine", "square", "triangle", "sawtooth"];
    show(
      '<svg id="wave" viewBox="0 0 600 144"><path d="M0 72H600" stroke="#ddd"/><path id="curve" fill="none" stroke="#527960" stroke-width="2"/></svg><div class="row">' +
        play +
        select(
          "shape",
          "波形",
          ["正弦波", "方波", "三角波", "锯齿波"],
          g === 1 ? [0, 0, 0, 1, 2, 3, 3, 0, 0, 0][i] : 0,
        ) +
        '</div><div class="params">' +
        range("hz", "频率 Hz", 80, 880, 220) +
        range("vol", "振幅 %", 0, 100, 40) +
        range("cut", "低通 Hz", 100, 8000, 6500) +
        range("pan", "声像", -100, 100, 0) +
        range("attack", "起音 ms", 10, 1500, 30) +
        range("release", "释放 ms", 10, 2000, 100) +
        "</div>",
    );
    function update() {
      const h = val("hz"),
        s = val("shape"),
        v = val("vol") / 100;
      $("#curve").setAttribute(
        "d",
        seq(601)
          .map((x) => {
            const p = ((x * h) / 60000) % 1,
              a = Math.sin(2 * Math.PI * p);
            return (
              (x ? "L" : "M") +
              x +
              " " +
              (72 -
                65 *
                  v *
                  [a, Math.sign(a), (2 * Math.asin(a)) / Math.PI, 2 * p - 1][s])
            );
          })
          .join(""),
      );
      if (voice) {
        const { o, f, p, a } = voice;
        o.type = names[s];
        o.frequency.value = h;
        f.frequency.value = val("cut");
        p.pan.value = val("pan") / 100;
        a.gain.value = v * 0.17;
      }
    }
    bindRanges(update);
    $("#shape").onchange = update;
    if (g===1 || g===0) {
      const focus = g===1 ? ["hz","vol",null,null,null,null,"cut","attack","release","pan"][i] : null;
      const params=$(".params");
      const more=document.createElement("details");
      more.className="moreParams";
      more.innerHTML="<summary>其他声音参数</summary>";
      params.before(more);
      if(focus) more.before($("#"+focus).parentElement);
      more.append(params);
    }
    $("#play").onclick = () => {
      if (voice) {
        $("#play").ariaPressed = "false";
        const t = ctx.currentTime,
          d = val("release") / 1000;
        if (voice.env.gain.cancelAndHoldAtTime)
          voice.env.gain.cancelAndHoldAtTime(t);
        else {
          const v = voice.env.gain.value;
          voice.env.gain.cancelScheduledValues(t);
          voice.env.gain.setValueAtTime(v, t);
        }
        voice.env.gain.linearRampToValueAtTime(0, t + d);
        voice.o.stop(t + d);
        voice = null;
        $("#play").innerHTML = icon("play") + "播放";
        return;
      }
      stop();
      start();
      const o = ctx.createOscillator(),
        f = ctx.createBiquadFilter(),
        p = ctx.createStereoPanner(),
        a = ctx.createGain(),
        env = ctx.createGain();
      voice = { o, f, p, a, env };
      update();
      env.gain.setValueAtTime(0, ctx.currentTime);
      env.gain.linearRampToValueAtTime(
        1,
        ctx.currentTime + val("attack") / 1000,
      );
      o.connect(f).connect(p).connect(a).connect(env).connect(bus);
      o.start();
      $("#play").ariaPressed = "true";
      $("#play").innerHTML = icon("stop") + "停止";
    };
    return;
  }
  if (type === "scale" || type === "chord") {
    const scale = type === "scale";
    const sets = scale
      ? {
          大调: [0, 2, 4, 5, 7, 9, 11, 12],
          自然小调: [0, 2, 3, 5, 7, 8, 10, 12],
          大调五声: [0, 2, 4, 7, 9, 12],
          半音阶: seq(13),
          和声小调: [0, 2, 3, 5, 7, 8, 11, 12],
          小调五声: [0, 3, 5, 7, 10, 12],
        }
      : {
          大三: [0, 4, 7],
          小三: [0, 3, 7],
          大七: [0, 4, 7, 11],
          属七: [0, 4, 7, 10],
          大三第一转位: [4, 7, 12],
          小七: [0, 3, 7, 10],
          减三: [0, 3, 6],
          增三: [0, 4, 8],
          挂四: [0, 5, 7],
        };
    const selected = g === 3 ? (scale ? i - 7 : [0, 1, 2, 4][i - 11]) : 0;
    show(
      keyboard(60, 84) +
        '<div class="row">' +
        play +
        select("root", "根音", notes) +
        select("set", "类型", Object.keys(sets), selected) +
        '</div><p id="read"></p>',
    );
    const get = () =>
      Object.values(sets)[val("set")].map((n) => n + val("root") + 60);
    const live = session;
    function draw() {
      stop();
      const ns = get();
      light(live, ns);
      $("#read").textContent = ns.map((n) => notes[n % 12]).join(" · ");
    }
    $("#root").onchange = $("#set").onchange = draw;
    live.all("[data-key]").forEach((b) =>
      live.click(b, () => {
        const n = +b.dataset.key;
        light(live, get(), [n]);
        return phrase(live, sequence([n]), { onEnd: () => light(live, get()) });
      }),
    );
    live.click("listen", () => {
      if (live.el("listen").ariaPressed === "true") {
        draw();
        return;
      }
      const ns = get();
      return phrase(live, sequence(ns, scale ? 1 : 0, scale ? 1 : 3), {
        key: "listen",
        bpm: 135,
        onBeat: (t) => light(live, ns, scale ? [ns[Math.floor(t)]] : ns),
        onEnd: () => light(live, ns),
      });
    });
    draw();
  }
}
export function disposeLab() {
  stop();
  session?.close();
  session = null;
}
