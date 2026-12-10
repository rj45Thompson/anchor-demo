"""UC-SBF20 evidence: title, credits, hero select, boss select, shop (3D scene + keeper), pause and end screens with the
ancient-meets-high-tech theme, at 1280x720 and 800x400.
    py void-titan/polish/tools/theme_shots.py [--out DIR]
One headless Chromium, closed at the end. Exit 1 on any page error, console.error or HTTP >= 400."""
import sys, threading, http.server, socketserver, functools
from pathlib import Path
GAME = Path(__file__).resolve().parents[2]; ROOT = GAME.parent
OUT = Path(sys.argv[sys.argv.index("--out") + 1]) if "--out" in sys.argv else GAME / "polish" / "shots" / "theme"
OUT.mkdir(parents=True, exist_ok=True)

def main():
    from playwright.sync_api import sync_playwright
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for name, (w, h) in {"1280x720": (1280, 720), "800x400": (800, 400)}.items():
                pg = br.new_page(viewport={"width": w, "height": h})
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
                pg.on("response", lambda r: r.status >= 400 and errors.append(f"HTTP {r.status} {r.url}"))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")   # the first-visit title flight hides the card for 17 s
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfShop", timeout=30000); pg.wait_for_timeout(2500)
                def shot(n): pg.screenshot(path=str(OUT / f"{n}_{name}.png")); print(OUT / f"{n}_{name}.png")
                shot("title")
                pg.click("#bCredits"); pg.wait_for_function("document.querySelector('#crList').children.length>4", timeout=10000); pg.wait_for_timeout(600); shot("credits")
                pg.evaluate("()=>{const l=document.querySelector('#crList');l.scrollTop=l.scrollHeight}"); pg.wait_for_timeout(300); shot("credits_end")
                pg.click("#bCrBack"); pg.wait_for_timeout(600)
                pg.click("#bSolo"); pg.wait_for_timeout(3500); shot("select")
                pg.evaluate("""()=>{const A=__sbf.app;A.role='local';A.mode='solo';document.querySelector('#bBack').click();__sbf.startLocal([0],2);A.S.done=['champion']}""")
                pg.wait_for_timeout(4500); shot("bosssel")
                pg.evaluate("""async()=>{const A=__sbf.app,h=A.S.heroes[0];h.gold=900;h.items=['tele','coupon'];h.lv=4;h.xp=400}""")
                pg.click("#bShop"); pg.wait_for_function("window.__sbfShop3d&&window.__sbfShop3d.open", timeout=20000); pg.wait_for_timeout(3500); shot("shop")
                pg.click("#shop [data-buy='kettle']"); pg.wait_for_timeout(1100); shot("shop_buy")
                pg.click("#shop [data-close]"); pg.wait_for_timeout(500)
                # pause menu in a fight, then the end screen
                pg.evaluate("""()=>{const A=__sbf.app;__sbf.stepN(1)}""")
                pg.click("#bsFight"); pg.wait_for_timeout(2500)
                pg.keyboard.press("Escape"); pg.wait_for_timeout(900); shot("pause")
                pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
                pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")
                pg.wait_for_function("__sbf.app.S.phase==='end'||!document.querySelector('#end').hidden", timeout=20000); pg.wait_for_timeout(1200); shot("end")
                pg.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors: print("ERR", e)
    return 1 if errors else 0

sys.exit(main())
