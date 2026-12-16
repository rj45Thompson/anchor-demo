"""rj-menu-3: the hint follows the cursor and the keys, and a press during the ease-in opens at once; the stage is handed back."""
import threading, http.server, socketserver, functools, time
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
bad = []
def ok(c, m):
    print("ok  " if c else "FAIL", m); bad.extend([] if c else [m])
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = br.new_page(viewport={"width": 1280, "height": 640})
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/?play"); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
    pg.wait_for_timeout(6000)
    hint = lambda: pg.text_content("#gmHint")
    st = lambda: pg.evaluate("window.__sbfMenuStage.state()")
    ok(st()["on"] and st()["ready"], "wide menu: the hero is on the stage")
    for sid, want in [("armory", "Spend gold"), ("pit", "Coin games"), ("notice", "Your records")]:
        pg.hover(f"#gamemenu [data-st={sid}]"); pg.wait_for_timeout(350)
        ok(hint().startswith(want), f"cursor on {sid}: {hint()}")
    pg.mouse.move(100, 600); pg.wait_for_timeout(300)
    for i in range(3):
        pg.keyboard.press("ArrowDown"); pg.wait_for_timeout(350)
        r = pg.evaluate("(()=>{const b=document.querySelector('#gamemenu button.kf');return b?(b.dataset.st||b.id):null})()")
        print("    key mark:", r, "->", hint())
    pg.click("#gamemenu [data-st=mirror]"); pg.wait_for_timeout(1500)
    ok(not st()["on"] and not st()["hooked"], "HERO opened: the menu stage handed the frame back")
    ok(pg.evaluate("!!window.__sbf.view.showcase.hook"), "hero select holds the frame")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(1500)
    ok(st()["on"] and st()["hooked"], "back on the menu: the hero is on the stage again")
    pg.click("#gamemenu [data-st=shrine]"); pg.wait_for_timeout(800)
    pg.keyboard.press("Escape"); pg.wait_for_timeout(1200)
    pg.set_viewport_size({"width": 920, "height": 1000}); pg.wait_for_timeout(600)
    ok(not st()["on"] and not st()["hooked"], "window made tall: no hero, frame handed back")
    pg.set_viewport_size({"width": 1280, "height": 640}); pg.wait_for_timeout(600)
    ok(st()["on"], "window wide again: the hero is back")
    pg.click("#gmFight"); pg.wait_for_timeout(500)
    ok(pg.evaluate("!document.querySelector('#hubsheet').hidden"), "FIGHT opens its sheet")
    ok(not st()["on"] and not st()["hooked"], "sheet up: frame handed back")
    pg.keyboard.press("Escape"); pg.wait_for_timeout(400)
    t0 = time.time()
    pg.evaluate("document.querySelector('#gamemenu [data-st=gate]').click()")
    ok(pg.evaluate("!document.querySelector('#hubsheet').hidden"), "a press in the same frame the menu returns opens at once (no wait on the ease-in)")
    br.close()
srv.shutdown()
print("PASS" if not bad else "FAILED")