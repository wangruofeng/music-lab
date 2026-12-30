import { appendFile, access } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const root = fileURLToPath(new URL("../../../", import.meta.url));
const origin = "https://music-lab.invalid";

// 从当前工作树加载原生 ES 模块，不启动端口，不依赖 dist，也不访问公网。
export async function renderAudio(plan, text, out) {
  const { chromium } = await import("playwright");
  const options = process.env.MUSIC_BROWSER
    ? { executablePath: process.env.MUSIC_BROWSER }
    : { channel: "chrome" };
  const browser = await chromium.launch(options);
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    const names = new Set([
      "mix.wav",
      ...plan.cues.map((c) => c.stem + ".wav"),
    ]);
    await page.exposeFunction("writeAudio", async (name, b64) => {
      if (!names.has(name)) throw new Error("未预期的文件名");
      await appendFile(join(out, name), Buffer.from(b64, "base64"));
    });
    await page.route("**/*", async (route) => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      const path = url.pathname;
      if (path === "/")
        return route.fulfill({
          contentType: "text/html",
          body: "<!doctype html><title>Music Lab</title>",
        });
      const module =
        /^\/(src|skills\/rf-music-lab\/scripts)\/[\w/-]+\.(m?js|json)$/.test(
          path,
        );
      const sample = /^\/(notes|instruments|sounds)\/[\w-]+\.mp3$/.test(path);
      if (!module && !sample) return route.abort();
      const local = join(root, sample ? "public" : "", path);
      try {
        await access(local);
      } catch {
        return route.fulfill({ status: 404, body: "" });
      }
      await route.fulfill({
        path: local,
        contentType: sample
          ? "audio/mpeg"
          : path.endsWith(".json")
            ? "application/json"
            : "text/javascript",
      });
    });
    await page.goto(origin);
    return await page.evaluate(
      async (payload) => {
        const { render } =
          await import("/skills/rf-music-lab/scripts/offline.mjs");
        return render(payload);
      },
      { plan, text },
    );
  } finally {
    await browser.close();
  }
}
