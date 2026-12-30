import { references } from "./references.js";
import { validTake, validate } from "./schema.js";

// 16 字节头 + UTF-8 清单 + 顺序原件。CRC32 仅用于检测文件损坏。
const magic = "MLAB0001",
  maxManifest = 64 * 1024 * 1024;
const table = Uint32Array.from({ length: 256 }, (_, i) => {
  let c = i;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
export function checksum(bytes) {
  let c = -1;
  for (let i = 0; i < bytes.length; i++)
    c = table[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function requireValid(ok) {
  if (!ok)
    throw new Error("备份损坏、版本不支持或内容不完整，未修改本机数据。");
}
const signature = (bytes) => checksum(new Uint8Array(bytes));
export async function pack(data, { takes, files }) {
  validate(data);
  const parts = [],
    records = [];
  for (const take of takes) {
    const file = files.get(take.id);
    if (!validTake(take) || !file || file.size !== take.size)
      throw new Error(
        "速记缺少原件或记录无效，请先在灵感速记检查 · " + take.name,
      );
    records.push({
      take,
      type: file.type,
      crc: signature(await file.arrayBuffer()),
    });
    parts.push(file);
  }
  const bytes = new TextEncoder().encode(
    JSON.stringify({
      version: 1,
      created: Date.now(),
      data,
      records,
      references: references(data, takes),
    }),
  );
  if (bytes.length > maxManifest)
    throw new Error("音符和笔记清单超过 64 MB，请先单独保存部分作品。");
  const header = new DataView(new ArrayBuffer(16));
  new Uint8Array(header.buffer).set(new TextEncoder().encode(magic));
  header.setUint32(8, bytes.length);
  header.setUint32(12, checksum(bytes));
  return new Blob([header, bytes, ...parts], {
    type: "application/octet-stream",
  });
}
export async function unpack(file) {
  const header = await file.slice(0, 16).arrayBuffer();
  requireValid(
    new TextDecoder().decode(header.slice(0, 8)) === magic &&
      header.byteLength === 16,
  );
  const view = new DataView(header),
    length = view.getUint32(8);
  let offset = 16 + length;
  requireValid(length <= maxManifest && offset <= file.size);
  const bytes = await file.slice(16, offset).arrayBuffer();
  requireValid(signature(bytes) === view.getUint32(12));
  let manifest;
  try {
    manifest = JSON.parse(
      new TextDecoder("utf-8", { fatal: true }).decode(bytes),
    );
  } catch {
    requireValid(false);
  }
  requireValid(
    manifest?.version === 1 &&
      Array.isArray(manifest.records) &&
      Number.isSafeInteger(manifest.created),
  );
  validate(manifest.data);
  const ids = new Set();
  for (const row of manifest.records) {
    requireValid(
      validTake(row?.take) &&
        !ids.has(row.take.id) &&
        typeof row.type === "string",
    );
    ids.add(row.take.id);
    const end = offset + row.take.size;
    requireValid(end <= file.size);
    row.file = file.slice(offset, end, row.type);
    requireValid(signature(await row.file.arrayBuffer()) === row.crc);
    offset = end;
  }
  requireValid(offset === file.size);
  return manifest;
}
