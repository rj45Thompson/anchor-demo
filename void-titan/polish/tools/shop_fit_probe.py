"""Does the shop's leave button cover any card? (shop-back-covers-items)

    py void-titan/polish/tools/shop_fit_probe.py OUT

Both shops (the hub Armory and the between-fights shop) at 5 screen shapes. At the top and the bottom of the scroll:
step 1: the button covers no visible card, step 2: the last card is whole and the button has not moved, step 3: the button closes the shop.
Exit 1 on a miss, 3 on a page error. One headless browser.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (920, 1000, False), (1000, 1000, False), (800, 400, True), (390, 844, True)]
HUB = """async()=>{const m=await import('./hubstations.js');const s=m.byId.armory;__sbf.lobby.place(s.door.x*.9,s.door.z*.9,s.yaw+Math.PI)}"""
RUN = """async()=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n==='Storm');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],2);
  await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight');await new Promise(r=>setTimeout(r,2500));
  const h=A.S.heroes[0];h.gold=100;h.items=[];A.S.boss.hp=1;for(let i=0;i<30;i++)__sbf.stepN(1);m.toSelect(A.S);await new Promise(r=>setTimeout(r,600))}"""
MEASURE = """()=>{const shop=document.querySelector('#shop'),btn=shop.querySelector('[data-close]'),b=btn.getBoundingClientRect();
  const clip=(e)=>{let r=e.getBoundingClientRect(),x0=r.left,y0=r.top,x1=r.right,y1=r.bottom;
    for(let p=e.parentElement;p;p=p.parentElement){const s=getComputedStyle(p);if(s.overflowY!=='visible'){const q=p.getBoundingClientRect();x0=Math.max(x0,q.left);y0=Math.max(y0,q.top);x1=Math.min(x1,q.right);y1=Math.min(y1,q.bottom)}}
    return {x0,y0:Math.max(y0,0),x1,y1:Math.min(y1,innerHeight),h:r.height}};
  const cards=[...shop.querySelectorAll('.it,.tal,.slot')].map(clip);
  const covered=cards.filter(c=>c.x1>c.x0&&c.y1>c.y0&&Math.min(c.x1,b.right)-Math.max(c.x0,b.left)>1&&Math.min(c.y1,b.bottom)-Math.max(c.y0,b.top)>1).length;
  const last=cards[cards.length-1];
  return {covered,cards:cards.length,lastWhole:!!last&&last.y1-last.y0>=last.h-1,btnTop:Math.round(b.top),btnOn:b.top>=0&&b.bottom<=innerHeight+.5,
    view:Math.round(Math.max(0,...cards.map(c=>c.y1-c.y0)))}}"""
SCROLL = "(end)=>{for(const e of document.querySelectorAll('#shop, #shop *'))if(e.scrollHeight>e.clientHeight+1&&getComputedStyle(e).overflowY!=='visible')e.scrollTop=end?e.scrollHeight:0}"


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
                    top = pg.evaluate(MEASURE); pg.screenshot(path=str(out / f"{shop}_top_{w}x{h}.png"))
                    pg.evaluate(SCROLL, True); pg.wait_for_timeout(400)
                    end = pg.evaluate(MEASURE); pg.screenshot(path=str(out / f"{shop}_end_{w}x{h}.png"))
                    pg.click("#shop [data-close]", timeout=5000); pg.wait_for_timeout(400)
                    closed = pg.evaluate("document.querySelector('#shop').hidden")
                    miss = []
                    if top["covered"] or end["covered"]: miss.append(f"button covers {top['covered']} cards at top, {end['covered']} at end")
                    if not end["lastWhole"]: miss.append("last card not whole at the end of the scroll")
                    if top["btnTop"] != end["btnTop"] or not top["btnOn"]: miss.append(f"button moved or off screen ({top['btnTop']} -> {end['btnTop']})")
                    if not top["cards"]: miss.append("no cards found")
                    if not closed: miss.append("button did not close the shop")
                    bad += len(miss)
                    print(f"{w}x{h} {shop}: {'PASS' if not miss else 'FAIL ' + '; '.join(miss)}")
                    ctx.close()
        finally:
            br.close(); srv.shutdown()
    print("errors:", errors)
    sys.exit(3 if errors else 1 if bad else 0)


if __name__ == "__main__":
    main()
