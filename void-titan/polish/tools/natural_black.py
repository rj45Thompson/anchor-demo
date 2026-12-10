"""A natural Extra fight (Blade + 2 CPU vs the Champion, seeded) until the frame goes black (>60 % of the centre pure black); then say what the game was doing.
    py natural_black.py SEED [--gore-file PATH]
"""
import sys, io, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image
ROOT = Path(__file__).resolve().parents[3]
SEED = "let s=%d;Math.random=()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296};"
def black(pg):
    im = Image.open(io.BytesIO(pg.screenshot())).convert("L").crop((300, 150, 1000, 500)); px = im.tobytes(); return sum(1 for v in px if v < 4) / len(px)
STATE = """()=>{const S=__sbf.app.S;return {ph:S.phase,boss:S.boss&&S.boss.id,bstate:S.boss&&S.boss.state,hp:S.boss&&S.boss.hp,hook:!!__sbf.view.showcase.hook,chunks:__sbfGore.debug.chunks.length,stats:__sbfGore.debug.stats,heroes:S.heroes.map(h=>[h.name,h.hp|0,h.down])}}"""
def main():
    seed = int(sys.argv[1])
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        pg = br.new_page(viewport={"width": 1280, "height": 720}); pg.add_init_script(SEED % seed) if seed else None
        pg.on("console", lambda m: print("  console", m.type, m.text[:160], flush=True) if m.type in ("error", "warning") and "UniformsUtils" not in m.text else None)
        if "--gore-file" in sys.argv:
            gf = Path(sys.argv[sys.argv.index("--gore-file") + 1]).read_text(encoding="utf8")
            pg.route("**/void-titan/gore.js", lambda r: r.fulfill(body=gf, content_type="text/javascript"))
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=2"); pg.wait_for_function("window.__sbfGore")
        pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([__sbf.ROSTER.findIndex(r=>r.n==='Blade')],2);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');m.pickBoss(A.S,'champion')}""")
        for i in range(60):
            pg.wait_for_timeout(700)
            b = black(pg)
            if i % 5 == 0: print(i, round(b, 2), pg.evaluate(STATE)["ph"], flush=True)
            if b > .6:
                print("BLACK at sample", i, round(b, 2), pg.evaluate(STATE), flush=True)
                for name, js in (("hide chunks", "()=>{__sbfGore.debug.chunks.forEach(c=>c.g.visible=false)}"),
                                 ("hide gore instanced", "()=>{__sbf.view.showcase.scene.traverse(n=>{if(n.isInstancedMesh&&n.name.startsWith('gore'))n.visible=false})}")):
                    pg.evaluate(js); pg.wait_for_timeout(500); print("  after", name, round(black(pg), 2), flush=True)
                break
        else: print("no black")
        br.close()
if __name__ == "__main__": main()
