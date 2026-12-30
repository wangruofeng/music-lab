import { requireSound, canUse } from "./catalog.js";

const texture = {
  低沉: "deep",
  圆润: "rounded",
  坚硬: "hard-edged",
  宽厚: "full-bodied",
  尖锐: "piercing",
  明亮: "bright",
  松软: "soft and cushioned",
  柔和: "gentle",
  水润: "liquid",
  沙哑: "raspy",
  清脆: "crisp",
  空心: "hollow",
  粗糙: "rough",
  细密: "fine-grained",
  金属: "metallic",
  闷厚: "muffled",
  颗粒: "grainy",
  飘忽: "airy",
};
const space = {
  室内: "indoors",
  封闭: "in an enclosed space",
  户外: "outdoors",
  水下: "underwater",
  近场: "up close",
  远场: "in the distance",
};
const use = {
  氛围铺底: "an ambient bed",
  空间塑造: "a spatial cue",
  节奏点缀: "a rhythmic accent",
  冲击: "a percussive impact",
  旋律参考: "a melodic reference",
  转场: "a transition",
};
export function promptIdea(sounds, name) {
  const refs = sounds.map((s) => {
    const { id, version } = requireSound(s, "prompt");
    return { id, version };
  });
  return { kind: "sound", name: name ?? sounds[0].name, refs };
}
export function soundBrief(ref) {
  const s = requireSound(ref, "prompt");
  const role = {
    氛围铺底: "铺在背景里",
    空间塑造: "交代空间",
    节奏点缀: "点缀节奏",
    冲击: "强调重拍",
    旋律参考: "提示旋律的音色",
    转场: "衔接前后段落",
  }[s.use];
  const place = {
    室内: "室内",
    封闭: "封闭空间里",
    户外: "户外",
    水下: "水下",
    近场: "近处",
    远场: "远处",
  }[s.space];
  return {
    zh: `让${place}的「${s.name}」${role}，保留${s.texture}的质感。`,
    en: `Use ${s.en.toLowerCase()} ${space[s.space]} as ${use[s.use]}, with a ${texture[s.texture]} texture.`.replace(
      /with a ([aeiou])/,
      "with an $1",
    ),
  };
}
export function combineRefs(...lists) {
  const unique = new Map();
  for (const ref of lists.flat())
    if (canUse(ref, "prompt"))
      unique.set(ref.id, { id: ref.id, version: ref.version });
  return [...unique.values()];
}
