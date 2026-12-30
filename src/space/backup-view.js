import { goals } from "./paths.js";
import { btn, esc, icon, saveFile, toolbar } from "../studio/ui.js";
import { descriptor } from "./schema.js";
import { exportSpace, preview, merge, restore } from "./restore.js";

export const size = (n) =>
  n >= 1048576 ? (n / 1048576).toFixed(1) + " MB" : Math.ceil(n / 1024) + " KB";
export function backupPanel() {
  return `<section data-id="backupPanel" class="pane" hidden>
 <h3>备份与迁移</h3>
 <p>下载一个 .musiclab 文件，换浏览器或换电脑后在这里导入。包含学习与练习记录、笔记、灵感板、草稿、作品版本和速记原件。图鉴素材只保留引用和版本，恢复后按当前图鉴核对使用范围。</p>
 <p>文件含私人录音和文字，未加密，请妥善保管。分析工具打开的外部音频仅备份笔记。</p>
 ${toolbar(btn("exportSpace", icon("download") + "下载完整备份", "primary"), '<label class="fileButton">选择备份预览<input type="file" data-id="importSpace" accept=".musiclab"></label>')}
 <div role="status" data-id="fileStatus"></div>
 <div data-id="restorePreview" hidden></div>
 </section>`;
}
function summary(key, value) {
  if (value === undefined) return "无";
  if (key === "musicGoal") return goals[value][0];
  if (key === "musicSongDraft")
    return value.title + " · " + value.sections.length + " 段";
  if (key === "studioDraft" || key.startsWith("practiceProject-"))
    return (
      value.bpm +
      " BPM · " +
      value.notes.flat().filter((n) => n !== null).length +
      " 音"
    );
  if (value?.wrong || key === "sight-reading")
    return (
      (value.correct ?? value.hits) +
      " / " +
      (value.total ?? value.attempts) +
      " 题"
    );
  if (Array.isArray(value)) return value.length + " 条";
  return (typeof value === "string" ? value : JSON.stringify(value)).slice(
    0,
    96,
  );
}
export function bindBackup(s, after) {
  const panel = s.el("backupPanel"),
    box = s.el("restorePreview"),
    status = s.el("fileStatus");
  let plan;
  s.click("backupToggle", (_, button) => {
    panel.hidden = !panel.hidden;
    button.setAttribute("aria-expanded", !panel.hidden);
  });
  function lock(on) {
    for (const key of [
      "exportSpace",
      "importSpace",
      "restoreSpace",
      "cancelRestore",
    ])
      if (s.el(key)) s.el(key).disabled = on;
  }
  const report = (err) => {
    status.textContent =
      err.name === "QuotaExceededError"
        ? "空间不足，无法恢复。"
        : err.message || "无法访问本机存储。";
  };
  s.click("exportSpace", async () => {
    lock(true);
    status.textContent = "正在核对记录与原件…";
    try {
      const blob = await exportSpace();
      if (s.signal.aborted) return;
      saveFile(
        "music-lab-" + new Date().toISOString().slice(0, 10) + ".musiclab",
        blob,
      );
      status.textContent =
        "已生成 " + size(blob.size) + " 备份，请确认下载完成。";
    } catch (error) {
      report(error);
    } finally {
      lock(false);
    }
  });
  function cancel() {
    plan = null;
    box.hidden = true;
    box.replaceChildren();
    status.textContent = "";
  }
  function prefer() {
    return new Set(
      s.all("[data-prefer]:checked").map((el) => el.dataset.prefer),
    );
  }
  function update() {
    const { changes } = merge(plan.local, plan.incoming, prefer());
    s.el("changes").textContent =
      `将更新 ${changes.length} 项记录，新增 ${plan.additions.length} 份原件。`;
  }
  s.on("importSpace", "change", async (_, input) => {
    const file = input.files[0];
    input.value = "";
    if (!file) return;
    cancel();
    lock(true);
    status.textContent = "正在校验备份，尚未写入…";
    try {
      plan = await preview(file);
      if (s.signal.aborted) return;
      const { conflicts, limits } = merge(plan.local, plan.incoming);
      const { incoming, missing, copies } = plan;
      status.textContent =
        "备份 v1 · " +
        new Date(plan.created).toLocaleString("zh-CN") +
        " · " +
        size(file.size);
      box.hidden = false;
      box.innerHTML = `<p>备份内有 ${incoming.musicProgress?.length ?? 0} 项学完记录、${incoming.musicBoards?.boards.length ?? 0} 块灵感板、${plan.originals} 份原件、${incoming.studioProjects?.length ?? 0} 个副本、${incoming.musicSongVersions?.length ?? 0} 个整曲版本。${incoming.musicSongDraft ? "当前作品《" + esc(incoming.musicSongDraft.title) + "》。" : ""}</p>
       <details><summary>查看备份内容 · ${Object.keys(incoming).length} 项记录</summary><p>${
         Object.keys(incoming)
           .map((k) => esc(descriptor(k).label))
           .join("、") || "无"
       } </p></details>
       <p>学习进度与收藏取并集，副本和灵感板按完整内容去重。相同录音编号的不同内容另存副本，并更新导入工程的引用。本次另存 ${copies} 份。</p>
       ${missing.length ? `<p class="warning">缺少 ${missing.length} 个素材或版本 · ${missing.map(esc).join("、")}。恢复后请到对应工程替换或关闭问题轨。</p>` : ""}
       <h3>冲突处理 · ${conflicts.length} 项</h3>
       ${conflicts.length ? "<p>默认保留本机。勾选后改用备份中的对应记录，练习次数不会相加。建议先下载本机备份。</p>" : ""}
       ${limits.map((text) => `<p class="warning">${text}</p>`).join("")}
       ${conflicts.map(({ key, label }) => `<label class="spaceConflict"><input type="checkbox" data-prefer="${esc(key)}"><span><strong>${esc(label)} · 使用备份</strong><small>本机　${esc(summary(key, plan.local[key]))}</small><small>备份　${esc(summary(key, incoming[key]))}</small></span></label>`).join("")}
       <p data-id="changes" aria-live="polite"></p>${toolbar(btn("restoreSpace", "确认恢复", "primary"), btn("cancelRestore", "取消"))}`;
      update();
    } catch (error) {
      report(error);
    } finally {
      lock(false);
    }
  });
  s.on(box, "change", update);
  s.on(box, "click", async (e) => {
    if (e.target.dataset.id === "cancelRestore") return cancel();
    if (e.target.dataset.id !== "restoreSpace" || !plan) return;
    lock(true);
    status.textContent = "正在恢复…";
    try {
      const data = await restore(plan, prefer(), s.signal);
      after(data);
    } catch (error) {
      report(error);
    } finally {
      lock(false);
    }
  });
}
