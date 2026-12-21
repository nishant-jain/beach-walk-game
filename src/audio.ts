export type SoundMode = 'all' | 'sounds' | 'off';

// All sound is made in the browser with the Web Audio API: no sound files to download.
// Browsers only allow sound after the player taps or presses a key, so start() is called then.

export class Sound {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private surf!: GainNode;
  private hiss!: GainNode;
  private wind!: GainNode;
  private noise!: AudioBuffer;
  private muted = false;
  private musicOn = true;
  private music!: GainNode;
  private reverb!: ConvolverNode;
  private rain!: GainNode;
  private nextBar = 0;
  private bar = 0;
  started = false;

  start() {
    if (this.started) return;
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.started = true;
    this.master = ctx.createGain();
    this.master.gain.value = 0;
    this.master.connect(ctx.destination);
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, ctx.currentTime, 1.2);

    // 6 s of brown noise, looped: the base of surf and wind.
    const len = ctx.sampleRate * 6;
    this.noise = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = this.noise.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
        d[i] = last * 3.5;
      }
      // smooth the loop seam
      for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000;
      for (let i = 0; i < 2000; i++) d[i] *= i / 2000;
    }

    const loop = (rate: number, offset: number) => {
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      s.loop = true;
      s.playbackRate.value = rate;
      s.start(0, offset);
      return s;
    };

    // Surf: deep rumble that swells with each wave.
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 700;
    this.surf = ctx.createGain();
    this.surf.gain.value = 0.2;
    loop(1, 0).connect(lp).connect(this.surf).connect(this.master);

    // Wash: brighter hiss as the foam runs up the sand.
    const bp = ctx.createBiquadFilter();
    bp.type = 'highpass';
    bp.frequency.value = 900;
    this.hiss = ctx.createGain();
    this.hiss.gain.value = 0.05;
    loop(1.7, 2).connect(bp).connect(this.hiss).connect(this.master);

    // Wind: a low bed that slowly breathes.
    const wl = ctx.createBiquadFilter();
    wl.type = 'lowpass';
    wl.frequency.value = 260;
    this.wind = ctx.createGain();
    this.wind.gain.value = 0.08;
    loop(0.6, 4).connect(wl).connect(this.wind).connect(this.master);

    // Rain: soft high hiss, silent until it drizzles.
    const rh = ctx.createBiquadFilter();
    rh.type = 'highpass';
    rh.frequency.value = 2500;
    this.rain = ctx.createGain();
    this.rain.gain.value = 0;
    loop(2.4, 1).connect(rh).connect(this.rain).connect(this.master);

    // Music bus with a generated reverb.
    this.music = ctx.createGain();
    this.music.gain.value = this.musicOn ? 1 : 0;
    this.reverb = ctx.createConvolver();
    const ir = ctx.createBuffer(2, ctx.sampleRate * 3.5, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, 2.6);
    }
    this.reverb.buffer = ir;
    const wet = ctx.createGain();
    wet.gain.value = 0.55;
    this.music.connect(this.master);
    this.music.connect(this.reverb).connect(wet).connect(this.master);
    this.nextBar = ctx.currentTime + 2;
  }

  /** Soft generative music: a slow pad and a few sparse notes, calmer at night. Call every frame. */
  updateMusic(dark: number) {
    if (!this.ctx || !this.musicOn || this.muted) return;
    const ctx = this.ctx;
    if (ctx.currentTime < this.nextBar - 0.2) return;
    const t0 = Math.max(this.nextBar, ctx.currentTime + 0.05);
    const BAR = 8;
    const day = [[48, 55, 64], [45, 52, 60], [41, 48, 57], [43, 50, 59]]; // C, Am, F, G
    const night = [[45, 52, 60], [41, 48, 57], [48, 55, 64], [40, 47, 55]]; // Am, F, C, Em
    const prog = dark > 0.5 ? night : day;
    const chord = prog[this.bar % 4];
    const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
    const padVol = 0.016 * (dark > 0.5 ? 0.8 : 1);
    for (const m of chord) {
      for (const det of [-5, 5]) {
        const o = ctx.createOscillator();
        o.type = 'triangle';
        o.frequency.value = hz(m);
        o.detune.value = det;
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 800;
        const gn = ctx.createGain();
        gn.gain.setValueAtTime(0, t0);
        gn.gain.linearRampToValueAtTime(padVol, t0 + 3);
        gn.gain.setValueAtTime(padVol, t0 + BAR - 1);
        gn.gain.linearRampToValueAtTime(0, t0 + BAR + 2.5);
        o.connect(f).connect(gn).connect(this.music);
        o.start(t0);
        o.stop(t0 + BAR + 3);
      }
    }
    // a few notes from the pentatonic scale above the chord
    const scale = [60, 62, 64, 67, 69, 72, 74, 76];
    const n = dark > 0.5 ? 2 : 3 + Math.floor(Math.random() * 2);
    for (let i = 0; i < n; i++) {
      const t = t0 + 0.5 + Math.random() * (BAR - 1.5);
      const m = scale[Math.floor(Math.random() * scale.length)] + (dark > 0.5 ? -12 : 0);
      const vol = 0.045 * (0.6 + Math.random() * 0.4);
      for (const [mult, type, v] of [[1, 'sine', 1], [2, 'triangle', 0.18]] as const) {
        const o = ctx.createOscillator();
        o.type = type;
        o.frequency.value = hz(m) * mult;
        const gn = ctx.createGain();
        gn.gain.setValueAtTime(0, t);
        gn.gain.linearRampToValueAtTime(vol * v, t + 0.01);
        gn.gain.exponentialRampToValueAtTime(0.0005, t + 3);
        o.connect(gn).connect(this.music);
        o.start(t);
        o.stop(t + 3.1);
      }
    }
    this.bar++;
    this.nextBar = t0 + BAR;
  }

  setRain(v: number) {
    if (!this.ctx) return;
    this.rain.gain.setTargetAtTime(0.18 * v, this.ctx.currentTime, 1);
  }

  /** Call every frame. wave: 0..1 (1 = wave rushing up), near: 0..1 closeness to the water. */
  update(wave: number, near: number, time: number) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const n = 0.35 + 0.65 * near;
    this.surf.gain.setTargetAtTime((0.1 + 0.3 * wave) * n, now, 0.3);
    this.hiss.gain.setTargetAtTime((0.015 + 0.09 * wave * wave) * n, now, 0.25);
    this.wind.gain.setTargetAtTime(0.05 + 0.04 * Math.sin(time * 0.13), now, 1);
  }

  step(wet: boolean) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const s = ctx.createBufferSource();
    s.buffer = this.noise;
    s.playbackRate.value = wet ? 2.2 : 3.2 + Math.random();
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = wet ? 700 : 1500 + Math.random() * 500;
    f.Q.value = wet ? 0.8 : 1.4;
    const g = ctx.createGain();
    const now = ctx.currentTime;
    const peak = wet ? 0.9 : 0.55;
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.012);
    g.gain.exponentialRampToValueAtTime(0.001, now + (wet ? 0.25 : 0.11));
    s.connect(f).connect(g).connect(this.master);
    s.start(now, Math.random() * 5, 0.3);
  }

  pickup() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    [880, 1320].forEach((freq, i) => {
      const o = ctx.createOscillator();
      o.type = 'sine';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now + i * 0.08);
      g.gain.linearRampToValueAtTime(0.12, now + i * 0.08 + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.5);
      o.connect(g).connect(this.master);
      o.start(now + i * 0.08);
      o.stop(now + i * 0.08 + 0.6);
    });
  }

  /** A gull's call: two or three falling cries. */
  gullCall(vol = 1, pan = 0) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const p = ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.master);
    const n = 2 + Math.floor(Math.random() * 2);
    const base = 1250 + Math.random() * 400;
    for (let i = 0; i < n; i++) {
      const t = now + i * (0.32 + Math.random() * 0.08);
      const o = ctx.createOscillator();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(base * 1.25, t);
      o.frequency.exponentialRampToValueAtTime(base * 0.75, t + 0.26);
      const vib = ctx.createOscillator();
      vib.frequency.value = 28;
      const vg = ctx.createGain();
      vg.gain.value = 35;
      vib.connect(vg).connect(o.frequency);
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 1700;
      f.Q.value = 2.5;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(0.06 * vol, t + 0.04);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(f).connect(gn).connect(p);
      o.start(t); vib.start(t);
      o.stop(t + 0.32); vib.stop(t + 0.32);
    }
  }

  /** Wing beats as a gull takes off. */
  flap() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.11;
      const s = ctx.createBufferSource();
      s.buffer = this.noise;
      s.playbackRate.value = 2.5;
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 900;
      const gn = ctx.createGain();
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(0.5 * (1 - i * 0.2), t + 0.02);
      gn.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
      s.connect(f).connect(gn).connect(this.master);
      s.start(t, Math.random() * 5, 0.12);
    }
  }

  /** One cricket chirp (three quick pulses). */
  cricket(vol: number, pan = 0) {
    if (!this.ctx || this.muted || vol <= 0.01) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const p = ctx.createStereoPanner();
    p.pan.value = pan;
    p.connect(this.master);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = 4300 + Math.random() * 400;
    const gn = ctx.createGain();
    gn.gain.value = 0;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.045;
      gn.gain.setValueAtTime(0, t);
      gn.gain.linearRampToValueAtTime(0.025 * vol, t + 0.008);
      gn.gain.linearRampToValueAtTime(0, t + 0.028);
    }
    o.connect(gn).connect(p);
    o.start(now);
    o.stop(now + 0.2);
  }

  /** 'all' = sounds and music, 'sounds' = no music, 'off' = silent. */
  setMode(mode: SoundMode) {
    this.muted = mode === 'off';
    this.musicOn = mode === 'all';
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(this.muted ? 0 : 0.9, now, 0.3);
    this.music.gain.setTargetAtTime(this.musicOn ? 1 : 0, now, 0.8);
    if (this.musicOn) this.nextBar = Math.max(this.nextBar, now + 0.5);
  }

  suspend(s: boolean) {
    if (!this.ctx) return;
    if (s) this.ctx.suspend();
    else this.ctx.resume();
  }
}
