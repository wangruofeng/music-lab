# Music Lab 项目指引

## 在音频和视频项目里使用 Music Lab

[rf-music-lab](./skills/rf-music-lab/SKILL.md) 随本仓库维护。需要找创作参考、选择可用声音、为镜头制作动作音、节奏、和声或分轨时可以直接调用。示例请求为「用 $rf-music-lab 给 8 秒录屏做开面板与保存成功的两个声音，分别落在 0.6 秒和 5.2 秒，保留分轨和署名」。

技能源文件在本仓库的 `skills/rf-music-lab/`，`~/.agents/skills/rf-music-lab` 通过软链接指向此目录。换机时保留完整仓库并按[使用与维护指南](./docs/音乐素材技能使用与维护.md)安装。使用 Node.js 22.12+，渲染另需项目 Playwright 和本机 Chrome，整曲母带还需 FFmpeg。用 `node "$HOME/.agents/skills/rf-music-lab/scripts/music.mjs" info` 核对工作树和素材范围。

改动声音档案或发布音频后，在仓库根目录运行 `npm run index:sounds` 和 `npm run check:assets`。调整技能、素材或创作流程时运行 `npm test`，涉及渲染另跑 `node scripts/check-music-skill.mjs`。在调用方的工作目录输出，仓库内的临时素材包放入已忽略的 `audio-work/`。

## 站点验收

修改启动、导航或实验注册后按[启动与缓存](./docs/验收.md#启动与缓存)验收。浏览器测试默认读取 `dist/`。测试期间保持同一份构建，并行任务使用独立输出目录，避免重建时移除尚未请求的模块。开发服务器、Workers 本地预览和正式站分别记录验证结果。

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
