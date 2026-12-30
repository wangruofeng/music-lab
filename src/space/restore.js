import { storageEntries, clearTransient } from "../studio/ui.js";
import {
  captureSnapshot,
  newId,
  localRef,
  isLocal,
  restoreCaptures,
} from "../capture/store.js";
import { eachClip, issues } from "./references.js";
import { descriptor, validate } from "./schema.js";
import { pack, unpack } from "./archive.js";

const equal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const snapshot = () => storageEntries((k) => !!descriptor(k));
function values(entries) {
  const data = Object.fromEntries(
    [...entries].map(([key, v]) => [key, JSON.parse(v)]),
  );
  validate(data);
  return data;
}
export async function exportSpace() {
  const captures = await captureSnapshot();
  return pack(values(snapshot()), captures);
}
function combine(first, second) {
  const rows = first.slice(),
    seen = new Set(first.map((v) => JSON.stringify(v)));
  for (const row of second) {
    const id = JSON.stringify(row);
    if (!seen.has(id)) {
      rows.push(row);
      seen.add(id);
    }
  }
  return rows;
}
async function sameFile(a, b) {
  if (!a || a.size !== b.size) return false;
  const x = new Uint8Array(await a.arrayBuffer()),
    y = new Uint8Array(await b.arrayBuffer());
  return x.every((v, i) => v === y[i]);
}
// 同 ID 但原声或校订不同，保留两份。只更新导入侧的工程和历史版本。
export async function mapRecordings(local, manifest) {
  const { records, data } = manifest;
  const existing = new Map(local.takes.map((t) => [t.id, t]));
  const reserved = new Set([
    ...existing.keys(),
    ...records.map((r) => r.take.id),
  ]);
  const remap = new Map(),
    additions = [];
  for (const { take, file } of records) {
    const prior = existing.get(take.id);
    if (!prior) {
      additions.push({ take, file });
      continue;
    }
    let duplicate = false;
    for (const row of local.takes) {
      if (!equal({ ...row, id: take.id }, take)) continue;
      if (await sameFile(local.files.get(row.id), file)) {
        remap.set(take.id, row.id);
        duplicate = true;
        break;
      }
    }
    if (duplicate) continue;
    let id;
    do {
      id = newId();
    } while (reserved.has(id));
    reserved.add(id);
    remap.set(take.id, id);
    additions.push({ take: { ...take, id }, file });
  }
  const incoming = structuredClone(data);
  eachClip(incoming, (c) => {
    if (isLocal(c) && remap.has(c.version))
      Object.assign(c, localRef(remap.get(c.version)));
  });
  return {
    incoming,
    additions,
    copies: additions.filter(
      (r) => !records.some((t) => t.take.id === r.take.id),
    ).length,
  };
}
export function merge(local, incoming, prefer = new Set()) {
  const data = { ...local },
    conflicts = [],
    limits = [];
  for (const [key, value] of Object.entries(incoming)) {
    const { label, mode } = descriptor(key);
    const current = local[key];
    if (mode === "selection") continue;
    if (current === undefined) {
      data[key] = value;
      continue;
    }
    if (equal(current, value)) continue;
    if (mode === "merge") {
      const rows = combine(current, value);
      const cap =
        key === "musicSongVersions"
          ? 10
          : key === "soundHistory"
            ? 60
            : Infinity;
      if (rows.length > cap) {
        conflicts.push({ key, label: label + " · 优先保留" });
        limits.push(
          label +
            "合并后有 " +
            rows.length +
            " 条，按选择的优先顺序保留 " +
            cap +
            " 条。",
        );
      }
      data[key] = (prefer.has(key) ? combine(value, current) : rows).slice(
        0,
        cap,
      );
    } else if (mode === "boards") {
      data[key] = { ...current, boards: combine(current.boards, value.boards) };
    } else if (mode === "best") {
      data[key] = value.map((v, i) => Math.max(current[i], v));
    } else {
      conflicts.push({ key, label });
      if (prefer.has(key)) data[key] = value;
    }
  }
  if (
    incoming.musicSongDraft &&
    data.musicSongDraft === incoming.musicSongDraft
  )
    data.songSelection =
      incoming.musicSongDraft.sections.find(
        (s) => s.id === incoming.songSelection,
      )?.id ?? incoming.musicSongDraft.sections[0].id;
  const changes = Object.keys(data).filter((k) => !equal(data[k], local[k]));
  return { data, conflicts, limits, changes };
}
export async function preview(file) {
  const manifest = await unpack(file);
  const captures = await captureSnapshot();
  const before = snapshot(),
    local = values(before);
  const mapped = await mapRecordings(captures, manifest);
  return {
    ...mapped,
    local,
    before,
    expected: captures.takes,
    created: manifest.created,
    originals: manifest.records.length,
    missing: issues(mapped.incoming, [
      ...captures.takes,
      ...mapped.additions.map((x) => x.take),
    ]),
  };
}
export function commitValues(before, { data, changes }) {
  const now = snapshot();
  if (
    now.size !== before.size ||
    [...now].some(([k, v]) => before.get(k) !== v)
  )
    throw new Error("本机数据已变更，请重新预览备份。");
  const previous = new Map();
  function rollback() {
    for (const [key, value] of [...previous].reverse()) {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, value);
    }
  }
  try {
    for (const key of changes) {
      const old = localStorage.getItem(key);
      localStorage.setItem(key, JSON.stringify(data[key]));
      previous.set(key, old);
    }
  } catch {
    rollback();
    throw new Error("本机空间不足或禁止存储，已撤销写入。");
  }
  return rollback;
}
export async function restore(plan, prefer, signal) {
  const result = merge(plan.local, plan.incoming, prefer);
  const files = [];
  for (const { take, file } of plan.additions)
    files.push({ take, bytes: await file.arrayBuffer(), type: file.type });
  await restoreCaptures(plan.expected, files, () => {
    signal.throwIfAborted();
    return commitValues(plan.before, result);
  });
  clearTransient(result.changes);
  return result.data;
}
