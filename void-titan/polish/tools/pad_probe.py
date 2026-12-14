"""Can a gamepad use items and call TEAM SURGE in a real fight? (pad-items-surge)

    py void-titan/polish/tools/pad_probe.py OUT [ROOT]

A stand-in pad answers navigator.getGamepads, so main.js polls it as it would a real one. A solo fight with four active items and a
full meter: d-pad up, then RT + X / Y / B / A. Each must do its own thing and press no attack, jump or special. Then the Settings card
is shot at 1280x640 and 800x400. ROOT serves another checkout (for a before picture). Exit 1 on a miss, 3 on a page error.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
PAD = """(()=>{const pad={index:0,id:'stand-in',connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
 window.__pad=pad;navigator.getGamepads=()=>[pad];localStorage.setItem('sbf-title-seen','1')})()"""
READ = """()=>{const A=__sbf.app,h=A.S.heroes[0],pc=__sbf.slots[0].pc;return {phase:A.S.phase,meter:A.S.meter||0,surge:A.S.surge||0,icd:(h.icd||[]).slice(0,4),
 other:['a','u','s0','s1','m','hv','s2'].reduce((n,k)=>n+(pc[k]||0),0)}}"""


def serve(root):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def hold(pg, *buttons):
    pg.evaluate("b=>__pad.buttons.forEach((x,i)=>x.pressed=b.includes(i))", list(buttons)); pg.wait_for_timeout(350)


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT); errors = []; bad = 0

    def check(ok, what):
        nonlocal bad
        print(("PASS " if ok else "FAIL ") + what); bad += not ok
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in [(1280, 640, False), (800, 400, True)]:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script(PAD)
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(1500)
                pg.evaluate("document.querySelector('#bSolo').click()"); pg.wait_for_timeout(900)
                pg.evaluate("document.querySelector('#bFight').click()")
                pg.wait_for_timeout(1200)
                pg.evaluate("[...document.querySelectorAll('button')].find(b=>/^FIGHT /i.test(b.textContent.trim())&&b.getClientRects().length).click()")
                pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=20000); pg.wait_for_timeout(6500)
                pg.evaluate("()=>{const S=__sbf.app.S,h=S.heroes[0];h.items=['tele','panic','chair','burp'];h.icd=[0,0,0,0];S.meter=5}")
                before = pg.evaluate(READ)
                hold(pg, 12); s = pg.evaluate(READ); hold(pg)
                check(s["surge"] > 0 and s["meter"] == 0, f"{w}x{h} d-pad up starts TEAM SURGE (surge {s['surge']:.1f}, meter {s['meter']})")
                for n, (btn, name) in enumerate([(2, "X"), (3, "Y"), (1, "B"), (0, "A")]):
                    hold(pg, 7); hold(pg, 7, btn); hold(pg, btn); s = pg.evaluate(READ); hold(pg)
                    check((s["icd"][n] or 0) > 0, f"{w}x{h} RT + {name} uses item {n + 1} (cooldown {s['icd'][n] or 0:.1f})")
                s = pg.evaluate(READ)
                check(s["other"] == before["other"], f"{w}x{h} no attack, jump or special pressed by the chords ({s['other'] - before['other']})")
                pg.screenshot(path=str(out / f"fight_{w}x{h}.png"))
                pg.keyboard.press("p"); pg.wait_for_timeout(600)
                pg.evaluate("document.querySelector('#pmSet').click()"); pg.wait_for_timeout(900)
                pg.locator("#settings").screenshot(path=str(out / f"settings_{w}x{h}.png"))
                back = pg.evaluate("()=>{const r=document.querySelector('#stBack').getBoundingClientRect();return [r.top,r.bottom]}")
                check(back[0] >= 0 and back[1] <= h + .5, f"{w}x{h} Settings with a pad keeps BACK on screen (bottom {back[1]:.0f} of {h})")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors[:3]:
        print("PAGE ERROR", e[:200])
    sys.exit(3 if errors else (1 if bad else 0))


main()
