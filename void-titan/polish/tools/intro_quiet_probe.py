"""Is the boss intro the player's? (AAA audit aaa-cpu-super-moments)

    py void-titan/polish/tools/intro_quiet_probe.py OUT [ROOT]

For 1280x640 and 800x400 (touch) on Knight and Vharaxis it starts a fight with three CPU allies and, while boss.state is intro,
counts the CPU abilities that start (a cooldown that rises), then saves one frame 1.2 s into the intro. ROOT is the site to serve
(default: this repo), so the same probe shows before and after. Exit 1 if any ability started, 3 on a page error.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright

START = """async([boss])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
 __sbf.startLocal([m.ROSTER.findIndex(r=>r.n==='Storm')],3);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(!m.pickBoss(A.S,boss))return 'pick failed';
 const seen=new Map();window.__iq={casts:0,secs:0};const tick=()=>{const S=A.S;if(S.boss.state!=='intro')return;window.__iq.secs=S.boss.st;
  for(const h of S.heroes){const was=seen.get(h.id);if(h.cpu&&was)h.cd.forEach((c,i)=>{if(c>was[i]+.5)window.__iq.casts++});seen.set(h.id,h.cd.slice())}
  requestAnimationFrame(tick)};tick();return 'ok'}"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    root = Path(sys.argv[2]) if len(sys.argv) > 2 else Path(__file__).resolve().parents[3]

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, total = [], 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in [(1280, 640, False), (800, 400, True)]:
                for boss in ["knight", "vharaxis"]:
                    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                    pg = ctx.new_page()
                    pg.on("pageerror", lambda e: errors.append(str(e)))
                    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                    res = pg.evaluate(START, [boss])
                    if res != "ok": print("FAILED", boss, res); sys.exit(2)
                    pg.wait_for_timeout(1200)
                    pg.screenshot(path=str(out / f"intro_{boss}_{w}x{h}.png"))
                    pg.wait_for_function("__sbf.app.S.boss.state!=='intro'", timeout=30000)
                    q = pg.evaluate("window.__iq"); total += q["casts"]
                    print(json.dumps({"size": f"{w}x{h}", "boss": boss, "cpu_casts_in_intro": q["casts"], "intro_s": round(q["secs"], 1)}))
                    ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL" if total else "PASS", f"{total} CPU abilities started during boss intros")
    sys.exit(1 if total else 0)


if __name__ == "__main__":
    main()
