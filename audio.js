// The sound: one recording of the whole piece, played along with the picture.
const LEAD = .4, CLICK = .2, END = 66.9;   // the file begins with a click, CLICK s in, and the piece itself LEAD s in
const url = new URL('./assets/sound/tower.m4a', import.meta.url);
let bytes, ctx, out, buf, shift = 0, now = null;   // now: what is playing, { src, g, at }: at = the time of ctx at which t would be 0
export let on = false;
const fetched = () => bytes ??= fetch(url).then(r => { if (!r.ok) throw Error(`${r.status} ${url}`); return r.arrayBuffer(); }).catch(e => { bytes = null; throw e; });
export const fetchEarly = () => fetched().catch(() => {});
const drop = (p, s) => { p.g.gain.cancelScheduledValues(ctx.currentTime); p.g.gain.setValueAtTime(p.g.gain.value, ctx.currentTime); p.g.gain.linearRampToValueAtTime(0, ctx.currentTime + s); p.src.stop(ctx.currentTime + s + .02); };
const late = () => ctx.outputLatency || ctx.baseLatency || 0;   // from the clock of ctx to the ear
const from = (t, s) => {   // play so that what is heard now belongs to t
  const g = ctx.createGain(), src = ctx.createBufferSource(), c = ctx.currentTime + .03, u = Math.max(0, t + .03 + late()); src.buffer = buf; src.connect(g).connect(out);
  g.gain.setValueAtTime(0, c); g.gain.linearRampToValueAtTime(1, c + s); src.start(c, u + LEAD + shift); if (now) drop(now, s); now = { src, g, at: c - u };
};
export const turnOn = async () => {   // from a press only; resolves when there is something to hear
  ctx ??= new AudioContext(); const awake = ctx.resume();
  if (!buf) {
    const b = await fetched(); buf = await ctx.decodeAudioData(b.slice(0)); bytes = null;
    const x = buf.getChannelData(0), n = LEAD * buf.sampleRate; let k = 0; for (let i = 1; i < n; i++) if (Math.abs(x[i]) > Math.abs(x[k])) k = i; shift = k / buf.sampleRate - CLICK;
    out = ctx.createGain(); out.connect(ctx.destination);
  }
  await awake; on = true;
};
export const turnOff = () => { on = false; if (now) drop(now, .25); now = null; };
export const follow = (t, held) => {   // every frame: starts, keeps with the picture, stops
  if (!on || !buf) return;
  if (held || t < 0 || t >= END) { if (now) drop(now, .1); now = null; return; }
  if (ctx.state !== 'running') return;
  if (!now) return from(t, t < .1 ? .01 : .25);
  if (Math.abs(ctx.currentTime - late() - now.at - t) > .08) from(t, .06);
};
export const hush = hidden => { if (ctx && on) hidden ? ctx.suspend() : ctx.resume(); };
export const info = () => ({ on, state: ctx?.state, shift, late: ctx && late(), t: now && ctx.currentTime - late() - now.at, rate: ctx?.sampleRate, length: buf?.duration });
