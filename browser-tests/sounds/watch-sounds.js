// Notes every sound that a page loads and plays, for the tests of the sounds: it wraps the functions of the Web
// Audio API that the game calls.

// Runs in the page before its own scripts.
// window.started gets each sound that starts, as { name, at, end, speed, loudness }, at and end in
// milliseconds, and window.loaded the name of each file that is ready. window.getLevel() is how loud the page
// is right now, window.musicGain the gain of the music alone, window.audio is its AudioContext, and
// window.master the gain that everything goes through.
export function watchSounds() {
  window.started = [];
  window.loaded = [];
  window.loadedBuffers = [];
  const names = new WeakMap();
  const readBytes = Response.prototype.arrayBuffer;
  Response.prototype.arrayBuffer = async function () {
    const bytes = await readBytes.call(this);
    names.set(bytes, this.url.match(/([^/]+)-[^/]{8}\.mp3$/)?.[1]);
    return bytes;
  };
  const decode = OfflineAudioContext.prototype.decodeAudioData;
  OfflineAudioContext.prototype.decodeAudioData = async function (bytes) {
    const name = names.get(bytes);
    const buffer = await decode.call(this, bytes);
    names.set(buffer, name);
    window.loaded.push(name);
    window.loadedBuffers.push({ name, buffer });
    return buffer;
  };
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when = 0, offset = 0) {
    const speed = this.playbackRate.value;
    const at = performance.now() + Math.max(0, when - this.context.currentTime) * 1000;
    const end = this.loop ? Infinity : at + ((this.buffer.duration - offset) / speed) * 1000;
    this.sound = { name: names.get(this.buffer), at, end, speed, loudness: this.loudness };
    window.started.push(this.sound);
    return start.call(this, when, offset);
  };
  const stop = AudioScheduledSourceNode.prototype.stop;
  AudioScheduledSourceNode.prototype.stop = function (when) {
    this.sound.end = Math.min(
      this.sound.end,
      performance.now() + (when - this.context.currentTime) * 1000,
    );
    return stop.call(this, when);
  };
  const connect = AudioNode.prototype.connect;
  AudioNode.prototype.connect = function (target, ...rest) {
    if (this instanceof AudioBufferSourceNode) {
      this.loudness = target.gain.value;
    }
    // The only gain that goes into the master and gets no source itself. It comes before every sound.
    if (target === window.master && !window.musicGain) {
      window.musicGain = this;
    }
    if (target instanceof AudioDestinationNode) {
      window.audio = this.context;
      window.master = this;
      const meter = new AnalyserNode(this.context);
      connect.call(this, meter);
      window.getLevel = () => {
        const samples = new Float32Array(meter.fftSize);
        meter.getFloatTimeDomainData(samples);
        return Math.max(...samples.map(Math.abs));
      };
    }
    return connect.call(this, target, ...rest);
  };
}
