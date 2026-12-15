/* A signed, continuously resampled playhead: the music itself follows the hand. */
class VinylProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.channels = null; this.position = 0; this.rate = 0; this.target = 0;
    this.volume = 0; this.gain = 1; this.frames = 0; this.version = 0;
    this.port.onmessage = ({data: m}) => {
      if (m.type === 'load') {
        this.channels = m.channels; this.position = m.position * sampleRate;
        this.version = m.version; this.rate = this.target = 0; this.volume = 0;
      } else if (m.type === 'unload') {
        this.channels = null; this.rate = this.target = this.volume = 0;
      } else if (m.type === 'rate') this.target = m.value;
      else if (m.type === 'seek') { this.position = m.value * sampleRate; this.version = m.version; }
      else if (m.type === 'gain') this.gain = m.value;
    };
  }
  process(inputs, outputs) {
    const output = outputs[0];
    if (!this.channels) return true;
    const length = this.channels[0].length;
    for (let i = 0; i < output[0].length; i++) {
      this.rate += (this.target - this.rate) * .018;
      // Fade at a stopped playhead to avoid a held sample becoming a DC click.
      this.volume += ((Math.abs(this.rate) > .015 ? this.gain : 0) - this.volume) * .025;
      const index = Math.floor(this.position), fraction = this.position - index;
      for (let c = 0; c < output.length; c++) {
        const samples = this.channels[Math.min(c, this.channels.length - 1)];
        output[c][i] = index >= 0 && index < length - 1
          ? (samples[index] + (samples[index + 1] - samples[index]) * fraction) * this.volume : 0;
      }
      this.position += this.rate;
      if (this.position < 0 || this.position >= length) {
        this.position = Math.max(0, Math.min(length - 1, this.position));
        if (this.target) {
          this.target = this.rate = 0;
          this.port.postMessage({type:'ended',position:this.position / sampleRate,version:this.version});
        }
      }
    }
    this.frames += output[0].length;
    if (this.frames >= sampleRate / 40) {
      this.frames = 0;
      this.port.postMessage({type:'position',position:this.position / sampleRate,version:this.version});
    }
    return true;
  }
}
registerProcessor('spoolhouse-vinyl', VinylProcessor);
