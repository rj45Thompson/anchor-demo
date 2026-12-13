"""CRITICAL! words: how many at once, what outline, and a frame. (banner-red-on-red, crit-word-once)    py void-titan/polish/tools/crit_probe.py OUT [secs]
Plays a Vharaxis fight (3 CPUs) at 800x400 and 1280x640; exit 1 if two words are ever on screen together, the word glows or has no outline."""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
secs = float(sys.argv[2]) if len(sys.argv) > 2 else 45
sys.path.insert(0, str(Path(__file__).resolve().parent))
from namecard_probe import serve, START

WATCH = """()=>{window.__cm=0;window.__cn=0;const seen=new WeakMap();const tick=()=>{const w=[...document.querySelectorAll('.dmg.crit')].filter(e=>e.textContent==='CRITICAL!'&&e.style.display!=='none');
 if(w.length>__cm)__cm=w.length;for(const e of w){if(seen.get(e)!==true){__cn++;seen.set(e,true)}}
 for(const e of document.querySelectorAll('.dmg'))if(e.style.display==='none')seen.set(e,false);requestAnimationFrame(tick)};tick()}"""
STYLE = """()=>{const e=[...document.querySelectorAll('.dmg.crit')].find(e=>e.textContent==='CRITICAL!'&&e.style.display!=='none'&&+e.style.opacity>.8);if(!e)return null;
 const s=getComputedStyle(e),b=e.getBoundingClientRect();return{stroke:s.webkitTextStrokeWidth,shadow:s.textShadow,x:b.x,y:b.y,w:b.width,h:b.height}}"""

srv, url = serve(); errors = []; bad = 0
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for W, H in ((800, 400), (1280, 640)):
            ctx = br.new_context(viewport={"width": W, "height": H}); pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
            res = pg.evaluate(START, ["Storm", "vharaxis", 3])
            if res != "ok": print("FAILED", res); sys.exit(2)
            pg.evaluate(WATCH); style = None
            for i in range(int(secs * 10)):
                if style is None:
                    style = pg.evaluate(STYLE)
                    if style:
                        x, y = max(0, style["x"] - 120), max(0, style["y"] - 50)
                        pg.screenshot(path=str(out / f"crit_{W}.png"), clip={"x": x, "y": y, "width": min(W - x, style["w"] + 240), "height": min(H - y, style["h"] + 100)})
                pg.wait_for_timeout(100)
            most, total = pg.evaluate("()=>[__cm,__cn]")
            glow = bool(style) and ("16px" in style["shadow"] or "28px" in style["shadow"])
            outline = bool(style) and float(style["stroke"].replace("px", "")) >= 3
            row = {"size": f"{W}x{H}", "words_shown": total, "most_at_once": most, "stroke": style and style["stroke"], "shadow": style and style["shadow"][:70]}
            print(json.dumps(row))
            if not style or most > 1 or glow or not outline: bad += 1
            ctx.close()
    finally:
        br.close(); srv.shutdown()
if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
print("FAIL" if bad else "PASS"); sys.exit(1 if bad else 0)
