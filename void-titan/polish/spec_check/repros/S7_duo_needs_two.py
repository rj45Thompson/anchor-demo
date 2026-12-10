from game import run
r = run("""
function two() { const S = Sim.newState(); const ids = ['Storm', 'Blade'].map(n => Sim.addHero(S, { ch: Sim.ROSTER.findIndex(r => r.n === n) }));
  Sim.pickBoss(S, 'champion'); Object.assign(S.boss, { state: 'idle', st: 0, rise: S.boss.rest, next: 999, supT: 999 });
  ids.forEach((h, i) => { h.inv = 999; h.hp = h.maxHp = 99999; h.x = i ? 1 : -1; h.face = i ? -1 : 1 }); for (let i = 0; i < 10; i++) Sim.step(S, DT, {}); return [S, ids]; }
const press = (h, k) => ({ [h.id]: { pc: { ...h.pc, [k]: (h.pc[k] || 0) + 1 } } });
let [S, [a, b]] = two(); let hp = S.boss.hp; Sim.step(S, DT, { ...press(a, 'hv'), ...press(b, 'hv') }); for (let i = 0; i < 60; i++) Sim.step(S, DT, {}); const together = hp - S.boss.hp;
[S, [a, b]] = two(); hp = S.boss.hp; Sim.step(S, DT, press(a, 'hv')); for (let i = 0; i < 60; i++) Sim.step(S, DT, {}); const one = hp - S.boss.hp;
emit({ together, one });
""")
assert r["together"] > 2 * r["one"], "two heroes' heavies together (%s) pay no more than twice one hero's heavy (%s)" % (r["together"], r["one"])
