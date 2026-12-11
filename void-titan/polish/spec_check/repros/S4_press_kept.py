from game import run
r = run("""
const { S, h } = quiet(); h.x = 10; idle(S, h, 2); tap(S, h, 'a'); const dur = h.act.dur;
while (h.act && h.act.t < dur - 0.08) idle(S, h); tap(S, h, 'hv'); let n = 0;
while (!(h.act && h.act.w === 2) && n < 30) { idle(S, h); n++; }
emit({ heavy: !!(h.act && h.act.w === 2), steps: n });
""")
assert r["heavy"] and r["steps"] <= 6, "a heavy pressed 0.08 s before a swing ended did not come out right after it: %s" % r
