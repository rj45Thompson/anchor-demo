from game import run
r = run(r"""
const bad = [];
for (const h of Sim.ROSTER) { const s = STORY.heroes[h.n], t = [s.backstory, s.teamHook, s.unlockLine || ''].join(' ');
  const he = (t.match(/\b(he|him|his|himself)\b/gi) || []).length, she = (t.match(/\b(she|her|hers|herself)\b/gi) || []).length;
  const want = he > she ? 'm' : 'f', got = (Voices.VOICE[h.n] || {}).g; if (got !== want) bad.push([h.n, want, got]); }
emit({ bad });
""")
assert not r["bad"], "voice gender does not match the hero (name, story says, voice is): %s" % r["bad"]
