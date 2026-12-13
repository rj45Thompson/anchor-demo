"""Is any screen still talking like the developer? (aaa-dev-speak)

    py void-titan/polish/tools/devspeak_probe.py OUT [--root DIR]

Offline hub: the Boss Gate and Theatre sheets, the mods screen, the shop, the move list, the profile and the training room, at
1280x640 and 800x400 (touch). Reads the text on screen: none of the developer notes may show; the offline badge is on the gate sheet
(it has online buttons) and not on the Theatre's. Exit 1 on a miss, 3 on a page error. One headless browser.
"""
import sys, re, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (800, 400, True)]
BAD = [r"Everything else works", r"not switched on", r"\bBUTTON\b", r"BUTTON:", r"press something", r"f = frame", r"none yet(?! today)",
       r"some locked", r"\d to recover", r"SHARED BY PLAYERS", r"MOD CHAT", r"\nSaved\n"]
STATION = """async (sid)=>{const m=await import('./hubstations.js');const s=m.byId[sid];__sbf.lobby.place(s.door.x*.9,s.door.z*.9,s.yaw+Math.PI)}"""
TEXT = "(sel)=>[...document.querySelectorAll(sel)].filter(e=>e.checkVisibility()).map(e=>e.innerText).join('\\n')"


def serve(root):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    root = Path(sys.argv[sys.argv.index("--root") + 1]) if "--root" in sys.argv else ROOT
    srv, url = serve(root); errors = []; bad = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")

                def fresh():
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000); pg.wait_for_timeout(1200)

                def click(sel, ms=900):
                    pg.evaluate("(s)=>document.querySelector(s).click()", sel); pg.wait_for_timeout(ms)

                def check(name, sel="body", badge=None):
                    pg.screenshot(path=str(out / f"{name}_{w}x{h}.png"))
                    t = "\n" + pg.evaluate(TEXT, sel) + "\n"
                    hits = [b for b in BAD if re.search(b, t)]
                    if badge is not None:
                        got = pg.evaluate(TEXT, "#hsWhy").strip()
                        if bool(got) != badge or (badge and len(got) > 12): hits.append(f"offline badge {got!r}, wanted {'a short one' if badge else 'none'}")
                    print(f"{w}x{h} {name}: {'PASS' if not hits else 'FAIL ' + str(hits)}")
                    bad.extend(hits)

                fresh(); click("#bEnter", 2500)
                for sid, badge in (("gate", True), ("theatre", False)):
                    pg.evaluate(STATION, sid); pg.wait_for_timeout(600); pg.keyboard.press("e")
                    pg.wait_for_selector("#hubsheet:not([hidden])", timeout=5000); pg.wait_for_timeout(500)
                    check(f"sheet_{sid}", "#hubsheet", badge); click("#hsBack", 700)
                pg.evaluate(STATION, "armory"); pg.wait_for_timeout(600); pg.keyboard.press("e")
                pg.wait_for_selector("#shop:not([hidden])", timeout=8000); pg.wait_for_timeout(900); check("shop", "#shop")
                fresh(); click("#bMods"); check("mods", "#mods")
                fresh(); click("#bProfile"); check("profile", "#profile")
                fresh(); click("#pmMoves"); check("movelist", "#movelist")
                fresh(); click("#bTrain"); click("#bFight", 2500); check("training", "#train")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("devspeak_probe", "PASS" if not bad else f"FAIL ({len(bad)})")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
