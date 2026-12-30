import { tmpdir } from "node:os";
import { verifyIndex } from "./index-check.mjs";
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import {
  readFile,
  readdir,
  writeFile,
  mkdir,
  mkdtemp,
  rename,
  rm,
  lstat,
} from "node:fs/promises";
import { join, dirname, resolve } from "node:path";
import { createHash } from "node:crypto";
import { get, find, describe, inventory, types } from "./catalog.mjs";
import { compile, musicFile, creditsFor } from "./plan.mjs";
import { requireSound } from "../../../src/sounds/catalog.js";
import { sourceText } from "../../../src/studio/credits.js";
import { synthesize } from "../../../src/sounds/synthesis.js";
import { wav } from "../../../src/studio/music.js";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const json = (x) => JSON.stringify(x, null, 2) + "\n";
const help = `Music Lab · 音乐灵感与素材
  compose brief.json --out 新目录 [--preset warm|wide|clean]
  breakdown song.json --out 新目录 [--preset warm|wide|clean]
  stems song.json --out 新目录 [--preset warm|wide|clean]
  verify-master 编曲目录
  quality song.json --out 新目录
  choreography song.json --out 新目录
  info
  find [关键词...] [--type ${types.join("|")}] [--usable] [--source by|cc0|program] [--min 秒] [--max 秒] [--limit 8]
  show ID
  export sound:ID [...] --out 新目录
  render 计划.json --out 新目录
  check 计划.json
  score 计划.json --out 新目录
除 help 外均输出 JSON。时间线见 references/production.md，整曲见 references/song.md。路径相对调用者的当前目录。`;

async function output(path, produce) {
  if (!path) throw new Error("请用 --out 指定一个新目录");
  const out = resolve(path),
    parent = dirname(out);
  async function ensureNew() {
    if (
      await lstat(out).catch((e) => {
        if (e.code !== "ENOENT") throw e;
      })
    )
      throw new Error("目标已存在，未覆盖：" + out);
  }
  await ensureNew();
  await mkdir(parent, { recursive: true });
  const work = await mkdtemp(join(parent, ".music-lab-"));
  try {
    const result = await produce(work);
    if (result.preset && Array.isArray(result.audio)) {
      // Only files created inside this invocation's fresh staging directory.
      const files = {};
      for (const name of (await readdir(work)).sort()) {
        const file = join(work, name);
        if (!(await lstat(file)).isFile()) continue;
        files[name] = createHash("sha256")
          .update(await readFile(file))
          .digest("hex");
      }
      result.artifacts = { type: "music-lab/1", files };
    }
    await writeFile(join(work, "manifest.json"), json(result));
    await ensureNew();
    await rename(work, out);
    return { directory: out, manifest: join(out, "manifest.json"), ...result };
  } catch (error) {
    await rm(work, { recursive: true, force: true });
    throw error;
  }
}

async function extract(ids, out) {
  const rows = ids.map((id) => requireSound(get(id), "download"));
  return output(out, async (dir) => {
    const files = [],
      credits = [];
    for (const s of rows) {
      const design = s.source === "program";
      const name = s.slug + (design ? ".wav" : ".mp3");
      const text = await sourceText(s.name, [
        {
          ref: s,
          label: s.name,
          operation: design ? "合成原件" : "图鉴处理版",
        },
      ]);
      const bytes = design
        ? new Uint8Array(wav(synthesize(s.slug), text))
        : await readFile(join(root, "public", s.src));
      if (
        !design &&
        createHash("sha256").update(bytes).digest("hex").slice(0, 16) !==
          s.version
      )
        throw new Error("发布文件版本不符：" + s.id);
      await writeFile(join(dir, name), bytes, { flag: "wx" });
      credits.push(text);
      files.push({ file: name, ...describe(s) });
    }
    await writeFile(join(dir, "credits.txt"), credits.join("\n\n"));
    return { files, credits: "credits.txt" };
  });
}

async function produce(input, out, mode) {
  const plan = compile(input);
  const text = await Promise.all(plan.cues.map(creditsFor));
  const tracks = plan.cues.map(({ project, ...cue }, i) => ({
    ...cue,
    assets: cue.ids.map((id) => describe(get(id))),
    ...(project
      ? {
          bpm: project.bpm,
          project: cue.stem + ".project.json",
          midi: cue.stem + ".mid",
        }
      : {}),
  }));
  const summary = {
    title: plan.title,
    duration: plan.duration,
    rate: plan.rate,
    tracks,
  };
  if (mode === "check") return summary;
  if (mode === "score" && plan.cues.some((c) => !c.project))
    throw new Error("score 只接收音乐元素。混合音效请用 render");
  return output(out, async (dir) => {
    for (const c of plan.cues) {
      if (!c.project) continue;
      await writeFile(join(dir, c.stem + ".project.json"), json(c.project));
      await writeFile(join(dir, c.stem + ".mid"), musicFile(c.project));
    }
    await writeFile(join(dir, "credits.txt"), text.join("\n\n"));
    const pinned = structuredClone(input);
    for (const [i, c] of plan.cues.entries())
      if (c.version) pinned.tracks[i].version = c.version;
    await writeFile(join(dir, "plan.json"), json(pinned));
    if (mode === "score") return { ...summary, credits: "credits.txt" };
    const { renderAudio } = await import("./browser.mjs");
    const audio = await renderAudio(plan, text, dir);
    const effects = audio.stems.map((stem, i) => ({
      file: stem.file,
      at: plan.cues[i].at,
      db: 0,
      fadeIn: 0,
      fadeOut: 0,
    }));
    await writeFile(join(dir, "effects.json"), json({ effects }));
    return {
      ...summary,
      ...audio,
      credits: "credits.txt",
      timeline: "effects.json",
    };
  });
}
async function main() {
  const [command, ...args] = process.argv.slice(2);
  if (!command || command === "--help" || command === "help") {
    console.log(help);
    return;
  }
  if (command === "verify-master") {
    if (args.length !== 1) throw Error("需要编曲目录");
    const dir = resolve(args[0]);
    const { preset, duration } = JSON.parse(
      await readFile(join(dir, "manifest.json"), "utf8"),
    );
    if (
      !["warm", "wide", "clean"].includes(preset) ||
      !Number.isFinite(duration) ||
      duration <= 0 ||
      duration > 3600
    )
      throw Error("无效母带参数");
    const { master } = await import("./song-tools.mjs");
    const temp = await mkdtemp(join(tmpdir(), "music-remaster-"));
    const sha = (data) => createHash("sha256").update(data).digest("hex");
    try {
      const song = await readFile(join(dir, "song.wav"));
      await writeFile(join(temp, "song.wav"), song);
      master(temp, preset, duration);
      const output = sha(await readFile(join(temp, "master.wav")));
      return {
        input: sha(song),
        output,
        ok: output === sha(await readFile(join(dir, "master.wav"))),
      };
    } finally {
      await rm(temp, { recursive: true, force: true });
    }
  }
  verifyIndex();
  if (
    ["choreography", "compose", "breakdown", "stems", "quality"].includes(
      command,
    )
  ) {
    const { values, positionals } = parseArgs({
      args,
      allowPositionals: true,
      options: { out: { type: "string" }, preset: { type: "string" } },
    });
    const { bundle } = await import("./song-tools.mjs");
    const data = JSON.parse(await readFile(positionals[0], "utf8"));
    if (command === "choreography") {
      const { exportActions } = await import("./choreography.mjs");
      return output(values.out, (dir) => exportActions(data, dir));
    }
    return output(values.out, (dir) =>
      bundle(command, data, dir, values.preset),
    );
  }
  const options = {};
  const flags =
    command === "find"
      ? ["type", "usable", "limit", "source", "min", "max"]
      : ["export", "render", "score"].includes(command)
        ? ["out"]
        : [];
  for (const name of flags)
    options[name] = { type: name === "usable" ? "boolean" : "string" };
  const { positionals: values, values: opts } = parseArgs({
    args,
    options,
    allowPositionals: true,
  });
  if (command === "info" && !values.length) return { root, ...inventory() };
  if (command === "find") {
    if (opts.type && !types.includes(opts.type))
      throw new Error("检索类型无效");
    if (opts.source && !Object.hasOwn(inventory().sources, opts.source))
      throw new Error("来源无效");
    for (const k of ["limit", "min", "max"])
      if (k in opts) {
        opts[k] = Number(opts[k]);
        if (!Number.isFinite(opts[k]) || opts[k] < 0)
          throw new Error("筛选参数无效：" + k);
      }
    if (
      "limit" in opts &&
      (!Number.isInteger(opts.limit) || opts.limit < 1 || opts.limit > 100)
    )
      throw new Error("limit 仅支持 1 到 100");
    return find(values.join(" "), opts);
  }
  if (command === "show" && values.length === 1)
    return describe(get(values[0]), true);
  if (command === "export" && values.length)
    return extract([...new Set(values)], opts.out);
  if (["check", "score", "render"].includes(command) && values.length === 1)
    return produce(
      JSON.parse(await readFile(values[0], "utf8")),
      opts.out,
      command,
    );
  throw new Error(help);
}
try {
  const result = await main();
  if (result) process.stdout.write(json(result));
} catch (e) {
  console.error(json({ error: e.message }));
  process.exitCode = 1;
}
