import { writeFile } from "node:fs/promises";
import { join } from "node:path";
import { execFileSync } from "node:child_process";
import { defaults, rows } from "../../../src/studio/project.js";
import { midi } from "../../../src/studio/music.js";
import { harmony } from "../../../src/studio/score.js";
import {
  checkSong,
  newSong,
  section,
  layout,
  tracks,
  midiParts,
} from "../../../src/song/model.js";
import { makeClip, issueFor } from "../../../src/sounds/clips.js";
import { soundById } from "../../../src/sounds/catalog.js";
import { renderAudio } from "./browser.mjs";
const grid = (f) => Array.from({ length: 16 }, (_, k) => f(k));
export function compose(b) {
  const song = newSong();
  song.title = b.title;
  song.bpm = b.bpm ?? 96;
  let seed =
    b.seed ?? Array.from(b.title).reduce((n, c) => n + c.codePointAt(0), 0);
  const pick = (a) =>
    a[(seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) % a.length];
  song.sections = (
    b.sections ?? [
      { name: "引子", enabled: [true, true, false, false] },
      { name: "展开" },
      { name: "尾声", enabled: [true, true, true, false] },
    ]
  ).map((s, i) => {
    const chords = s.chords ?? b.chords ?? ["Dm7", "G", "Em", "C"];
    const notes = chords.map((c, j) => {
      const tones = rows.filter(
        (n) => n >= 57 && harmony[c].some((x) => x % 12 === n % 12),
      );
      const line =
        s.notes?.[j] ??
        Object.fromEntries(
          (i === 0 ? [0, 6, 10] : [0, 3, 6, 8, 14]).map((k) => [
            k,
            pick(tones),
          ]),
        );
      return grid((k) => line[k] ?? null);
    });
    const drums = chords.map((_, j) =>
      (s.pattern ?? ["06a", "4c", j % 2 ? "02468acef" : "0268ae"]).map(
        (pattern) => grid((k) => pattern.includes(k.toString(16))),
      ),
    );
    const clips = (s.samples ?? []).map(({ id, ...o }) =>
      makeClip(soundById.get("sound:" + id), o),
    );
    return {
      ...section(
        {
          ...defaults(),
          version: 2,
          bpm: song.bpm,
          voice: s.voice ?? 0,
          style: s.style ?? 0,
          enabled: s.enabled ?? [true, true, true, true],
          chords,
          notes,
          drums,
          clips,
        },
        s.name,
        s.bars ?? 4,
      ),
      repeat: s.repeat ?? 1,
      fadeOut: s.fadeOut ?? 0,
    };
  });
  return song;
}
export function inspectSong(song) {
  if (!checkSong(song)) throw Error("无效的 Music Lab 编排");
  const { blocks, beats } = layout(song),
    bpm = song.bpm,
    events = [],
    warnings = [],
    phrases = new Set();
  const add = (id, beat, extra = {}) =>
    events.push({ id, beat, time: (beat * 60) / bpm, ...extra });
  for (let i = 0; i < beats; i++) add("beat-" + i, i);
  let last;
  for (const block of blocks) {
    const { s, start, index, unit } = block,
      p = s.project;
    for (const c of p.clips ?? [])
      if (!soundById.has(c.id) || issueFor(c))
        throw Error("需要可导出的目录素材 " + c.id);
    add("section-" + index, start, { name: s.name });
    if (!tracks(block).length) warnings.push(s.name + " 空段落");
    for (let r = 0; r < s.repeat; r++) {
      let t = start + r * unit;
      for (const { part, i } of tracks(block)) {
        if (part.clip)
          add("sample-" + index + "-" + r + "-" + i, t + part.clip.at / 4, {
            source: part.clip.id,
          });
        else if (i === 0)
          for (const e of part.events) {
            add("note-" + index + "-" + r + "-" + e.at, t + e.at, {
              pitch: e.n,
              len: e.len,
            });
            if (last != null && Math.abs(e.n - last) > 12)
              warnings.push(s.name + " 超八度跳进");
            const chord = harmony[p.chords[Math.floor(e.at / 4)]];
            if (e.at % 2 === 0 && !chord.some((n) => n % 12 === e.n % 12))
              warnings.push(s.name + " 强拍和弦外音 " + e.n);
            last = e.n;
          }
      }
      if (p.enabled?.[0] !== false) {
        const key = JSON.stringify(p.notes.slice(0, s.bars));
        if (phrases.has(key)) warnings.push(s.name + " 重复乐句");
        phrases.add(key);
      }
    }
  }
  const tail = song.sections.at(-1);
  if (
    !tail.fadeOut &&
    last != null &&
    last % 12 !== harmony[tail.project.chords[tail.bars - 1]][0] % 12
  )
    warnings.push("尾音未落在根音，检查收束");
  return {
    bpm,
    duration: (beats * 60) / bpm,
    tempoMap: [{ at: 0, bpm }],
    events: events.sort((a, b) => a.time - b.time),
    warnings: [...new Set(warnings)],
  };
}
const presets = {
  clean: "highpass=f=32",
  warm: "highpass=f=38,equalizer=f=240:t=q:w=1:g=1.2,aecho=0.9:0.84:41|73:0.085|0.045",
  wide: "highpass=f=40,extrastereo=m=1.18,aecho=0.9:0.86:29|67:0.09|0.05",
};
export async function bundle(command, data, dir, preset = "clean") {
  const song = command === "compose" ? compose(data) : data,
    timeline = inspectSong(song);
  const save = (name, value) =>
    writeFile(join(dir, name + ".json"), JSON.stringify(value, null, 2));
  await save("timeline", timeline);
  const result = { duration: timeline.duration, warnings: timeline.warnings };
  if (command === "quality") return result;
  const jobs = [];
  async function emit(name, value) {
    if (!layout(value).blocks.some((b) => tracks(b).length)) return;
    await save(name, value);
    const { parts, beats } = midiParts(value);
    const bytes = midi(parts, value.bpm, beats);
    await writeFile(
      join(dir, name + ".mid"),
      new Uint8Array(bytes.arrayBuffer ? await bytes.arrayBuffer() : bytes),
    );
    jobs.push({ name, song: value });
  }
  await emit("song", song);
  if (command !== "breakdown") {
    for (const [k, name] of [
      "lead",
      "harmony",
      "bass",
      "kick",
      "snare",
      "hat",
      "samples",
    ].entries()) {
      const v = structuredClone(song);
      for (const { project: p } of v.sections) {
        p.enabled = [0, 1, 2, 3].map(
          (i) => i === Math.min(k, 3) && k < 6 && p.enabled?.[i] !== false,
        );
        if (k !== 6) deleteSamples(p);
        if (k >= 3)
          p.drums = p.drums.map((bar) =>
            bar.map((row, j) => row.map((x) => x && j === k - 3)),
          );
      }
      await emit("stem-" + name, v);
    }
  }
  if (command !== "stems") {
    const best = layout(song).blocks.sort(
      (a, b) => tracks(b).length - tracks(a).length,
    )[0].s;
    const replay = [];
    for (const [i, name] of [
      "blank",
      "first",
      "melody",
      "drums",
      "bass",
      "harmony",
      "samples",
    ].entries()) {
      const p = structuredClone(best.project);
      p.enabled = [1, 5, 4, 3].map(
        (n, j) => i >= n && p.enabled?.[j] !== false,
      );
      if (i < 6) deleteSamples(p);
      let seen = false;
      if (i < 2)
        p.notes = p.notes.map((bar) =>
          bar.map((n) => {
            if (n == null || seen || !i) return null;
            seen = true;
            return n;
          }),
        );
      if (i < 3)
        p.drums = p.drums.map((bar) => bar.map(() => grid(() => false)));
      await save("step-" + name, p);
      const id = "stage-" + name;
      await emit(id, {
        ...song,
        sections: [{ ...best, project: p, repeat: 1 }],
      });
      replay.push({
        project: "step-" + name + ".json",
        audio: jobs.at(-1)?.name === id ? id + ".wav" : null,
      });
    }
    await save("replay", replay);
  }
  if (!jobs.length || !Object.hasOwn(presets, preset))
    throw Error("空编曲或未知混音预设");
  const audio = await renderAudio(
    { jobs, cues: jobs.map(({ name: stem }) => ({ stem })) },
    [],
    dir,
  );
  await writeFile(join(dir, "credits.txt"), audio[0].credits || "");
  master(dir, preset, timeline.duration);
  return { ...result, preset, audio: audio.map(({ credits, ...a }) => a) };
}
export function master(dir, preset, seconds) {
  execFileSync("ffmpeg", [
    "-v",
    "error",
    "-i",
    join(dir, "song.wav"),
    "-af",
    presets[preset] +
      ",loudnorm=I=-15:TP=-1.8:LRA=10,aresample=48000,apad,atrim=end_sample=" +
      Math.round(seconds * 48000) +
      ",asetpts=N/SR/TB",
    "-ar",
    "48000",
    join(dir, "master.wav"),
  ]);
}
function deleteSamples(p) {
  if (p.version === 2) p.clips = [];
}
