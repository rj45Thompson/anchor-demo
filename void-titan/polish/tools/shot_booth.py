"""rj-tripo-8b: the real bet screen (menu > casino > boss bet) at PC and phone. py polish/tools/shot_booth.py OUTDIR -> betscreen_<aspect>.png; prints whether the booth is showing; exit 1 on a page error."""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from shot_cinema import serve
from playwright.sync_api import sync_playwright
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
srv, url = serve(); errors = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for name, kw in (("1280x640", {"viewport": {"width": 1280, "height": 640}}), ("390x844", {"viewport": {"width": 390, "height": 844}, "has_touch": True, "is_mobile": True})):
            pg = br.new_page(**kw)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.add_init_script("""localStorage.setItem('sbf-title-seen','1');localStorage.setItem('brp-learn','{"tut":1,"mob":1}')""")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfHub", timeout=30000)
            pg.wait_for_timeout(2500); pg.evaluate("document.querySelector('#bEnter').click()"); pg.wait_for_timeout(1500)
            pg.evaluate("__sbfHub.open('pit')"); pg.wait_for_function("!document.querySelector('#hall').hidden", timeout=15000)
            pg.wait_for_timeout(1200); pg.evaluate("document.querySelector('#hall [data-a=bets]').click()")
            pg.wait_for_timeout(12000)
            print(name, pg.evaluate("JSON.stringify({made:!!window.__sbfBets3d,bg:(()=>{const e=document.querySelector('#betsBg');return e?[e.offsetWidth,e.offsetHeight]:null})()})"))
            pg.screenshot(path=str(out / f"betscreen_{name}.png")); pg.close()
    finally:
        br.close(); srv.shutdown()
for e in errors[:8]: print(e[:300])
sys.exit(1 if errors else 0)