// 低音轨仍演奏原根音。伴奏保留各和弦音的音级和重复数，只换八度与转位。
export const travel = (a, b) =>
  a.reduce((sum, n, i) => sum + Math.abs(n - b[i]), 0);
export const distance = (rows) =>
  rows.slice(1).reduce((sum, row, i) => sum + travel(rows[i], row), 0);

function inversions(chord) {
  let rows = [[]];
  for (const n of chord) {
    rows = rows.flatMap((row) =>
      [n, n - 12, n + 12]
        .filter((m) => m >= 41 && m <= 68 && !row.includes(m))
        .map((m) => [...row, m]),
    );
  }
  const unique = new Map();
  for (const notes of rows) {
    notes.sort((a, b) => a - b);
    if (notes.at(-1) - notes[0] <= 16) unique.set(notes.join(), notes);
  }
  unique.set(chord.join(), chord);
  return [...unique.values()];
}
export function connected(rows) {
  let paths = [{ cost: 0, rows: [rows[0]] }];
  for (const row of rows.slice(1)) {
    paths = inversions(row).map((notes) => {
      let best;
      for (const path of paths) {
        const cost = path.cost + travel(path.rows.at(-1), notes);
        if (!best || cost < best.cost)
          best = { cost, rows: [...path.rows, notes] };
      }
      return best;
    });
  }
  return paths.reduce((a, b) => (a.cost <= b.cost ? a : b)).rows;
}
