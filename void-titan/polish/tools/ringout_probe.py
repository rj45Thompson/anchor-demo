"""Does a Team Versus ring-out pay off on screen? (AAA audit aaa-ringout-moment)

    py void-titan/polish/tools/ringout_probe.py OUT

At 1280x640 and 800x400 (touch) it starts a local versus match, pushes a fighter past a blast zone (right side, then top) and checks:
a blast anchored on that edge, its label fully on screen, the loser's stock pip popping, and everything gone 1.4 s later. Saves frames
at about 0.05 / 0.2 / 0.6 s. Exits 1 on any failed check, 3 on a page error. One headless browser.
"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from namecard_probe import serve

PUSH = """(side)=>{const S=__sbf.app.S,V=S.vs,h=S.heroes.find(o=>o.team===(side==='right'?1:0)&&!o.gone&&!o.out);
 if(side==='right'){h.x=V.bx+.5;h.y=2;h.vx=20}else{h.x=-2;h.y=V.bt+.5;h.vy=20}h.inv=0;h.spawnT=0;return h.id}"""
READ = """()=>{const e=document.querySelector('.ringout');if(!e)return null;const b=e.querySelector('b').getBoundingClientRect(),p=e.getBoundingClientRect();
 return {cls:e.className,x:Math.round(p.left),y:Math.round(p.top),w:innerWidth,on:b.left>=0&&b.top>=0&&b.right<=innerWidth&&b.bottom<=innerHeight,
  pop:!!document.querySelector('#vsCards .vss u.pop')}}"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = serve(); errors = []; bad = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in [(1280, 640, False), (800, 400, True)]:
                pg = br.new_context(viewport={"width": w, "height": h}, has_touch=touch).new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('brp-learn','{\"tut\":1,\"mob\":1}')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                pg.evaluate("document.querySelector('#bVersus').click();document.querySelector('#vsGo').click()")
                pg.wait_for_function("__sbf.app.S&&__sbf.app.S.vs&&__sbf.app.S.phase==='play'", timeout=20000)
                pg.wait_for_timeout(4000)
                if "--before" in sys.argv: pg.add_style_tag(content=".ringout,.vss u.pop{display:none}")   # the frames as they were: nothing at the edge
                for side in ("right", "top"):
                    tag = f"{side} {w}x{h}"
                    pg.evaluate(PUSH, side)
                    try:
                        pg.wait_for_selector(".ringout", state="attached", timeout=4000)
                    except Exception:
                        bad.append(tag + ": no blast"); pg.screenshot(path=str(out / f"{side}_{w}_none.png")); continue
                    r = pg.evaluate(READ)
                    pg.screenshot(path=str(out / f"{side}_{w}_0.png"))
                    pg.wait_for_timeout(120); pg.screenshot(path=str(out / f"{side}_{w}_1.png"))
                    pg.wait_for_timeout(350); pg.screenshot(path=str(out / f"{side}_{w}_2.png"))
                    print(tag, r)
                    if side not in r["cls"]: bad.append(tag + ": blast on the wrong edge " + r["cls"])
                    if side == "right" and abs(r["x"] - w) > 2 or side == "top" and abs(r["y"]) > 2: bad.append(tag + ": not on the edge")
                    if not r["on"]: bad.append(tag + ": label off screen")
                    if not r["pop"]: bad.append(tag + ": no pip pop")
                    pg.wait_for_timeout(1000)
                    if pg.evaluate("document.querySelectorAll('.ringout').length"): bad.append(tag + ": blast left on screen")
                pg.context.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL " + "; ".join(bad) if bad else "PASS"); sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
