export class SpaceSynth {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.droneGain = null;
    this.thrusterGain = null;
    this.thrusterFilter = null;
    this.enabled = false;
    this.hasChimePlayed = false;
  }

  enable() {
    if (this.enabled) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.001;
      this.master.connect(this.ctx.destination);

      // Deep ambient cosmic pad (two detuned low oscillators + warm filter)
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 260;

      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.22;

      const osc1 = this.ctx.createOscillator();
      osc1.type = 'sine';
      osc1.frequency.value = 55; // A1

      const osc2 = this.ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.value = 82.41; // E2

      const osc3 = this.ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.value = 110.25; // slight detune shimmer

      osc1.connect(filter);
      osc2.connect(filter);
      osc3.connect(filter);
      filter.connect(this.droneGain);
      this.droneGain.connect(this.master);

      osc1.start();
      osc2.start();
      osc3.start();

      // Filtered noise bus for rocket thruster rumble
      const bufferSize = this.ctx.sampleRate * 2;
      const noiseBuffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const output = noiseBuffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        output[i] = Math.random() * 2 - 1;
      }

      const noise = this.ctx.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;

      this.thrusterFilter = this.ctx.createBiquadFilter();
      this.thrusterFilter.type = 'bandpass';
      this.thrusterFilter.frequency.value = 140;
      this.thrusterFilter.Q.value = 1.2;

      this.thrusterGain = this.ctx.createGain();
      this.thrusterGain.gain.value = 0;

      noise.connect(this.thrusterFilter);
      this.thrusterFilter.connect(this.thrusterGain);
      this.thrusterGain.connect(this.master);
      noise.start();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    this.enabled = true;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0.45, this.ctx.currentTime + 0.8);
  }

  disable() {
    if (!this.ctx || !this.enabled) return;
    this.enabled = false;
    this.master.gain.cancelScheduledValues(this.ctx.currentTime);
    this.master.gain.linearRampToValueAtTime(0.0001, this.ctx.currentTime + 0.4);
  }

  toggle() {
    if (this.enabled) {
      this.disable();
    } else {
      this.enable();
    }
    return this.enabled;
  }

  setRocketThrust(amount) {
    if (!this.ctx || !this.enabled || !this.thrusterGain) return;
    const clamped = Math.max(0, Math.min(1, amount));
    this.thrusterGain.gain.setTargetAtTime(clamped * 0.24, this.ctx.currentTime, 0.08);
    this.thrusterFilter.frequency.setTargetAtTime(110 + clamped * 340, this.ctx.currentTime, 0.08);
  }

  playTouchChime() {
    if (!this.ctx || !this.enabled || this.hasChimePlayed) return;
    this.hasChimePlayed = true;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.0001, now + idx * 0.06);
      g.gain.exponentialRampToValueAtTime(0.07, now + idx * 0.06 + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.06 + 1.4);
      osc.connect(g);
      g.connect(this.master);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 1.5);
    });
  }

  playShockClick() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.22);
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playReelTick() {
    if (!this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(720, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.045);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
    osc.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.06);
  }
}
