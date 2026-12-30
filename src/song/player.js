import { isLocal } from "../capture/store.js";
import { context, routed, stopSource } from "../studio/audio.js";
import { wav, midi } from "../studio/music.js";
import { listening, paintRange, saveFile, time } from "../studio/ui.js";
import { saveCredits } from "../studio/credits.js";
import { layout, midiParts } from "./model.js";
import { renderSong } from "./audio.js";

export function songPlayer(s, selection, warnings) {
  const seek = s.el("seek"),
    loop = s.el("loop"),
    listen = s.el("listen");
  let song,
    plan,
    position = 0,
    cache,
    playing = false,
    pending = false;
  function paint() {
    const beat = Math.min(position, plan.beats - 0.00001);
    const block = plan.blocks.find((b) => b.end > beat);
    seek.value = (100 * position) / plan.beats;
    paintRange(seek);
    s.el("where").textContent =
      `${time((position * 60) / song.bpm)} · ${block.s.name} · 第 ${Math.floor(beat / 4) + 1} 小节 · ${Math.floor(beat % 4) + 1} 拍`;
    for (const button of s.all("[data-block]")) {
      const here = +button.dataset.block === block.index;
      button.classList.toggle("songNow", here);
      if (here)
        button.style.setProperty(
          "--progress",
          (100 * (beat - block.start)) / (block.end - block.start) + "%",
        );
    }
  }
  function start(run, audio) {
    const { ctx, bus } = routed(run);
    const source = ctx.createBufferSource();
    const block = plan.blocks[selection()];
    const seconds = 60 / song.bpm;
    source.buffer = audio;
    source.loop = loop.checked;
    source.loopStart = block.start * seconds;
    source.loopEnd = Math.min(audio.duration, block.end * seconds);
    if (source.loop && (position < block.start || position >= block.end))
      position = block.start;
    if (position >= plan.beats) position = 0;
    paint();
    const from = position,
      when = ctx.currentTime;
    source.connect(bus);
    source.start(when, from * seconds);
    listening(s, run, "listen", "暂停");
    playing = true;
    run.dispose(() => {
      playing = false;
      stopSource(source, ctx);
    });
    run.frame(() => {
      position = from + (ctx.currentTime - when) / seconds;
      if (source.loop)
        position =
          block.start + ((position - block.start) % (block.end - block.start));
      else if (position >= plan.beats) {
        position = 0;
        run.finish();
      }
      paint();
    });
  }
  async function prepare(action) {
    context();
    const run = s.begin();
    s.tell("");
    const original = listen.innerHTML;
    const status = s.el("rendering");
    const clear = () => {
      pending = false;
      status.textContent = "";
      listen.innerHTML = original;
      for (const key of ["wav", "attribution"]) s.el(key).disabled = false;
    };
    pending = true;
    run.dispose(clear);
    listen.textContent = "取消准备";
    for (const key of ["wav", "attribution"]) s.el(key).disabled = true;
    try {
      const result =
        cache ??
        (await renderSong(song, run, (i, n) => {
          status.textContent = `正在合成第 ${i} / ${n} 段`;
        }));
      if (!run.valid) return;
      clear();
      warnings(result.missing);
      // 个人录音随时可能在别处删除，下一次播放或导出重新读取原件。
      if (
        !result.missing.length &&
        !song.sections.some((b) => b.project.clips?.some(isLocal))
      )
        cache = result;
      if (action === "listen" && result.audio) {
        start(run, result.audio);
        return;
      }
      if (result.missing.length)
        throw new Error("请先替换或关闭缺失的声音轨，再重试。");
      if (action === "wav")
        saveFile(
          song.title + ".wav",
          wav(result.audio, result.credits),
          "audio/wav",
        );
      else saveCredits(song.title, result.credits);
      run.finish();
    } catch (err) {
      if (run.valid) {
        run.finish();
        throw err;
      }
    }
  }
  function jump(beat) {
    const resume = playing;
    s.pause();
    position = beat;
    paint();
    if (resume) return prepare("listen");
  }
  s.click("listen", () => (playing || pending ? s.pause() : prepare("listen")));
  s.click("wav", () => prepare("wav"));
  s.click("attribution", () => prepare("credits"));
  s.click("midi", () => {
    const { parts, beats } = midiParts(song);
    if (!parts.some((p) => p.events.length))
      throw new Error("没有可导出的音符。声音轨请导出 WAV。");
    saveFile(song.title + ".mid", midi(parts, song.bpm, beats), "audio/midi");
  });
  s.on("seek", "input", () => jump((+seek.value * plan.beats) / 100));
  s.on("loop", "change", () =>
    jump(loop.checked ? plan.blocks[selection()].start : position),
  );
  s.click("rewind", () => {
    loop.checked = false;
    return jump(0);
  });
  return {
    jump,
    reset(next, beat) {
      s.pause();
      cache = null;
      song = next;
      plan = layout(song);
      position = beat;
      paint();
    },
  };
}
