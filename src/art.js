export const svg = (body) =>
  '<svg aria-hidden="true" viewBox="0 0 120 94">' + body + "</svg>";
export const colors = [
  "#e1ebfb",
  "#fbe5d4",
  "#dceee3",
  "#eae4fb",
  "#f7e2e6",
  "#f7edc9",
];
export function art({ g, i, name }) {
  if (g === 2)
    return `<img loading="lazy" class="instrument" alt="${name}" src="/instruments/${i}-sm.webp">`;
  const n = g === 5 ? 16 : 12;
  return svg(
    Array.from({ length: n }, (_, k) => {
      const y = 10 + Math.abs(Math.sin((k + i) * (0.23 + i * 0.071))) * 49;
      return (
        '<rect x="' +
        (5 + (110 * k) / n) +
        '" width="' +
        90 / n +
        '" y="' +
        (47 - y / 2) +
        '" height="' +
        y +
        '" rx="3" fill="currentColor" opacity="' +
        (0.45 + (k / n) * 0.55) +
        '"/>'
      );
    }).join(""),
  );
}
