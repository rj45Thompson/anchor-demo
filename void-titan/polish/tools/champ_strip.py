"""Top-strip contact sheet of a Champion fight at 800x400: py champ_strip.py OUT [secs]  (champion-staff-star-over-bossbar)"""
import sys, io
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from numbers_probe import serve, START
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
secs = int(sys.argv[2]) if len(sys.argv) > 2 else 20
srv, url = serve(); strips = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = br.new_context(viewport={"width": 800, "height": 400}, has_touch=True).new_page()
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
    print(pg.evaluate(START, ["Storm", "champion", 2]))
    pg.wait_for_function("!document.getElementById('cinema').classList.contains('showName')", timeout=30000)
    for k in range(secs):
        pg.wait_for_timeout(1000)
        im = Image.open(io.BytesIO(pg.screenshot())).convert("RGB").crop((150, 0, 450, 140)); strips.append(im)
    br.close()
srv.shutdown()
cols = 4; rows = (len(strips) + cols - 1) // cols
sheet = Image.new("RGB", (300 * cols, 140 * rows))
for i, im in enumerate(strips): sheet.paste(im, ((i % cols) * 300, (i // cols) * 140))
sheet.save(out / "strip.png")
