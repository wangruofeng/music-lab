import { navigate } from "../routes.js";
// 同一标签页内的一次性传递。接收页先展示变更内容，用户应用后才写入本地草稿。
let incoming = null;
export function carry(target, value) {
  incoming = { target, value: structuredClone(value) };
  navigate(target);
}
export function receive(target) {
  if (incoming?.target !== target) return;
  const data = incoming.value;
  incoming = null;
  return data;
}
