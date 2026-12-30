import {drills,challenges} from "./practice/catalog.js";
import {elements} from "./elements/catalog.js";
import { pieces } from "./studio/dissection/pieces.js";
import { collections } from "./sounds/collections.js";
import { sounds } from "./sounds/catalog.js";

// 与 data.js 的栏目、条目编号一一对应。路径独立于展示文案，发布后只在各组末尾追加。
const sections = [
  [
    "basics",
    `layers melody rhythm harmony timbre tempo dynamics texture motif
    instrumentation building-a-song`,
  ],
  [
    "acoustics",
    `frequency amplitude sine-wave square-wave triangle-wave sawtooth-wave
    low-pass-filter attack release panning oscilloscope harmonics standing-waves
    sound-propagation frequency-map`,
  ],
  [
    "instruments",
    `grand-piano upright-piano electric-piano pipe-organ accordion
    violin viola cello double-bass acoustic-guitar electric-guitar bass-guitar
    ukulele harp flute piccolo clarinet oboe saxophone trumpet trombone french-horn
    tuba snare-drum kick-drum hi-hat xylophone triangle synthesizer drum-machine
    bassoon alto-flute bass-flute e-flat-clarinet bass-clarinet soprano-saxophone
    bass-trombone vibraphone crotales bagpipes handpan ocarina marimba glockenspiel
    claves bongos cajon castanets darbuka egg-shaker maracas tambourine conga
    cowbell guiro slit-drum ratchet sleigh-bells clash-cymbals timpani gong
    tubular-bells agogo anvil ride-cymbal crash-cymbal china-cymbal tom-tom erhu
    gayageum baritone-saxophone guitar-banjo woodblock kalimba sopranino-recorder
    harmonica djembe hungarian-citera pan-flute harpsichord guzheng pipa dizi suona`,
  ],
  [
    "theory",
    `note-names middle-c semitone whole-tone octave accidentals interval
    major-scale natural-minor pentatonic-scale chromatic-scale major-triad
    minor-triad seventh-chord chord-inversion note-notation note-values
    sight-reading interval-explorer piano-keyboard`,
  ],
  [
    "rhythm",
    `pulse accent two-four-time three-four-time four-four-time
    eighth-notes sixteenth-notes rests syncopation offbeat compound-meter
    swing-and-groove polyrhythm drum-kit`,
  ],
  [
    "genres",
    `pop rock funk hip-hop trap house techno drum-and-bass dubstep reggae
    disco synth-pop lo-fi-hip-hop rnb punk-rock country bossa-nova reggaeton
    uk-garage ambient swing bebop cool-jazz modal-jazz jazz-fusion smooth-jazz
    gypsy-jazz new-orleans-jazz delta-blues chicago-blues soul neo-soul gospel
    motown-sound afrobeat ska dub dancehall salsa samba tango bachata cumbia
    flamenco bluegrass indie-folk folk-rock hard-rock heavy-metal thrash-metal
    power-metal black-metal death-metal metalcore grunge indie-rock post-rock
    progressive-rock psychedelic-rock shoegaze dream-pop city-pop dance-pop
    synthwave deep-house tech-house acid-house trance psytrance breakbeat jungle
    liquid-drum-and-bass future-bass downtempo trip-hop boom-bap jazz-rap uk-drill
    new-age dark-ambient highlife soukous merengue forro`,
  ],
  [
    "tools",
    `virtual-piano metronome drum-machine chord-lookup scale-player
    oscillator compare-instruments tap-tempo tuner delay-calculator guitar-fretboard
    chord-finder transpose drum-pads`,
  ],
  ["genre-lab", "arrangements compare breakdown connections blind-test"],
  [
    "melody-and-harmony",
    `melodic-contour chords scales circle-of-fifths
    chord-progression`,
  ],
  ["moods", "map variations scene-scoring"],
  ["structure", "timeline musical-forms arrange-sections"],
  ["studio", "mixer sequencer synthesizer effects sampler workflow recorder arranger"],
  ["ear-training", "pitch intervals chords instruments rhythm scales "+drills.map(d=>d.slug).join(" ")],
  [
    "learn",
    `knowledge-map 30-day-course glossary music-history orchestra
    instrument-ranges instrument-anatomy`,
  ],
  [
    "classics",
    `fur-elise moonlight-sonata beethoven-fifth-symphony canon-in-d
    four-seasons-spring air-bwv-1068 eine-kleine-nachtmusik blue-danube
    clair-de-lune swan-lake nocturne-op-9-no-2 flight-of-the-bumblebee composers`,
  ],
  [
    "create",
    "prompt-generator genre-blend describe-sound track-analysis prompt-glossary",
  ],
  ["dissection", pieces.map(p=>p.slug).join(" ")],
  ["challenges",challenges.map(c=>c.slug).join(" ")],
];

const reservedSlugs = new Set(["compare", "collections"]);
for (const { slug } of sounds) {
  if (reservedSlugs.has(slug)) throw new Error("声音路径冲突 " + slug);
  reservedSlugs.add(slug);
}

const paths = new Map([
  ["", "/"],
  ["library", "/library"],
  ["elements","/elements"],
  ["boards","/boards"],
  ...elements.map(({id,slug})=>[id,"/elements/"+slug]),
  ["sounds", "/sounds"],
  ["sound-compare", "/sounds/compare"],
  ["collections", "/sounds/collections"],
  ...collections.map(({id,slug}) => [id, "/sounds/collections/" + slug]),
  ...sounds.map(({id, slug}) => [id, "/sounds/" + slug]),
]);
sections.forEach(([section, entries], g) => {
  paths.set("g" + g, "/" + section);
  entries.split(/\s+/).forEach((slug, i) => {
    paths.set(g + "-" + i, "/" + section + "/" + slug);
  });
});
const ids = new Map([...paths].map(([id, path]) => [path, id]));

export function pathFor(id) {
  const path = paths.get(id);
  if (!path) throw new Error("缺少页面路径 " + id);
  return path;
}
export const groupPath = (g) => pathFor(g === -1 ? "" : "g" + g);
export const idForPath = (path) => ids.get(path);

// 旧书签和带尾斜杠的地址只替换当前历史项，保留查询参数和普通页内锚点。
export function canonicalURL({ pathname, search, hash }) {
  const legacy = hash && paths.get(hash.slice(1));
  if (legacy) return legacy + search;
  const path = pathname.replace(/\/+$/, "") || "/";
  if (ids.has(path) && path !== pathname) return path + search + hash;
}

// 方向键与跨工具传递也走站内导航，保留当前文档中的播放状态和待接收数据。
export function navigate(id, query = "") {
  document.dispatchEvent(
    new CustomEvent("music-navigate", { detail: pathFor(id) + query }),
  );
}
