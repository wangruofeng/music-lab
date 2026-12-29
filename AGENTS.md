# Music Lab 项目指引

## 录制功能演示与宣传片

从本仓库根目录按 [README](README.md#本地运行) 启动网站。声音图鉴默认在 <http://127.0.0.1:5186/sounds>，端口以启动日志为准。使用独立浏览器会话录制，保留试听原声，旁白在试听和声音示范期间暂停。

| Skill | 用途 | 查找位置 |
| --- | --- | --- |
| `playwright` | 录制前检查页面和真实操作 | `~/.codex/skills/playwright/SKILL.md` 或 `~/.agents/skills/playwright/SKILL.md` |
| [rf-video-editor](https://github.com/wangruofeng/rf-skill/blob/main/skills/rf-video-editor/SKILL.md) | 分镜、剪辑、导出和审片 | `~/.agents/skills/rf-video-editor/SKILL.md` |
| [rf-tts](https://github.com/wangruofeng/rf-skill/blob/main/skills/rf-tts/SKILL.md) | 旁白、字幕和语音校对 | `~/.agents/skills/rf-tts/SKILL.md` |
| [rf-video-archive](https://github.com/wangruofeng/rf-skill/blob/main/skills/rf-video-archive/SKILL.md) | 归档成片和工程 | `~/.agents/skills/rf-video-archive/SKILL.md` |

换机时，先获取 [Video Lab](https://github.com/wangruofeng/video-lab) 和 [rf-skill](https://github.com/wangruofeng/rf-skill)。在 Video Lab 根目录按其 [AGENTS.md](https://github.com/wangruofeng/video-lab/blob/main/AGENTS.md) 安装并验证技能。两个项目平级时，也可直接打开本地 `../video-lab/AGENTS.md`。

从 Music Lab 调用剪辑工具时，`VIDEO_LAB_ROOT` 指向 Video Lab 的绝对路径，`node "$HOME/.agents/skills/rf-video-editor/scripts/studio.mjs" root` 应输出该路径。浏览器录制可直接使用 `npm ci` 安装的 Playwright 依赖。

成片、源工程和字幕归入 Music Lab 的 `promo/`。在本仓库根目录调用 `rf-video-archive` 时传 `--root "$PWD"`。此目录已由 Git 忽略，换机返修需另外迁移工程包。
