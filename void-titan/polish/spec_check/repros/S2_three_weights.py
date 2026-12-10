from game import run
r = run("""
const got = {};
for (const k of ['a', 'm', 'hv']) { const { S, h } = quiet(); tap(S, h, k); got[k] = h.act && h.act.w; }
emit(got);
""")
assert (r["a"], r["m"], r["hv"]) == (0, 1, 2), "light/medium/heavy buttons start weights %s" % r
