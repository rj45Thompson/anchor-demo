"""Do damage numbers stay in their lane? (AAA audit aaa-numbers-lane)

    py void-titan/polish/tools/numbers_probe.py OUT [boss] [secs]

For each of 1280x640, 920x1000 and 800x400 (touch) it starts a fight with three CPU allies against one boss (default vharaxis), its own hero walking in and hitting, waits
out the intro, then samples every 100 ms for `secs` (default 25) seconds. Each live number (.dmg) is checked against the HUD it must
stay out of: #party, #bossbar, #coinhud (any overlap of boxes) and the two banner lanes #warn / #warn2 while they show (the number
must not be painted ABOVE the banner: pointer-events is none on numbers, so paint order is compared - z-index, then DOM order).
Prints one row per size, saves a frame at the worst moment, exits 1 on any violation, 2 if a fight could not start, 3 on a page error.
One headless browser, closed at the end.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (920, 1000, False), (800, 400, True)]
START = """async([hero,boss,cpus])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);if(ch<0)return 'no hero '+hero;
 const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(!m.pickBoss(A.S,boss))return 'pick failed';return 'ok'}"""
SAMPLE = """()=>{const box=e=>{if(!e)return null;const b=e.getBoundingClientRect();return b.width&&b.height?{t:b.top,b:b.bottom,l:b.left,r:b.right}:null};
 const hud=['#party','#bossbar','#coinhud'].map(s=>[s,box(document.querySelector(s))]).filter(x=>x[1]);
 const ban=['#warn','#warn2'].map(s=>document.querySelector(s)).filter(e=>e&&+getComputedStyle(e).opacity>.3&&e.textContent.trim());
 const out={n:0,hud:{},over:0};
 for(const d of document.querySelectorAll('.dmg')){if(d.style.display!=='block'||+d.style.opacity<.25)continue;const b=box(d);if(!b)continue;out.n++;
  for(const [s,h] of hud){const w=Math.min(b.r,h.r)-Math.max(b.l,h.l),v=Math.min(b.b,h.b)-Math.max(b.t,h.t);if(w>2&&v>2){out.hud[s]=(out.hud[s]||0)+1;out.ex=out.ex||{s,txt:d.textContent,op:d.style.opacity,age:d._t,d:b,h}}}
  for(const e of ban){const bb=box(e);if(!bb)continue;const cx=(b.l+b.r)/2,cy=(b.t+b.b)/2;
   if(cx>bb.l&&cx<bb.r&&cy>bb.t&&cy<bb.b){const zd=+getComputedStyle(d).zIndex||0,zb=+getComputedStyle(e).zIndex||0;if(zd>zb||(zd===zb&&(e.compareDocumentPosition(d)&Node.DOCUMENT_POSITION_FOLLOWING)))out.over++}}}
 return out}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    boss = sys.argv[2] if len(sys.argv) > 2 else "vharaxis"
    secs = int(sys.argv[3]) if len(sys.argv) > 3 else 25
    srv, url = serve(); errors = []; bad = 0; rows = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                res = pg.evaluate(START, ["Storm", boss, 3])
                if res != "ok": print("FAILED", boss, res); sys.exit(2)
                pg.wait_for_function("!document.getElementById('cinema').classList.contains('showName')", timeout=30000)
                seen, hud, over, worst, shot, ex = 0, {}, 0, 0, False, None
                for i in range(secs * 10):
                    # clear-view (RJ 12-13): only the local hero's numbers are drawn, so the probe's hero walks to the boss and keeps hitting
                    if i % 5 == 0:
                        x = pg.evaluate("__sbf.app.S.heroes[0].x")
                        for k, on in (("d", x < -1.5), ("a", x > 1.5)): (pg.keyboard.down if on else pg.keyboard.up)(k)
                        pg.keyboard.press("f" if i % 25 else "g")
                    s = pg.evaluate(SAMPLE)
                    seen += s["n"]; over += s["over"]
                    if s.get("ex") and not ex: ex = s["ex"]
                    for k, v in s["hud"].items(): hud[k] = hud.get(k, 0) + v
                    score = s["over"] + sum(s["hud"].values())
                    if score > worst:
                        worst = score; pg.screenshot(path=str(out / f"numbers_{w}x{h}.png")); shot = True
                    pg.wait_for_timeout(100)
                pg.screenshot(path=str(out / f"last_{w}x{h}.png"))   # a frame to read even when nothing broke
                row = {"size": f"{w}x{h}", "boss": boss, "number_samples": seen, "over_banner": over, "in_hud": hud, "frame": shot, "first": ex}
                rows.append(row); print(json.dumps(row))
                if over or hud or seen == 0: bad += 1
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    (out / "numbers.json").write_text(json.dumps(rows, indent=1))
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL" if bad else "PASS", f"{bad} of {len(rows)} sizes break the lane (or saw no numbers)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()