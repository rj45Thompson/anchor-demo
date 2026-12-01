// UC-Y step Y3: copies the shared tab's sound to the page in 2048-sample blocks, mixed to
// mono, each with the audio-clock frame its first sample played at, so the page can time
// every sample on the song clock exactly. Runs on the audio thread.
class Tap extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Float32Array(2048);
    this.n = 0;
    this.start = 0;
  }

  process(inputs) {
    const channels = inputs[0];
    if (channels && channels.length) {
      const left = channels[0], right = channels[1] || channels[0];
      if (this.n === 0) this.start = currentFrame;
      for (let i = 0; i < left.length; i++) {
        this.buf[this.n++] = 0.5 * (left[i] + right[i]);
        if (this.n === this.buf.length) {
          this.port.postMessage({ frame: this.start, samples: this.buf.slice() });
          this.n = 0;
          this.start = currentFrame + i + 1;
        }
      }
    }
    return true;
  }
}

registerProcessor("tap", Tap);
