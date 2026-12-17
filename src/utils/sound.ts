class SoundManager {
  private ctx: AudioContext | null = null;
  public muted: boolean = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('ma_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('ma_muted', this.muted ? '1' : '0');
    } catch {
      // ignore
    }
    return this.muted;
  }

  public vibrate(pattern: number | number[]) {
    if (this.muted) return;
    if (typeof navigator !== 'undefined' && navigator.vibrate) {
      try {
        navigator.vibrate(pattern);
      } catch {
        // ignore
      }
    }
  }

  private tone(freq: number, duration: number, type: OscillatorType = 'triangle', gainVal = 0.12, delay = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  public playRoll() {
    this.vibrate(25);
    [260, 340, 420, 520].forEach((f, idx) => {
      this.tone(f, 0.06, 'square', 0.07, idx * 0.045);
    });
  }

  public playMove() {
    this.tone(440, 0.09, 'triangle', 0.1, 0);
    this.tone(587, 0.11, 'triangle', 0.1, 0.05);
  }

  public playSkill() {
    this.tone(523, 0.09, 'sine', 0.12, 0);
    this.tone(659, 0.09, 'sine', 0.12, 0.07);
    this.tone(784, 0.14, 'triangle', 0.13, 0.14);
  }

  public playTrip() {
    this.vibrate([40, 30, 50]);
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.28);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playEliminate() {
    this.vibrate([70, 40, 90]);
    this.tone(220, 0.14, 'sawtooth', 0.14, 0);
    this.tone(130, 0.28, 'sawtooth', 0.16, 0.12);
  }

  public playCoin() {
    this.tone(987, 0.08, 'sine', 0.12, 0);
    this.tone(1318, 0.2, 'sine', 0.14, 0.07);
  }

  public playFinish() {
    this.vibrate([50, 40, 50, 40, 120]);
    [523, 659, 784, 1046].forEach((f, idx) => {
      this.tone(f, 0.22, 'triangle', 0.14, idx * 0.1);
    });
  }

  public playPrompt() {
    this.vibrate(35);
    this.tone(660, 0.08, 'sine', 0.1, 0);
    this.tone(880, 0.12, 'sine', 0.11, 0.08);
  }
}

export const sound = new SoundManager();
