"""Do the four item slots ever sit on a control a thumb needs? (touch-items-over-special)

    py void-titan/polish/tools/touch_items_probe.py OUT [ROOT]

A solo touch fight with four active items. At each phone size: no item slot overlaps a special, attack button, stick or another slot,
and the middle of every slot and every special is the thing a tap there lands on. A desktop window is measured too: its row must stay
centred, and the slots stay in one row. ROOT serves another checkout (for a before picture). Exit 1 on a miss, 3 on a page error.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
SIZES = [(800, 400), (844, 390), (740, 360), (667, 375), (932, 430)]
BOXES = """()=>{const box=(e,n)=>{const r=e.getBoundingClientRect();return {n,x:r.left,y:r.top,w:r.width,h:r.height,
  hit:(()=>{const t=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return !!t&&(t===e||e.contains(t))})()}};
 const vis=e=>e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden';
 return {items:[...document.querySelectorAll('#mbitems .ib')].filter(vis).map((e,i)=>box(e,'item'+(i+1))),
  others:[...document.querySelectorAll('.ctl .sp,.ctl .btn,.ctl .stick')].filter(vis).map(e=>box(e,(e.classList.contains('sp')?'special ':e.classList.contains('stick')?'stick ':'button ')+(e.textContent||'').trim().slice(0,8)))}}"""


def serve(root):
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(root)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def cut(a, b):
    w = min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"])
    h = min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"])
    return (round(w), round(h)) if w > .5 and h > .5 else None


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(Path(sys.argv[2]) if len(sys.argv) > 2 else ROOT); errors = []; bad = 0

    def check(ok, what):
        nonlocal bad
        print(("PASS " if ok else "FAIL ") + what); bad += not ok
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in [(w, h, True) for w, h in SIZES] + [(1280, 640, False)]:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
                pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(1500)
                pg.evaluate("document.querySelector('#bSolo').click()"); pg.wait_for_timeout(900)
                pg.evaluate("document.querySelector('#bFight').click()")
                pg.wait_for_timeout(1200)
                pg.evaluate("[...document.querySelectorAll('button')].find(b=>/^FIGHT /i.test(b.textContent.trim())&&b.getClientRects().length).click()")
                pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=20000); pg.wait_for_timeout(6500)
                pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];h.items=['tele','panic','chair','burp'];h.icd=[0,0,0,0]}")
                pg.wait_for_function("document.querySelectorAll('#mbitems .ib').length===4", timeout=5000); pg.wait_for_timeout(600)
                got = pg.evaluate(BOXES); items, others = got["items"], got["others"]
                specials = [o for o in others if o["n"].startswith("special")]
                over = [f"{a['n']}x{b['n']} {c}" for i, a in enumerate(items) for b in others + items[i + 1:] if (c := cut(a, b))]
                check(len(items) == 4, f"{w}x{h} four item slots drawn ({len(items)})")
                check(not over, f"{w}x{h} no slot overlaps a control or another slot {over[:4]}")
                lost = [b["n"] for b in items + specials if not b["hit"]]
                check(not lost, f"{w}x{h} a tap on the middle of each slot and special lands on it {lost}")
                check(all(a["x"] >= 0 and a["x"] + a["w"] <= w and a["w"] >= 36 and a["h"] >= 36 for a in items),
                      f"{w}x{h} slots on screen and at least 36 px (smallest {min((a['w'] for a in items), default=0):.0f})")
                check(len({round(a["y"]) for a in items}) == 1, f"{w}x{h} the four slots are one row")
                if touch:
                    check(len(specials) == 3, f"{w}x{h} three specials drawn ({len(specials)})")
                else:
                    mid = (items[0]["x"] + items[-1]["x"] + items[-1]["w"]) / 2
                    check(abs(mid - w / 2) <= 1, f"{w}x{h} desktop row stays centred (middle {mid:.0f})")
                pg.screenshot(path=str(out / f"fight_{w}x{h}.png"))
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors[:3]:
        print("PAGE ERROR", e[:200])
    sys.exit(3 if errors else (1 if bad else 0))


main()
