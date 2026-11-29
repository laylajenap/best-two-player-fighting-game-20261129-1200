// audio.js — every sound is synthesized with WebAudio oscillators.
// No audio files, no network: the game makes its own thuds, clangs and jingles.
export class SoundFX {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  // Create the context on the first user gesture (browsers require it).
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  // Route a world event to a sound.
  playEvent(name) {
    if (!this.ctx) return;
    switch (name) {
      case 'hit': this.tone(170, 0.09, 'square', 0.16, 70); this.tone(90, 0.12, 'triangle', 0.18, 45); break;
      case 'block': this.tone(880, 0.07, 'triangle', 0.10, 620); this.tone(1320, 0.05, 'sine', 0.06); break;
      case 'jump': this.tone(280, 0.12, 'sine', 0.07, 520); break;
      case 'ko': this.tone(220, 0.5, 'sawtooth', 0.14, 40); this.tone(110, 0.6, 'square', 0.10, 30, 0.05); break;
      case 'gust': this.tone(420, 0.25, 'sine', 0.09, 980); break;
      case 'slam': this.tone(120, 0.18, 'sawtooth', 0.16, 50); break;
      case 'fight': this.tone(523, 0.09, 'square', 0.10); this.tone(784, 0.14, 'square', 0.10, null, 0.09); break;
      case 'roundEnd': this.tone(392, 0.15, 'triangle', 0.10); this.tone(523, 0.2, 'triangle', 0.10, null, 0.14); break;
      case 'matchEnd':
        [523, 659, 784, 1047].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.11, null, i * 0.13));
        break;
      default: break;
    }
  }
}
