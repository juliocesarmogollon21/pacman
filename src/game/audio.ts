import { GameEvent } from './types';

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private muted = false;
  private wakaToggle = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
  }

  public toggleMuted(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private playTone(
    freqStart: number,
    freqEnd: number,
    duration: number,
    type: OscillatorType,
    volume: number,
    delay = 0
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playStart(): void {
    const notes = [392, 493.88, 587.33, 783.99];
    notes.forEach((n, idx) => {
      this.playTone(n, n * 1.01, 0.09, 'triangle', 0.09, idx * 0.075);
    });
  }

  public handleEvents(events: GameEvent[]): void {
    if (this.muted || events.length === 0) return;

    for (const ev of events) {
      switch (ev.type) {
        case 'pellet': {
          this.wakaToggle = !this.wakaToggle;
          const jitter = 0.96 + Math.random() * 0.08;
          const f1 = (this.wakaToggle ? 420 : 330) * jitter;
          const f2 = (this.wakaToggle ? 540 : 260) * jitter;
          this.playTone(f1, f2, 0.065, 'triangle', 0.055);
          break;
        }
        case 'power': {
          this.playTone(300, 620, 0.14, 'square', 0.06, 0);
          this.playTone(460, 880, 0.16, 'triangle', 0.07, 0.09);
          break;
        }
        case 'ghost_eaten': {
          const base = 480 + (ev.combo ?? 1) * 90;
          this.playTone(base, base * 1.9, 0.18, 'sawtooth', 0.075, 0);
          this.playTone(base * 1.4, base * 2.2, 0.14, 'triangle', 0.07, 0.07);
          break;
        }
        case 'fruit_eaten': {
          this.playTone(587.33, 880, 0.11, 'sine', 0.08, 0);
          this.playTone(880, 1174.66, 0.14, 'triangle', 0.08, 0.08);
          break;
        }
        case 'player_hit': {
          this.playTone(440, 110, 0.45, 'sawtooth', 0.09, 0);
          this.playTone(280, 75, 0.48, 'triangle', 0.08, 0.08);
          break;
        }
        case 'level_clear': {
          const fanfare = [523.25, 659.25, 783.99, 1046.5];
          fanfare.forEach((f, idx) => {
            this.playTone(f, f, 0.14, 'triangle', 0.085, idx * 0.09);
          });
          break;
        }
        case 'game_over': {
          const descend = [392, 349.23, 311.13, 261.63];
          descend.forEach((f, idx) => {
            this.playTone(f, f * 0.94, 0.18, 'sawtooth', 0.07, idx * 0.13);
          });
          break;
        }
      }
    }
  }
}
