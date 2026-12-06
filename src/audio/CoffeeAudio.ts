// Synthesized Web Audio API café soundscape (no external audio assets required)
class CoffeeAudioEngine {
  private ctx: AudioContext | null = null;
  private enabled = false;
  private pourGain: GainNode | null = null;
  private pourSource: AudioBufferSourceNode | null = null;
  private pourFilter: BiquadFilterNode | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(next: boolean): boolean {
    this.enabled = next;
    if (next) {
      this.ensureContext();
      this.playCeramicClink();
    } else {
      this.stopPourLoop();
    }
    return this.enabled;
  }

  public toggle(): boolean {
    return this.setEnabled(!this.enabled);
  }

  // Delicate double-harmonic porcelain ceramic clink
  public playCeramicClink(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const freqs = [2420, 3890];

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.exponentialRampToValueAtTime(f * 0.985, now + 0.16);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.055 : 0.025, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.19);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.21);
    });
  }

  // Crisp first-crack bean pop inside the drum roaster
  public playRoastCrack(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.18));
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1800 + Math.random() * 1400;
    filter.Q.value = 2.4;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(now);
  }

  // Gentle cherry basket drop thud
  public playCherryPick(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(420 + Math.random() * 140, now);
    osc.frequency.exponentialRampToValueAtTime(190, now + 0.07);

    gain.gain.setValueAtTime(0.045, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.08);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  // Smooth filtered liquid pour stream sound
  public startPourLoop(): void {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx || this.pourSource) return;

    const duration = 2.0;
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);

    // Brown/pinkish warm liquid noise
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      lastOut = (lastOut + 0.08 * white) / 1.08;
      data[i] = lastOut * 2.8;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 780;
    filter.Q.value = 1.2;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, ctx.currentTime);
    gain.gain.linearRampToValueAtTime(0.09, ctx.currentTime + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start();

    this.pourSource = src;
    this.pourFilter = filter;
    this.pourGain = gain;
  }

  public stopPourLoop(): void {
    if (!this.ctx || !this.pourSource || !this.pourGain) return;
    const now = this.ctx.currentTime;
    try {
      this.pourGain.gain.cancelScheduledValues(now);
      this.pourGain.gain.setValueAtTime(this.pourGain.gain.value, now);
      this.pourGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.15);
      const srcToStop = this.pourSource;
      window.setTimeout(() => {
        try {
          srcToStop.stop();
          srcToStop.disconnect();
        } catch {
          // already stopped
        }
      }, 170);
    } catch {
      // ignore audio teardown edge cases
    }
    this.pourSource = null;
    this.pourFilter = null;
    this.pourGain = null;
  }

  public modulatePourPitch(fillLevel: number): void {
    if (!this.pourFilter || !this.ctx) return;
    // Pitch subtly rises as the porcelain cup fills!
    const targetFreq = 640 + fillLevel * 580;
    this.pourFilter.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.08);
  }
}

export const coffeeAudio = new CoffeeAudioEngine();
