# 时间线与渲染

在调用项目的工作目录中创建计划文件。所有命令返回 JSON，`--out` 指向尚不存在的新目录，自动创建父目录。文件名含空格时给路径加双引号。运行时需要 Node.js 22.12+。只有 `render` 要用 Music Lab 自身的 Playwright 和本机 Chrome，可通过 `MUSIC_BROWSER` 指定 Chromium 可执行文件。它在隔离会话里加载本地文件，无需启动网站。

## 找到素材

```bash
node "$CLI" find --type scene --usable
node "$CLI" find 转场 --type sound --usable --max 2 --limit 4
node "$CLI" find 低音 --type element
node "$CLI" show element:chords-evening-cycle
```

类别可选 sound、scene、element、lesson、term、genre、instrument。按中文或英文检索，返回匹配数和前 8 项，`--limit` 可调至 100。单条声音的 `seconds` 是原长，配方则为默认速度下四小节的时长。名称相近时对照 ID 和用途，先查后写。只有 `sound:` 可用 `export` 批量取文件，录音为图鉴处理版 MP3，合成音效为 44.1 kHz WAV。需要统一 WAV 时走渲染。

## 制作时间线

用 [产品录屏动作音](interface.json) 给面板展开和保存成功两个动作卡点，其余时间留给旁白。用 [雨夜片头](rain.json) 把音乐和环境声分开管理。把需要的示例复制到制作目录，改为本次的 `cues.json`。

- `duration` 为成品总秒数，省略时取最后一轨的结束时间。采样率 `rate` 默认 48000，也可用 44100。最多 24 轨、180 秒，各轨长度之和不超过 540 秒。长视频按场景分包。
- 每轨用 `id` 指向一个可制作的声音、场景或音乐元素，或用 `elements` 数组组合多个不同类别的音乐元素。可填 `role` 解释用途。声音可同时填 `version` 锁定图鉴版本，过期会拒绝渲染。使用当前工作树的配方与场景，跨版本复现要保留成品和对应源码。
- `at` 为入场秒数，`offset` 跳过原声音或场景的开头，`length` 为选段秒数。都从零开始计时。省略长度时自动截到片尾或原声末尾。显式长度不得越过总长。需要延长底声时指定 `loop: true` 和长度或总长，环境声交叉淡化，音乐按四小节原长重复。短促动作音通常不循环。
- 需要动作卡点时，单次声音可用 `"sync":"onset"`。在原定选段内去掉低于 −60 dBFS 的开头，尾部等长补零。默认 `start` 保留自然起音。混音文件的 `onsetMs` 和各轨的 `onsetAt` 分别记录混音内首个过阈值的毫秒数和每轨在时间线上的起音秒数。起音和最响瞬间可能不同，按画面复听。
- `db` 为相对增益，范围 −60 到 +6 dB。`pan` 从 −100 左到 100 右。默认都为 0。`fadeIn` 和 `fadeOut` 单位为秒，默认仅做毫秒级去爆音。软件只防止过峰，不自动匹配平台响度。
- 音乐元素可设整数 `bpm` 45 到 190，默认用首条配方。四小节共 16 拍，秒数为 960 ÷ BPM。`shift` 为 −12 到 12 个半音。`voice` 为旋律音色编号，见 `info`。`tone` 为和声音色，可选 0、2、9、13、26、28。默认只听所选声部，编曲和转场配方使用完整示例。`parts` 可显式选择 0 旋律、1 和声、2 贝斯、3 节奏。若需要鼓和和声独立文件，把它们分成两轨，统一 BPM 与入场点。

## 校验和交接

```bash
node "$CLI" check cues.json
node "$CLI" render cues.json --out ./audio/take-01
```

`check` 检查计划参数和当前用途，不写文件。纯音乐配方可把 `render` 换成 `score`，只导出每轨的四小节 MIDI、Music Lab 工作台工程及说明。MIDI 和工程保留完整片段，裁切、循环、淡化和入场时间属于音频时间线。

- `mix.wav` 为完整混音。编号 WAV 各自从文件开头发声，按 `manifest.json` 中对应的 `at` 入场。每轨增益、声像、淡化、总线防削波衰减已写进声音。
- 若用 Video Lab，可把 `effects.json` 的 effects 合入任务清单。文件相对素材包，放到外层工程时重定位路径。已有配乐与旁白时优先交接动作音，配乐底轨单独管理。也可单用 mix.wav，避免同时再引入同组 effects。
- `credits.txt` 供剪辑、转码和发布保留。单用其中一轨时取其对应署名。保留 `plan.json` 作返修输入，修改后另存新目录。若要更换素材，更新该轨的 ID 与版本。
