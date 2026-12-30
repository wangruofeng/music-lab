import { isLocal, localName } from "../capture/store.js";
import { canUse, requireSound, soundById } from "./catalog.js";
import { processing } from "../studio/effects.js";

// 个人录音永远只从当前站点的 IndexedDB 读取，不接受工程给出的 URL 或许可。
export function clipSource(ref, action) {
  if (isLocal(ref))
    return {
      id: ref.id,
      version: ref.version,
      name: localName(ref),
      source: "personal",
    };
  return requireSound(ref, action);
}
export const maxClips = 8;
export function makeClip(sound, options = {}) {
  const { id, version } = clipSource(sound, "edit");
  const clip = {
    from: 0,
    to: 100,
    rate: 100,
    tune: 0,
    reverse: false,
    at: 0,
    loop: false,
    volume: 68,
    pan: 0,
    mute: false,
    ...options,
    id,
    version,
  };
  if (!validClip(clip)) throw new Error("素材选区或音轨参数无效。");
  return clip;
}
const number = (n, min, max) => Number.isFinite(n) && n >= min && n <= max;
const integer = (n, min, max) => Number.isInteger(n) && number(n, min, max);
const fields = new Set([
  "id",
  "version",
  "from",
  "to",
  "rate",
  "tune",
  "reverse",
  "at",
  "loop",
  "volume",
  "pan",
  "mute",
  "effect",
  "crossfade",
]);
function validEffect(effect) {
  if (effect === undefined) return true;
  if (
    !effect ||
    !integer(effect.index, 0, processing.length - 1) ||
    Object.keys(effect).some((k) => !["index", "values"].includes(k))
  )
    return false;
  const params = processing[effect.index].slice(2);
  return (
    Array.isArray(effect.values) &&
    effect.values.length === params.length &&
    params.every(([, min, max], i) => number(effect.values[i], min, max))
  );
}
// 区分“文件损坏”和“版本已不在清单”。后一种仍可导入并人工替换，绝不静默换音。
export function validClip(c) {
  return (
    !!c &&
    typeof c === "object" &&
    Object.keys(c).every((k) => fields.has(k)) &&
    typeof c.id === "string" &&
    (isLocal(c) || /^sound:[a-z0-9-]{1,96}$/.test(c.id)) &&
    typeof c.version === "string" &&
    /^[a-z0-9._-]{1,64}$/i.test(c.version) &&
    number(c.from, 0, 99.9) &&
    number(c.to, 0.1, 100) &&
    c.to - c.from >= 0.099999 &&
    integer(c.rate, 50, 200) &&
    integer(c.tune, -12, 12) &&
    integer(c.at, 0, 63) &&
    integer(c.volume, 0, 100) &&
    integer(c.pan, -100, 100) &&
    (c.crossfade === undefined || typeof c.crossfade === "boolean") &&
    [c.loop, c.reverse, c.mute].every((v) => typeof v === "boolean") &&
    validEffect(c.effect)
  );
}
export function issueFor(clip) {
  if (isLocal(clip)) return "";
  const s = soundById.get(clip.id);
  if (!s) return "素材已缺失";
  if (s.version !== clip.version) return "原版本已缺失";
  if (
    !canUse(clip, "project") ||
    !canUse(clip, "edit") ||
    !canUse(clip, "export")
  )
    return "当前授权不支持编排或导出";
  return "";
}
export const playbackRate = (clip) => (clip.rate / 100) * 2 ** (clip.tune / 12);
export function editDescription(clip) {
  const fx = clip.effect;
  const effect = fx && processing[fx.index];
  return [
    "选区 " + clip.from + "%–" + clip.to + "%",
    clip.reverse && "反向",
    clip.rate !== 100 && "速度 " + clip.rate + "%",
    clip.tune !== 0 && "变调 " + clip.tune + " 半音",
    effect &&
      effect[0] +
        "（" +
        effect
          .slice(2)
          .map(([label, , , , , unit], i) => label + " " + fx.values[i] + unit)
          .join("，") +
        "）",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function soundIdea(clips, name) {
  for (const clip of clips) clipSource(clip, "project");
  return {
    type: "sound",
    name: name ?? clipSource(clips[0], "project").name,
    clips,
  };
}
