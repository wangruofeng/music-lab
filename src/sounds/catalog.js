import { topics } from "./topics.js";
import entries from "./inventory.json" with { type: "json" };
import { categories } from "./categories.js";

import { policy } from "./rights.js";
export { sources } from "./rights.js";
// 同一类里让示范音和相关的创作材料相邻。参考音可能跨类，未配对的也要完整保留。
function ordered(entries) {
  const out = [];
  for (const category of Object.keys(categories)) {
    const group = entries.filter((s) => s.category === category),
      unseen = new Set(group);
    for (const item of group.filter((s) => !s.reference)) {
      out.push(item);
      unseen.delete(item);
      for (const sound of unseen)
        if (sound.reference === item.slug) {
          out.push(sound);
          unseen.delete(sound);
        }
    }
    out.push(...unseen);
  }
  return out;
}
export const sounds = ordered(entries).map((entry) => ({
  ...entry,
  id: "sound:" + entry.slug,
  src: "/sounds/" + entry.slug + ".mp3",
}));
export const soundById = new Map(sounds.map((item) => [item.id, item]));
// 只查本地清单。即使工程自带 URL、来源或许可字段，也不能改变可用范围。
export function canUse(ref, action) {
  const sound = soundById.get(ref?.id);
  return (
    !!sound &&
    sound.version === ref.version &&
    policy(sound.source).allows(action)
  );
}
export function requireSound(ref, action) {
  const sound = soundById.get(ref?.id);
  if (!sound || sound.version !== ref.version)
    throw new Error("素材或版本已缺失，请替换这条声音。");
  if (!canUse(ref, action))
    throw new Error("这条声音未开放此用途，请换成可创作的素材。");
  return sound;
}
export const soundFields = (s) => [
  s.name,
  s.en,
  "声音图鉴",
  categories[s.category].name,
  s.mood,
  s.use,
  s.form,
  s.kind,
  s.texture,
  s.space,
  policy(s.source).label,
  policy(s.source).usage,
  canUse(s, "edit") ? "可创作 可剪辑" : "仅试听",
  ...s.tags,
  ...topics
    .filter((topic) => topic.ids.includes(s.id))
    .map((topic) => topic.name),
];
export function soundIcon(category) {
  const { path, color } = categories[category];
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="${color}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
