// Live charting, held to music whose every note is known: synthesized plucks, a held
// note, a sung line, silence and noise. The charter is fed the samples and what it
// writes is compared with what was played.
//   node jukebox/tests/live.test.mjs
import { suite } from "./harness.mjs";
import { LIVE, createCharter, feed, tempoOf } from "../js/live.js";

const t = suite("live");
const SR = 48000;

// A pluck: fast attack, falling to a ring, harmonics like a string. `sing` makes a pure
// held tone with a little vibrato instead, the way a voice sits on a note.
function render(notes, seconds, { noise = 0 } = {}) {
  const out = new Float32Array(Math.round(seconds * SR));
  let seed = 12345;
  const rand = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x7fffffff - 0.5; };
  for (const n of notes) {
    const hz = 440 * Math.pow(2, (n.midi - 69) / 12);
    const start = Math.round(n.t * SR), len = Math.round(n.dur * SR);
    for (let i = 0; i < len && start + i < out.length; i++) {
      const s = i / SR;
      let env, v = 0;
      if (n.sing) {
        env = Math.min(1, s / 0.03) * Math.min(1, (n.dur - s) / 0.03);
        v = Math.sin(2 * Math.PI * hz * s + 0.3 * Math.sin(2 * Math.PI * 5.5 * s));
      } else {
        const ring = n.ring ?? 0.35;
        env = Math.min(1, s / 0.004) * (ring + (1 - ring) * Math.exp(-s / 0.09)) * Math.min(1, (n.dur - s) / 0.03);
        for (let h = 1; h <= 5; h++) v += Math.sin(2 * Math.PI * hz * h * s) / (h * h);
      }
      out[start + i] += (n.amp ?? 0.25) * env * v;
    }
  }
  if (noise) for (let i = 0; i < out.length; i++) out[i] += noise * rand();
  return out;
}

function chart(samples, chunk = 1024, options = {}) {
  const st = createCharter(SR, options);
  for (let i = 0; i < samples.length; i += chunk) feed(st, samples.subarray(i, i + chunk), i / SR);
  return st;
}

// Matches each played note to the gem nearest its start, within `tol` seconds.
function matched(notes, gems, tol = 0.03) {
  const firsts = gems.filter((g, i) => i === 0 || gems[i - 1].t !== g.t);
  const hits = notes.map((n) => firsts.find((g) => Math.abs(g.t - n.t) <= tol) || null);
  return { hits, found: hits.filter(Boolean).length, extra: firsts.length - hits.filter(Boolean).length };
}

// ---- notes are found where they were played, and nowhere else
const riff = [];
const melody = [60, 62, 64, 65, 67, 65, 64, 62, 60, 64, 67, 72, 67, 64, 60, 55];
melody.forEach((midi, i) => riff.push({ t: 1.0 + i * 0.5, dur: 0.42, midi }));
{
  const st = chart(render(riff, 10));
  const m = matched(riff, st.gems);
  t.check("every note played is charted within 30 ms", m.found === riff.length, `${m.found}/${riff.length}`);
  t.check("nothing is charted that was not played", m.extra === 0, `${m.extra} extra`);
  const offs = m.hits.filter(Boolean).map((g, i) => Math.abs(g.t - riff[i].t) * 1000);
  t.check("the typical timing error is under 12 ms", offs.sort((a, b) => a - b)[offs.length >> 1] < 12, offs.map((x) => x.toFixed(0)).join(","));
  // Up the scale moves right, down moves left, except where the lane bounces off an edge.
  let agree = 0, judged = 0;
  for (let i = 1; i < riff.length; i++) {
    const a = m.hits[i - 1], b = m.hits[i];
    if (!a || !b) continue;
    const up = riff[i].midi > riff[i - 1].midi;
    const atEdge = up ? a.lane === LIVE.lanes - 1 : a.lane === 0;
    if (atEdge) continue;
    judged++;
    if (up ? b.lane > a.lane : b.lane < a.lane) agree++;
  }
  t.check("lanes follow the melody's direction", judged >= 10 && agree / judged >= 0.85, `${agree}/${judged}`);
  t.check("every lane is a real lane", st.gems.every((g) => g.lane >= 0 && g.lane < LIVE.lanes));
  t.check("gems come out in time order", st.gems.every((g, i) => i === 0 || g.t >= st.gems[i - 1].t));
  t.check("ids run in order", st.gems.every((g, i) => g.id === i));
  t.check("short plucks are taps, not sustains", st.gems.every((g) => g.len === 0), st.gems.map((g) => g.len.toFixed(2)).join(","));
}

// ---- the same music fed in different chunk sizes charts the same
{
  const audio = render(riff, 10);
  const a = chart(audio, 128).gems.map((g) => `${g.t.toFixed(4)}:${g.lane}`).join(" ");
  const b = chart(audio, 4096).gems.map((g) => `${g.t.toFixed(4)}:${g.lane}`).join(" ");
  t.eq("the chart does not depend on how the sound arrives", a, b);
}

// ---- silence and hiss chart nothing
t.eq("silence charts nothing", chart(new Float32Array(SR * 4)).gems.length, 0);
t.eq("quiet hiss charts nothing", chart(render([], 4, { noise: 0.004 })).gems.length, 0);

// ---- a quiet song still charts: the threshold follows the music's own level
{
  const quiet = riff.map((n) => ({ ...n, amp: 0.03 }));
  const m = matched(quiet, chart(render(quiet, 10)).gems);
  t.check("a quiet song charts too", m.found >= riff.length - 1 && m.extra <= 1, `${m.found}/${riff.length}, ${m.extra} extra`);
}

// ---- a note that rings on becomes a sustain, about as long as it rings
{
  const held = [{ t: 1.0, dur: 0.4, midi: 60 }, { t: 1.5, dur: 1.4, midi: 64, ring: 0.9 }, { t: 3.2, dur: 0.4, midi: 67 }];
  const st = chart(render(held, 5));
  const m = matched(held, st.gems);
  t.check("the held note is charted", !!m.hits[1]);
  t.check("it is a sustain about as long as it rang", m.hits[1] && m.hits[1].len > 1.0 && m.hits[1].len <= 1.45, m.hits[1] && m.hits[1].len.toFixed(2));
  t.check("the next note is still charted after it", !!m.hits[2]);
}

// ---- a big accent is struck as a chord
{
  const accents = riff.slice(0, 8).map((n, i) => ({ ...n, amp: i === 5 ? 0.9 : 0.12 }));
  const st = chart(render(accents, 6));
  const chords = st.gems.filter((g) => g.chordSize > 1);
  t.check("the accent is a two-lane chord", chords.length === 2 && Math.abs(chords[0].t - accents[5].t) < 0.03, JSON.stringify(chords.map((g) => [g.t.toFixed(2), g.lane])));
  t.check("a chord's lanes are two apart", chords.length === 2 && Math.abs(chords[0].lane - chords[1].lane) === 2);
}

// ---- tempo
t.near("120 bpm notes read as 120", chart(render(riff, 10)).bpm, 120, 1);
{
  const slow = melody.map((midi, i) => ({ t: 1.0 + i * (60 / 95), dur: 0.4, midi }));
  t.near("95 bpm notes read as 95", chart(render(slow, 14)).bpm, 95, 1);
}
t.eq("too few notes give no tempo", tempoOf([0, 0.5, 1]), null);

// ---- the singer's line
{
  const sung = [{ t: 1.0, dur: 0.8, midi: 69, sing: true, amp: 0.3 }, { t: 2.2, dur: 0.6, midi: 64, sing: true, amp: 0.3 }];
  const st = chart(render(sung, 4));
  t.eq("two sung notes give two notes for the singer", st.vocals.length, 2);
  const [a, b] = st.vocals;
  t.check("the first is A4", a && Math.abs(a.midi - 69) <= 0.5, a && a.midi);
  t.check("the second is E4", b && Math.abs(b.midi - 64) <= 0.5, b && b.midi);
  t.check("they start when they were sung", a && b && Math.abs(a.t - 1.0) < 0.1 && Math.abs(b.t - 2.2) < 0.1, a && b && `${a.t.toFixed(2)} ${b.t.toFixed(2)}`);
  t.check("they end when the singing stopped", a && b && Math.abs(a.end - 1.8) < 0.12 && Math.abs(b.end - 2.8) < 0.12, a && b && `${a.end.toFixed(2)} ${b.end.toFixed(2)}`);
  t.check("vocal notes are in time order", st.vocals.every((v, i) => i === 0 || v.t >= st.vocals[i - 1].end - 1e-9));
}
{
  // A sung note is a note on the highway too, where it starts; where it fades out is not.
  const sung = [{ t: 1.0, dur: 0.8, midi: 69, sing: true, amp: 0.3 }, { t: 2.2, dur: 0.6, midi: 64, sing: true, amp: 0.3 }];
  const st = chart(render(sung, 4));
  const firsts = st.gems.filter((g, i) => i === 0 || st.gems[i - 1].t !== g.t);
  t.check("a sung note is charted where it starts", sung.every((n) => firsts.some((g) => Math.abs(g.t - n.t) < 0.03)), firsts.map((g) => g.t.toFixed(2)).join(","));
  t.check("a note fading out is not a new note", firsts.length === sung.length, firsts.map((g) => g.t.toFixed(2)).join(","));
}
{
  // A sustain that rings into the next note is cut short of it, so it can be let go of.
  const ring = [{ t: 1.0, dur: 1.2, midi: 64, ring: 0.95 }, { t: 1.7, dur: 0.4, midi: 64 }];
  const st = chart(render(ring, 3));
  const [a, b] = st.gems;
  t.check("the next note is charted", !!b && Math.abs(b.t - 1.7) < 0.03, b && b.t);
  t.check("the sustain before it ends at least a gap short of it", !!a && !!b && a.t + a.len <= b.t - LIVE.minGap + 1e-9, a && b && `${a.t.toFixed(2)}+${a.len.toFixed(2)} vs ${b.t.toFixed(2)}`);
}
t.eq("plucked chords with no steady pitch give the singer nothing to sing", chart(render(riff.map((n) => ({ ...n, dur: 0.12 })), 10)).vocals.length, 0);

// ---- the end of the song
{
  const st = chart(render(riff, 18));
  const lastEnd = riff[riff.length - 1].t + riff[riff.length - 1].dur;
  t.check("six seconds of silence after the music ends the song where the music stopped", st.ended !== null && Math.abs(st.ended - lastEnd) < 0.15, String(st.ended));
  t.eq("silence before any music is not an ending", chart(new Float32Array(SR * 10)).ended, null);
}

// ---- refusals
{
  let threw = false;
  try { createCharter(0); } catch { threw = true; }
  t.check("a sample rate of 0 is refused", threw);
  threw = false;
  try { createCharter(SR, { frame: 1000 }); } catch { threw = true; }
  t.check("a frame that is not a power of two is refused", threw);
}

t.done();
