class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'sine',
    volume = 0.08,
    delay = 0,
    endFreq?: number
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playFilteredBurst(duration: number, startFreq: number, endFreq: number, volume = 0.05, delay = 0) {
    const ctx = this.getContext();
    if (!ctx) return;

    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const now = ctx.currentTime + delay;
    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(100, endFreq), now + duration);
    filter.Q.value = 1.8;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  // Tactile ceramic/wood egg pop-drop
  playDrop(count = 1) {
    const ticks = Math.min(count, 4);
    for (let i = 0; i < ticks; i++) {
      const delay = i * 0.032;
      const base = 340 + i * 28;
      this.playTone(base, 0.075, 'sine', 0.07, delay, base * 1.45);
      this.playTone(base * 2, 0.04, 'triangle', 0.025, delay + 0.01);
    }
  }

  // Crisp lucky egg chime
  playLuckyEgg() {
    this.playTone(659.25, 0.14, 'sine', 0.08, 0);
    this.playTone(987.77, 0.16, 'sine', 0.07, 0.055);
    this.playTone(1318.5, 0.24, 'triangle', 0.05, 0.11);
  }

  // Magical pocket watch clockwork shimmer
  playWatchAppear() {
    this.playTone(1200, 0.04, 'triangle', 0.06, 0, 800);
    this.playTone(1500, 0.04, 'triangle', 0.05, 0.08, 1000);
    this.playTone(587.33, 0.18, 'sine', 0.08, 0.14);
    this.playTone(880.0, 0.22, 'sine', 0.08, 0.2);
    this.playTone(1174.66, 0.28, 'triangle', 0.06, 0.26);
  }

  playWheelTick() {
    this.playTone(920, 0.025, 'triangle', 0.045, 0, 600);
  }

  playWheelWin() {
    this.playTone(523.25, 0.14, 'triangle', 0.08, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.08, 0.065);
    this.playTone(783.99, 0.16, 'sine', 0.09, 0.13);
    this.playTone(1046.5, 0.32, 'sine', 0.1, 0.19);
  }

  // Punchy crystal pop + ascending combo pitch
  playPairClear(comboStep = 0) {
    const pitchMult = Math.pow(1.059463, Math.min(comboStep, 6) * 2);
    this.playFilteredBurst(0.09, 900, 2600, 0.055, 0);
    this.playTone(220 * pitchMult, 0.08, 'sine', 0.075, 0, 110);
    this.playTone(523.25 * pitchMult, 0.14, 'triangle', 0.085, 0.02);
    this.playTone(783.99 * pitchMult, 0.2, 'sine', 0.085, 0.075);
    this.playTone(1046.5 * pitchMult, 0.24, 'sine', 0.05, 0.12);
  }

  // Energetic sweeping laser/ribbon chord
  playLineClear(comboStep = 0) {
    const pitchMult = Math.pow(1.059463, Math.min(comboStep, 5) * 2);
    this.playFilteredBurst(0.22, 600, 4200, 0.075, 0);
    this.playTone(160, 0.14, 'sine', 0.09, 0, 75);
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone(freq * pitchMult, 0.22, 'triangle', 0.08, idx * 0.045);
    });
  }

  // Grand full-clear / all-nine celebration fanfare
  playSpecialClear() {
    this.playFilteredBurst(0.3, 800, 5200, 0.08, 0);
    this.playTone(130.81, 0.22, 'sine', 0.1, 0, 65);
    [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98].forEach((freq, idx) => {
      this.playTone(freq, 0.3, idx % 2 === 0 ? 'sine' : 'triangle', 0.085, idx * 0.055);
    });
  }

  playSummary() {
    this.playTone(440, 0.16, 'sine', 0.07, 0);
    this.playTone(554.37, 0.16, 'sine', 0.07, 0.08);
    this.playTone(659.25, 0.2, 'sine', 0.08, 0.16);
    this.playTone(880, 0.3, 'triangle', 0.07, 0.24);
  }
}

export const soundEngine = new SoundEngine();
