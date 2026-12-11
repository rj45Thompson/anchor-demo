from game import run
r = run("""
const { S, h } = quiet('Storm', 'knight'); const P = Sim.platsOf('knight')[0]; h.x = (P[0] + P[1]) / 2; idle(S, h, 2);
tap(S, h, 'u'); idle(S, h, 72); const onTop = h.ground && Math.abs(h.y - P[2]) < 1e-6;
tap(S, h, 'd'); idle(S, h, 60); const dropped = h.ground && h.y === 0;
emit({ onTop, dropped, top: P[2] });
""")
assert r["onTop"], "a jump did not land the hero on the platform top: %s" % r
assert r["dropped"], "Down did not drop the hero through the platform: %s" % r
