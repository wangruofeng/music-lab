import processor from "./recorder.worklet.js?raw";
import { context, microphone } from "../studio/audio.js";
import { wav } from "../studio/music.js";

let installed;
async function install(ctx) {
  if (!ctx.audioWorklet)
    throw new Error(
      "请在 localhost 或 HTTPS 中使用支持 AudioWorklet 的浏览器。也可直接导入录音。",
    );
  if (!installed) {
    const url = URL.createObjectURL(
      new Blob([processor], { type: "text/javascript" }),
    );
    installed = ctx.audioWorklet
      .addModule(url)
      .catch((err) => {
        installed = null;
        throw err;
      })
      .finally(() => URL.revokeObjectURL(url));
  }
  await installed;
}
export const limit = 60;
// 录音和其他播放共用会话。停止、隐藏、搜索或切页都释放输入并封存已收到的 PCM。
export async function capture(run, onFrame, onStop) {
  const ctx = context();
  await install(ctx);
  if (!run.valid) return;
  const input = await microphone(run);
  if (!run.valid) return;
  const node = new AudioWorkletNode(ctx, "music-lab-recorder", {
    numberOfInputs: 1,
    numberOfOutputs: 1,
    outputChannelCount: [1],
  });
  const chunks = [];
  let length = 0;
  node.port.onmessage = ({ data }) => {
    if (!run.valid) return;
    chunks.push(data);
    length += data.length;
    onFrame(length / ctx.sampleRate, data);
    if (length >= limit * ctx.sampleRate) run.finish();
  };
  run.dispose(() => {
    node.port.close();
    node.disconnect();
    if (length < ctx.sampleRate * 0.1) {
      onStop(null);
      return;
    }
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    let cursor = 0;
    for (const chunk of chunks) {
      buffer.copyToChannel(chunk, 0, cursor);
      cursor += chunk.length;
    }
    const file = new Blob([wav(buffer)], { type: "audio/wav" });
    onStop({ file, buffer });
  });
  // 处理器只读输入，输出保持静音，不监听麦克风。
  input.connect(node).connect(ctx.destination);
}
