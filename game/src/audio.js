// SPROUTSPIRE's sound: tiny WebAudio bleeps and swells, synthesized here with no audio files.
// The audio context is created on the first click or key press (browsers allow nothing before that).

export class Chimes {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  /** Start audio on a user gesture; safe to call on every event. */
  unlock() {
    if (this.ctx !== null) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AudioCtor = window.AudioContext ?? window.webkitAudioContext;
    if (AudioCtor === undefined) return;
    this.ctx = new AudioCtor();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.22;
    this.master.connect(this.ctx.destination);
  }

  /** One shaped tone. */
  tone(freq, duration, { type = 'sine', gain = 0.5, delay = 0, slideTo = null, attack = 0.008 } = {}) {
    if (this.ctx === null || this.muted) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + duration);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(gain, now + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env).connect(this.master);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  /** A short filtered noise burst, for digging. */
  noise(duration = 0.14, gain = 0.35, cutoff = 900) {
    if (this.ctx === null || this.muted) return;
    const rate = this.ctx.sampleRate;
    const buffer = this.ctx.createBuffer(1, Math.floor(rate * duration), rate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const env = this.ctx.createGain();
    env.gain.value = gain;
    src.connect(filter).connect(env).connect(this.master);
    src.start();
  }

  // ---------------------------------------------------------------- the game's sounds

  mine(kind) {
    if (kind === 'stone') {
      this.noise(0.16, 0.4, 700);
      this.tone(150, 0.1, { type: 'square', gain: 0.12, slideTo: 90 });
    } else if (kind === 'crystal') {
      this.noise(0.1, 0.2, 3200);
      [880, 1320, 1760].forEach((f, i) => this.tone(f, 0.24, { type: 'triangle', gain: 0.16, delay: i * 0.05 }));
    } else if (kind === 'sunpetal') {
      [660, 990, 1320, 1980].forEach((f, i) => this.tone(f, 0.3, { type: 'sine', gain: 0.14, delay: i * 0.06 }));
    } else {
      this.noise(0.12, 0.3, 1100);
      this.tone(220, 0.09, { type: 'triangle', gain: 0.14, slideTo: 160 });
    }
  }

  place() {
    this.tone(190, 0.09, { type: 'square', gain: 0.14, slideTo: 240 });
    this.noise(0.06, 0.18, 600);
  }

  plant() {
    this.tone(392, 0.1, { type: 'sine', gain: 0.22 });
    this.tone(587, 0.14, { type: 'sine', gain: 0.16, delay: 0.05 });
  }

  grow(stage) {
    const scale = [523, 659, 784, 1046];
    this.tone(scale[Math.min(stage, 3)], 0.18, { type: 'triangle', gain: 0.2 });
    this.tone(scale[Math.min(stage, 3)] * 2, 0.1, { type: 'sine', gain: 0.08, delay: 0.02 });
  }

  wave() {
    this.tone(74, 0.7, { type: 'sawtooth', gain: 0.12, slideTo: 48 });
    this.noise(0.5, 0.16, 300);
  }

  deny() {
    this.tone(140, 0.08, { type: 'square', gain: 0.1, slideTo: 110 });
  }

  win() {
    [523, 659, 784, 1046, 1318].forEach((f, i) => {
      this.tone(f, 0.5, { type: 'triangle', gain: 0.18, delay: i * 0.12 });
    });
    this.tone(261, 1.2, { type: 'sine', gain: 0.16, delay: 0.1 });
  }

  lose() {
    [392, 330, 262, 196, 131].forEach((f, i) => {
      this.tone(f, 0.55, { type: 'sine', gain: 0.18, delay: i * 0.16 });
    });
  }

  click() {
    this.tone(660, 0.06, { type: 'triangle', gain: 0.18 });
  }
}
