// Small synthesized sounds — no audio files, just an oscillator and a noise buffer shaped per
// event. Everything is best-effort: a browser that refuses audio until a gesture simply stays
// silent, and the game never depends on hearing anything.

export class Sound {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  #ensure() {
    if (this.ctx) return this.ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      return this.ctx;
    } catch {
      return null;
    }
  }

  unlock() {
    const ctx = this.#ensure();
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
  }

  #tone(freq, seconds, type = 'square', gain = 0.05, slideTo = null) {
    const ctx = this.#ensure();
    if (!ctx || !this.enabled) return;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
      g.gain.setValueAtTime(gain, ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + seconds);
      osc.connect(g).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch { /* silence is fine */ }
  }

  #noise(seconds, gain = 0.06, freq = 800) {
    const ctx = this.#ensure();
    if (!ctx || !this.enabled) return;
    try {
      const len = Math.floor(ctx.sampleRate * seconds);
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.value = gain;
      src.connect(filter).connect(g).connect(ctx.destination);
      src.start();
    } catch { /* silence is fine */ }
  }

  chop() { this.#noise(0.08, 0.05, 500); }

  // The sound of a landed hit, voiced per material: wood thocks, stone clinks,
  // leaves rustle — and a felling blow lands heavier than a tap.
  hit(kind, final = false) {
    if (kind === 'splash') {
      // A cast landing: soft water noise; a catch rings a bright little blip.
      this.#noise(0.2, 0.055, 850);
      if (final) this.#tone(740, 0.16, 'sine', 0.05, 1180);
      return;
    }
    if (kind === 'rock') {
      this.#noise(0.05, 0.085, 2600);
      this.#tone(1250 + Math.random() * 500, 0.045, 'square', 0.016);
      if (final) this.#noise(0.16, 0.07, 900);
    } else if (kind === 'bush' || kind === 'fiber') {
      this.#noise(0.09, 0.035, 1000);
    } else {
      this.#noise(0.07, 0.09, 520);
      this.#tone(105, 0.08, 'triangle', 0.095, 65);
      if (final) { this.#noise(0.22, 0.08, 380); this.#tone(80, 0.25, 'triangle', 0.06, 45); }
    }
  }
  gather() { this.#tone(660, 0.09, 'sine', 0.05, 880); }
  eat() { this.#tone(420, 0.08, 'sine', 0.05, 300); this.#tone(520, 0.1, 'sine', 0.04, 380); }
  build() { this.#noise(0.12, 0.07, 300); this.#tone(180, 0.12, 'triangle', 0.06, 120); }
  swing() { this.#noise(0.07, 0.03, 1800); }
  hurt() { this.#tone(140, 0.16, 'sawtooth', 0.06, 70); }
  wolf() { this.#tone(90, 0.4, 'sawtooth', 0.035, 60); }
  day() { this.#tone(523, 0.14, 'sine', 0.045); setTimeout(() => this.#tone(784, 0.2, 'sine', 0.045), 110); }
  over() { this.#tone(220, 0.5, 'triangle', 0.06, 55); }
}
