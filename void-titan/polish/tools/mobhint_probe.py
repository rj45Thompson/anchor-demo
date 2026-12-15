"""guard-hint-over-heroes: the shield hint must teach without hiding the fight.

    py void-titan/polish/tools/mobhint_probe.py [--shots DIR]

A fresh-hint profile, a forced brood wave, the fight held still; at 1280x640, 800x400 and 920x1000 the #mobhint box is measured
against every standing hero's body box and every shield-bearer's body box on screen. FAIL if it covers any of them, or if it is
not drawn at all. One headless Chromium, one page at a time.
"""
import sys, threading, http.server, socketserver, functools
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import menu_flow   # its Walker takes the player's own path: title, hub, Boss Gate, hero, boss

GAME = Path(__file__).resolve().parents[2]; ROOT = GAME.parent
SHOTS = Path(sys.argv[sys.argv.index("--shots") + 1]) if "--shots" in sys.argv else None
if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True)

MEASURE = """() => {
  const S = __sbf.app.S, v = __sbf.view, el = document.querySelector('#mobhint');
  if (!el || el.hidden || getComputedStyle(el).display === 'none') return {hint: null};
  const r = el.getBoundingClientRect();
  // body box: 1.2 world units wide, from the feet to 2.4 up (the hint itself is anchored 2.6 over a shield-bearer's feet)
  const box = (x, y, name) => { const a = v.mobScreen(x - .6, y + 2.4), b = v.mobScreen(x + .6, y); return {name, x0: a[0], y0: a[1], x1: b[0], y1: b[1]}; };
  const bodies = [...S.heroes.filter((h) => !h.down).map((h, i) => box(h.x, h.y, 'hero ' + i)),
                  ...(S.mobs || []).filter((m) => m.k === 'shield').map((m, i) => box(m.x, m.y, 'guard ' + i))];
  const area = (p, b) => Math.round(Math.max(0, Math.min(p.right, b.x1) - Math.max(p.left, b.x0)) * Math.max(0, Math.min(p.bottom, b.y1) - Math.max(p.top, b.y0)));
  const hud = ['#party', '#tutor', '#bossbar', '#team'].map((s) => document.querySelector(s)).filter((e) => e && !e.hidden && e.getClientRects().length)
    .map((e) => { const q = e.getBoundingClientRect(); return {name: '#' + e.id, x0: q.left, y0: q.top, x1: q.right, y1: q.bottom}; });
  const mk = document.querySelector('#mobmark'), mr = mk && !mk.hidden ? mk.getBoundingClientRect() : null;
  const parts = mr ? [r, mr] : [r], hit = [];
  // the words must cover nothing; the small arrow sits at the guard by design, so only its overlap is reported (arrowPx), not failed
  let arrowPx = 0, pipPx = 0;
  // guard-arrow-on-pips: the arrow covers none of the pips it points at. Each visible pip's own screen box, from the drawn scene
  const cam = v.showcase.camera, at = (p, dy) => { const q = p.clone(); q.y += dy; q.project(cam); return [(q.x + 1) / 2 * innerWidth, (1 - q.y) / 2 * innerHeight]; };
  const pips = [...__sbfMinions.debug.objs.values()].flatMap((o) => o.pips.filter((p) => p.visible).map((p) => { const c = at(p.position, 0), r2 = Math.abs(c[1] - at(p.position, .15)[1]); return {x0: c[0] - r2, y0: c[1] - r2, x1: c[0] + r2, y1: c[1] + r2}; }));
  if (mr) for (const b of pips) pipPx += area(mr, b);
  if (mr && !pips.length) hit.push({name: 'no-pips-to-measure', px: 1});
  for (const b of [...bodies, ...hud]) { const px = area(r, b); if (px > 0) hit.push({name: b.name, px, box: [b.x0, b.y0, b.x1, b.y1].map(Math.round)}); if (mr && b.name[0] !== '#') arrowPx += area(mr, b); }
  // hint-orphan-word: a wrapped hint never leaves one short word alone on its last line (last line >= 40 % of the longest line)
  { const rg = document.createRange(); rg.selectNodeContents(el); const rows = {}; for (const q of rg.getClientRects()) { if (q.width < 1) continue; const k = Math.round(q.top / 4); rows[k] = (rows[k] || 0) + q.width; } const ws = Object.keys(rows).map(Number).sort((a, b) => a - b).map((k) => rows[k]);
    if (ws.length > 1 && ws[ws.length - 1] < .4 * Math.max(...ws)) hit.push({name: 'orphan-word', px: 1, lines: ws.map(Math.round)}); }
  if (r.left < 0 || r.top < 0 || r.right > innerWidth || r.bottom > innerHeight) hit.push({name: 'offscreen', px: 1});
  if (pipPx > 0) hit.push({name: 'arrow-on-pips', px: pipPx});
  // the arrow points at a guarded shield-bearer: its tip is within 40 px of that bearer's highest pip (the bearer may be walking between frames)
  if (mr) { const near = [...__sbfMinions.debug.objs.values()].filter((o) => o.pips.length && o.pips[0].visible).some((o) => { const a = at(o.pips[1].position, .15); return Math.hypot((mr.left + mr.right) / 2 - a[0], mr.bottom - a[1]) < 40; });
    if (!near) hit.push({name: 'arrow-adrift', px: 1}); }
  return {hint: [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)], arrow: !!mr, vw: innerWidth, vh: innerHeight, bodies: bodies.length, hit};
}"""


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    from playwright.sync_api import sync_playwright
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    bad = 0; errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        for w, h, tut in ((1280, 640, True), (800, 400, True), (920, 1000, True), (1280, 640, False), (800, 400, False)):   # False: the tutorial card is up as well
            ctx = br.new_context(viewport={"width": w, "height": h})
            ctx.add_init_script("localStorage.setItem('sbf-title-seen','1')" + (";localStorage.setItem('brp-learn','{\"tut\":1}')" if tut else ""))
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
            walk = menu_flow.Walker(pg, "mobhint", errors)
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(800)
            walk.start_solo_fight()
            pg.wait_for_function("__sbf.app.S.phase==='play'&&__sbf.app.S.boss.state!=='intro'", timeout=25000)
            pg.evaluate("import('./sim.js').then(m=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.next=999;m.forceAttack(S,'brood')})")
            pg.wait_for_function("(__sbf.app.S.mobs||[]).some(m=>m.k==='shield')", timeout=8000)
            pg.wait_for_function("(()=>{const e=document.querySelector('#mobhint');return e&&!e.hidden})()", timeout=6000)
            worst = {}; shown = 0; tops = []
            for i in range(10):   # 3 s of the hint, as played
                pg.wait_for_timeout(300)
                m = pg.evaluate(MEASURE)
                if m["hint"] is None: continue
                shown += 1; tops.append(m["hint"][1])
                for hh in m["hit"]:
                    worst[hh["name"]] = max(worst.get(hh["name"], 0), hh["px"])
                    if SHOTS and "box" in hh and not (SHOTS / f"hit_{w}x{h}{'' if tut else '_tutorial'}.png").exists():
                        pg.screenshot(path=str(SHOTS / f"hit_{w}x{h}{'' if tut else '_tutorial'}.png"))
                        print("  sample", i, hh, "hint", m["hint"])
                if i == 3 and SHOTS: pg.screenshot(path=str(SHOTS / f"mobhint_{w}x{h}{'' if tut else '_tutorial'}.png"))
            # mobhint-probe-flake: a shield-bearer still dropping in (where the flake caught it) is never taught over
            pg.evaluate("window.__air=setInterval(()=>__sbf.app.S.mobs.forEach(m=>{if(m.k==='shield'){m.x=-6.2;m.y=6.3;m.vy=0}}),4)"); pg.wait_for_timeout(500)
            if pg.evaluate("['#mobhint','#mobmark'].some(s=>!document.querySelector(s).hidden)"): worst["shown while the bearer is in the air"] = 1
            pg.evaluate("clearInterval(window.__air);__sbf.app.S.mobs.forEach(m=>{m.y=0;m.vy=0})"); pg.wait_for_timeout(100)
            # step 3: the guard breaks -> words and arrow both go
            pg.evaluate("__sbf.app.S.mobs.forEach(m=>{m.guard=0})"); pg.wait_for_timeout(600)
            left = pg.evaluate("['#mobhint','#mobmark'].filter(s=>!document.querySelector(s).hidden)")
            if left: worst["still shown after the guard broke " + ",".join(left)] = 1
            fail = not shown or bool(worst)
            bad += fail
            print("FAIL" if fail else "PASS", f"{w}x{h}{'' if tut else ' with tutorial'} shown {shown}/10, hint top {min(tops) if tops else None}..{max(tops) if tops else None}, covered px {worst}")
            ctx.close()
        br.close()
    if errors: print("FAIL page errors", errors[:3]); bad += 1
    sys.exit(1 if bad else 0)


main()
