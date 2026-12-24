'use client';
import { usePrefs } from '@/store/prefs';

// HabiTara's sound: warm, tactile, minimal. Everything is synthesised here from sine partials, filtered noise and a short
// generated room reverb, so there are no recordings, no licences to track, and nothing to download.
// Optional by design: nothing plays until the person chooses sound (the opening's first screen, or Settings).
//
// Palette: felt piano, soft harmonics, muted wood, paper, a quiet room, a wheelchair that rolls with the actual movement.
// The motif ("the way home") is an original D-major phrase: D4 F#4 A4 E4 ... resolving A4 F#4 D4 over a soft D chord.

export type Sfx =
  | 'tap' | 'wood' | 'tick' | 'settle' | 'reject' | 'undo' | 'redo' | 'fold' | 'start' | 'obstruct' | 'complete' | 'pencil' | 'confirm' | 'reset'
  | 'nav-overview' | 'nav-home' | 'nav-rehearse' | 'nav-day' | 'nav-care' | 'nav-instructions' | 'nav-review' | 'nav-settings' | 'nav-help';

type Layers = Record<'room' | 'fan' | 'day' | 'night', GainNode>;
const COOLDOWN: Partial<Record<Sfx, number>> = { tap: 90, wood: 120, tick: 120, settle: 200, reject: 400, undo: 160, redo: 160, fold: 500, pencil: 300, confirm: 400 };
const N = (n: number) => 440 * Math.pow(2, (n - 69) / 12);   // midi to Hz
const D4 = 62, E4 = 64, Fs4 = 66, A4 = 69, B3 = 59, D3 = 50, A3 = 57, D5 = 74, E5 = 76, Fs5 = 78;

class Manager {
  private ctx: AudioContext | null = null;
  private master!: GainNode; private bus = {} as Record<'ui' | 'music' | 'env', GainNode>;
  private reverb!: ConvolverNode; private wet!: GainNode;
  private noise!: AudioBuffer;
  private last = new Map<string, number>();
  private lastAny = 0;
  private active = 0;
  private roll: { src: AudioBufferSourceNode; gain: GainNode; filt: BiquadFilterNode } | null = null;
  private env: { nodes: AudioNode[]; layers: Layers; timers: ReturnType<typeof setTimeout>[] } | null = null;
  private minute = 15 * 60;
  private started = false;

  get enabled() { return usePrefs.getState().sound; }
  get running() { return !!this.ctx && this.ctx.state === 'running'; }

  /** Must be called from a user gesture. Safe to call repeatedly. */
  unlock(): boolean {
    if (typeof window === 'undefined') return false;
    try {
      if (!this.ctx || this.ctx.state === 'closed') this.build();
      if (this.ctx!.state === 'suspended') void this.ctx!.resume();
      this.listen();
      return true;
    } catch { return false; }
  }

  private build() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const c = (this.ctx = new AC());
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.connect(c.destination);
    this.master = c.createGain(); this.master.connect(comp);
    for (const k of ['ui', 'music', 'env'] as const) { this.bus[k] = c.createGain(); this.bus[k].connect(this.master); }
    // a small warm room: exponentially decaying noise, about 1.6 s
    const len = Math.floor(c.sampleRate * 1.6), ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2); }
    this.reverb = c.createConvolver(); this.reverb.buffer = ir; this.wet = c.createGain(); this.wet.gain.value = 0.22;
    this.reverb.connect(this.wet); this.wet.connect(this.master);
    const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = nb.getChannelData(0);
    let b = 0; for (let i = 0; i < nd.length; i++) { b = (b + 0.02 * (Math.random() * 2 - 1)) / 1.02; nd[i] = b * 3.2; }   // brown-ish noise
    this.noise = nb;
    this.apply();
  }

  private listening = false;
  private listen() {
    if (this.listening) return; this.listening = true;
    // pause with the page, recover after the browser suspends the context
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.hidden) void this.ctx.suspend(); else if (this.enabled) void this.ctx.resume();
    });
    const resume = () => { if (this.ctx && this.ctx.state === 'suspended' && this.enabled && !document.hidden) void this.ctx.resume(); };
    window.addEventListener('pointerdown', resume, { passive: true }); window.addEventListener('keydown', resume);
    usePrefs.subscribe(() => this.apply());
  }

  /** Volumes follow preferences, with smooth ramps (never a click). */
  apply() {
    if (!this.ctx) return;
    const p = usePrefs.getState(), t = this.ctx.currentTime, on = p.sound ? 1 : 0;
    this.master.gain.setTargetAtTime(on * p.vMaster, t, 0.08);
    this.bus.ui.gain.setTargetAtTime(p.vUi, t, 0.08); this.bus.music.gain.setTargetAtTime(p.vMusic, t, 0.08); this.bus.env.gain.setTargetAtTime(p.vEnv, t, 0.15);
    if (!p.sound) this.stopRoll(true);
  }

  private ok(name: string, ms = 0) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return false;
    const now = performance.now(), prev = this.last.get(name) ?? -1e9;
    if (now - prev < ms) return false;
    if (name === 'tap' && now - this.lastAny < 160) return false;       // a button that already has its own sound stays single
    if (name !== 'tap') this.lastAny = now;
    this.last.set(name, now); return true;
  }
  private voice<T extends AudioNode>(nodes: T[], life: number) {          // tracked so nothing accumulates
    this.active++; const c = this.ctx!;
    setTimeout(() => { for (const n of nodes) try { n.disconnect(); } catch { /* gone */ } this.active--; }, (life + 0.3) * 1000);
    void c;
  }

  // ---------------------------------------------------------------- voices
  private felt(freq: number, at: number, dur = 1.6, vel = 0.5, to: 'music' | 'ui' = 'music') {
    const c = this.ctx!, out = c.createGain(), lp = c.createBiquadFilter(), nodes: AudioNode[] = [out, lp];
    lp.type = 'lowpass'; lp.frequency.value = 1500 + vel * 1800; out.gain.value = 0;
    out.gain.setValueAtTime(0, at); out.gain.linearRampToValueAtTime(vel * 0.5, at + 0.012); out.gain.exponentialRampToValueAtTime(0.0008, at + dur);
    [[1, 1], [2, 0.34], [3, 0.12], [4.01, 0.05]].forEach(([m, g]) => {
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sine'; o.frequency.value = freq * m; og.gain.value = g * (m > 1 ? 1 : 1);
      og.gain.setValueAtTime(g, at); og.gain.exponentialRampToValueAtTime(0.001, at + dur * (m === 1 ? 1 : 0.45));
      o.connect(og); og.connect(lp); o.start(at); o.stop(at + dur + 0.1); nodes.push(o, og);
    });
    const h = c.createBufferSource(), hg = c.createGain(), hf = c.createBiquadFilter();                 // the felt hammer
    h.buffer = this.noise; hf.type = 'bandpass'; hf.frequency.value = Math.min(2200, freq * 3); hf.Q.value = 0.8;
    hg.gain.setValueAtTime(vel * 0.18, at); hg.gain.exponentialRampToValueAtTime(0.0005, at + 0.05);
    h.connect(hf); hf.connect(hg); hg.connect(lp); h.start(at, Math.random()); h.stop(at + 0.08); nodes.push(h, hg, hf);
    lp.connect(out); out.connect(this.bus[to]); const s = c.createGain(); s.gain.value = 0.6; out.connect(s); s.connect(this.reverb); nodes.push(s);
    this.voice(nodes, dur);
  }
  private harmonic(freq: number, at: number, vel = 0.3) {                    // soft guitar harmonic
    const c = this.ctx!, g = c.createGain(), o = c.createOscillator(), o2 = c.createOscillator();
    o.type = 'sine'; o.frequency.value = freq * 2; o2.type = 'sine'; o2.frequency.value = freq * 3.01;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel * 0.3, at + 0.006); g.gain.exponentialRampToValueAtTime(0.0006, at + 1.8);
    const g2 = c.createGain(); g2.gain.value = 0.22; o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.bus.music); g.connect(this.reverb);
    o.start(at); o2.start(at); o.stop(at + 2); o2.stop(at + 2); this.voice([g, o, o2, g2], 1.8);
  }
  private tap(freq: number, at: number, vel = 0.5, dur = 0.12, to: 'ui' | 'env' = 'ui') {      // muted wood
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain(), n = c.createBufferSource(), nf = c.createBiquadFilter(), ng = c.createGain();
    o.type = 'triangle'; o.frequency.setValueAtTime(freq * 1.25, at); o.frequency.exponentialRampToValueAtTime(freq, at + 0.03);
    g.gain.setValueAtTime(vel * 0.5, at); g.gain.exponentialRampToValueAtTime(0.0005, at + dur);
    nf.type = 'bandpass'; nf.frequency.value = 1100; nf.Q.value = 0.9; ng.gain.setValueAtTime(vel * 0.25, at); ng.gain.exponentialRampToValueAtTime(0.0004, at + 0.03);
    n.buffer = this.noise; o.connect(g); g.connect(this.bus[to]); g.connect(this.reverb); n.connect(nf); nf.connect(ng); ng.connect(this.bus[to]);
    o.start(at); o.stop(at + dur + 0.05); n.start(at, Math.random()); n.stop(at + 0.05); this.voice([o, g, n, nf, ng], dur);
  }
  private paper(at: number, dur = 0.22, vel = 0.5, f0 = 3200, f1 = 1400) {
    const c = this.ctx!, n = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    n.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + dur);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vel * 0.6, at + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.001, at + dur);
    n.connect(f); f.connect(g); g.connect(this.bus.ui); n.start(at, Math.random()); n.stop(at + dur + 0.05); this.voice([n, f, g], dur);
  }
  private chord(notes: number[], at: number, vel = 0.4, dur = 2.4, gap = 0.035) { notes.forEach((m, i) => this.felt(N(m), at + i * gap, dur, vel * (1 - i * 0.06))); }

  // ---------------------------------------------------------------- public sound events
  sfx(name: Sfx) {
    if (!this.ok(name, COOLDOWN[name] ?? 80) || this.active > 14) return;
    const t = this.ctx!.currentTime + 0.005;
    switch (name) {
      case 'tap': this.tap(520, t, 0.35, 0.07); break;
      case 'wood': this.tap(330, t, 0.55, 0.14); break;
      case 'tick': this.tap(660, t, 0.4, 0.06); break;
      case 'settle': this.tap(170, t, 0.7, 0.18); this.tap(130, t + 0.07, 0.35, 0.2); break;
      case 'reject': this.tap(120, t, 0.6, 0.22); this.tap(105, t + 0.09, 0.45, 0.26); break;
      case 'undo': this.tap(520, t, 0.35, 0.08); this.tap(390, t + 0.07, 0.35, 0.1); break;
      case 'redo': this.tap(390, t, 0.35, 0.08); this.tap(520, t + 0.07, 0.35, 0.1); break;
      case 'fold': this.paper(t, 0.34, 0.5, 2600, 900); this.paper(t + 0.16, 0.26, 0.35, 3400, 1500); break;
      case 'start': this.felt(N(D4), t, 1.2, 0.4, 'ui'); this.felt(N(A4), t + 0.14, 1.5, 0.45, 'ui'); break;
      case 'obstruct': this.tap(98, t, 0.8, 0.45); this.felt(N(D3 - 2), t + 0.02, 1.4, 0.22, 'ui'); break;
      case 'complete': this.chord([D3 + 12, A3 + 12, Fs4, A4], t, 0.38, 2.2, 0.05); break;
      case 'pencil': this.paper(t, 0.14, 0.45, 4200, 2400); this.paper(t + 0.1, 0.12, 0.35, 4600, 2600); break;
      case 'confirm': this.felt(N(A4), t, 1.0, 0.35, 'ui'); this.felt(N(D5), t + 0.09, 1.3, 0.32, 'ui'); break;
      case 'reset': this.paper(t, 0.32, 0.4, 900, 3200); this.felt(N(A4), t + 0.34, 1.2, 0.3, 'ui'); this.felt(N(D4), t + 0.5, 1.8, 0.3, 'ui'); break;
      case 'nav-overview': this.felt(N(D4), t, 1.2, 0.34, 'ui'); this.felt(N(A4), t + 0.17, 1.6, 0.34, 'ui'); break;
      case 'nav-home': this.paper(t, 0.3, 0.45, 2000, 1200); this.tap(260, t + 0.2, 0.4, 0.12); break;
      case 'nav-rehearse': this.felt(N(D4), t, 0.9, 0.3, 'ui'); this.felt(N(Fs4), t + 0.1, 0.9, 0.3, 'ui'); this.felt(N(A4), t + 0.2, 1.4, 0.32, 'ui'); break;
      case 'nav-day': this.tap(880, t, 0.35, 0.05); this.tap(880, t + 0.22, 0.28, 0.05); this.felt(N(D5), t + 0.4, 1.2, 0.22, 'ui'); break;
      case 'nav-care': this.felt(N(A4), t, 0.9, 0.3, 'ui'); this.felt(N(E5), t + 0.1, 1.2, 0.26, 'ui'); break;
      case 'nav-instructions': this.paper(t, 0.26, 0.4, 3000, 1600); this.paper(t + 0.12, 0.2, 0.3, 3600, 2000); break;
      case 'nav-review': this.felt(N(E4), t, 0.9, 0.3, 'ui'); this.felt(N(Fs4), t + 0.12, 0.9, 0.3, 'ui'); this.felt(N(D4), t + 0.26, 1.6, 0.34, 'ui'); break;
      case 'nav-settings': this.tap(700, t, 0.4, 0.05); break;
      case 'nav-help': this.felt(N(E5), t, 0.8, 0.25, 'ui'); break;
    }
  }

  /** The motif. 'open' asks the question; 'resolve' answers it. */
  motif(kind: 'open' | 'resolve' | 'full', delay = 0) {
    if (!this.ok('motif-' + kind, 600)) return;
    const t = this.ctx!.currentTime + 0.02 + delay;
    const open = () => [D4, Fs4, A4, E4].forEach((m, i) => this.felt(N(m), t + i * 0.62, 2.4, 0.42 - i * 0.03));
    const resolve = (at: number) => { [A4, Fs4, D4].forEach((m, i) => this.felt(N(m), at + i * 0.6, 2.6, 0.4)); this.chord([D3, A3, Fs4 - 12 + 12], at + 1.9, 0.3, 3.6, 0.08); this.harmonic(N(D4), at + 2.2, 0.3); };
    if (kind === 'open') open(); else if (kind === 'resolve') resolve(t); else { open(); resolve(t + 2.8); }
  }
  /** A sparse accompaniment for the film: a few felt notes under the voice-less story. */
  bed(at = 0) {
    if (!this.ok('bed', 2000)) return;
    const t = this.ctx!.currentTime + 0.02 + at;
    [[D3, 0], [A3, 1.6], [Fs4 - 12, 3.2], [B3, 5.0], [D3, 7.2]].forEach(([m, d]) => this.felt(N(m), t + d, 4, 0.18));
    [[Fs5, 4.1], [E5, 5.2], [D5, 6.3]].forEach(([m, d]) => this.harmonic(N(m - 12), t + d, 0.22));
  }

  // ---------------------------------------------------------------- the wheelchair
  /** Called every frame while the chair moves; speed in cm/s. Rolling stops when speed reaches zero. */
  rolling(speedCms: number) {
    if (!this.ctx || !this.enabled || this.ctx.state !== 'running') return;
    if (speedCms < 2) { this.stopRoll(); return; }
    const c = this.ctx, t = c.currentTime;
    if (!this.roll) {
      const src = c.createBufferSource(), gain = c.createGain(), filt = c.createBiquadFilter();
      src.buffer = this.noise; src.loop = true; filt.type = 'bandpass'; filt.Q.value = 0.9; gain.gain.value = 0;
      src.connect(filt); filt.connect(gain); gain.connect(this.bus.env); src.start(0, Math.random());
      this.roll = { src, gain, filt };
    }
    const k = Math.min(1, speedCms / 120);
    this.roll.gain.gain.setTargetAtTime(0.05 + 0.16 * k, t, 0.06);
    this.roll.filt.frequency.setTargetAtTime(180 + 520 * k, t, 0.08);
  }
  stopRoll(hard = false) {
    if (!this.roll || !this.ctx) return;
    const r = this.roll, t = this.ctx.currentTime; this.roll = null;
    r.gain.gain.cancelScheduledValues(t); r.gain.gain.setTargetAtTime(0, t, hard ? 0.02 : 0.12);
    setTimeout(() => { try { r.src.stop(); r.src.disconnect(); r.filt.disconnect(); r.gain.disconnect(); } catch { /* done */ } }, hard ? 150 : 700);
  }

  // ---------------------------------------------------------------- the house breathing
  /** Layered ambience that follows the simulated clock. Layers cross-fade; seeking never adds sources. */
  environment(on: boolean) {
    if (!on) { this.stopEnv(); return; }
    if (!this.ctx || this.env || !this.enabled) return;
    const c = this.ctx, nodes: AudioNode[] = [], layers = {} as Layers;
    const layer = (key: keyof typeof layers, f: number, type: BiquadFilterType, q: number) => {
      const s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
      s.buffer = this.noise; s.loop = true; fl.type = type; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
      s.connect(fl); fl.connect(g); g.connect(this.bus.env); s.start(0, Math.random() * 1.5); nodes.push(s, fl, g); layers[key] = g;
    };
    layer('room', 220, 'lowpass', 0.5); layer('fan', 360, 'bandpass', 1.4); layer('day', 2600, 'highpass', 0.4); layer('night', 5200, 'bandpass', 8);
    this.env = { nodes, layers, timers: [] };
    this.setMinute(this.minute); this.schedule();
  }
  private stopEnv() {
    const e = this.env; if (!e || !this.ctx) return; this.env = null;
    e.timers.forEach(clearTimeout); const t = this.ctx.currentTime;
    Object.values(e.layers).forEach((g) => g.gain.setTargetAtTime(0, t, 0.3));
    setTimeout(() => e.nodes.forEach((n) => { try { if ('stop' in n) (n as AudioBufferSourceNode).stop(); n.disconnect(); } catch { /* done */ } }), 1600);
  }
  setMinute(minute: number) {
    this.minute = minute;
    const e = this.env; if (!e || !this.ctx) return;
    const h = minute / 60, t = this.ctx.currentTime, sm = (a: number, b: number, v: number) => { const x = Math.max(0, Math.min(1, (v - a) / (b - a))); return x * x * (3 - 2 * x); };
    const day = sm(5.5, 7.5, h) * (1 - sm(17.5, 19.5, h)), mid = sm(10, 12, h) * (1 - sm(15, 17, h)), night = 1 - sm(4.5, 6, h) + sm(19, 21, h);
    e.layers.room.gain.setTargetAtTime(0.5, t, 0.6);
    e.layers.fan.gain.setTargetAtTime(0.05 + 0.1 * mid, t, 0.8);
    e.layers.day.gain.setTargetAtTime(0.012 * day, t, 0.8);
    e.layers.night.gain.setTargetAtTime(0.01 * Math.min(1, night), t, 0.8);
  }
  private schedule() {      // morning birds: a few soft two-note calls, not a loop
    const e = this.env; if (!e) return;
    const next = () => {
      if (!this.env || !this.ctx) return;
      const h = this.minute / 60;
      if (h > 5.8 && h < 10 && this.ctx.state === 'running' && this.enabled && this.active < 10) {
        const t = this.ctx.currentTime + 0.02, base = 1800 + Math.random() * 1400;
        [0, 0.13, 0.27].forEach((d, i) => this.chirp(base * (i === 1 ? 1.2 : 1), t + d));
      }
      this.env.timers.push(setTimeout(next, 5000 + Math.random() * 7000));
    };
    e.timers.push(setTimeout(next, 2500));
  }
  private chirp(f: number, at: number) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.setValueAtTime(f, at); o.frequency.exponentialRampToValueAtTime(f * 1.25, at + 0.07);
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(0.03, at + 0.01); g.gain.exponentialRampToValueAtTime(0.0003, at + 0.1);
    o.connect(g); g.connect(this.bus.env); o.start(at); o.stop(at + 0.12); this.voice([o, g], 0.12);
  }

  /** Short, quiet sample so the Settings sliders can be judged by ear. */
  preview(bus: 'ui' | 'music' | 'env') {
    if (!this.unlock()) return;
    setTimeout(() => { if (bus === 'ui') this.sfx('confirm'); else if (bus === 'music') this.motif('open'); else { const t = this.ctx!.currentTime; [0, 0.14, 0.28].forEach((d, i) => this.chirp(2400 * (i === 1 ? 1.2 : 1), t + d)); this.tap(300, t + 0.6, 0.4, 0.2, 'env'); } }, 60);
  }

  dispose() { this.stopRoll(true); this.stopEnv(); if (this.ctx) { void this.ctx.close(); this.ctx = null; } this.started = false; }
  get debugActive() { return this.active; }
  get state() { return this.ctx?.state ?? 'none'; }
}

export const audio = new Manager();
if (typeof window !== 'undefined') (window as unknown as { __habitaraAudio: Manager }).__habitaraAudio = audio;
