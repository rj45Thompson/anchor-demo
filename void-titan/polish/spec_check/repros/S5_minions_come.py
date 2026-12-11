from game import run
r = run("""
const { S, h } = quiet(); Sim.forceAttack(S, 'brood'); idle(S, h, 120);
emit({ n: S.mobs.length });
""")
assert r["n"] > 0, "the Brood attack brought out no minions: %s" % r
