import { items } from "./data";
import media from "./media.json";
import { colors } from "./art";
let ctx, bus, timer, voice, sample;
const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];
const seq = (n) => Array.from({ length: n }, (_, i) => i);
const notes = "C C♯ D E♭ E F F♯ G A♭ A B♭ B".split(" ");
const freq = (n) => 261.625565 * 2 ** (n / 12);
function start() {
  ctx ??= new AudioContext();
  ctx.resume();
  if (!bus) {
    bus = ctx.createGain();
    bus.connect(ctx.destination);
  }
}
export function stop() {
  clearTimeout(timer);
  if (sample) {
    sample.pause();
    sample = null;
    all(".sample").forEach((b) => (b.textContent = "▶  试听"));
  }
  voice = null;
  if (bus) {
    const old = bus;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.008);
    setTimeout(() => old.disconnect(), 80);
    bus = null;
  }
  all(".now").forEach((b) => b.classList.remove("now"));
  if ($("#play")) $("#play").textContent = "▶  播放";
}
function tone(n, len = 0.25, w = "sine", v = 0.09, hit = false) {
  const t = ctx.currentTime,
    o = ctx.createOscillator(),
    a = ctx.createGain();
  o.type = w;
  o.frequency.value = freq(n);
  if (hit) o.frequency.exponentialRampToValueAtTime(45, t + 0.09);
  a.gain.setValueAtTime(0, t);
  a.gain.linearRampToValueAtTime(v, t + 0.009);
  a.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(a).connect(bus);
  o.start();
  o.stop(t + len);
}
function drum(r) {
  if (!r) return tone(-9, 0.33, "sine", 0.25, true);
  const size = Math.floor(ctx.sampleRate * (r === 1 ? 0.16 : 0.065)),
    buffer = ctx.createBuffer(1, size, ctx.sampleRate);
  const a = buffer.getChannelData(0);
  for (let i = 0; i < size; i++)
    a[i] = (Math.random() - 0.5) * 0.34 * (1 - i / size) ** 3;
  const o = ctx.createBufferSource(),
    f = ctx.createBiquadFilter();
  o.buffer = buffer;
  f.type = "highpass";
  f.frequency.value = r === 1 ? 900 : 6500;
  o.connect(f).connect(bus);
  o.start();
}
const play = '<button id="play">▶  播放</button>';
const range = (id, label, min, max, v) =>
  `<label>${label}<input id="${id}" type="range" min="${min}" max="${max}" value="${v}"><output></output></label>`;
const select = (id, name, arr, index = 0) =>
  `<span class="select-control"><select id="${id}" aria-label="${name}">${arr.map((a, k) => '<option value="' + k + '" ' + (k === index ? "selected" : "") + ">" + a + "</option>").join("")}</select></span>`;
const val = (id) => +$("#" + id).value;
function bindRanges(change = () => {}) {
  all("input[type=range]").forEach((e) => {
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
function loop(fn, ms, count = Infinity) {
  stop();
  start();
  $("#play").textContent = "Ⅱ  停止";
  let k = 0,
    next = performance.now();
  function tick() {
    if (k === count) return stop();
    all(".now").forEach((b) => b.classList.remove("now"));
    fn(k++);
    next += ms();
    timer = setTimeout(tick, Math.max(0, next - performance.now()));
  }
  tick();
}
function trigger(fn) {
  $("#play").onclick = () => (bus ? stop() : fn());
}
function toggle(b) {
  b.onclick = () =>
    b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
}
const hint = (s) => "<small>" + s + "</small>";
export function lab(item) {
  const { g, i, type } = item,
    box = $("#lab");
  const show = (s) => {
    box.innerHTML = s;
  };
  if (g === 2 || type === "compare") {
    const list = items.filter((x) => x.g === 2);
    const ids = g === 2 ? [i] : [0, 5];
    show(
      '<div class="pair">' +
        ids
          .map(
            (id, k) => `<div class="player">
 <a class="photo" target="_blank" rel="noopener"><img></a>
 <div class="row">${
   g === 2
     ? ""
     : select(
         "ins" + k,
         "乐器 " + (k + 1),
         list.map((x) => x.name),
         id,
       )
 }<button class="sample">▶  试听</button></div>
 <small class="caption"></small>
 <details><summary>素材来源</summary><div class="credit"></div></details></div>`,
          )
          .join("") +
        "</div>",
    );
    all(".player").forEach((panel, k) => {
      const sel = panel.querySelector("select"),
        btn = panel.querySelector("button");
      const pic = panel.querySelector("img"),
        a = panel.querySelector("a");
      function update() {
        stop();
        const id = sel ? Number(sel.value) : i;
        const {
          photo: [url, license, terms, author],
          sound: [source, title, rights],
          label,
        } = media[id];
        a.href = pic.src = "/instruments/" + id + ".webp";
        pic.alt = list[id].name + "实物照片，点击查看高清图";
        panel.querySelector(".caption").textContent = label;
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
        link(url, "照片 · " + author);
        credit.append(" · ");
        if (terms) link(terms, license);
        else credit.append(license);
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
          "照片已缩放转码，采样经剪辑、调节音量并转为 MP3。",
        );
        btn.onclick = () => {
          const playing = sample && sample.button === btn;
          stop();
          if (playing) return;
          const audio = new Audio("/instruments/" + id + ".mp3");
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
    $("#play").onclick = () => {
      if (voice) {
        const t = ctx.currentTime,
          d = val("release") / 1000;
        voice.env.gain.cancelAndHoldAtTime(t);
        voice.env.gain.linearRampToValueAtTime(0, t + d);
        voice.o.stop(t + d);
        voice = null;
        $("#play").textContent = "▶  播放";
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
      $("#play").textContent = "Ⅱ  停止";
    };
    return;
  }
  if (["keys", "scale", "chord"].includes(type)) {
    const scale = type === "scale",
      keys = type === "keys";
    const sets = scale
      ? {
          大调: [0, 2, 4, 5, 7, 9, 11, 12],
          自然小调: [0, 2, 3, 5, 7, 8, 10, 12],
          大调五声: [0, 2, 4, 7, 9, 12],
          半音阶: seq(13),
        }
      : {
          大三: [0, 4, 7],
          小三: [0, 3, 7],
          大七: [0, 4, 7, 11],
          属七: [0, 4, 7, 10],
          大三第一转位: [4, 7, 12],
        };
    let white = 0;
    show(
      '<div class="keyboard">' +
        seq(keys ? 13 : 25)
          .map((n) => {
            const black = notes[n % 12].length > 1;
            if (!black) white++;
            return `<button aria-label="${notes[n % 12]}${4 + Math.floor(n / 12)}" data-note="${n}" class="${black ? "black" : ""}" style="left:${(100 * (white - 0.3)) / (keys ? 8 : 15)}%;--w:${60 / (keys ? 8 : 15)}%">${black ? "" : notes[n % 12]}</button>`;
          })
          .join("") +
        '</div><div class="row">' +
        (keys
          ? range("power", "力度", 1, 100, 60)
          : play +
            select("root", "根音", notes) +
            select(
              "set",
              "类型",
              Object.keys(sets),
              g === 3 ? (scale ? i - 7 : [0, 1, 2, 4][i - 11]) : 0,
            )) +
        '</div><p id="read"></p>',
    );
    const kb = all("[data-note]");
    kb.forEach(
      (b, n) =>
        (b.onclick = () => {
          stop();
          start();
          tone(n, 0.95, "triangle", keys ? val("power") * 0.002 : 0.11);
          b.classList.add("now");
          $("#read").textContent =
            b.ariaLabel + " · " + freq(n).toFixed(2) + " Hz";
        }),
    );
    if (keys) {
      bindRanges();
      $("#read").textContent = "点击琴键查看音名和频率";
      document.onkeydown = (e) => {
        if (
          e.target.matches("input,select") ||
          e.metaKey ||
          e.ctrlKey ||
          e.altKey
        )
          return;
        if (e.key.length === 1) kb["awsedftgyhujk".indexOf(e.key)]?.click();
      };
      return;
    }
    const chosen = () =>
      Object.values(sets)[val("set")].map((n) => n + val("root"));
    function draw() {
      stop();
      kb.forEach((b, n) => b.classList.toggle("lit", chosen().includes(n)));
      $("#read").textContent = chosen()
        .map((n) => notes[n % 12])
        .join("  ·  ");
    }
    $("#root").onchange = $("#set").onchange = draw;
    draw();
    trigger(() => {
      const ns = chosen();
      loop(
        (k) =>
          (scale ? [ns[k]] : ns).forEach((n) => {
            tone(n, scale ? 0.65 : 1.55, "triangle");
            kb[n].classList.add("now");
          }),
        () => (scale ? 440 : 1550),
        scale ? ns.length : 1,
      );
    });
    return;
  }
  const beat = type === "beat",
    mix = type === "mix";
  const [speed, ...pattern] =
    g === 5 ? type.split(" ") : [mix ? 96 : 100, "08", "4c", "02468ace"];
  const tracks = mix
    ? ["旋律", "和弦", "低音", "鼓组"]
    : ["底鼓", "军鼓", "踩镲"];
  const events = [
    [0, 3, 6, 8, 12, 14],
    [0, 8],
    [0, 6, 8, 15],
    [0, 4, 8, 12],
  ];
  show(
    '<div class="row">' +
      play +
      (beat
        ? select(
            "meter",
            "每小节拍数",
            ["2 拍", "3 拍", "4 拍"],
            g === 4 && i >= 2 && i <= 4 ? i - 2 : 2,
          )
        : "") +
      range("speed", "BPM", 45, 190, speed) +
      "</div>" +
      (beat
        ? '<div id="dots"></div>'
        : tracks
            .map(
              (name, r) =>
                `<div class="track ${mix ? "mix" : ""}" style="--t:${colors[r]}">${mix ? '<button aria-pressed="true">' + name + "</button>" : "<span>" + name + "</span>"}${seq(
                  16,
                )
                  .map((k) =>
                    mix
                      ? '<i class="' +
                        (events[r].includes(k) ? "on" : "") +
                        '"></i>'
                      : '<button aria-label="' +
                        name +
                        " 第 " +
                        (k + 1) +
                        ' 格" aria-pressed="' +
                        pattern[r].includes(k.toString(16)) +
                        '"></button>',
                  )
                  .join("")}</div>`,
            )
            .join("")) +
      hint(
        mix
          ? "点击声部名称开关音轨，比较叠加前后的声音。"
          : beat
            ? "第一拍音高较高，跟着圆点打拍子。"
            : (g === 5 ? "简化节奏示例，仅展示一种律动。" : "") +
              "点击格子编辑，每四格为一拍。",
      ),
  );
  bindRanges();
  if (beat) {
    $("#meter").onchange = () => {
      stop();
      $("#dots").innerHTML = seq(val("meter") + 2)
        .map((n) => "<b>" + (n + 1) + "</b>")
        .join("");
    };
    $("#meter").onchange();
  }
  all(".track button").forEach(toggle);
  const rows = all(".track");
  trigger(() =>
    loop(
      (k) => {
        if (beat) {
          const m = k % (val("meter") + 2);
          all("#dots b")[m].classList.add("now");
          tone(m ? 7 : 14, 0.14);
          return;
        }
        const j = k % 16;
        rows.forEach((row, r) => {
          const cell = row.children[j + 1];
          cell.classList.add("now");
          if (!mix) {
            if (cell.ariaPressed === "true") drum(r);
            return;
          }
          if (
            row.firstElementChild.ariaPressed !== "true" ||
            !events[r].includes(j)
          )
            return;
          if (r === 0)
            tone(
              [12, 16, 19, 14, 19, 16][events[0].indexOf(j)],
              0.52,
              "triangle",
              0.13,
            );
          if (r === 1)
            (j ? [2, 7, 11] : [0, 4, 7]).forEach((n) =>
              tone(n, 1.4, "sine", 0.045),
            );
          if (r === 2) tone(j >= 8 ? -17 : -12, 0.66, "triangle", 0.16);
          if (r === 3) drum(j % 8 ? 1 : 0);
        });
      },
      () => 60000 / val("speed") / (beat ? 1 : 4),
    ),
  );
}
