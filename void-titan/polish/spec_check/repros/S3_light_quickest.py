from game import run
r = run("""
const slow = [];
for (const h of Sim.ROSTER.filter(r => r.melee)) { const L = Sim.attackData(h, 0, false), M = Sim.attackData(h, 1), H = Sim.attackData(h, 2);
  if (!(L.a0 < M.a0 && L.a0 < H.a0)) slow.push([h.n, L.a0, M.a0, H.a0]); }
emit({ slow });
""")
assert not r["slow"], "light is not the quickest to come out (hero, light, medium, heavy startup s): %s" % r["slow"]
