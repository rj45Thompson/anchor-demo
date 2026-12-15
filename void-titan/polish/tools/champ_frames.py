"""Champion frames for champion-staff-star-over-bossbar: py champ_frames.py OUT [secs]"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright
from numbers_probe import serve, START
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
srv, url = serve()
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    for w, h, touch in [(800, 400, True), (1280, 640, False)]:
        pg = br.new_context(viewport={"width": w, "height": h}, has_touch=touch).new_page()
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
        print(pg.evaluate(START, ["Storm", "champion", 2]))
        pg.wait_for_function("!document.getElementById('cinema').classList.contains('showName')", timeout=30000)
        for k in range(3):
            pg.wait_for_timeout(1500); pg.screenshot(path=str(out / f"f{k}_{w}x{h}.png"))
    br.close()
srv.shutdown()
