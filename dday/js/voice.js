// D-Day's voices: crew calls on the interphone. Recorded lines come from voice/ (see CREDITS.md) and every one of them is played
// through the headset: a mic click, 300-3000 Hz, hard compression, a little static, a click off. This file has its own AudioContext
// and takes only mute and volume from sound.js. A call with no recording that fits it is text on the plates and nothing else.
import {newSender, stepSender, clockOf, SEND} from './rules.js';

const LOUD = {quiet: 0.175, normal: 0.45, loud: 0.68};   // trimmed 6 dB with the rest of the sound
const SPOT = {range: 1500, gap: 6.5, same: 16};
const HOURS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

// which recording fits a fighter at p, if any. A clip's hour must be the fighter's hour; a clip that says high or low must match that too.
export function clipFor(clips, p, last = {}) {
  const at = clockOf(p), hour = HOURS.indexOf(at.split(' ')[0]), level = / (high|low)$/.exec(at)?.[1] || 'level';
  const fit = clips.filter((c) => c.hour === hour && (!c.level || c.level === level));
  fit.sort((a, b) => (last[a.id] || 0) - (last[b.id] || 0));
  return fit[0] || null;
}

export function makeVoice(sound) {
  let ctx = null, out, chain, noise, clips = [], playing = null, sender = newSender(), battle = null;
  let jamWant = 0, spotWait = 3, clock = 0, lit = null, hits = 0, burning = false, swears = 0, yellAt = 0;
  const bufs = new Map(), used = {}, spoken = {}, stats = {played: [], clicks: 0};
  const manifest = fetch(new URL('../voice/clips.json', import.meta.url))
    .then((r) => (r.ok ? r.json() : [])).then((list) => { clips = list; }).catch(() => {});

  function build() {
    ctx = new AudioContext();
    out = ctx.createGain(); out.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -32; comp.knee.value = 4; comp.ratio.value = 14; comp.attack.value = 0.002; comp.release.value = 0.12;
    const trim = ctx.createGain(); trim.gain.value = 0.85;
    const band = [['highpass', 300], ['highpass', 300], ['lowpass', 3000], ['lowpass', 3000]].map(([type, f]) => {
      const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = 0.707; return n;
    });
    band.reduce((a, b) => (a.connect(b), b));
    band[3].connect(comp); comp.connect(trim); trim.connect(out);
    chain = band[0];
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    manifest.then(() => {
      for (const c of clips) fetch(new URL(`../voice/${c.file}`, import.meta.url))
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => ctx.decodeAudioData(b)).then((b) => bufs.set(c.id, b)).catch((e) => console.error('D-Day voice ' + c.id + ' did not load', e));
    });
  }
  const wake = () => { if (!ctx) build(); };
  addEventListener('pointerdown', wake);
  addEventListener('keydown', wake);

  function click(t, gain) {
    stats.clicks++;
    const s = ctx.createBufferSource(); s.buffer = noise;
    const g = ctx.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
    s.connect(g); g.connect(chain); s.start(t, Math.random(), 0.05);
  }
  // key the mic, say it, let go. One man at a time: false if somebody is already talking or the recording is not in yet.
  function play(c) {
    const buf = bufs.get(c.id);
    if (!ctx || ctx.state !== 'running' || !buf || (playing && playing > ctx.currentTime) || sound.muted) return false;
    const t = ctx.currentTime + 0.02, on = t + 0.09, off = on + buf.duration;
    click(t, 0.5);
    const hiss = ctx.createBufferSource(); hiss.buffer = noise; hiss.loop = true;
    const hg = ctx.createGain(); hg.gain.setValueAtTime(0.0001, t); hg.gain.linearRampToValueAtTime(0.022, t + 0.03);
    hg.gain.setValueAtTime(0.022, off + 0.05); hg.gain.linearRampToValueAtTime(0.0001, off + 0.12);
    hiss.connect(hg); hg.connect(chain); hiss.start(t); hiss.stop(off + 0.14);
    const s = ctx.createBufferSource(); s.buffer = buf; s.connect(chain); s.start(on);
    click(off + 0.1, 0.35);
    playing = off + 0.35;
    used[c.id] = clock;
    stats.played.push(c.id);
    return true;
  }
  const byKey = (key) => {
    const fit = clips.filter((c) => c.key === key);
    fit.sort((a, b) => (used[a.id] || 0) - (used[b.id] || 0));
    return fit[0] || null;
  };

  function light(id) {
    if (id === lit) return;
    lit = id;
    for (const b of document.querySelectorAll('#stations button')) b.classList.toggle('call', b.dataset.st === id);
  }

  return {
    stats,
    get sender() { return sender; },
    get state() { return ctx?.state || 'off'; },
    hold(on) { if (ctx) (on ? ctx.suspend() : ctx.resume()); },   // a hidden tab: the headset goes quiet too
    get clips() { return clips; },
    loaded: () => bufs.size,
    // one frame. Returns the calls to put on the plates: [{who, text}]. said: the text calls the rules made this frame.
    step(b, dt, S, coop, said) {
      if (b !== battle) { battle = b; sender = newSender(); spotWait = 3; hits = 0; burning = false; yellAt = 0; }
      const on = S.mode === 'play';
      if (ctx) {
        if (on && ctx.state === 'suspended') ctx.resume();
        if (S.mode === 'pause' && ctx.state === 'running') ctx.suspend();
        out.gain.value = sound.muted ? 0 : LOUD[sound.volume] ?? 0.9;
      }
      if (!on) { light(null); return []; }
      clock += dt;
      if (jamWant > clock) { const clip = byKey('jam'); if (clip) { playing = null; if (play(clip)) jamWant = 0; } } else jamWant = 0;
      const calls = [];
      // lines of the rules' own that a recording says word for word, or near enough
      for (const c of said) {
        const t = c.text || '';
        // the jam's line keeps its own words on the plate; the recording under it is a real crewman shouting
        if (/jammed/.test(t)) { jamWant = clock + 6; continue; }   // wanted for a few seconds: the recording or the audio may not be ready on the frame it is called
        if (/son of a bitch|shooting the shit|Goddammit, \w+ o'clock|he got close|cocksucker|Christ almighty|the fuck off us/i.test(t) && ++swears % 3 === 2) yellAt = clock + 2.6;
        const key = /^Pilot to crew\. Test your guns/.test(t) ? 'start' : /^Bombardier has the ship/.test(t) ? 'bombrun' : /^(Got him|Scratch one|You got him)|is on fire, he is finished|is out of it/.test(t) ? 'kill' : /I see a chute/.test(t) ? 'chute' : /bail out!|is (falling|going down)|There goes/i.test(t) ? 'falling' : null;
        const clip = key && clock - (spoken[key] || -99) > 5 && byKey(key);
        // the plate shows the words the man on the recording says
        if (clip && play(clip)) { spoken[key] = clock; c.who = clip.who; c.text = clip.text; }
      }
      const also = (key, gap) => {
        const clip = clock - (spoken[key] || -99) > gap && byKey(key);
        if (clip && play(clip)) { spoken[key] = clock; calls.push({who: clip.who, text: clip.text}); return true; }
        return false;
      };
      if (b.phase === 'run') {
        if (!burning && b.damage >= 70 && also('enginefire', 0)) burning = true;
        if (yellAt && clock >= yellAt) { yellAt = 0; also('yell', 40); }
        if (b.hits > hits + 4 && also('hitting', 25)) hits = b.hits;
      }
      if (!coop) {
        const c = stepSender(sender, b, dt, S.next || S.station);
        light(S.moving > 0 ? null : sender.to);
        if (c) {
          const clip = byKey(c.key);
          calls.push(clip && play(clip) ? {who: clip.who, text: clip.text} : {who: c.who, text: c.text});
        }
      }
      // somebody sees a fighter and says where he is
      spotWait -= dt;
      if (b.phase === 'run' && spotWait <= 0) {
        const seen = b.enemies.filter((e) => e.state === 'run' && e.prey == null && Math.hypot(...e.p) < SPOT.range).sort((x, y) => Math.hypot(...x.p) - Math.hypot(...y.p));
        for (const e of seen) {
          const clip = clipFor(clips.filter((c) => (!c.kind || c.kind === e.kind) && (!used[c.id] || clock - used[c.id] > SPOT.same)), e.p, used);
          if (clip && play(clip)) { calls.push({who: clip.who, text: clip.text}); spotWait = SPOT.gap; break; }
        }
        // nobody has a recording for where he is: a shout that fits anywhere
        if (spotWait <= 0 && seen.length) also('wave', 30);
        if (spotWait <= 0) spotWait = 0.5;
      }
      return calls;
    },
  };
}
