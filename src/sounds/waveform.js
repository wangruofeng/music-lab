export function waveformBars(profile) {
  const bars = profile.wave
    .map((v, i) => {
      const h = Math.max(4, v);
      return `M${i * 3 + 1} ${50 - h / 2}v${h}`;
    })
    .join("");
  const svg = `<svg viewBox="0 0 384 100" preserveAspectRatio="none" aria-hidden="true"><path d="${bars}" stroke="currentColor" stroke-width="2" /></svg>`;
  return svg + svg;
}
export function waveform(s, profile, label = s.name, defer = false) {
  return `<div class="soundWave"${defer ? ' data-bars="' + s.slug + '"' : ""}>${defer ? "" : waveformBars(profile)}<input data-seek type="range" data-range-overlay aria-label="${label}播放位置（秒）" value="0" min="0" max="${profile.duration}" step="0.01"></div>`;
}
