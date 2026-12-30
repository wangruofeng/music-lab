import { navigate } from "../routes.js";
// 同一标签页内的一次性传递。接收页先展示变更内容，用户应用后才写入本地草稿。
let incoming = null;
export function carry(target, value, query = "") {
  incoming = { target, value: structuredClone(value) };
  navigate(target, query);
}
export function receive(target) {
  if (incoming?.target !== target) return;
  const data = incoming.value;
  incoming = null;
  return data;
}

// 仅在当前历史条目保留待确认的工程副本，刷新后仍可决定是否接收。
export function receiveProject(target, validate) {
  const fresh = receive(target);
  const saved = history.state?.musicTransfer;
  const value = fresh ?? (saved?.target === target ? saved.value : null);
  if (!["part", "project"].includes(value?.type)) return fresh;
  if (!validate(value.project)) return;
  if (fresh)
    history.replaceState(
      { ...history.state, musicTransfer: { target, value } },
      "",
    );
  return value;
}
export function dismissProject() {
  const url = new URL(location.href);
  url.searchParams.delete("bring");
  const state = { ...history.state };
  delete state.musicTransfer;
  history.replaceState(state, "", url);
}
