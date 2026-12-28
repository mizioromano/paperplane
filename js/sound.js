// Suoni di carta sintetizzati: nessun file da scaricare.
let ctx, noise;
export function unlock() {
  try {
    ctx ??= new AudioContext(); ctx.resume();
    if (!noise) { noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  } catch { ctx = null; }
}
function burst(freq, q, vol, len, x = 0, to = freq) {
  if (!ctx || !noise) return;
  const t = ctx.currentTime, s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
  s.buffer = noise; f.type = 'bandpass'; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + len * .15); g.gain.exponentialRampToValueAtTime(1e-4, t + len); p.pan.value = Math.max(-1, Math.min(1, x));
  s.connect(f).connect(g).connect(p).connect(ctx.destination); s.start(t, Math.random() * .5, len + .02);
}
export const rustle = () => { burst(3800, .8, .12, .07); setTimeout(() => burst(5200, .8, .08, .05), 60); };
export const whoosh = v => burst(500, .7, Math.min(.35, v * .04), .35, 0, 1500);
export const tap = (v, x) => { const k = Math.min(1, v / 5); burst(1500 + 900 * Math.random(), 1.2, .08 + .4 * k, .035 + .03 * k, x); };
export const click = () => burst(2600, 4, .15, .025);
