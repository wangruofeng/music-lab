# 原创整曲与联动

先明确作品的速度、配器、起承转合和最后落音。根据创作意图自行写成 JSON，直接指定原创音符，或用 seed 生成和弦音起稿。只使用允许编排和导出的目录声音。每个命令的输出目录都要尚未存在。生成母带的三个命令需要本机 Chrome、Playwright 和 FFmpeg。只检查工程或提取动作时，使用 Node.js 即可。

## 从简报到工程

将以下内容保存为 `brief.json`，再运行下方命令。已有作品编排工程时，可跳过 `compose`，把其余命令中的 `takes/song.json` 换成工程路径。

```json
{"title":"树影","bpm":96,"seed":7}
```

```sh
node "$CLI" compose brief.json --out takes --preset warm
node "$CLI" quality takes/song.json --out analysis
node "$CLI" breakdown takes/song.json --out stages
node "$CLI" stems takes/song.json --out parts
node "$CLI" choreography takes/song.json --out cues
```

## 段落参数

`sections` 是段落列表。每段用 `name` 命名，按需设置下列字段。

| 字段 | 约定 |
| --- | --- |
| `bars`、`repeat`、`fadeOut` | 每段 1 至 4 小节，重复次数另计，淡出长度按拍计算。全曲使用同一 BPM，96 BPM 下 24 个四拍小节为 60 秒。 |
| `voice`、`style`、`enabled` | 选择音色和风格。四个开关依次控制旋律、和声、贝斯、鼓。 |
| `chords`、`notes` | 四个和弦对应四小节。旋律用四个对象表示，键为小节内 0 至 15 的十六分位置，值为工作台支持的 MIDI 音高。 |
| `pattern` | 底鼓、军鼓、踩镲各用一个十六进制位置串。例如 `"4c"` 表示第 4 和第 12 号格。 |
| `samples` | 采样列表。每项例如 `{"id":"cup-and-spoon","at":4,"volume":86,"from":37,"to":98}`。`at` 按十六分计，`from` 和 `to` 为百分比。 |

## 导入和交接

- 在作品编排中导入 `song.json`。用 `quality` 检查 `timeline.json` 中的跳进、强拍和弦外音、重复和结尾提示，再试听判断。
- 按 `replay.json` 的顺序在工作台导入 `step-*.json`。无声阶段的 `audio` 为 `null`。有声音的阶段附带 `stage-*` 的 MIDI、WAV 和编排。
- `stem-*` 是独立声部。每轨分别经过峰值保护，相加后可能与混音有差异。MIDI 不含环境音频，交付时同时保留 JSON、WAV 和 `credits.txt`。
- `master.wav` 是 48 kHz 母带。默认预设 `clean` 做高通处理，`warm` 加入暖色短反射，`wide` 扩展立体声。后两种预设使用短延迟模拟空间。

将 timeline.json 作为创作台影片的 musicTimeline。用 musicOn 绑定 beat-0、section-1 或具体 note、sample 事件。改编后重新生成母带和时间表。整曲只有一个速度，事件为工程起点，采样前导静音和演奏起音仍需复核。

## 原生拍摄与动作时间表

读取 `cues/actions.json`。时间表采用 25 fps，`time` 为相对整曲起点的秒数，`frame` 为按此帧率取整的帧号。其他帧率的工程按 `time` 和目标帧率换算。由段落、小节、速度、重复、轨道窗口和静音状态得到 note、drum、sample、section 事件。段落带有目标选择器，鼓点和旋律还包含按下状态的校验条件。采样事件用 `source` 标识声音。相同帧率下，镜头内的帧号为 `frame - shotStartFrame`。向创作台交接时，只把有对应控件的事件转成 `take.moves`。开始时导入去掉拟演示音符的草稿，再检查 aria-pressed。若同一帧有多个鼓点，选取主动作或拆分展示，不能假装一次点击触发所有轨。时间表是乐谱时间，实际起音仍需单独校对。

在回环地址（`localhost`、`127.0.0.1` 或 `[::1]`）使用取景参数。工作台示例为 `/studio/sequencer?capture=melody`，可选 `melody`、`drums`、`bars`、`layers`。作品编排示例为 `/studio/arranger?capture=timeline`，可选 `timeline`、`export`。拍摄视图仍操作真实组件，旋律与小节模式只保留顶部八行音高，其他音域须使用常规界面。成片说明应明确有专用布局。保留曲谱、授权和演示输入，核对网页 MIDI 与工程导出。
