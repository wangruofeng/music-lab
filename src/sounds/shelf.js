import { read, write } from "../studio/ui.js";
import { soundById } from "./catalog.js";

function valid(ids) {
  return Array.isArray(ids)
    ? [...new Set(ids.filter((id) => soundById.has(id)))]
    : [];
}
export const favorites = new Set(valid(read("soundFavorites", [])));
export const listened = valid(read("soundHistory", []));
export function toggleFavorite(id) {
  if (!favorites.delete(id)) favorites.add(id);
  write("soundFavorites", [...favorites]);
}
export function remember(id) {
  const i = listened.indexOf(id);
  if (i >= 0) listened.splice(i, 1);
  listened.unshift(id);
  listened.splice(60);
  write("soundHistory", listened);
}
export function mergeSounds(data) {
  for (const id of valid(data.soundFavorites)) favorites.add(id);
  for (const id of valid(data.soundHistory))
    if (!listened.includes(id)) listened.push(id);
  listened.splice(60);
  write("soundFavorites", [...favorites]);
  write("soundHistory", listened);
}
