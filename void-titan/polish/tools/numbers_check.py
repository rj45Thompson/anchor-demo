"""Damage numbers stay readable: two numbers spawned on the same spot in the same moment must not overlap, and a number that
rises to a hero's name tag must not cover it (AAA_BACKLOG numbers-stack, tag-numbers).

    py void-titan/polish/tools/numbers_check.py [out.png]

One headless Chromium: a local fight with no CPU heroes, so the only tag is yours. Three numbers are spawned on one spot, then
two more at the height of your tag. Reads the DOM rectangles of every .dmg and the .tag, saves a crop of the frame, and exits 1 if
any two numbers overlap or any number overlaps the tag.
"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
START = """async()=>{const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);await new Promise(r=>setTimeout(r,400));await __sbf.view.loadBoss('champion');
 const m=await import('./sim.js');if(!m.pickBoss(A.S,'champion'))return 'pick failed';await new Promise(r=>setTimeout(r,1500));A.S.paused=true;return 'ok'}"""
SPAWN = """()=>{const A=__sbf.app,h=A.S.heroes[0],V=__sbf.view;
 for(const t of ['68','38','CRIT 120'])V.play(['tx',t,h.x+2,h.y+1.4,0,'#fff',20]);
 for(const t of ['18','24'])V.play(['tx',t,h.x,h.y+2.9,0,'#fff',20]);return [h.x,h.y]}"""
RECTS = """()=>{const r=e=>{const b=e.getBoundingClientRect();return [b.left,b.top,b.right,b.bottom]};
 return {nums:[...document.querySelectorAll('.dmg')].filter(e=>e.style.display==='block').map(e=>({t:e.textContent,r:r(e)})),tag:[...document.querySelectorAll('.tag.me')].map(e=>r(e))}}"""


def hit(a, b): return a[0] < b[2] and b[0] < a[2] and a[1] < b[3] and b[1] < a[3]


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "void-titan/polish/out/numbers_check.png"

    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_context(viewport={"width": 1280, "height": 720}).new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({sound:false}))")
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0")
            pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
            st = pg.evaluate(START)
            if st != "ok": print("FAILED:", st); sys.exit(2)
            pg.evaluate(SPAWN)
            res = None;n_seen = 0
            for _ in range(6):   # the numbers rise and fade over .9 s: look at several moments, judge each
                pg.wait_for_timeout(60); res = pg.evaluate(RECTS);n_seen = max(n_seen, len(res["nums"]))
                bad = [(a["t"], b["t"]) for i, a in enumerate(res["nums"]) for b in res["nums"][i + 1:] if hit(a["r"], b["r"])]
                bad += [(a["t"], "TAG") for a in res["nums"] for t in res["tag"] if hit(a["r"], t)]
                if _ == 2 and res["tag"]:
                    out.parent.mkdir(parents=True, exist_ok=True); tr = res["tag"][0]
                    pg.screenshot(path=str(out), clip={"x": max(0, tr[0] - 160), "y": max(0, tr[1] - 150), "width": 420, "height": 260})
                if bad: break
        finally:
            br.close(); srv.shutdown()
    print(json.dumps(res)); print("tags", len(res["tag"]), "numbers seen", n_seen, "overlaps", bad, "errors", errors[:3], out)
    sys.exit(1 if bad or errors or not res["tag"] or n_seen < 2 else 0)


if __name__ == "__main__":
    main()
