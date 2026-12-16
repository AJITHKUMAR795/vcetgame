import { WeaponId } from '../types';

/**
 * Procedural Web Audio API synthesizer for FPS combat, movement, and UI feedback.
 * Reuses a single AudioContext, master GainNode, and pre-baked noise buffer to avoid allocations.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterVolume = 0.7;

  setMasterVolume(volume: number): void {
    this.masterVolume = Math.max(0, Math.min(1, volume));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.masterVolume,
        this.ctx.currentTime,
        0.015
      );
    }
  }

  getMasterVolume(): number {
    return this.masterVolume;
  }

  warmup(): void {
    this.ensureContext();
  }

  private ensureContext(): { ctx: AudioContext; out: GainNode } | null {
    if (typeof window === 'undefined' || this.masterVolume <= 0.001) return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;

      this.ctx = new AudioCtx({ latencyHint: 'interactive' });
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.masterVolume;
      this.masterGain.connect(this.ctx.destination);
      this.noiseBuffer = this.createNoiseBuffer(this.ctx);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }

    if (!this.masterGain) return null;
    return { ctx: this.ctx, out: this.masterGain };
  }

  private createNoiseBuffer(ctx: AudioContext): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * 0.5);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  playGunshot(weaponId: WeaponId, distanceAttenuation = 1): void {
    const audio = this.ensureContext();
    if (!audio || !this.noiseBuffer) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const gainScale = Math.max(0.05, Math.min(1, distanceAttenuation));

    // 1. Low-end punch transient
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = weaponId === 'pistol' ? 'triangle' : 'sawtooth';
    const startFreq = weaponId === 'smg' ? 210 : weaponId === 'pistol' ? 190 : 165;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.075);

    oscGain.gain.setValueAtTime(0.32 * gainScale, now);
    oscGain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);

    osc.connect(oscGain);
    oscGain.connect(out);
    osc.start(now);
    osc.stop(now + 0.09);

    // 2. Filtered noise crack
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(
      weaponId === 'smg' ? 3200 : 2500,
      now
    );
    filter.frequency.exponentialRampToValueAtTime(340, now + 0.12);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.42 * gainScale, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(out);
    noise.start(now);
    noise.stop(now + 0.14);
  }

  playDryFire(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(1100, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);

    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playReloadClick(phase: 'start' | 'finish'): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';

    if (phase === 'start') {
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(520, now + 0.045);
    } else {
      osc.frequency.setValueAtTime(720, now);
      osc.frequency.exponentialRampToValueAtTime(1420, now + 0.05);
    }

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);
  }

  playFootstep(isSprinting: boolean): void {
    const audio = this.ensureContext();
    if (!audio || !this.noiseBuffer) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(isSprinting ? 230 : 185, now);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    const peak = isSprinting ? 0.16 : 0.11;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
    noise.stop(now + 0.07);
  }

  playHitmarker(isHeadshot: boolean): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isHeadshot ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isHeadshot ? 1950 : 1380, now);
    osc.frequency.exponentialRampToValueAtTime(isHeadshot ? 2600 : 980, now + 0.04);

    gain.gain.setValueAtTime(isHeadshot ? 0.24 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.06);

    if (isHeadshot) {
      const dink = ctx.createOscillator();
      const dinkGain = ctx.createGain();
      dink.type = 'sine';
      dink.frequency.setValueAtTime(2850, now + 0.025);
      dinkGain.gain.setValueAtTime(0.18, now + 0.025);
      dinkGain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

      dink.connect(dinkGain);
      dinkGain.connect(out);
      dink.start(now + 0.025);
      dink.stop(now + 0.095);
    }
  }

  playEliminationChime(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const notes = [523.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const t = now + i * 0.055;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);

      osc.connect(gain);
      gain.connect(out);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  }

  playJumpPad(): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(760, now + 0.22);

    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.26);
  }

  playScopeToggle(scoped: boolean): void {
    const audio = this.ensureContext();
    if (!audio) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(scoped ? 580 : 860, now);
    osc.frequency.exponentialRampToValueAtTime(scoped ? 920 : 480, now + 0.035);

    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);

    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  playGlassHit(shattered: boolean, distanceAttenuation = 1): void {
    const audio = this.ensureContext();
    if (!audio || !this.noiseBuffer) return;
    const { ctx, out } = audio;
    const now = ctx.currentTime;
    const scale = Math.max(0.08, Math.min(1, distanceAttenuation));

    // Crystalline high-frequency ping / crack
    const ping = ctx.createOscillator();
    const pingGain = ctx.createGain();
    ping.type = 'triangle';
    ping.frequency.setValueAtTime(shattered ? 2450 : 3100, now);
    ping.frequency.exponentialRampToValueAtTime(shattered ? 950 : 1800, now + (shattered ? 0.14 : 0.055));

    pingGain.gain.setValueAtTime((shattered ? 0.24 : 0.15) * scale, now);
    pingGain.gain.exponentialRampToValueAtTime(0.001, now + (shattered ? 0.15 : 0.06));

    ping.connect(pingGain);
    pingGain.connect(out);
    ping.start(now);
    ping.stop(now + (shattered ? 0.16 : 0.065));

    // Bright glass shard noise burst
    const noise = ctx.createBufferSource();
    noise.buffer = this.noiseBuffer;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.setValueAtTime(shattered ? 2800 : 4200, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime((shattered ? 0.34 : 0.14) * scale, now);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, now + (shattered ? 0.26 : 0.07));

    noise.connect(hp);
    hp.connect(noiseGain);
    noiseGain.connect(out);
    noise.start(now);
    noise.stop(now + (shattered ? 0.28 : 0.08));
  }
}

export const soundEngine = new SoundEngine();
