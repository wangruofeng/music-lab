import notes from "./notes.json" with { type: "json" };
import { traits } from "./traits.js";
import { inGroup } from "../data.js";
export { comparePath } from "./compare-path.js";
import { previewItem } from "../studio/card-audio.js";
import { sounds, soundById, canUse } from "./catalog.js";
import waves from "./waves.json" with { type: "json" };
import instruments from "./instrument-waves.json" with { type: "json" };

export const materials = [...sounds, ...inGroup(2)];
export const profileOf = (item) =>
  item.g === 2 ? instruments[item.id] : waves[item.slug];
export const isMaterial = (id) => soundById.has(id) || previewItem(id)?.g === 2;

export const presets = [
  ["sound:gentle-rain", "2-50", "同样是细碎的颗粒，哪一边更容易跟着数拍？"],
  ["sound:heartbeat", "2-24", "心跳的第二下怎样改变重拍之后的空隙？"],
  ["sound:glass-clink", "2-43", "哪一边更容易在起音后听出稳定的音高？"],
  [
    "sound:gentle-rain",
    "sound:umbrella-rain",
    "雨打在窗外和伞布上，哪一边听起来离你更近？",
  ],
  [
    "sound:train-wheels",
    "2-29",
    "跟着轮轨声数拍。换成鼓机后，重音的间隔有什么变化？",
  ],
  ["sound:gear-ratchet", "2-56", "工具和棘轮响器都在咔咔响，哪一串齿音更密？"],
  ["sound:wood-knock", "2-72", "哪一次敲击能让你听出木头内部的空腔？"],
  ["sound:boat-horn", "2-22", "两种低沉的长音里，哪一种更容易听出气流？"],
  ["sound:metal-hit", "2-63", "钢板和铁砧挨了一下，余音各自颤动了多久？"],
  [
    "sound:high-heels",
    "sound:gravel-steps",
    "鞋跟落地后，哪一边还有细碎的声音？",
  ],
  [
    "sound:shore-break",
    "sound:forest-wind",
    "两种声音都在起伏，哪一边更容易找到重复的周期？",
  ],
  [
    "sound:radio-static",
    "sound:tape-hiss",
    "调频和磁带都有底噪，哪一边的高频变化更明显？",
  ],
  ["2-80","2-81","两个合成拨弦音音高相同。比较第一下的颗粒感和后面的衰减速度。"],
  ["2-82","2-14","笛子合成示范和长笛采样的音高不同。先忽略高低，只听气流和明亮的泛音。"],
  ["2-83","2-16","唢呐合成示范与双簧管采样，比较声音刚进入时的锋利程度。"],
].map(([a, b, question]) => ({ a, b, question }));

// 搭配是编曲建议，和音色相近程度分开维护。
const byCategory = {
  weather: ["5-19", "让天气声在长音的空隙里浮出来，比较两层声音的远近。"],
  water: ["5-78", "让水声的起伏跟随长乐句，听听换气处能否自然衔接。"],
  nature: ["5-45", "让自然声留在拨弦的间隙，给原声乐器添一层户外空间。"],
  wildlife: ["5-19", "在持续音之间留一段动物声，试试让它代替旋律的应答。"],
  urban: ["5-12", "降低街头或室内环境声的音量，让鼓点留在近处。"],
  transport: ["5-63", "让交通声引出合成器的脉冲，听机械运动如何变成律动。"],
  everyday: ["5-76", "把日常动作放在鼓点之间，保留原本不均匀的间隔。"],
  machinery: ["5-6", "沿机器的工作周期找重音，让电子鼓逐渐接管节拍。"],
  human: ["5-75", "让动作的起音贴着军鼓，再稍微错开，比较律动的变化。"],
  materials: ["5-69", "把碰撞或摩擦剪成短片段，试着放进碎拍的空隙。"],
  electronic: ["5-11", "用设备声引出合成器，留意哪部分会遮住主奏。"],
  "sound-design": ["5-79", "把音效放在持续低音之前，给余响留出空间。"],
};
const arrangements = {
  "gentle-rain": ["5-12", "把细雨放在鼓点后面，听它怎样填满节拍之间的空白。"],
  heartbeat: ["5-79", "用心跳代替鼓点，试着让低音在两次搏动之间进入。"],
  "glass-clink": ["5-22", "用碰杯的余音回应钢琴，给桌边的场景留一点空间。"],
  "train-wheels": ["5-6", "用车轮接缝的重音对齐底鼓，保留车厢里的低频。"],
  "coffee-shop": ["5-22", "用轻声交谈衬托独奏，把杯碟声留给乐句的停顿。"],
  "tape-hiss": ["5-12", "留一点磁带底噪，让安静的开场和鼓组之间仍有联系。"],
};

// 波形的每列代表整条时长的 1/128。把起音宽度换回秒，再和延音占比、明亮度一起比较。
function acoustic(a, b) {
  const attack = (p) => Math.log1p((p.attack * p.duration) / 1.28);
  const distances = [
    [Math.abs(attack(a) - attack(b)) / 3, "起音速度"],
    [Math.abs(a.sustain - b.sustain) / 128, "延音占比"],
    [Math.abs(a.brightness - b.brightness) / 100, "明亮度"],
  ];
  return {
    distance: distances.reduce((sum, [d]) => sum + d, 0),
    feature: distances.sort(([x], [y]) => x - y)[0][1],
  };
}
// 新增对照通过 reference 继承同一听辨主题，但仍按自己的波形和标签排序。
export const themeId = (item) =>
  item.reference ? "sound:" + item.reference : item.id;
export function alternative(item) {
  const editable = sounds.filter(
    (s) => s.category === item.category && canUse(s, "edit"),
  );
  const same = editable.filter((s) => s.reference === item.slug);
  return nearest(item, same.length ? same : editable)[0]?.item;
}
export function nearest(item, candidates) {
  const a = profileOf(item);
  const themes = traits.filter(
    (t) => t.instrument === item.id || t.ids.includes(themeId(item)),
  );
  return candidates
    .filter((x) => x.id !== item.id)
    .map((other) => {
      const { distance, feature } = acoustic(a, profileOf(other));
      const tags = item.tags?.filter((t) => other.tags?.includes(t)) ?? [];
      const form = item.form && item.form === other.form;
      const shared = themes.filter(
        (t) => t.ids.includes(themeId(other)) || t.instrument === other.id,
      );
      const score =
        distance -
        Math.min(tags.length, 2) * 0.32 -
        (form ? 0.23 : 0) -
        (shared.length ? 4 : 0);
      if (shared.length)
        return {
          item: other,
          score,
          reason:
            other.g === 2 ? shared[0].question : "对照听 · " + shared[0].name,
        };
      const reason = tags.length
        ? "共同标签 · " + tags.slice(0, 2).join("、")
        : (form ? "同为" + item.form + "声，" : "") + "试着比较" + feature;
      return { item: other, score, reason };
    })
    .sort((a, b) => a.score - b.score);
}

export function suggestions(s) {
  const similar = [];
  function add(item, reason) {
    if (item && item.id !== s.id && !similar.some((x) => x.item.id === item.id))
      similar.push({ item, reason });
  }
  for (const { a, b, question } of presets) {
    if (a === s.id || b === s.id)
      add(previewItem(a === s.id ? b : a), question);
  }
  if (s.contrast)
    add(soundById.get("sound:" + s.contrast), notes[s.slug].listen);
  const ranked = nearest(s, materials);
  if (!similar.some((x) => x.item.g === 2)) {
    const instrument = ranked.find((x) => x.item.g === 2);
    add(instrument.item, instrument.reason);
  }
  for (const { item, reason } of ranked) {
    if (similar.length >= 3) break;
    if (item.slug) add(item, reason);
  }
  const pairings = [arrangements[s.slug], byCategory[s.category]]
    .filter(Boolean)
    .map(([id, reason]) => ({ item: previewItem(id), reason }));
  return { similar, pairings };
}

export function readPair(search) {
  const params = new URLSearchParams(search);
  const requested = params.get("a") ?? presets[0].a;
  const a = isMaterial(requested) ? requested : presets[0].a;
  const target = params.get("b");
  const valid = isMaterial(target) && target !== a;
  const pair = presets.find((p) => p.a === a || p.b === a);
  const b = valid
    ? target
    : soundById.get(a)?.contrast
      ? "sound:" + soundById.get(a).contrast
      : pair
        ? pair.a === a
          ? pair.b
          : pair.a
        : nearest(previewItem(a), sounds)[0].item.id;
  return { a, b, recovered: a !== requested || (target !== null && !valid) };
}
export function questionFor(a, b) {
  const sound = soundById.get(a);
  if (sound?.contrast && b === "sound:" + sound.contrast)
    return notes[sound.slug].listen;
  const theme = traits.find((t) =>
    [a, b].every(
      (id) =>
        t.instrument === id ||
        t.ids.includes(themeId(previewItem(id) ?? { id })),
    ),
  );
  return (
    presets.find((p) => (p.a === a && p.b === b) || (p.a === b && p.b === a))
      ?.question ??
    theme?.question ??
    "听最开始的一瞬，再听声音怎样消失。哪一边的起音更快，哪一边的尾音更长？"
  );
}
// 保持较轻的一侧原样，只衰减较响的一侧。
export function matchedVolumes(a, b) {
  const levels = [a, b].map((item) => profileOf(item).lufs);
  return levels.map((value) =>
    Math.round(100 * 10 ** ((Math.min(...levels) - value) / 20)),
  );
}
