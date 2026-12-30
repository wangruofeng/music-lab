import { write } from "../studio/ui.js";
// 只记录站内标识与位置。工程、录音和主题继续由各自的存储管理。
export function rememberEdit(key, state = {}) {
  write("musicLastEdit", { key, ...state });
}
