import { rememberEdit } from "../space/last-edit.js";
import { read, write } from "../studio/ui.js";
import { checkSong, example } from "./model.js";

const key = "musicSongDraft",
  versionKey = "musicSongVersions";
export function currentSong() {
  const saved = read(key, {});
  return checkSong(saved) ? saved : example();
}
export function saveSong(song, edited = true) {
  if (!checkSong(song))
    throw new Error("请检查段落和名称。每首作品最多 32 段、128 小节。");
  const ok = write(key, song);
  if (ok && edited) rememberEdit(key);
  return ok;
}
export function versions() {
  return read(versionKey, []).filter(
    (v) => typeof v?.label === "string" && checkSong(v.song),
  );
}
export function checkpoint(song, label) {
  const history = versions();
  history.unshift({
    song,
    label: label + " · " + new Date().toLocaleString("zh-CN"),
  });
  return write(versionKey, history.slice(0, 10));
}
// 工作台只回写打开的那一段。其他标签页若已替换该段，保留两个版本供用户另存。
export function openSection(id) {
  const song = currentSong();
  const selected = song.sections.find((s) => s.id === id);
  if (!selected) return null;
  let snapshot = JSON.stringify(selected.project);
  return {
    name: selected.name,
    bpm: song.bpm,
    project: { ...structuredClone(selected.project), bpm: song.bpm },
    update(project) {
      const latest = currentSong();
      const target = latest.sections.find((s) => s.id === id);
      if (
        !target ||
        latest.bpm !== song.bpm ||
        JSON.stringify(target.project) !== snapshot
      )
        throw new Error(
          "作品已变更，未写回该段。请先保存四小节副本，再返回作品确认。",
        );
      target.project = project;
      saveSong(latest);
      snapshot = JSON.stringify(project);
    },
  };
}
