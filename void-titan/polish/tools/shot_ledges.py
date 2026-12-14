"""The side ledges of every stage, idle boss, one sheet (side-ledges-same): no two stages may share a ledge look.

    py void-titan/polish/tools/shot_ledges.py <out_prefix>
One headless browser. Writes <prefix>_<boss>.png (1280x640) and <prefix>_sheet.png (six frames at half size).
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
# where the lone hero stands: under no platform, so no slab is see-through for his sake
BOSSES = {"champion": 0, "knight": -4.2, "seraph": 0, "sovereign": -3.2, "vharaxis": 6.5, "colossus": 0}


def main():
    prefix = sys.argv[1]
    Path(prefix).parent.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors, shots = [], []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for boss, x in BOSSES.items():
                pg = br.new_page(viewport={"width": 1280, "height": 640})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
                r = pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(id==='colossus')A.S.done=['champion','knight','seraph','sovereign','vharaxis'];if(!m.pickBoss(A.S,id))return 'pick failed';
                    await new Promise(r=>setTimeout(r,9000));Object.assign(A.S.boss,{state:'idle',st:0,next:999,supT:999});return 'ok'}""", boss)
                if r != "ok":
                    print("FAILED:", boss, r); sys.exit(2)
                pg.evaluate("x=>{const h=__sbf.app.S.heroes[0];h.x=x;h.inv=999}", x)
                pg.wait_for_timeout(2500)
                pg.screenshot(path=f"{prefix}_{boss}.png"); shots.append((boss, f"{prefix}_{boss}.png"))
                pg.close()
        finally:
            br.close()
    srv.shutdown()
    sheet = Image.new("RGB", (1280, 960))
    for i, (boss, path) in enumerate(shots):
        im = Image.open(path).convert("RGB").resize((640, 320))
        ImageDraw.Draw(im).text((6, 306), boss, fill=(255, 255, 255))
        sheet.paste(im, ((i % 2) * 640, (i // 2) * 320))
    sheet.save(f"{prefix}_sheet.png")
    if errors:
        print("page errors:", errors[:5]); sys.exit(1)
    print("shot", prefix)


if __name__ == "__main__":
    main()
