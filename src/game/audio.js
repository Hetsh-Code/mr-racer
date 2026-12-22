export class GameAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.initialized = false;
    this.engineOsc1 = null;
    this.engineOsc2 = null;
    this.engineGain = null;
    this.screechGain = null;
    this.nitroGain = null;
    this.carSound = { type: 'v10', baseFreq: 68, maxFreq: 280 };
  }

  init() {
    if (this.initialized) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.32;
      this.master.connect(this.ctx.destination);

      // Engine dual oscillators
      this.engineGain = this.ctx.createGain();
      this.engineGain.gain.value = 0;

      const engFilter = this.ctx.createBiquadFilter();
      engFilter.type = 'lowpass';
      engFilter.frequency.value = 650;

      this.engineOsc1 = this.ctx.createOscillator();
      this.engineOsc2 = this.ctx.createOscillator();
      this.engineOsc1.type = 'sawtooth';
      this.engineOsc2.type = 'triangle';
      this.engineOsc1.frequency.value = 70;
      this.engineOsc2.frequency.value = 140;

      this.engineOsc1.connect(engFilter);
      this.engineOsc2.connect(engFilter);
      engFilter.connect(this.engineGain);
      this.engineGain.connect(this.master);

      this.engineOsc1.start();
      this.engineOsc2.start();

      // White noise buffer for tire screech & nitro whoosh
      const bufSize = this.ctx.sampleRate * 2;
      const noiseBuf = this.ctx.createBuffer(1, bufSize, this.ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;

      // Screech chain
      const screechSrc = this.ctx.createBufferSource();
      screechSrc.buffer = noiseBuf;
      screechSrc.loop = true;
      const screechFilter = this.ctx.createBiquadFilter();
      screechFilter.type = 'bandpass';
      screechFilter.frequency.value = 1550;
      screechFilter.Q.value = 4.5;
      this.screechGain = this.ctx.createGain();
      this.screechGain.gain.value = 0;
      screechSrc.connect(screechFilter);
      screechFilter.connect(this.screechGain);
      this.screechGain.connect(this.master);
      screechSrc.start();

      // Nitro whoosh chain
      const nitroSrc = this.ctx.createBufferSource();
      nitroSrc.buffer = noiseBuf;
      nitroSrc.loop = true;
      const nitroFilter = this.ctx.createBiquadFilter();
      nitroFilter.type = 'bandpass';
      nitroFilter.frequency.value = 420;
      nitroFilter.Q.value = 1.1;
      this.nitroGain = this.ctx.createGain();
      this.nitroGain.gain.value = 0;
      nitroSrc.connect(nitroFilter);
      nitroFilter.connect(this.nitroGain);
      this.nitroGain.connect(this.master);
      nitroSrc.start();

      this.initialized = true;
    } catch {
      // Ignore Web Audio errors in headless environments
    }
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(m ? 0 : 0.32, this.ctx.currentTime, 0.04);
    }
  }

  setCarProfile(sound) {
    this.carSound = sound || this.carSound;
    if (this.initialized && this.engineOsc1) {
      if (this.carSound.type === 'ev') {
        this.engineOsc1.type = 'sine';
        this.engineOsc2.type = 'triangle';
      } else {
        this.engineOsc1.type = 'sawtooth';
        this.engineOsc2.type = 'square';
      }
    }
  }

  updateDriving(active, rpm, speedRatio, drifting, boosting) {
    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.06);
      this.screechGain.gain.setTargetAtTime(0, now, 0.05);
      this.nitroGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    const base = this.carSound.baseFreq;
    const max = this.carSound.maxFreq;
    const freq = base + (max - base) * Math.min(1, rpm * 0.68 + speedRatio * 0.42);
    this.engineOsc1.frequency.setTargetAtTime(freq, now, 0.04);
    this.engineOsc2.frequency.setTargetAtTime(this.carSound.type === 'ev' ? freq * 2.0 : freq * 0.5, now, 0.04);
    this.engineGain.gain.setTargetAtTime(this.carSound.type === 'ev' ? 0.1 + speedRatio * 0.14 : 0.11 + rpm * 0.13, now, 0.05);

    this.screechGain.gain.setTargetAtTime(drifting ? 0.18 : 0, now, 0.04);
    this.nitroGain.gain.setTargetAtTime(boosting ? 0.24 : 0, now, 0.05);
  }

  playTone(freq, dur = 0.15, type = 'sine', vol = 0.22) {
    if (!this.initialized || !this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + dur);
  }

  playCountdown(go = false) {
    this.playTone(go ? 880 : 440, go ? 0.42 : 0.18, 'triangle', 0.3);
  }

  playCollision(strength = 0.6) {
    if (!this.initialized || !this.ctx || this.muted) return;
    this.playTone(90 - strength * 30, 0.14, 'sawtooth', 0.12 + strength * 0.22);
  }

  playBoost() {
    this.playTone(520, 0.12, 'triangle', 0.22);
    setTimeout(() => this.playTone(760, 0.18, 'sine', 0.22), 70);
  }

  playLap() {
    this.playTone(523, 0.12, 'triangle', 0.24);
    setTimeout(() => this.playTone(659, 0.12, 'triangle', 0.24), 90);
    setTimeout(() => this.playTone(784, 0.22, 'triangle', 0.28), 180);
  }

  playFinish() {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.28, 'triangle', 0.28), idx * 110);
    });
  }
}
