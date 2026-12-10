"""game - the light loop's way into BossRipperPro's JavaScript sim from a Python repro. run(body) runs `body` as an ES module under
node with the game's own modules imported and a few helpers, and returns what it emit()s, as JSON. It asserts nothing: every
assertion is the repro's own.

Helpers inside body: Sim (sim.js), Voices (voices.js), STORY (story.json); quiet(hero, boss) a fight with the boss idle and the hero
unhurtable at x 0; tap(S, h, key) one step with a press (a, m, hv, u, d); idle(S, h, n) n steps of nothing; DT; emit(obj)."""
import json, subprocess, tempfile
from pathlib import Path

GAME = Path(__file__).resolve().parents[3]
PRELUDE = """
import fs from 'node:fs';
import * as Sim from '{g}/sim.js';
import * as Voices from '{g}/voices.js';
const STORY = JSON.parse(fs.readFileSync(new URL('{g}/story.json')));
const DT = 1 / 60;
function quiet(hero = 'Storm', boss = 'champion') {{
  const S = Sim.newState(); const h = Sim.addHero(S, {{ ch: Sim.ROSTER.findIndex(r => r.n === hero) }}); Sim.pickBoss(S, boss);
  Object.assign(S.boss, {{ state: 'idle', st: 0, rise: S.boss.rest, next: 999, supT: 999 }}); h.inv = 999; h.hp = h.maxHp = 99999; h.x = 0; h.face = 1;
  for (let i = 0; i < 10; i++) Sim.step(S, DT, {{ [h.id]: {{ pc: {{ ...h.pc }} }} }}); S.fx.length = 0; return {{ S, h }};
}}
const tap = (S, h, k) => Sim.step(S, DT, {{ [h.id]: {{ pc: {{ ...h.pc, [k]: (h.pc[k] || 0) + 1 }} }} }});
const idle = (S, h, n = 1) => {{ for (let i = 0; i < n; i++) Sim.step(S, DT, {{ [h.id]: {{ pc: {{ ...h.pc }} }} }}); }};
const emit = (o) => console.log('@@JSON@@' + JSON.stringify(o));
"""


def run(body, timeout=120):
    g = GAME.as_uri()
    with tempfile.TemporaryDirectory() as d:
        f = Path(d) / "r.mjs"
        f.write_text(PRELUDE.format(g=g) + "\n" + body, encoding="utf-8")
        p = subprocess.run(["node", str(f)], capture_output=True, text=True, timeout=timeout)
        out = [l for l in p.stdout.splitlines() if l.startswith("@@JSON@@")]
        if p.returncode != 0 or not out:
            raise RuntimeError("node failed (exit %s): %s" % (p.returncode, (p.stderr or p.stdout)[-1500:]))
        return json.loads(out[-1][8:])
