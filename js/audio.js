// Lightweight procedural Web Audio synthesizer for Coral Solenoid

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playTone({ freq = 440, endFreq = null, duration = 0.12, type = 'sine', gain = 0.12 }) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const amp = this.ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    amp.gain.setValueAtTime(0.001, now);
    amp.gain.linearRampToValueAtTime(gain, now + 0.015);
    amp.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(amp);
    amp.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  flip(polarity) {
    const start = polarity === POLARITY.SOUTH ? 260 : 330;
    const end = polarity === POLARITY.SOUTH ? 480 : 210;
    this.playTone({ freq: start, endFreq: end, duration: 0.09, type: 'triangle', gain: 0.09 });
  }

  collect(combo = 1, isGold = false) {
    const base = isGold ? 660 : 460;
    const boosted = Math.min(1280, base + combo * 45);
    this.playTone({ freq: boosted, endFreq: boosted * 1.35, duration: 0.14, type: 'sine', gain: 0.11 });
    if (isGold) {
      setTimeout(() => {
        this.playTone({ freq: boosted * 1.5, endFreq: boosted * 2, duration: 0.18, type: 'triangle', gain: 0.08 });
      }, 50);
    }
  }

  repel() {
    this.playTone({ freq: 240, endFreq: 520, duration: 0.11, type: 'square', gain: 0.04 });
  }

  pulse() {
    this.playTone({ freq: 140, endFreq: 720, duration: 0.34, type: 'sawtooth', gain: 0.09 });
    this.playTone({ freq: 90, endFreq: 40, duration: 0.4, type: 'sine', gain: 0.16 });
  }

  hit() {
    this.playTone({ freq: 170, endFreq: 48, duration: 0.28, type: 'sawtooth', gain: 0.16 });
  }

  mineCrash() {
    this.playTone({ freq: 300, endFreq: 95, duration: 0.2, type: 'square', gain: 0.08 });
  }

  activateNode(isSouth = true) {
    const start = isSouth ? 300 : 250;
    const end = isSouth ? 560 : 420;
    this.playTone({ freq: start, endFreq: end, duration: 0.14, type: 'triangle', gain: 0.11 });
  }

  barrierWarn() {
    this.playTone({ freq: 520, endFreq: 390, duration: 0.18, type: 'sawtooth', gain: 0.05 });
  }

  barrierHit() {
    this.playTone({ freq: 140, endFreq: 42, duration: 0.24, type: 'sawtooth', gain: 0.14 });
  }

  buttonClick() {
    this.playTone({ freq: 620, endFreq: 760, duration: 0.06, type: 'sine', gain: 0.07 });
  }
}
