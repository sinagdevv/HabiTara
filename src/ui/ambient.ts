// Original ambient sound for the opening: a soft sine pad and a few sparse bell notes, generated in the browser.
// Silent unless the person turns it on; created only from a user gesture.
let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;

export function startAmbient() {
  if (typeof window === 'undefined') return;
  try {
    ctx = ctx ?? new AudioContext();
    if (ctx.state === 'suspended') void ctx.resume();
    master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
    master.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 2.5);
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.connect(master);
    for (const f of [110, 164.81, 220, 277.18]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sine'; o.frequency.value = f; g.gain.value = 0.035;
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 0.07 + f / 4000; lg.gain.value = 0.012; lfo.connect(lg); lg.connect(g.gain); lfo.start();
      o.connect(g); g.connect(lp); o.start();
    }
    const scale = [440, 493.88, 554.37, 659.25, 739.99, 880], seq = [0, 3, 2, 4, 1, 5, 3, 2]; let i = 0;
    const bell = () => {
      if (!ctx || !master) return;
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.value = scale[seq[i++ % seq.length]];
      g.gain.setValueAtTime(0, ctx.currentTime); g.gain.linearRampToValueAtTime(0.05, ctx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 3.2);
      o.connect(g); g.connect(master); o.start(); o.stop(ctx.currentTime + 3.3);
    };
    timer = setInterval(bell, 2600);
  } catch { /* audio is optional */ }
}
export function stopAmbient() {
  if (timer) clearInterval(timer);
  timer = null;
  if (ctx && master) { master.gain.cancelScheduledValues(ctx.currentTime); master.gain.linearRampToValueAtTime(0, ctx.currentTime + 1.2); const c = ctx; setTimeout(() => { void c.close(); }, 1500); ctx = null; master = null; }
}
