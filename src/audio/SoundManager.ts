const MUTE_STORAGE_KEY = 'alba_cake_shop_muted';

class SoundManager {
  private ctx: AudioContext | null = null;
  private muted = false;

  constructor() {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        this.muted = window.localStorage.getItem(MUTE_STORAGE_KEY) === 'true';
      }
    } catch {
      this.muted = false;
    }
  }

  public get isMuted(): boolean {
    return this.muted;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      window.localStorage?.setItem(MUTE_STORAGE_KEY, String(this.muted));
    } catch {
      // ignore
    }
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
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
    durationSec: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.12,
    delaySec = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const start = ctx.currentTime + delaySec;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(start);
    osc.stop(start + durationSec + 0.02);
  }

  public playClick(): void {
    this.playTone(580, 0.08, 'triangle', 0.1);
  }

  public playStartStation(): void {
    this.playTone(523.25, 0.1, 'triangle', 0.11, 0);
    this.playTone(659.25, 0.14, 'triangle', 0.11, 0.07);
  }

  public playStationReady(): void {
    this.playTone(880, 0.16, 'sine', 0.13, 0);
    this.playTone(1174.66, 0.28, 'sine', 0.13, 0.1);
  }

  public playPickUp(): void {
    this.playTone(440, 0.08, 'sine', 0.09, 0);
    this.playTone(587.33, 0.1, 'sine', 0.09, 0.05);
  }

  public playTrash(): void {
    this.playTone(240, 0.12, 'triangle', 0.1, 0);
    this.playTone(175, 0.16, 'triangle', 0.09, 0.07);
  }

  public playGentleHint(): void {
    this.playTone(349.23, 0.12, 'sine', 0.08, 0);
    this.playTone(311.13, 0.16, 'sine', 0.08, 0.1);
  }

  public playOrderSuccess(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      this.playTone(n, 0.18, 'triangle', 0.13, idx * 0.07);
    });
  }

  public playBuyUpgrade(): void {
    this.playTone(659.25, 0.1, 'triangle', 0.12, 0);
    this.playTone(880, 0.12, 'triangle', 0.12, 0.06);
    this.playTone(1318.5, 0.24, 'sine', 0.13, 0.12);
  }

  public playLevelComplete(): void {
    const melody = [523.25, 659.25, 783.99, 659.25, 1046.5];
    const delays = [0, 0.11, 0.22, 0.33, 0.45];
    melody.forEach((freq, i) => {
      this.playTone(freq, i === melody.length - 1 ? 0.45 : 0.15, 'triangle', 0.14, delays[i]);
    });
  }

  public playVipArrive(): void {
    this.playTone(783.99, 0.1, 'sine', 0.11, 0);
    this.playTone(1046.5, 0.12, 'sine', 0.11, 0.08);
    this.playTone(1318.5, 0.22, 'triangle', 0.12, 0.16);
  }

  public playVipLeave(): void {
    this.playTone(440, 0.14, 'sine', 0.09, 0);
    this.playTone(349.23, 0.16, 'sine', 0.09, 0.11);
    this.playTone(293.66, 0.22, 'triangle', 0.08, 0.22);
  }

  public playPolyDoor(): void {
    this.playTone(220, 0.09, 'triangle', 0.11, 0);
    this.playTone(165, 0.13, 'sine', 0.1, 0.06);
  }

  public playPolyFlush(): void {
    const notes = [392, 330, 262, 196, 294];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 0.11, 'sine', 0.09, idx * 0.06);
    });
  }

  public playDialogueBlip(isAlba: boolean): void {
    const base = isAlba ? 660 : 480;
    this.playTone(base, 0.07, 'triangle', 0.09, 0);
    this.playTone(base * 1.15, 0.08, 'sine', 0.08, 0.05);
  }
}

export const soundManager = new SoundManager();
