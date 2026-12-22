// An audio context that only writes down what it is asked to do.
export function fakeAudio() {
  const log = [];
  const param = (value = 0) => {
    const calls = [];
    const note = (kind) => (to, at, constant) => calls.push({ kind, to, at, constant });
    return { value, calls, setValueAtTime: note('set'), linearRampToValueAtTime: note('ramp'), exponentialRampToValueAtTime: note('slide'), setTargetAtTime: note('target') };
  };
  const node = (kind, extra = {}) => {
    const made = { kind, to: null, connect: (to) => (made.to = to), ...extra };
    log.push(made);
    return made;
  };
  const source = (kind, extra) => node(kind, { startedAt: null, stoppedAt: null, start(at = 0) { this.startedAt = at; }, stop(at) { this.stoppedAt = at; }, ...extra });
  class Context {
    static made = [];
    currentTime = 0;
    sampleRate = 100;
    state = 'suspended';
    destination = node('destination');
    log = log;
    constructor() {
      Context.made.push(this);
    }
    createGain = () => node('gain', { gain: param(1) });
    createOscillator = () => source('oscillator', { type: 'sine', frequency: param(440) });
    createBiquadFilter = () => node('filter', { type: 'lowpass', frequency: param(350) });
    createBufferSource = () => source('noise', { buffer: null, loop: false });
    createDynamicsCompressor = () => node('compressor');
    createBuffer = (channels, length) => {
      const data = new Float32Array(length);
      return { getChannelData: () => data };
    };
    suspend() {
      this.state = 'suspended';
    }
    resume() {
      this.state = 'running';
    }
  }
  return { Context, log, sources: () => log.filter((n) => n.startedAt !== undefined && n.startedAt !== null) };
}

// How loud a gain is being taken, at most.
export const peakOf = (gain) => Math.max(0, ...gain.gain.calls.filter((c) => c.kind === 'ramp').map((c) => c.to));
