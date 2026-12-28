import { ShipId } from './types';

export class ArcadeAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private masterGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private soundOn = true;
  private musicOn = true;
  private bossMode = false;
  private playing = false;
  private overdrive = false;
  private gemPitchStep = 0;
  private lastGemTime = 0;

  public unlock(): void {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.72;
      this.masterGain.connect(this.ctx.destination);
      this.createNoiseBuffer();
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => undefined);
    }

    this.syncMusic();
  }

  private createNoiseBuffer(): void {
    if (!this.ctx) return;
    const len = this.ctx.sampleRate * 0.6;
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
  }

  public setPrefs(soundOn: boolean, musicOn: boolean): void {
    this.soundOn = soundOn;
    this.musicOn = musicOn;
    this.syncMusic();
  }

  public setContextState(playing: boolean, bossMode: boolean, overdrive: boolean): void {
    this.playing = playing;
    this.bossMode = bossMode;
    this.overdrive = overdrive;
    this.syncMusic();
  }

  private syncMusic(): void {
    const shouldPlay = this.musicOn && this.playing && this.ctx && this.ctx.state === 'running';
    if (shouldPlay && this.musicTimer === null) {
      this.musicTimer = window.setInterval(() => this.tickMusic(), 135);
    } else if (!shouldPlay && this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    if (this.ctx) {
      this.ctx.close().catch(() => undefined);
      this.ctx = null;
    }
  }

  private ready(): boolean {
    return this.soundOn && !!this.ctx && !!this.masterGain && this.ctx.state === 'running';
  }

  private tickMusic(): void {
    if (!this.ctx || !this.masterGain || !this.musicOn || !this.playing || this.ctx.state !== 'running') {
      return;
    }

    const now = this.ctx.currentTime;
    const step = this.musicStep % 16;
    this.musicStep += 1;

    // Bassline: driving minor arcade groove
    const normalBass = [55, 55, 0, 55, 65.41, 0, 73.42, 0, 49, 49, 0, 49, 61.74, 0, 65.41, 0];
    const bossBass = [65.41, 65.41, 65.41, 0, 77.78, 77.78, 0, 65.41, 58.27, 58.27, 65.41, 0, 87.31, 0, 77.78, 0];
    const bassFreq = (this.bossMode ? bossBass : normalBass)[step];

    if (bassFreq > 0) {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      osc.type = this.bossMode ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(bassFreq * (this.overdrive ? 1.122 : 1), now);
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(this.bossMode ? 520 : 340, now);
      gain.gain.setValueAtTime(this.bossMode ? 0.052 : 0.048, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.125);
    }

    // Subtle arpeggio sparkle
    const normalArp = [220, 261.63, 329.63, 261.63, 293.66, 329.63, 392, 329.63, 196, 246.94, 293.66, 246.94, 261.63, 329.63, 392, 440];
    const bossArp = [261.63, 311.13, 392, 523.25, 293.66, 349.23, 466.16, 392, 233.08, 311.13, 392, 466.16, 349.23, 392, 466.16, 523.25];
    if (step % 2 === 0 || this.bossMode || this.overdrive) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      const note = (this.bossMode ? bossArp : normalArp)[step] * (this.overdrive ? 1.122 : 1);
      osc.frequency.setValueAtTime(note, now);
      gain.gain.setValueAtTime(this.bossMode ? 0.015 : 0.01, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.08);
    }

    // Soft kick on 0, 4, 8, 12
    if (step % 4 === 0) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.bossMode ? 125 : 108, now);
      osc.frequency.exponentialRampToValueAtTime(38, now + 0.075);
      gain.gain.setValueAtTime(this.bossMode ? 0.085 : 0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    // Crisp noise hat on offbeats
    if (this.noiseBuffer && (step % 2 === 1)) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 5400;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(step % 4 === 2 ? 0.016 : 0.01, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.035);
    }
  }

  public playShot(ship: ShipId, overdrive = false): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    if (ship === 'interceptor') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(overdrive ? 1160 : 980, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.05);
      gain.gain.setValueAtTime(0.028, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    } else if (ship === 'ironclad') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(overdrive ? 440 : 340, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.09);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(overdrive ? 880 : 720, now);
      osc.frequency.exponentialRampToValueAtTime(220, now + 0.068);
      gain.gain.setValueAtTime(0.03, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.072);
    }

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playHit(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1250, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.028);
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  public playEnemyShot(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(270, now);
    osc.frequency.exponentialRampToValueAtTime(105, now + 0.09);
    gain.gain.setValueAtTime(0.02, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  public playExplosion(scale: 'small' | 'med' | 'large' | 'boss' = 'small'): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const dur = scale === 'boss' ? 0.55 : scale === 'large' ? 0.34 : scale === 'med' ? 0.24 : 0.16;
    const vol = scale === 'boss' ? 0.18 : scale === 'large' ? 0.12 : scale === 'med' ? 0.09 : 0.065;

    // Punchy sub sweep
    const osc = this.ctx.createOscillator();
    const ogain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(scale === 'boss' ? 110 : 165, now);
    osc.frequency.exponentialRampToValueAtTime(30, now + dur);
    ogain.gain.setValueAtTime(vol, now);
    ogain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    const lpf = this.ctx.createBiquadFilter();
    lpf.type = 'lowpass';
    lpf.frequency.setValueAtTime(scale === 'boss' ? 680 : 900, now);
    lpf.frequency.exponentialRampToValueAtTime(110, now + dur);
    osc.connect(lpf);
    lpf.connect(ogain);
    ogain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + dur + 0.02);

    // Filtered noise burst
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(scale === 'boss' ? 520 : 1000, now);
      filter.Q.value = 0.7;
      const ngain = this.ctx.createGain();
      ngain.gain.setValueAtTime(vol * 0.85, now);
      ngain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      src.connect(filter);
      filter.connect(ngain);
      ngain.connect(this.masterGain);
      src.start(now);
      src.stop(now + dur + 0.02);
    }
  }

  public playGraze(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1600, now);
    osc.frequency.exponentialRampToValueAtTime(2400, now + 0.045);
    gain.gain.setValueAtTime(0.03, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  public playGem(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (now - this.lastGemTime > 0.45) {
      this.gemPitchStep = 0;
    } else {
      this.gemPitchStep = Math.min(8, this.gemPitchStep + 1);
    }
    this.lastGemTime = now;

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    const base = 660 + this.gemPitchStep * 75;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 1.25, now + 0.05);
    gain.gain.setValueAtTime(0.035, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playPowerup(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.048;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.055, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.15);
    });
  }

  public playDash(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(2200, now);
      filter.frequency.exponentialRampToValueAtTime(480, now + 0.16);
      filter.Q.value = 1.6;
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.19);
    }
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420, now);
    osc.frequency.exponentialRampToValueAtTime(140, now + 0.14);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.16);
  }

  public playEmp(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    // Massive sub drop
    const sub = this.ctx.createOscillator();
    const sgain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(180, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.55);
    sgain.gain.setValueAtTime(0.22, now);
    sgain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(sgain);
    sgain.connect(this.masterGain);
    sub.start(now);
    sub.stop(now + 0.62);

    // High resonant ring sweep
    const sweep = this.ctx.createOscillator();
    const rgain = this.ctx.createGain();
    sweep.type = 'sawtooth';
    sweep.frequency.setValueAtTime(1400, now);
    sweep.frequency.exponentialRampToValueAtTime(120, now + 0.48);
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(260, now + 0.48);
    filter.Q.value = 3;
    rgain.gain.setValueAtTime(0.11, now);
    rgain.gain.exponentialRampToValueAtTime(0.001, now + 0.5);
    sweep.connect(filter);
    filter.connect(rgain);
    rgain.connect(this.masterGain);
    sweep.start(now);
    sweep.stop(now + 0.52);
  }

  public playShieldBreak(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [980, 740, 520].forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + idx * 0.03;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.4, t + 0.14);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  }

  public playAlarm(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.28;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(310, t);
      osc.frequency.linearRampToValueAtTime(520, t + 0.12);
      osc.frequency.linearRampToValueAtTime(280, t + 0.24);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.26);
    }
  }

  public playLaser(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240, now);
    osc.frequency.exponentialRampToValueAtTime(64, now + 0.34);
    gain.gain.setValueAtTime(0.075, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.36);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.38);
  }

  public playOverdrive(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    [330, 440, 554.37, 659.25].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.04;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public playGameOver(): void {
    if (!this.ready() || !this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const notes = [392, 349.23, 311.13, 261.63];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const t = now + i * 0.14;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t);
      osc.frequency.exponentialRampToValueAtTime(f * 0.85, t + 0.13);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  }
}
