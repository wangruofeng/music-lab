import { seq } from "./ui.js";
import { pitch, mod, naturals, spelling } from "./music.js";
export function keyboard(start = 60, end = 72) {
  const nums = seq(end - start + 1, (i) => i + start),
    white = nums.filter((n) => naturals.includes(mod(n)));
  let index = 0;
  return `<div class="scrollBox keysWrap"><div role="group" aria-label="钢琴键盘" class="piano" style="--count:${white.length};min-width:${white.length * 31}px">${nums
    .map((n) => {
      const black = !naturals.includes(mod(n));
      const left = index - (black ? 0.32 : 0);
      if (!black) index++;
      return `<button class="key ${black ? "acc" : ""}" type="button" style="left:${(left * 100) / white.length}%" data-key="${n}" aria-label="${pitch(n)}" aria-pressed="false">${black ? "" : pitch(n)}</button>`;
    })
    .join("")}</div></div>`;
}
export function light(s, ns, flash = []) {
  s.all("[data-key]").forEach((b) => {
    b.setAttribute("aria-pressed", ns.includes(+b.dataset.key));
    b.classList.toggle("playing", flash.includes(+b.dataset.key));
  });
}
export const chromatic = "C C♯ D D♯ E F F♯ G G♯ A A♯ B".split(" ");
export const flat = "C D♭ D E♭ E F G♭ G A♭ A B♭ B".split(" ");
export function staffNote(n, flats = false) {
  const text = (flats ? flat : chromatic)[mod(n)];
  const degree = "CDEFGAB".indexOf(text[0]);
  return {
    text,
    degree,
    accidental: text[1] || "",
    step: degree + 7 * (Math.floor(n / 12) - 5),
  };
}
// 高音谱表，step = 0 为中央 C。每一级是半个线间距。
export function staff(
  ns,
  { flats = false, number = true, active = -1, hidden = false } = {},
) {
  const width = Math.max(310, ns.length * 58 + 120);
  const center = ns.length === 1 ? width / 2 : 100;
  const y = (step) => 128 - step * 7;
  const lines = seq(
    5,
    (k) =>
      `<path d="M10 ${y(k * 2 + 2)}H${width - 10}" stroke="#88958e" stroke-width="1"/>`,
  ).join("");
  const clef = `<g stroke="#26362f" fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="M46 112C18 108 16 82 37 64C52 51 55 36 46 27C35 34 37 48 41 64L54 132C56 148 34 151 33 137" stroke-width="3.3"/><path d="M39 109C17 103 26 80 43 79C68 77 72 114 46 115" stroke-width="5"/><path d="M23 94Q19 78 41 61Q55 47 48 36" stroke-width="5"/><circle cx="36" cy="136" r="5" fill="#26362f"/></g>`;
  return `<svg viewBox="0 0 ${width} 174" role="img" aria-label="高音谱表 ${hidden ? "请识别音高" : ns.map((n) => pitch(n)).join(" ")}">${lines}${clef}
 ${ns
   .map((n, i) => {
     const { step, accidental, degree } = staffNote(n, flats),
       x = center + i * 58,
       v = y(step);
     const ledgers = seq(16, (j) => j * 2 - 10).filter(
       (j) => (j <= 0 && j >= step) || (j >= 12 && j <= step),
     );
     const sign = step >= 6 ? -1 : 1;
     return `<g data-staff="${i}" class="${i === active ? "litNote" : ""}">
 ${ledgers.map((j) => `<path stroke="#627068" d="M${x - 15} ${y(j)}h30"/>`).join("")}
 <ellipse cx="${x}" cy="${v}" rx="9" ry="6.5" transform="rotate(-18 ${x} ${v})" fill="currentColor"/>
 <path d="M${x + 8 * sign} ${v}v${-sign * 40}" stroke="currentColor" stroke-width="2"/>
 <text x="${x - 26}" y="${v + 8}" font-size="24" fill="currentColor">${accidental}</text>
 ${number && !hidden ? `<text x="${x}" y="166" text-anchor="middle" fill="currentColor" font-size="16">${accidental}${degree + 1}</text>${seq(Math.max(0, Math.floor(step / 7)), (j) => `<circle cx="${x}" cy="${147 - j * 5}" r="1.6" fill="currentColor"/>`).join("")}` : ""}</g>`;
   })
   .join("")}</svg>`;
}
export function spellSet(root, steps, degrees) {
  return steps.map((offset, i) =>
    degrees ? spelling(root, offset, degrees[i]) : pitch(root + offset, false),
  );
}
