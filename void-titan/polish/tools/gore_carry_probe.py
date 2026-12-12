"""aaa-leftover-gore: nothing of the last fight lies on the floor of the next one.

    py void-titan/polish/tools/gore_carry_probe.py [out_dir]        (default polish/out/gore_carry)

A fight gets a bloodied floor and cut-off limbs, then the next one starts three ways (rematch after the end, another boss,
the training room). Right after each start the floor must be clean: 0 chunks, 0 deck splats, 0 drops. Exit 1 if it is not,
or on any page error. One headless Chromium, closed at the end.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "void-titan/polish/out/gore_carry"

READY = "window.__sbf&&window.__sbf.view&&window.__sbfGore"
START = """async([names,id])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
  const picks=names.map(n=>__sbf.ROSTER.findIndex(r=>r.n===n));__sbf.startLocal([picks[0]],2);
  await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(!m.pickBoss(A.S,id))return 'pick failed';return 'ok'}"""
TRAIN = """async([name])=>{const m=await import('./sim.js');const A=__sbf.app;const ch=__sbf.ROSTER.findIndex(r=>r.n===name);
  A.role='local';A.mode='training';A.training=true;__sbf.startLocal([ch],0,m.BOSSES[0].id);return 'ok'}"""


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, fails = [], []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640}, device_scale_factor=1)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)
            pg.goto(base); pg.wait_for_function(READY, timeout=60000)
            pg.evaluate("()=>localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))")
            pg.reload(); pg.wait_for_function(READY, timeout=60000)

            stats = lambda: pg.evaluate("()=>{const s=__sbfGore.debug.stats;return {chunks:s.chunks,deck:s.deck,drops:s.drops,stumps:s.stumps}}")

            def dirty():   # limbs off every hero and blood on the deck, then let it land
                pg.wait_for_timeout(2500)
                pg.evaluate("""()=>{const d=__sbfGore.debug;for(const h of __sbf.app.S.heroes){h.hp=h.maxHp;
                    for(const part of d.parts(h.id).slice(0,2))d.sever(h.id,part);d.hitHero(h.id,200)}}""")
                pg.wait_for_timeout(2500)
                return stats()

            def check(label):
                pg.wait_for_timeout(350)
                s = stats(); pg.screenshot(path=str(OUT / f"{label}.png"))
                bad = s["chunks"] or s["deck"] or s["drops"] or s["stumps"]
                print(("FAIL " if bad else "PASS ") + label, s)
                if bad: fails.append(label)
                pg.wait_for_timeout(3200); pg.screenshot(path=str(OUT / f"{label}_floor.png"))   # the camera is down on the deck by now

            def must(r):
                if r != "ok": print("FAILED:", r); sys.exit(2)

            must(pg.evaluate(START, [["Blade"], "champion"])); print("dirty", dirty())
            pg.screenshot(path=str(OUT / "first_fight.png"))
            pg.evaluate("()=>{__sbf.app.S.phase='end';__sbf.app.S.win=true}"); pg.wait_for_timeout(1200)
            must(pg.evaluate(START, [["Blade"], "champion"])); check("rematch")

            print("dirty", dirty())
            pg.evaluate("()=>{__sbf.app.S.phase='end';__sbf.app.S.win=false}"); pg.wait_for_timeout(1200)
            must(pg.evaluate(START, [["Zen"], "vharaxis"])); check("next_boss")

            print("dirty", dirty())
            must(pg.evaluate(TRAIN, ["Blade"])); check("training")
        finally:
            br.close(); srv.shutdown()
    for e in errors[:8]: print("page error:", e[:200])
    print("gore_carry_probe:", "FAIL" if fails or errors else "PASS", fails)
    sys.exit(1 if fails or errors else 0)


if __name__ == "__main__":
    main()
