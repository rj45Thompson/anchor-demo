"""Does the boss intro name card sit on the boss bar? (AAA audit aaa-center-stack, backlog boss-namecard-overlap)

    py void-titan/polish/tools/namecard_probe.py OUT [boss ...]

For each of 1280x640, 920x1000 and 800x400 (touch) and each boss (default vharaxis, knight, champion) it starts a fight with
three CPU allies, waits for the intro name card (#cinema.showName), and samples every 150 ms while the card shows: the boxes of
the card's two text lines (.cinKick, .cinName) against the boss bar's parts (#bossname, the HP bar, #effects chips, #team).
Prints one row per run with the worst vertical overlap in px, saves a top crop of the first card frame, and exits 1 if any run
overlaps, 2 if a fight could not be started, 3 on a page error. One headless browser, closed at the end.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (920, 1000, False), (800, 400, True)]
START = """async([hero,boss,cpus])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);if(ch<0)return 'no hero '+hero;
 const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(!m.pickBoss(A.S,boss))return 'pick failed';return 'ok'}"""
SAMPLE = """()=>{const r=e=>{if(!e)return null;const b=e.getBoundingClientRect();return b.width&&b.height?{t:b.top,b:b.bottom,l:b.left,r:b.right}:null};
 const on=document.getElementById('cinema').classList.contains('showName');
 const card=[...document.querySelectorAll('#cinema .cinKick,#cinema .cinName')].map(r).filter(Boolean);
 const bar=['#bossname','#bossbar .bar','#effects','#team'].map(s=>[s,r(document.querySelector(s))]).filter(x=>x[1]);
 let worst=0,hit='';for(const c of card)for(const [s,b] of bar){const w=Math.min(c.r,b.r)-Math.max(c.l,b.l),h=Math.min(c.b,b.b)-Math.max(c.t,b.t);
  if(w>0&&h>0&&h>worst){worst=h;hit=s}}
 const bb=r(document.getElementById('bossbar'));return {on,worst:Math.round(worst),hit,cardTop:card.length?Math.round(card[0].t):null,barBottom:bb?Math.round(bb.b):null}}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    bosses = sys.argv[2:] or ["vharaxis", "knight", "champion"]
    srv, url = serve(); errors = []; bad = 0; rows = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                for boss in bosses:
                    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                    pg = ctx.new_page()
                    pg.on("pageerror", lambda e: errors.append(str(e)))
                    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                    res = pg.evaluate(START, ["Storm", boss, 3])
                    if res != "ok": print("FAILED", boss, res); sys.exit(2)
                    pg.wait_for_function("document.getElementById('cinema').classList.contains('showName')", timeout=15000)
                    pg.wait_for_timeout(500)   # the card's .45 s fade-in
                    worst, hit, first, n = 0, "", None, 0
                    for _ in range(40):
                        s = pg.evaluate(SAMPLE)
                        if not s["on"]: break
                        n += 1
                        if first is None:
                            first = s
                            pg.screenshot(path=str(out / f"card_{boss}_{w}x{h}.png"), clip={"x": 0, "y": 0, "width": w, "height": min(h, 300)})
                        if s["worst"] > worst: worst, hit = s["worst"], s["hit"]
                        pg.wait_for_timeout(150)
                    row = {"size": f"{w}x{h}", "boss": boss, "samples": n, "overlap_px": worst, "with": hit,
                           "card_top": first and first["cardTop"], "bar_bottom": first and first["barBottom"]}
                    rows.append(row); print(json.dumps(row))
                    if worst > 0 or n == 0: bad += 1
                    ctx.close()
        finally:
            br.close(); srv.shutdown()
    (out / "namecard.json").write_text(json.dumps(rows, indent=1))
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL" if bad else "PASS", f"{bad} of {len(rows)} runs overlap (or never showed the card)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
