// All of it is made on the spot: a low chord that sinks as you do, a quiet pulse, and small bright notes for what you catch.
const SCALE = [0, 3, 5, 7, 10], note = (n: number) => 110 * 2 ** ((SCALE[((n % 5) + 5) % 5] + 12 * Math.floor(n / 5)) / 12);
export class Sound {
  private c?: AudioContext; private out!: GainNode; private echo!: GainNode; private hum!: BiquadFilterNode; private jet!: GainNode; private deep!: GainNode; private hiss!: AudioBuffer; private beat = 0; private at = 0; on = true;
  start() {
    try {
      if (this.c) { void this.c.resume(); return; } const c = this.c = new AudioContext(), out = this.out = c.createGain(), lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 6; out.gain.value = this.on ? 0.8 : 0; out.connect(lim).connect(c.destination);
      this.echo = c.createGain(); const d = c.createDelay(1), fb = c.createGain(), lp = c.createBiquadFilter(); d.delayTime.value = 0.33; fb.gain.value = 0.42; lp.frequency.value = 2600; this.echo.gain.value = 0.35; this.echo.connect(d).connect(lp).connect(fb).connect(d); lp.connect(out);
      const n = c.sampleRate * 2; this.hiss = c.createBuffer(1, n, c.sampleRate); const h = this.hiss.getChannelData(0); for (let i = 0; i < n; i++) h[i] = Math.random() * 2 - 1;
      this.hum = c.createBiquadFilter(); this.hum.type = 'lowpass'; this.hum.frequency.value = 300; this.hum.Q.value = 3; const hg = c.createGain(); hg.gain.value = 0.13; this.hum.connect(hg).connect(out);
      for (const [f, t] of [[55, -5], [55, 6], [82.41, 3], [110, -3], [130.81, 4]]) { const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = t; const g = c.createGain(); g.gain.value = f > 100 ? 0.25 : 0.5; o.connect(g).connect(this.hum); o.start(); }
      const loop = (freq: number, q: number) => { const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.hiss; s.loop = true; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = 0; s.connect(f).connect(g).connect(out); s.start(); return g; }; this.jet = loop(420, 0.7); this.deep = loop(70, 0.9); this.at = c.currentTime + 0.1;
    } catch { /* silence is fine */ }
  }
  mute(on: boolean) { this.on = on; if (this.c) this.out.gain.setTargetAtTime(on ? 0.8 : 0, this.c.currentTime, 0.05); }
  /** near: 0 far away to 1 at the edge */
  update(near: number, power: number, playing: boolean) {
    const c = this.c; if (!c || c.state !== 'running') return; const t = c.currentTime; this.hum.frequency.setTargetAtTime(playing ? 420 - 260 * near : 240, t, 0.3); this.jet.gain.setTargetAtTime(playing ? 0.03 + 0.07 * power : 0, t, 0.08); this.deep.gain.setTargetAtTime(playing ? 0.9 * near * near : 0.05, t, 0.2);
    // the pulse slows down as time does
    while (playing && this.at < t + 0.12) { const n = this.beat++, bass = n % 4 === 0; this.tone(bass ? note(-5 + [0, 0, 3, 2][(n >> 4) % 4]) : note([5, 8, 7, 9, 6, 10, 7, 8][n % 8] + [0, 0, 3, 2][(n >> 4) % 4]), this.at, bass ? 0.13 : 0.028, bass ? 0.32 : 0.16, bass ? 'triangle' : 'square', !bass); this.at += 0.19 + 0.14 * near; }
    if (this.at < t) this.at = t + 0.05;
  }
  private tone(f: number, when: number, v: number, len: number, type: OscillatorType = 'sine', wet = false, to = f) { const c = this.c; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f, when); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, when + len); g.gain.setValueAtTime(0.0001, when); g.gain.exponentialRampToValueAtTime(v, when + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, when + len); o.connect(g); g.connect(this.out); if (wet) g.connect(this.echo); o.start(when); o.stop(when + len + 0.02); }
  private noise(v: number, len: number, f0: number, f1: number) { const c = this.c; if (!c) return; const t = c.currentTime, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.hiss; f.type = 'lowpass'; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + len); }
  play(k: string, combo = 0) {
    const c = this.c; if (!c) return; const t = c.currentTime;
    if (k === 'data') { this.tone(note(10 + Math.min(12, combo)), t, 0.13, 0.35, 'sine', true); this.tone(note(15 + Math.min(12, combo)), t, 0.04, 0.2, 'triangle', true); }
    else if (k === 'core') [10, 12, 14, 17].forEach((n, i) => this.tone(note(n), t + i * 0.06, 0.13, 0.7, 'triangle', true)); else if (k === 'fix' || k === 'charge') [7, 10, 12].forEach((n, i) => this.tone(note(n), t + i * 0.08, 0.1, 0.5, 'sine', true));
    else if (k === 'graze') this.noise(0.12, 0.22, 5200, 900); else if (k === 'scrape') this.noise(0.16, 0.3, 1800, 300);
    else if (k === 'hit') { this.noise(0.75, 0.7, 2600, 60); this.tone(150, t, 0.4, 0.5, 'sine', false, 34); } else if (k === 'boost') { this.noise(0.4, 0.8, 300, 5200); this.tone(70, t, 0.3, 0.7, 'sawtooth', false, 210); }
    else if (k === 'warn' || k === 'open') [12, 15, 17].forEach((n, i) => this.tone(note(n), t + i * 0.13, 0.1, 0.6, 'sine', true)); else if (k === 'home') [5, 7, 9, 10, 12, 15].forEach((n, i) => this.tone(note(n), t + i * 0.11, 0.14, 2.4, 'triangle', true)); else if (k === 'end') { this.tone(220, t, 0.3, 3, 'sine', true, 24); this.noise(0.4, 2.6, 900, 40); }
  }
}
