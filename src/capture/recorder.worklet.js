// 只送出单声道 PCM，不把麦克风信号接回扬声器。
class TakeRecorder extends AudioWorkletProcessor {
  constructor() {
    super();
    this.samples = new Float32Array(1024);
    this.used = 0;
  }
  process(inputs) {
    const channel = inputs[0]?.[0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      this.samples[this.used++] = channel[i];
      if (this.used === this.samples.length) {
        this.port.postMessage(this.samples, [this.samples.buffer]);
        this.samples = new Float32Array(1024);
        this.used = 0;
      }
    }
    return true;
  }
}
registerProcessor("music-lab-recorder", TakeRecorder);
