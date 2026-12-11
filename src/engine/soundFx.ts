class SoundEngine {
  private ctx: AudioContext | null = null;
  private dest: MediaStreamAudioDestinationNode | null = null;
  private enabled = false;

  public setEnabled(val: boolean) {
    this.enabled = val;
    if (val) {
      this.ensureContext();
    }
  }

  public isEnabled() {
    return this.enabled;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.dest = this.ctx.createMediaStreamDestination();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public getRecordingStream(): MediaStream | null {
    const ctx = this.ensureContext();
    if (!ctx || !this.dest) return null;
    return this.dest.stream;
  }

  private playTone(freq: number, endFreq: number, duration: number, type: OscillatorType, gainVal: number, delay = 0) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    if (this.dest) {
      gain.connect(this.dest);
    }

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playStep() {
    this.playTone(260 + Math.random() * 50, 160, 0.055, 'triangle', 0.06);
  }

  public playThink() {
    this.playTone(440, 620, 0.14, 'sine', 0.08);
  }

  public playCrumb() {
    this.playTone(660, 990, 0.12, 'sine', 0.09);
    this.playTone(990, 1320, 0.15, 'triangle', 0.07, 0.07);
  }

  public playFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.02, 0.24, 'triangle', 0.1, idx * 0.1);
    });
  }
}

export const soundFx = new SoundEngine();
