"""Evidence for the MOBA layer screens (UC-SBF16): the fight HUD with levels, mana bars and item buttons, the buyback chip,
the between-boss shop, and the talent board.

    py void-titan/polish/tools/shot_shop.py [out_dir]       (default void-titan/polish/out/moba)

One headless browser, closed at the end; exits 1 on any page error, 2 if a screen cannot be reached.
Writes hud.png, buyback.png, bosssel.png, shop.png, shop_full.png (after buying) into out_dir and prints each path.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "void-titan" / "polish" / "out" / "moba"
    out.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 720})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfShop", timeout=30000)
            started = pg.evaluate("""async()=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n==='Storm');
                const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],2);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');
                if(!m.pickBoss(A.S,'knight'))return 'pick failed';await new Promise(r=>setTimeout(r,4200));
                const h=A.S.heroes[0];h.xp=m.XPT[5]+40;h.lv=6;h.gold=640;h.items=['tele','chair','coupon'];h.icd=[0,5,0,0];h.mana=14;h.hp=h.maxHp*.7;A.S.boss.next=99;
                for(const o of A.S.heroes)if(o!==h){o.hp=o.maxHp*.5;o.mana=o.mm*.4}
                await new Promise(r=>setTimeout(r,500));return 'ok'}""")
            if started != "ok":
                print("FAILED:", started); sys.exit(2)
            pg.screenshot(path=str(out / "hud.png")); print(out / "hud.png")
            # a downed hero with a buyback on offer
            pg.evaluate("""()=>{const h=__sbf.app.S.heroes[0];h.gold=520;h.down=true;h.hp=0;h.downT=9}""")
            pg.wait_for_timeout(450)
            pg.screenshot(path=str(out / "buyback.png")); print(out / "buyback.png")
            # between bosses: the select screen with the shop button, then the shop
            shown = pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app,h=A.S.heroes[0];h.down=false;h.gold=1180;h.items=['tele','coupon'];
                A.S.boss.hp=1;A.S.heroes.forEach(o=>o.hp=o.maxHp);for(let i=0;i<30;i++)__sbf.stepN(1);m.toSelect(A.S);
                await new Promise(r=>setTimeout(r,600));return A.S.phase+' '+!!document.querySelector('#bShop')&&A.S.phase}""")
            if "select" not in shown:
                print("FAILED: not at the boss select:", shown); sys.exit(2)
            pg.wait_for_timeout(400)
            pg.screenshot(path=str(out / "bosssel.png")); print(out / "bosssel.png")
            pg.click("#bShop"); pg.wait_for_timeout(500)
            pg.screenshot(path=str(out / "shop.png")); print(out / "shop.png")
            # buy two things and pick a talent by clicking, so the click path itself is on record
            pg.click("#shop [data-buy='sword']"); pg.click("#shop [data-buy='kettle']"); pg.wait_for_timeout(300)
            tal = pg.query_selector("#shop .tal.pick")
            if tal: tal.click()
            pg.wait_for_timeout(500)
            st = pg.evaluate("""()=>{const h=__sbf.app.S.heroes[0];return {items:h.items,gold:Math.floor(h.gold),tal:h.tal,maxHp:h.maxHp}}""")
            print("after clicks:", st)
            pg.screenshot(path=str(out / "shop_full.png")); print(out / "shop_full.png")
            if len(st["items"]) < 4 or all(t < 0 for t in st["tal"]):
                print("FAILED: the clicks did not land"); sys.exit(2)
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:6]); sys.exit(1)


if __name__ == "__main__":
    main()
