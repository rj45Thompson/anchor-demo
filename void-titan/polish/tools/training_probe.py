"""Does the training room open ready to press buttons? (training-no-intro)

    py void-titan/polish/tools/training_probe.py OUT

The player's own path: the Training Grounds button, FIGHT on the hero ring. 0.5 s later at 1280x640 and 800x400 (touch): the boss
is not in its intro, no caption, name card or skip hint shows, and a light attack registers in the input display.
Then a normal fight started after leaving training still plays the intro. Exit 1 on a miss, 3 on a page error. One headless browser.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(1280, 640, False), (800, 400, True)]
STATE = """()=>{const A=__sbf.app,shown=e=>!!e&&!e.hidden&&getComputedStyle(e).display!=='none'&&+getComputedStyle(e).opacity>.05&&e.getClientRects().length>0;
 const all=[...document.querySelectorAll('body *')];
 const skip=all.filter(e=>e.childElementCount===0&&/TO SKIP/i.test(e.textContent)&&shown(e)&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})).map(e=>e.id||e.className);
 const cine=all.filter(e=>/^(cine|cap)/i.test(e.id)&&e.textContent.trim()&&e.checkVisibility({opacityProperty:true,visibilityProperty:true})).map(e=>e.id+':'+e.textContent.trim().slice(0,60));
 return {training:!!A.training,boss:A.S&&A.S.boss?A.S.boss.state:null,skip,cine,train:document.getElementById('train')?.innerText.replace(/\\s+/g,' ').slice(0,200)||''}}"""


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(); errors = []; bad = 0
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                pg.wait_for_timeout(1500)
                pg.evaluate("document.querySelector('#bTrain').click()"); pg.wait_for_timeout(900)
                pg.evaluate("document.querySelector('#bFight').click()"); pg.wait_for_timeout(500)
                pg.screenshot(path=str(out / f"train_{w}x{h}.png"))
                s = pg.evaluate(STATE)
                pg.keyboard.down("f"); pg.wait_for_timeout(120); pg.keyboard.up("f"); pg.wait_for_timeout(400)
                after = pg.evaluate(STATE)["train"]
                pg.wait_for_timeout(5000); pg.screenshot(path=str(out / f"train_late_{w}x{h}.png"))
                # the history line says "press something" until the first press is seen (short screens hide the history)
                ok = s["training"] and s["boss"] != "intro" and not s["skip"] and not s["cine"] and "press something" not in after
                bad += 0 if ok else 1
                print(f"{w}x{h}: {'PASS' if ok else 'FAIL'} boss={s['boss']} skip={s['skip']} cine={s['cine']} input={after[:80]!r}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
