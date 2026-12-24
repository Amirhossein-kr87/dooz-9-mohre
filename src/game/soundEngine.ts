/**
 * Upgraded procedural Web Audio synthesizer with theme-aware acoustics
 * (wood walnut/oak, ceramic turquoise/marble, velvet felt emerald),
 * soft dynamics compression, subtle room resonance, and rich musical cues.
 * Zero external audio assets required — 100% offline.
 */
type AcousticSurface = 'wood' | 'tile' | 'felt';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private enabled = true;
  private surface: AcousticSurface = 'wood';

  private ensureContext(): { ctx: AudioContext; out: AudioNode } | null {
    if (!this.enabled || typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      const ctx = new AudioCtx();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.knee.value = 18;
      comp.ratio.value = 4;
      comp.attack.value = 0.005;
      comp.release.value = 0.14;

      const master = ctx.createGain();
      master.gain.value = 0.92;
      master.connect(comp);
      comp.connect(ctx.destination);

      this.ctx = ctx;
      this.masterGain = master;
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return { ctx: this.ctx, out: this.masterGain ?? this.ctx.destination };
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public setSurface(surface: AcousticSurface): void {
    this.surface = surface;
  }

  public unlock(): void {
    this.ensureContext();
  }

  private playNoiseBurst(
    ctx: AudioContext,
    out: AudioNode,
    now: number,
    duration: number,
    freq: number,
    q: number,
    peak: number
  ): void {
    const bufferSize = Math.max(64, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufferSize, 1.8);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, now);
    filter.Q.setValueAtTime(q, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    src.start(now);
  }

  private playSurfaceTap(
    baseFreq: number,
    endFreq: number,
    duration: number,
    gainPeak: number
  ): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    const surfScale =
      this.surface === 'tile' ? 1.52 : this.surface === 'felt' ? 0.78 : 1.0;
    const fStart = baseFreq * surfScale * jitter;
    const fEnd = endFreq * surfScale * jitter;

    // Body resonance oscillator
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    osc.type = this.surface === 'tile' ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, fEnd), now + duration);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      this.surface === 'tile' ? 3200 : this.surface === 'felt' ? 850 : 1650,
      now
    );
    filter.frequency.exponentialRampToValueAtTime(280, now + duration);

    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.linearRampToValueAtTime(gainPeak, now + 0.005);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + duration + 0.02);

    // Overtone ping for crisp ceramic/marble or hardwood character
    if (this.surface !== 'felt') {
      const over = ctx.createOscillator();
      const overGain = ctx.createGain();
      over.type = 'sine';
      over.frequency.setValueAtTime(fStart * (this.surface === 'tile' ? 2.62 : 1.86), now);
      overGain.gain.setValueAtTime(0.0001, now);
      overGain.gain.linearRampToValueAtTime(
        gainPeak * (this.surface === 'tile' ? 0.34 : 0.16),
        now + 0.003
      );
      overGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.6);
      over.connect(overGain);
      overGain.connect(out);
      over.start(now);
      over.stop(now + duration * 0.65);
    }

    // Transient contact click
    this.playNoiseBurst(
      ctx,
      out,
      now,
      this.surface === 'felt' ? 0.032 : 0.022,
      this.surface === 'tile' ? 2600 : this.surface === 'felt' ? 520 : 1150,
      this.surface === 'tile' ? 4.5 : 2.6,
      gainPeak * (this.surface === 'felt' ? 0.25 : 0.4)
    );
  }

  private playTone(
    freq: number,
    delaySec: number,
    duration: number,
    peak: number,
    type: OscillatorType = 'sine',
    withHarmonic = true
  ): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const t = ctx.currentTime + delaySec;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);

    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.linearRampToValueAtTime(peak, t + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);

    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + duration + 0.03);

    if (withHarmonic) {
      const h = ctx.createOscillator();
      const hg = ctx.createGain();
      h.type = 'sine';
      h.frequency.setValueAtTime(freq * 2, t);
      hg.gain.setValueAtTime(0.0001, t);
      hg.gain.linearRampToValueAtTime(peak * 0.26, t + 0.01);
      hg.gain.exponentialRampToValueAtTime(0.0001, t + duration * 0.65);
      h.connect(hg);
      hg.connect(out);
      h.start(t);
      h.stop(t + duration * 0.7);
    }
  }

  public playPlace(): void {
    this.playSurfaceTap(275, 112, 0.095, 0.28);
  }

  public playSlide(): void {
    const audio = this.ensureContext();
    if (audio) {
      this.playNoiseBurst(audio.ctx, audio.out, audio.ctx.currentTime, 0.075, 680, 1.8, 0.055);
    }
    setTimeout(() => this.playSurfaceTap(305, 138, 0.08, 0.2), 45);
  }

  public playFly(): void {
    this.playTone(523.25, 0, 0.16, 0.055, 'sine', false);
    this.playTone(783.99, 0.055, 0.19, 0.045, 'triangle', false);
    setTimeout(() => this.playSurfaceTap(330, 150, 0.09, 0.22), 110);
  }

  public playSelect(): void {
    this.playSurfaceTap(440, 310, 0.045, 0.11);
  }

  public playCapture(): void {
    this.playSurfaceTap(185, 68, 0.13, 0.34);
    this.playTone(293.66, 0.02, 0.18, 0.08, 'triangle', false);
    this.playTone(196.0, 0.075, 0.24, 0.09, 'sine', false);
  }

  public playMill(isDouble = false): void {
    // Rich warm golden bell chord (Persian-inspired luminous fourths & thirds)
    this.playSurfaceTap(290, 120, 0.08, 0.18);
    const notes = isDouble
      ? [440, 554.37, 659.25, 880, 1108.73]
      : [440, 554.37, 659.25, 880];
    notes.forEach((freq, idx) => {
      this.playTone(freq, 0.03 + idx * 0.052, 0.48, isDouble ? 0.11 : 0.095, 'triangle', true);
    });
  }

  public playUndo(): void {
    this.playTone(392, 0, 0.09, 0.055, 'sine', false);
    this.playTone(329.63, 0.045, 0.1, 0.05, 'sine', false);
  }

  public playHint(): void {
    this.playTone(587.33, 0, 0.18, 0.07, 'sine', true);
    this.playTone(880.0, 0.075, 0.28, 0.065, 'sine', true);
  }

  public playTick(): void {
    this.playSurfaceTap(680, 480, 0.035, 0.09);
  }

  public playAchievement(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      this.playTone(freq, idx * 0.065, 0.44, 0.085, 'triangle', true);
    });
  }

  public playPuzzleSolved(): void {
    const notes = [392.0, 523.25, 659.25, 783.99];
    notes.forEach((freq, idx) => {
      this.playTone(freq, idx * 0.06, 0.5, 0.1, 'triangle', true);
    });
  }

  public playWin(): void {
    const chord = [392.0, 493.88, 587.33, 783.99, 987.77];
    chord.forEach((freq, idx) => {
      this.playTone(freq, idx * 0.07, 0.78, 0.105, 'triangle', true);
    });
    this.playTone(196.0, 0.0, 0.85, 0.08, 'sine', false);
  }

  public playDefeat(): void {
    const notes = [349.23, 311.13, 261.63, 220.0];
    notes.forEach((freq, idx) => {
      this.playTone(freq, idx * 0.12, 0.52, 0.09, 'sine', false);
    });
  }

  public playDraw(): void {
    this.playTone(392.0, 0, 0.32, 0.075, 'sine', true);
    this.playTone(392.0, 0.16, 0.4, 0.075, 'sine', true);
  }
}

export const soundEngine = new SoundEngine();
