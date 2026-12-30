// 元数据和原文件分表，列出草稿时不必把所有音频都读进内存。
const meta = "takes",
  media = "media";
function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open("music-lab-captures", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore(meta, { keyPath: "id" });
      req.result.createObjectStore(media);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function transact(write, fn) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(
        [meta, media],
        write ? "readwrite" : "readonly",
      );
      tx.onabort = () => reject(tx.error || new Error("本机保存失败。"));
      const req = fn(tx.objectStore(meta), tx.objectStore(media));
      tx.oncomplete = () => resolve(req?.result);
    });
  } finally {
    db.close();
  }
}
// 串行写入和删除，避免上一次异步保存完成较晚而把已删的记录写回。
// WebKit 私密会话可能拒绝直接存放 Blob。按原始字节与 MIME 类型保存。
let writes = Promise.resolve();
function enqueue(operation) {
  const writing = writes.then(operation);
  writes = writing.catch(() => {});
  return writing;
}
export const listTakes = () =>
  writes.then(() => transact(false, (m) => m.getAll()));
export async function sourceFile(id) {
  await writes;
  const data = await transact(false, (_, audio) => audio.get(id));
  if (data?.bytes) return new Blob([data.bytes], { type: data.type });
  return data;
}
export function saveTake(take, source) {
  const snapshot = structuredClone(take);
  return enqueue(async () => {
    const mediaData = source
      ? { type: source.type, bytes: await source.arrayBuffer() }
      : null;
    return transact(true, (m, a) => {
      if (mediaData) a.put(mediaData, snapshot.id);
      m.put(snapshot);
    });
  });
}
export const deleteTake = (id) =>
  enqueue(() =>
    transact(true, (m, a) => {
      m.delete(id);
      a.delete(id);
    }),
  );
export function newId() {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (n) =>
    n.toString(16).padStart(2, "0"),
  ).join("");
}
export const localRef = (id) => ({ id: "local:" + id, version: id });
export const isLocal = (ref) =>
  /^local:[a-f0-9]{32}$/.test(ref?.id) && ref.version === ref.id.slice(6);
export const localName = (ref) => "本机录音 · " + ref.version.slice(0, 6);

// 同一事务读取所有原件和元数据，避免在备份过程中混入另一次编辑。
export async function captureSnapshot() {
  await writes;
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction([meta, media], "readonly");
      const rows = tx.objectStore(meta).getAll(),
        files = new Map();
      rows.onsuccess = () => {
        for (const take of rows.result) {
          const file = tx.objectStore(media).get(take.id);
          file.onsuccess = () => {
            const value = file.result;
            if (value)
              files.set(
                take.id,
                value.bytes
                  ? new Blob([value.bytes], { type: value.type })
                  : value,
              );
          };
        }
      };
      tx.onabort = () => reject(tx.error || new Error("无法读取录音。"));
      tx.oncomplete = () => resolve({ takes: rows.result, files });
    });
  } finally {
    db.close();
  }
}

// 批量写入时持有两张表的写锁。localStorage 失败就中止事务，事务失败则撤回本轮键值变更。
export function restoreCaptures(expected, additions, commit) {
  return enqueue(async () => {
    const db = await open();
    try {
      await new Promise((resolve, reject) => {
        const tx = db.transaction([meta, media], "readwrite");
        const rows = tx.objectStore(meta).getAll();
        let rollback, problem;
        tx.oncomplete = () => resolve();
        tx.onabort = () => {
          try {
            rollback?.();
          } catch (error) {
            problem = error;
          }
          reject(
            problem || tx.error || new Error("未能写入录音，已取消本次恢复。"),
          );
        };
        rows.onsuccess = () => {
          try {
            if (JSON.stringify(expected) !== JSON.stringify(rows.result))
              throw new Error("录音列表已更新，请重新选择备份。");
            for (const { take, bytes, type } of additions) {
              tx.objectStore(meta).put(take);
              if (bytes) tx.objectStore(media).put({ bytes, type }, take.id);
            }
            rollback = commit();
          } catch (error) {
            problem = error;
            tx.abort();
          }
        };
      });
    } finally {
      db.close();
    }
  });
}
