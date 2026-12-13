"""Does the Armory say what the loadout gives you? (shop-loadout-adds)

    py void-titan/polish/tools/shop_loadout_probe.py OUT

step 1: an empty loadout says nothing is added yet. step 2: buying through the shop's own buttons names health, mana, a bonus and an
active item under the slots, inside the panel. step 3: selling takes it off again. Exit 1 on a miss, 3 on a page error. One headless browser.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from shop_fit_probe import ROOT, HUB

SIZES = [(1280, 640, False), (920, 1000, False), (1000, 1000, False), (800, 400, True), (390, 844, True)]
LINE = """()=>{const s=document.querySelector('#shop .loadds');if(!s)return null;const p=s.closest('.pan').getBoundingClientRect();
  return {items:[...s.children].map(c=>c.textContent),out:[...s.children].filter(c=>{const r=c.getBoundingClientRect();return r.right>p.right+1||r.left<p.left-1||r.bottom>p.bottom+1}).length}}"""
PURSE = "(()=>{const d=__sbf.save.data;d.wallet.coins=1000;d.wallet.earned=Math.max(d.wallet.earned,1000);d.next={slip:null,loadout:[]};__sbf.save.save('loadout probe purse')})()"
BUY = ["vest", "thermos", "gaunt", "tele"]
WANT = ["IT ADDS", "HP +90", "MANA +40", "DAMAGE +8%", "ACTIVE Blink Bracelet"]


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
                pg.evaluate(PURSE); pg.evaluate("document.querySelector('#bEnter').click()"); pg.wait_for_timeout(2500)
                pg.evaluate(HUB); pg.wait_for_timeout(600); pg.keyboard.press("e")
                pg.wait_for_selector("#shop:not([hidden])", timeout=20000); pg.wait_for_timeout(1500)
                miss = []
                empty = pg.evaluate(LINE); pg.screenshot(path=str(out / f"empty_{w}x{h}.png"))
                if not empty or empty["items"] != ["Nothing yet: buy an item and what it adds shows here."]:
                    miss.append(f"empty loadout: {empty and empty['items']}")
                for item in BUY:
                    pg.evaluate("id=>document.querySelector(`#shop [data-lbuy=\"${id}\"]`).click()", item); pg.wait_for_timeout(500)
                got = pg.evaluate(LINE); pg.screenshot(path=str(out / f"bought_{w}x{h}.png"))
                if not got: miss.append("no line under the slots")
                else:
                    miss += [f"no '{x}' in {got['items']}" for x in WANT if x not in got["items"]]
                    if got["out"]: miss.append(f"{got['out']} entries outside the panel")
                for _ in BUY:
                    if pg.evaluate("!!document.querySelector('#shop [data-lsell=\"0\"]')"):
                        pg.evaluate("document.querySelector('#shop [data-lsell=\"0\"]').click()"); pg.wait_for_timeout(400)
                sold = pg.evaluate(LINE)
                if not sold or (empty and sold["items"] != empty["items"]): miss.append(f"after selling all: {sold and sold['items']}")
                bad += len(miss)
                print(f"{w}x{h}: {got and got['items']} {'PASS' if not miss else 'FAIL ' + '; '.join(miss)}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    print("errors:", errors)
    sys.exit(3 if errors else 1 if bad else 0)


if __name__ == "__main__":
    main()
