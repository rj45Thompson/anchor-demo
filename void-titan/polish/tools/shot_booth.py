"""rj-tripo-8b: the bet booth backdrop alone (crowd, window, boss) at PC and phone. py polish/tools/shot_booth.py OUTDIR  -> booth_<aspect>.png; exit 1 on a page error."""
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
        for name, kw in (("1280x640", {"viewport": {"width": 1280, "height": 640}}), ("800x400", {"viewport": {"width": 800, "height": 400}, "has_touch": True, "is_mobile": True})):
            pg = br.new_page(**kw)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            pg.evaluate("""async()=>{const m=await import('./bets3d.js');const el=document.createElement('div');el.style.cssText='position:fixed;left:0;right:0;top:0;z-index:99999;height:100%';document.body.appendChild(el);
              for(const n of document.body.children)if(n!==el&&n.tagName!=='CANVAS')n.style.visibility='hidden';m.mountBets(__sbf.view,el,'knight')}""")
            pg.wait_for_timeout(9000); pg.screenshot(path=str(out / f"booth_{name}.png")); pg.close()
    finally:
        br.close(); srv.shutdown()
for e in errors[:8]: print(e[:300])
sys.exit(1 if errors else 0)