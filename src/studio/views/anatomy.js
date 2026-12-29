import { inGroup } from "../../data.js";
import { studyLink, recent } from "../shelf.js";
import { toolbar, player, seq, btn, toggle } from "../ui.js";
import { playFile, instrumentUrl } from "../audio.js";

const names = inGroup(2);
// 原创教学示意图，点位与图形使用同一坐标系。
const models = [
  [
    0,
    "piano",
    `<path fill="#e1ece6" d="M38 187H522V242H38Z"/>
 <path d="M228 167l42 19h-84z" fill="#86aa9a"/>
 <path d="M50 164L375 138l2 14-326 27Z" fill="#fff8e8"/>
 <path d="M355 139l-1-45 61-32M291 144l1-76M261 63H508M263 69H507" fill="none"/>
 <path d="M261 63V39H505V63" fill="#c99d6b"/>
 <path d="M282 55h20v16h-20z" fill="#46544c"/>
 <path d="M355 99l-35-15-19 31 30 24z" fill="#9f6e48"/>
 <path d="M405 64q12-28 37-7l-14 26q-16 10-26-3z" fill="#f0c899"/>
 <path d="M85 125v29l-6-7m6 7 6-7M384 118V85l-6 7m6-7 6 7" fill="none" stroke="#b35b35"/>`,
    [
      [109, 169, "琴键", "按下琴键，杠杆另一端抬起，带动后方的击弦机构。"],
      [
        339,
        112,
        "击弦机",
        "一系列杠杆把动作传到琴槌。琴槌在触弦前脱离推动，靠惯性前进。",
      ],
      [
        424,
        79,
        "琴槌",
        "槌头包有毡层。琴槌击弦后弹回，给弦留下自由振动的空间。",
      ],
      [
        501,
        60,
        "琴弦",
        "振动通过琴桥传给音板。放开琴键，带制音器的琴弦会被止住。",
      ],
    ],
  ],
  [
    9,
    "acoustic_guitar",
    `<path d="M55 138C25 52 114 11 175 61Q199 80 231 57C285 25 330 71 312 139C334 202 281 245 229 213Q199 194 172 212C111 263 24 220 55 138Z" fill="#efd0a4"/>
 <circle cx="235" cy="136" r="31" fill="#37483e"/><circle cx="235" cy="136" r="38" fill="none"/>
 <path d="M263 118H464V154H263Z" fill="#8b6343"/>
 <path d="M464 118l40-11 37 8v42l-37 8-40-11z" fill="#ac7d56"/>
 <path d="M128 100h16v72h-16z" fill="#764c30"/>
 ${seq(12, (i) => `<path d="M${265 + i * 11 + i * i * 0.44} 118v36" stroke="#f6f2df" stroke-width="1"/>`).join("")}
 ${seq(6, (i) => `<path d="M140 ${125 + 4.3 * i}H516" stroke="#eee8dc" stroke-width="1.5"/>`).join("")}`,
    [
      [
        384,
        136,
        "琴弦",
        "用指尖或拨片拨动琴弦。按住某品后，参与振动的弦段会缩短。",
      ],
      [133, 120, "琴桥", "弦的这一端固定在琴桥。琴桥把振动传到面板。"],
      [
        105,
        192,
        "面板",
        "薄木板连着琴桥。较大的振动面积推动更多空气，让细弦的声音更容易听到。",
      ],
      [
        235,
        136,
        "音孔",
        "琴身内部的空气也在振动。音孔让琴腔内外的空气相互作用。",
      ],
    ],
  ],
  [
    5,
    "violin",
    `<path d="M51 135Q31 75 97 53Q146 35 173 68L180 56Q214 87 241 59L248 74Q319 46 330 135Q316 220 248 196L241 211Q214 183 180 214L173 202Q142 234 97 217Q31 195 51 135Z" fill="#d59c64"/>
 <path d="M224 117L479 126v18l-255 8Z" fill="#3b443e"/>
 <path d="M478 121L508 113q39-6 29 25-2 10-16 8l-43 6Z" fill="#b88050"/>
 <path d="M62 132L139 112V158L62 140Z" fill="#443c30"/>
 <path d="M187 95h9v80h-9z" fill="#f3d19b"/>
 ${seq(4, (i) => `<path d="M131 ${124 + i * 7}L515 ${129 + i * 4}" stroke="#fff3ce" stroke-width="1.6"/>`).join("")}
 <path d="M161 46L239 238M173 46L251 238" stroke="#6f5134" stroke-width="4"/>
 <path d="M165 101q20-18 31-12t23-2M165 170q20 18 31 12t23 2" fill="none" stroke-width="5"/>`,
    [
      [
        229,
        202,
        "琴弓",
        "弓毛与琴弦摩擦，反复带动并释放琴弦。持续运弓可以维持声音。",
      ],
      [
        377,
        136,
        "弦与指板",
        "手指把琴弦压向指板，缩短振动部分。小提琴没有品丝，用手指位置决定音高。",
      ],
      [
        190,
        111,
        "琴马",
        "琴弦架在琴马上。琴马将弦的运动传给面板，自己也会随之摆动。",
      ],
      [
        99,
        192,
        "琴身",
        "面板、背板和琴腔里的空气共同振动。面板上有一对 f 形音孔。",
      ],
    ],
  ],
  [
    16,
    "clarinet",
    `<path d="M38 144l59-30h43v48H82z" fill="#34483e"/>
 <path d="M45 150l74 7-1 9-75-11z" fill="#dba866"/>
 <rect x="129" y="109" width="308" height="57" rx="5" fill="#455b51"/>
 <path d="M432 109Q478 109 514 77H530V198H514Q477 166 432 166Z" fill="#455b51"/>
 ${seq(7, (i) => `<circle cx="${193 + 32 * i}" cy="139" r="10" fill="#d5dedb"/><path d="M${193 + 32 * i} 130V98" stroke="#849f93"/>`).join("")}
 <path d="M193 98H385M185 180H414" fill="none" stroke="#859e92" stroke-width="5"/>
 <path d="M138 109v57M162 109v57M419 109v57" stroke="#f0e4c9" stroke-width="6"/>`,
    [
      [
        88,
        161,
        "单簧片",
        "气流让一片薄簧片向哨口靠近、离开，将持续吹气变成周期变化的气流。",
      ],
      [
        155,
        122,
        "吹口与管身",
        "吹口连接管身。簧片的振动与管中空气的共鸣相互影响。",
      ],
      [
        311,
        139,
        "音孔与按键",
        "手指开闭音孔，按键和连杆帮助够到较远的孔。有效空气柱长度也随之改变。",
      ],
      [
        502,
        137,
        "喇叭口",
        "管身末端向外扩展。开孔与喇叭口都可以向外辐射声音。",
      ],
    ],
  ],
  [
    19,
    "trumpet",
    `<g fill="none" stroke="#b27e32" stroke-width="14"><path d="M66 106H398C493 106 496 224 391 224H171Q112 224 112 172T181 122H209M308 142H413Q468 142 489 106"/>
 <path d="M211 154q-69-14-51 30 11 19 51 5M248 164q57-20 43 30L248 200M282 144q88-6 83 31-6 27-83 10"/></g>
 <path d="M60 92L38 81V132L60 120H92V92Z" fill="#e4c791"/>
 ${seq(3, (i) => `<rect x="${206 + 40 * i}" y="79" width="23" height="125" rx="6" fill="#dbae6e"/><path d="M${217 + 40 * i} 79V56m-13 0h26" stroke-width="5"/>`).join("")}
 <path d="M358 84Q439 84 504 32H522V149H504Q435 96 358 96Z" fill="#edc47f"/>`,
    [
      [
        54,
        107,
        "号嘴",
        "演奏者让嘴唇在号嘴里振动，周期性地改变进入管内的气流。",
      ],
      [
        254,
        105,
        "活塞",
        "按下不同活塞，把附加管段接入气流路径，从而改变音高。",
      ],
      [
        403,
        220,
        "弯管",
        "把很长的管身弯折起来，方便手持。管长和嘴唇的振动状态共同决定发出的音。",
      ],
      [
        500,
        82,
        "喇叭口",
        "扩张的末端帮助管内空气振动向外传播，也影响乐器的音色。",
      ],
    ],
  ],
  [
    23,
    "drums",
    `<path d="M127 63H433V206H127Z" fill="#ae8360"/>
 <path d="M121 62H439V75H121ZM121 194H439V207H121Z" fill="#d2e3de"/>
 <path d="M126 90Q191 66 290 90T435 91M126 182Q191 192 290 182T435 182" fill="none" stroke="#fdf0df" stroke-width="5"/>
 <path d="M122 216H438M122 221H438" stroke="#5a6c65"/>
 ${seq(6, (i) => `<path d="M${140 + 56 * i} 68v133" stroke="#d6e2de" stroke-width="6"/><rect x="${134 + 56 * i}" y="116" width="12" height="38" rx="3" fill="#496055"/>`).join("")}
 <path d="M122 13L267 60" stroke-width="9" stroke-linecap="round"/><path d="M114 9L255 56" stroke-width="5" stroke="#e8be83"/>`,
    [
      [
        281,
        65,
        "打击面鼓皮",
        "鼓棒的冲击使鼓皮振动。鼓皮的张力会改变音高和手感。",
      ],
      [
        151,
        135,
        "鼓腔",
        "鼓腔中的空气把运动传给下方的共鸣面，鼓身材质和尺寸也会影响声音。",
      ],
      [
        358,
        196,
        "共鸣面鼓皮",
        "共鸣面通常较薄，会跟随打击面和鼓腔内空气的振动。",
      ],
      [
        237,
        220,
        "响弦",
        "一排细密金属响弦贴在共鸣面上，产生军鼓特有的沙响。松开后，声音会更接近通鼓。",
      ],
    ],
  ],
];
function anatomy(s) {
  const from = recent.find((id) => models.some(([n]) => id === "2-" + n));
  let index = Math.max(
      0,
      models.findIndex(([id]) => from === "2-" + id),
    ),
    part = 0;
  s.html(`<div class="pane anatomy">
 ${toolbar(...models.map(([id], i) => toggle("item" + i, names[id].name)))}
 <div class="sketch"></div>
 <div class="tools" data-id="parts"></div>
 <p data-id="explain" aria-live="polite"></p>
 ${toolbar(player("听乐器原声"), btn("next", "下一处"), '<span data-id="instrument"></span>')}
 </div><p data-id="source"></p>`);
  function choose(k) {
    part = k;
    const point = models[index][3][k];
    s.all("[data-part]").forEach((b) =>
      b.setAttribute("aria-pressed", +b.dataset.part === k),
    );
    s.el("explain").textContent = point[2] + "　" + point[3];
    s.el("next").textContent =
      k === models[index][3].length - 1 ? "回到起点" : "下一处";
  }
  function render(i) {
    s.pause();
    index = i;
    const [id, reference, svg, points] = models[i];
    models.forEach((_, k) =>
      s.el("item" + k).setAttribute("aria-pressed", i === k),
    );
    s.$(".sketch").innerHTML =
      `<svg viewBox="0 0 560 270" role="img" aria-label="${names[id].name}的发声原理示意"><g stroke="#5b5f52" stroke-width="2" stroke-linejoin="round">${svg}</g></svg>${points.map(([x, y, label], k) => `<button aria-label="${k + 1} ${label}" data-part="${k}" style="left:${x / 5.6}%;top:${y / 2.7}%">${k + 1}</button>`).join("")}`;
    s.el("parts").innerHTML = points
      .map(
        ([, , label], k) =>
          `<button data-part="${k}">${k + 1} · ${label}</button>`,
      )
      .join("");
    s.el("instrument").innerHTML = studyLink("2-" + id);
    s.el("source").innerHTML =
      `简化绘图，只标出部分发声结构。 <a class="link" href="https://www.yamaha.com/en/musical_instrument_guide/${reference}/mechanism/" target="_blank" rel="noopener">Yamaha 乐器指南 · ${names[id].name}</a>`;
    choose(0);
  }
  models.forEach((_, k) => s.click("item" + k, () => render(k)));
  s.on(s.root, "click", (e) => {
    const point = e.target.closest("button[data-part]");
    if (point) choose(+point.dataset.part);
  });
  s.click("next", () => choose((part + 1) % models[index][3].length));
  s.click("listen", () =>
    s.active() ? s.pause() : playFile(s, instrumentUrl(models[index][0])),
  );
  render(index);
}
export const views = { anatomy };
