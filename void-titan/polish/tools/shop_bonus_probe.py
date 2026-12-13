"""Does the between-fights shop show what a purchase changed? (shop-stats-show-buys)

    py void-titan/polish/tools/shop_bonus_probe.py OUT

Buys Duelist's Gauntlets, a Guard Helm and Swiftness Rune through the shop's own buttons; the stat line must gain each bonus, inside its panel.
Exit 1 on a miss, 3 on a page error. One headless browser.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from shop_fit_probe import ROOT, RUN

SIZES = [(1280, 640, False), (800, 400, True), (390, 844, True)]
BUYS = [("gaunt", "DAMAGE +8%"), ("helmet", "DAMAGE TAKEN -8%"), ("coupon", "RECHARGE +10%")]
LINE = """()=>{const s=document.querySelector('#shop .stats'),p=s.closest('.pan').getBoundingClientRect();
  return {items:[...s.children].map(c=>c.textContent),out:[...s.children].filter(c=>{const r=c.getBoundingClientRect();return r.right>p.right+1||r.left<p.left-1}).length}}"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []; bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfShop&&window.__sbfCinema", timeout=60000); pg.wait_for_timeout(1200)
                pg.evaluate(RUN); pg.evaluate("__sbf.app.S.heroes[0].gold=2000"); pg.evaluate("document.querySelector('#bShop').click()")
                pg.wait_for_selector("#shop:not([hidden])", timeout=20000); pg.wait_for_timeout(1500)
                pg.screenshot(path=str(out / f"none_{w}x{h}.png"))
                miss = []
                for item, want in BUYS:
                    pg.evaluate("id=>document.querySelector(`#shop [data-buy=\"${id}\"]`).click()", item); pg.wait_for_timeout(700)
                    got = pg.evaluate(LINE)
                    if want not in got["items"]: miss.append(f"after {item}: no '{want}' in {got['items']}")
                    if got["out"]: miss.append(f"after {item}: {got['out']} stats outside the panel")
                pg.evaluate("document.querySelector('#shop .stats').scrollIntoView({block:'center'})"); pg.wait_for_timeout(500)
                pg.screenshot(path=str(out / f"bought_{w}x{h}.png"))
                bad += len(miss)
                print(f"{w}x{h}: {pg.evaluate(LINE)['items']} {'PASS' if not miss else 'FAIL ' + '; '.join(miss)}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    print("errors:", errors)
    sys.exit(3 if errors else 1 if bad else 0)


if __name__ == "__main__":
    main()
