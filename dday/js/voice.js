// D-Day's voices: crew calls on the interphone. Recorded lines come from voice/ (see CREDITS.md) and every one of them is played
// through the headset: a mic click, 300-3000 Hz, hard compression, a little static, a click off. This file has its own AudioContext
// and takes only mute and volume from sound.js. A call with no recording that fits it is text on the plates and nothing else.
import {newSender, stepSender, clockOf, SEND} from './rules.js';
import {HOUSE} from './sound.js';

const LOUD = {quiet: 0.175, normal: 0.45, loud: 0.68};   // trimmed 6 dB with the rest of the sound
const SPOT = {range: 1500, gap: 6.5, same: 16};
// one voice on the radio at a time, with room between lines; a line is not repeated for a minute and a kind of line not twice within 8 s (jam shouts excepted);
// each recording comes in three tempi (voice/var, pitch kept) and no two in a row; each man's voice sits a little higher or lower; the headset filter shifts a little per call
const GAP = 0.4, SAME_LINE = 60, SAME_KIND = 8, DROP_AFTER = 3;
const CENTS = {TOP: -70, WAIST: 50, TAIL: 95, BALL: -95, PILOT: -35, GUNNER: 0};   // at most about one semitone
const PRIO = {hit: 3, spot: 2, chat: 1};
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
  const bufs = new Map(), used = {}, spoken = {}, lastKind = {}, lastVar = {}, queue = [], stats = {played: [], clicks: 0, dropped: 0, variants: [], log: []};
  let band = null, gate = null;
  sound.onmute = (m) => { if (gate) gate.gain.value = m ? 0 : HOUSE; };
  const manifest = fetch(new URL('../voice/clips.json', import.meta.url))
    .then((r) => (r.ok ? r.json() : [])).then((list) => { clips = list; }).catch(() => {});

  function build() {
    ctx = new AudioContext();
    out = ctx.createGain(); gate = ctx.createGain(); gate.gain.value = sound.muted ? 0 : HOUSE; out.connect(gate); gate.connect(ctx.destination);
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -32; comp.knee.value = 4; comp.ratio.value = 14; comp.attack.value = 0.002; comp.release.value = 0.12;
    const trim = ctx.createGain(); trim.gain.value = 0.85;
    band = [['highpass', 300], ['highpass', 300], ['lowpass', 3000], ['lowpass', 3000]].map(([type, f]) => {
      const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = 0.707; return n;
    });
    band.reduce((a, b) => (a.connect(b), b));
    band[3].connect(comp); comp.connect(trim); trim.connect(out);
    chain = band[0];
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    manifest.then(() => {
      const lines = clips.map((c) => fetch(new URL(`../voice/${c.file}`, import.meta.url))
        .then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
        .then((b) => ctx.decodeAudioData(b)).then((b) => bufs.set(c.id, b)).catch((e) => console.error('D-Day voice ' + c.id + ' did not load', e)));
      // the slower and faster takes of every line, one at a time once the lines themselves are in, so the first seconds of the fight do not pay for them (a missing one is simply not used)
      Promise.all(lines).then(async () => {
        for (const k of ['s', 'f']) for (const c of clips) {
          await new Promise((r) => setTimeout(r, 400));
          try { const r = await fetch(new URL(`../voice/var/${c.id}-${k}.mp3`, import.meta.url)); if (r.ok) bufs.set(c.id + '#' + k, await ctx.decodeAudioData(await r.arrayBuffer())); } catch { /* not used */ }
        }
      });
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
  const busy = () => !!(playing && playing > ctx.currentTime);
  function play(c) {
    if (!ctx || ctx.state !== 'running' || sound.muted || busy()) return false;
    const kind = c.key || 'spot', jam = c.key === 'jam';
    // not the same line within a minute, not the same kind of line within 8 s (a jam shout is always allowed)
    if (!jam && ((used[c.id] !== undefined && clock - used[c.id] < SAME_LINE) || clock - (lastKind[kind] ?? -99) < SAME_KIND)) return false;
    const have = [c.id, c.id + '#s', c.id + '#f'].filter((k) => bufs.has(k)), pool = have.filter((k) => k !== lastVar[c.id]);
    const pick = (pool.length ? pool : have)[Math.floor(Math.random() * (pool.length ? pool.length : have.length))];
    if (!pick) return false;
    const buf = bufs.get(pick); lastVar[c.id] = pick;
    const cents = CENTS[c.who] || 0, rate = 2 ** (cents / 1200), dur = buf.duration / rate;
    const r = (k) => 1 + (Math.random() * 2 - 1) * k;
    if (band) { const lo = 300 * r(0.08), hi = 3000 * r(0.08); band[0].frequency.value = band[1].frequency.value = lo; band[2].frequency.value = band[3].frequency.value = hi; }
    const t = ctx.currentTime + 0.02, on = t + 0.09 + (Math.random() - 0.5) * 0.02, off = on + dur, crackle = 0.022 * r(0.3);
    click(t, 0.5);
    const hiss = ctx.createBufferSource(); hiss.buffer = noise; hiss.loop = true;
    const hg = ctx.createGain(); hg.gain.setValueAtTime(0.0001, t); hg.gain.linearRampToValueAtTime(crackle, t + 0.03);
    hg.gain.setValueAtTime(crackle, off + 0.05); hg.gain.linearRampToValueAtTime(0.0001, off + 0.12);
    hiss.connect(hg); hg.connect(chain); hiss.start(t); hiss.stop(off + 0.14);
    const s = ctx.createBufferSource(); s.buffer = buf; s.detune.value = cents; s.connect(chain); s.start(on);
    click(off + 0.1 + (Math.random() - 0.5) * 0.02, 0.35);
    playing = off + 0.35 + GAP;
    used[c.id] = clock; lastKind[kind] = clock;
    stats.played.push(c.id); stats.variants.push(pick); stats.log.push({id: c.id, v: pick, who: c.who, on: ctx.currentTime + (on - ctx.currentTime), off, kind});
    return true;
  }
  // a line for the radio from outside (the crew chatter): it waits for the man on the air to finish and for the gap, and is dropped when it is 3 s old or its turn finds the
  // rules against it. A higher priority goes first.
  function radio(id, prio = PRIO.chat) {
    if (!id || !clips.length) return;
    queue.push({id, prio, born: clock});
  }
  function pump() {
    if (!ctx || !queue.length) return;
    for (let i = queue.length - 1; i >= 0; i--) if (clock - queue[i].born > DROP_AFTER) { queue.splice(i, 1); stats.dropped++; }
    if (busy()) return;
    queue.sort((a, b) => b.prio - a.prio || a.born - b.born);
    const q = queue.shift(), c = q && clips.find((x) => x.id === q.id);
    if (c && !play(c)) stats.dropped++;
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
    stats, radio, PRIO,
    get sender() { return sender; },
    get state() { return ctx?.state || 'off'; },
    hold(on) { if (ctx) (on ? ctx.suspend() : ctx.resume()); },   // a hidden tab: the headset goes quiet too
    get clips() { return clips; },
    loaded: () => clips.filter((c) => bufs.has(c.id)).length,   // the lines themselves, without their other takes
    takes: () => bufs.size,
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
        if (/jammed/i.test(t)) { jamWant = clock + 6; continue; }   // wanted for a few seconds: the recording or the audio may not be ready on the frame it is called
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
      pump();
      return calls;
    },
  };
}
