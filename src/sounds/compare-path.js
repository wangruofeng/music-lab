import { pathFor } from "../routes.js";
export function comparePath(a, b) {
  const params = new URLSearchParams({ a });
  if (b) params.set("b", b);
  return pathFor("sound-compare") + "?" + params;
}
