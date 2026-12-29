import entries from "./entries.json" with { type: "json" };
import { categories } from "./categories.js";

export const sources = {
  sound:
    "由 OpenAI Sound 生成，经剪辑、音量调整、淡入淡出与 MP3 编码，供站内试听参考。",
};
export const sounds = entries.map((entry) => ({
  ...entry,
  id: "sound:" + entry.slug,
  src: "/sounds/" + entry.slug + ".mp3",
}));
export const soundById = new Map(sounds.map((item) => [item.id, item]));
export const soundFields = (s) => [
  s.name,
  s.en,
  "声音图鉴",
  categories[s.category].name,
  s.mood,
  s.use,
  s.form,
  ...s.tags,
];
export function soundIcon(category) {
  const { path, color } = categories[category];
  return `<svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="${color}" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
}
