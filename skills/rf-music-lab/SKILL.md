---
name: rf-music-lab
description: 从本机 Music Lab 为音频、播客、短视频、录屏和宣传片寻找声音灵感，挑选可用素材，按镜头时间制作音效、环境底声、节奏与和声片段。也适用于按简报编排原创整曲、从 Music Lab 工程导出分轨、母带、MIDI、演示步骤和录屏动作表。只做画面、文案或转写时无需调用。
---

# Music Lab · 音乐灵感与素材

从当前技能目录定位 `scripts/music.mjs`，以下用 `$CLI` 表示其绝对路径。保留调用方工作目录。常用安装路径为 `CLI="$HOME/.agents/skills/rf-music-lab/scripts/music.mjs"`。在新的制作任务中先运行 `node "$CLI" info` 查看本机目录、允许制作的范围、音色编号与合成器。技能随 Music Lab 仓库维护，工具每次直接加载该工作树。不要复制或手写一份静态素材表。

## 原创整曲与视频联动

跨项目拍摄使用 choreography 生成动作时间表，按 [原生拍摄与动作时间表](references/song.md#原生拍摄与动作时间表) 选择本地取景模式并核验导出。

用户要求在 Music Lab 编曲、拆轨或向剪辑交接时，先读 [原创工程](references/song.md)。用 compose 从结构化创作简报生成可导入整曲、母带、分轨、逐步工程和拍点表。检查授权、音画锚点与实际成片，保留署名。

## 先分清要交付什么

- **找灵感**。从用途、情绪和听觉焦点提取两三个短关键词，分别搜索，必要时用英文名。例如 `node "$CLI" find 雨声 --type sound`、`node "$CLI" find Lo-Fi --type element`、`node "$CLI" find 切分`。空格表示同时命中，零结果时减少限定词。用 `show ID` 看听辨提示、用法、配方或双语描述。给有区别的方向，说明听哪里、怎样配画面、为什么适合，附可试听的条目链接。只问参考时到此即可。
- **取现成素材**。加 `--usable` 筛选。音效可用 `--min 0.2 --max 1.5` 限时，`--source program` 找程序合成原件。运行 `node "$CLI" export sound:soft-notice sound:cloth-swish --out ./audio/picks-01`。交付真实文件及 credits.txt。只想要素材时无需合成整曲。
- **按时长制作**。先读 [时间线与渲染](references/production.md)。有分镜、时间码、旁白停顿或已有工程时按实际时间安排。卡动作的独立声音可用 `"sync":"onset"` 对齐起音。用 `check` 核对，再用 `render` 生成混音、分轨、音符和时间表。只要可编辑四小节配方时可直接用 `score`。可用 [雨夜片头示例](references/rain.json) 了解字段，另写本次计划。
- **需要全新风格或录音**。从本库提取速度、力度、音色、段落、听觉留白和场景描述，按用户指定的制作方式继续。一般原创配乐或全新音效用可用的 Sound 生成工具。只用参考的听感描述，不把试听录音混入成品。工具不可用时说明缺口，区分已经实际渲染的文件与文字方案。

## 交付前

以 `usable`、实时用途校验和导出署名为准。曲风示范、教学曲、乐器试听和受限录音仅用于选型。乐器可通过元素的 voice 或 tone 演奏。图鉴选段、数据集和乐器采样有各自的许可，保留 credits.txt。只接受项目内真实 ID，禁止从静态目录绕过用途限制。

保留用户的工作流。纯音频按指定采样率和交付格式处理。视频先确定事件切点，避免提示音遮挡关键词，给有同期声的地方留空。交给剪辑工程时，混音与分轨二选一，避免叠加两次。检查 manifest.json 的 onsetAt、峰值及帧数，核对实际起音和文件时长，能试听时抽听起止和接缝。把音频、可编辑文件、署名及使用建议放在调用项目中，避免改动原素材或网站发布目录。

## 视频作品定稿

compose、breakdown 和 stems 在 manifest.json 的 artifacts.files 登记本次输出的 SHA-256。把编曲输出放入独立的 studio-work/作品/ 子目录，交付时保留 song.json、song.mid、timeline.json、credits.txt、母带和独立分轨。分轨可无损转为 FLAC 并沿用基名。rf-video-archive 只在归档校验通过后处理已登记的中间件，分轨需要解码一致或同内容归档。不要将本机授权原件放进缓存。

旧版可用 `node "$CLI" verify-master 编曲目录` 在临时目录用原预设重新处理 song.wav，与 master.wav 比较摘要，不覆盖输入。旧编曲产物用原简报和预设另行 compose 后交给创作台 compact --replay 复核。不能以文件名或试听相似替代一致性检查。
