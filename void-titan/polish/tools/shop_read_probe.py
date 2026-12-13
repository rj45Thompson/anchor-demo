"""Can you read a shop card you cannot buy? (shop-locked-read)

    py void-titan/polish/tools/shop_read_probe.py OUT

Use case: a player with 100 gold opens a shop to decide what to save for.
step 1: every card's name and effect stands at least 4.5:1 off its own card, buyable or not.
step 2: a card that cannot be bought is disabled and still looks different (no painted frame).
step 3 (shop-need-more): the cards at the two cheapest prices out of reach say "need N more", N = price - gold; no other card says it.
Both shops, desk and phone. Contrast is read off the drawn pixels: the brightest 1 % of the text's box against its median.
step 4 (talent-locked-read, talent-locked-effect): in the between-fights shop all six talents' names and effects read 4.5:1; a locked one says what it does and looks locked.
Exit 1 on a miss, 3 on a page error. One headless browser.
"""
import io, sys, threading, functools, http.server, socketserver
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from shop_fit_probe import ROOT, HUB, RUN

SIZES = [(1280, 640, False), (800, 400, True)]
NEED = 4.5
GAPS = r"""()=>{const s=document.querySelector('#shop'),num=t=>{const m=/(\d+)\s*gold/.exec(t);return m?+m[1]:null};
  const g=s.querySelector('.gold').textContent.replace(/\D/g,'');
  return {gold:+g,cards:[...s.querySelectorAll('.it')].map(c=>{const p=c.querySelector('.pr'),x=c.querySelector('.gap');
    return {name:c.querySelector('span:nth-of-type(2)').textContent,price:num(p.firstChild.textContent),gap:x?x.textContent:null}})}}"""


def lum(rgb):
    def ch(v):
        v /= 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return 0.2126 * ch(rgb[0]) + 0.7152 * ch(rgb[1]) + 0.0722 * ch(rgb[2])


def contrast(png):
    img = Image.open(io.BytesIO(png)).convert("RGB")
    px = sorted(lum(img.getpixel((x, y))) for y in range(img.height) for x in range(img.width))
    return (px[int(len(px) * 0.99)] + 0.05) / (px[len(px) // 2] + 0.05)   # the top 1 %: a short line inks little of its full-width box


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
                for shop in ("hub", "run"):
                    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                    pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfShop&&window.__sbfCinema", timeout=30000); pg.wait_for_timeout(1200)
                    if shop == "hub":
                        pg.evaluate("document.querySelector('#bEnter').click()"); pg.wait_for_timeout(2500)
                        pg.evaluate(HUB); pg.wait_for_timeout(600); pg.keyboard.press("e")
                    else:
                        pg.evaluate(RUN); pg.evaluate("document.querySelector('#bShop').click()")
                    pg.wait_for_selector("#shop:not([hidden])", timeout=20000); pg.wait_for_timeout(1500)
                    cards = pg.query_selector_all("#shop .it")
                    worst = 99.0; worst_name = ""; locked = 0; framed = 0
                    for c in cards:
                        c.scroll_into_view_if_needed()
                        if c.evaluate("e=>e.classList.contains('dim')"):
                            locked += 1
                            framed += c.evaluate("e=>!e.disabled||getComputedStyle(e).borderImageSource!=='none'")
                        for sel in ("span:nth-of-type(2)", "small"):
                            t = c.query_selector(sel)
                            r = contrast(t.screenshot())
                            if r < worst: worst, worst_name = r, t.inner_text()[:30]
                    miss = []
                    # talent-locked-read / talent-locked-effect: every talent's name and effect reads, a locked one says what it does and looks locked
                    tals = pg.query_selector_all("#shop .tal"); tworst = 99.0; tname = ""
                    for c in tals:
                        c.scroll_into_view_if_needed()
                        for sel in (".tn", "small"):
                            t = c.query_selector(sel); r = contrast(t.screenshot())
                            if r < tworst: tworst, tname = r, t.inner_text()[:30]
                        if c.evaluate("e=>e.classList.contains('lock')"):
                            if c.query_selector("small").inner_text().startswith("Unlocks at"): miss.append("a locked talent does not say what it does")
                            if c.evaluate("e=>!e.disabled||getComputedStyle(e).borderImageSource!=='none'"): miss.append("a locked talent looks pickable")
                    want = 6 if shop == "run" else 0   # the hub Armory lists items only
                    if len(tals) != want: miss.append(f"{len(tals)} talents, wanted {want}")
                    elif tals and tworst < NEED: miss.append(f"talent '{tname}' reads {tworst:.1f}:1")
                    if tals: print(f"  talents: {len(tals)}, worst text {tworst:.1f}:1")
                    seen = pg.evaluate(GAPS)
                    held = seen["gold"]
                    steps = sorted({c["price"] for c in seen["cards"] if c["price"] is not None and c["price"] > held})[:2]
                    said = 0
                    for c in seen["cards"]:
                        want = f"need {c['price'] - held} more" if c["price"] in steps else None
                        said += c["gap"] is not None
                        if c["gap"] != want: miss.append(f"{c['name']} says {c['gap']!r}, wanted {want!r}")
                    if not said: miss.append("no card says how far off it is")
                    for g in pg.query_selector_all("#shop .it .gap"):
                        g.scroll_into_view_if_needed()
                        r = contrast(g.screenshot())
                        if r < NEED: miss.append(f"'{g.inner_text()}' reads {r:.1f}:1")
                    print(f"  gold {held}: {said} cards say the gap, steps {steps}")
                    if worst < NEED: miss.append(f"'{worst_name}' reads {worst:.1f}:1")
                    if framed: miss.append(f"{framed} unbuyable cards look like buyable ones")
                    bad += len(miss)
                    print(f"{w}x{h} {shop}: {len(cards)} cards, {locked} locked, worst text {worst:.1f}:1 {'PASS' if not miss else 'FAIL ' + '; '.join(miss)}")
                    if cards: cards[0].scroll_into_view_if_needed()
                    pg.screenshot(path=str(out / f"{shop}_{w}x{h}.png"))
                    ctx.close()
        finally:
            br.close(); srv.shutdown()
    print("errors:", errors)
    sys.exit(3 if errors else 1 if bad else 0)


if __name__ == "__main__":
    main()
