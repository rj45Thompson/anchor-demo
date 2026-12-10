from game import run
r = run("""
const { S, h } = quiet(); const M = Sim.MOB.shield;
S.mobs.push({ id: 1, k: 'shield', x: -3, y: 0, vy: 0, vx: 0, face: 1, hp: M.hp, max: M.hp, cd: 99, wind: 0, hurt: 0, stun: 0, guard: M.guard });
const hp = S.boss.hp; tap(S, h, 'hv'); let i = 0; while (h.act && i++ < 90) idle(S, h); idle(S, h, 2);
emit({ lost: hp - S.boss.hp });
""")
assert r["lost"] == 0, "a heavy landed on the boss (%s damage) with a guarding minion 3 away" % r["lost"]
