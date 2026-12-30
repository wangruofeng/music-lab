import { isLocal } from "../capture/store.js";
import { issueFor } from "../sounds/clips.js";
import { soundById } from "../sounds/catalog.js";
import { policy } from "../sounds/rights.js";

export function eachClip(data, visit) {
  const project = (p) => p?.clips?.forEach(visit);
  const song = (x) => x?.sections.forEach((s) => project(s.project));
  project(data.studioDraft);
  data.studioProjects?.forEach((p) => project(p.data));
  song(data.musicSongDraft);
  data.musicSongVersions?.forEach((v) => song(v.song));
  for (const k of Object.keys(data))
    if (k.startsWith("practiceProject-")) project(data[k]);
}

// 清单描述导出时的使用范围，恢复时按当前图鉴重新核对，不使用外来许可或音频地址。
export function references(data, takes) {
  const originals = new Set(takes.map((t) => t.id)),
    missing = new Set(),
    catalog = new Map();
  function add(id, version) {
    if (!id?.startsWith("sound:")) return;
    const entry = soundById.get(id);
    if (!entry || (version && version !== entry.version)) missing.add(id);
    const ref = {
      id,
      version: version ?? entry?.version,
      usage: entry ? policy(entry.source).usage : "不可用",
    };
    catalog.set(id + "@" + ref.version, ref);
  }
  eachClip(data, (clip) => {
    if (isLocal(clip)) {
      if (!originals.has(clip.version))
        missing.add("本机录音 " + clip.version.slice(0, 6));
    } else {
      add(clip.id, clip.version);
      if (issueFor(clip)) missing.add(clip.id);
    }
  });
  for (const row of [
    ...(data.musicBoards?.boards ?? []).flatMap((b) => b.rows),
    ...(data.musicBrief?.soundRefs ?? []),
  ]) {
    add(row.id, row.version);
    if (row.id === "sound-compare") {
      add(row.a);
      add(row.b);
    }
  }
  for (const id of [
    ...(data.soundFavorites ?? []),
    ...(data.soundHistory ?? []),
  ])
    add(id);
  return {
    catalog: [...catalog.values()],
    missing: [...missing],
    personal:
      "个人原件和修订音符，仅供本人迁移。图鉴素材只保存引用，创作和发布请遵循各条目的许可。",
  };
}
export const issues = (data, takes) => references(data, takes).missing;
