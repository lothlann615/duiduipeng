class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  private getContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
    delay = 0
  ) {
    const ctx = this.getContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playDrop() {
    this.playTone(420, 0.08, 'triangle', 0.06);
  }

  playLuckyEgg() {
    this.playTone(659.25, 0.14, 'sine', 0.08, 0);
    this.playTone(880, 0.18, 'sine', 0.08, 0.07);
  }

  playWatchAppear() {
    this.playTone(587.33, 0.16, 'triangle', 0.09, 0);
    this.playTone(783.99, 0.16, 'triangle', 0.09, 0.09);
    this.playTone(1046.5, 0.24, 'sine', 0.09, 0.18);
  }

  playWheelWin() {
    this.playTone(523.25, 0.12, 'sine', 0.08, 0);
    this.playTone(659.25, 0.12, 'sine', 0.08, 0.07);
    this.playTone(783.99, 0.22, 'sine', 0.1, 0.14);
  }

  playPairClear() {
    this.playTone(523.25, 0.12, 'sine', 0.08, 0);
    this.playTone(659.25, 0.15, 'sine', 0.08, 0.06);
  }

  playLineClear() {
    this.playTone(523.25, 0.14, 'triangle', 0.09, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.09, 0.06);
    this.playTone(783.99, 0.22, 'triangle', 0.1, 0.12);
  }

  playSpecialClear() {
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
      this.playTone(freq, 0.24, 'sine', 0.09, idx * 0.07);
    });
  }

  playSummary() {
    this.playTone(440, 0.15, 'sine', 0.07, 0);
    this.playTone(554.37, 0.15, 'sine', 0.07, 0.08);
    this.playTone(659.25, 0.25, 'sine', 0.08, 0.16);
  }
}

export const soundEngine = new SoundEngine();
