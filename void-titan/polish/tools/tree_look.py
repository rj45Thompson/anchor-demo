"""Look-neutral check for the R9.2 merge steps: the same fixed camera, every stage, drawn through the carousel hook (no sim, no clock),
with and without ?nomerge; PNGs are diffed pixel by pixel.   py void-titan/polish/tools/tree_look.py OUTDIR
A merge that is look-neutral must give 0 differing pixels (the deck, rail, posts and stage sets are all static in this view)."""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
from PIL import Image, ImageChops
ROOT = Path(__file__).resolve().parents[3]
STAGES = ["void", "champion", "knight", "seraph", "sovereign", "vharaxis", "colossus"]
CAMS = {"front": [0, 6, 22, 0, 3, -20], "high": [0, 14, 16, 0, 0, -10], "left": [-14, 4, 12, 4, 2, -30]}
HOOK = """([st,c])=>{const V=__sbf.view.showcase;V.setStage(st);V.tickStage(0);window.__img=null;let k=0;V.setHook(()=>{V.camera.position.set(c[0],c[1],c[2]);V.camera.lookAt(c[3],c[4],c[5]);V.draw();if(++k===90)window.__img=V.composer.renderer.domElement.toDataURL('image/png')});return 1}"""
def shoot(query, out):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html{query}"; errs = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        ctx = br.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1); pg = ctx.new_page()
        pg.on("pageerror", lambda e: errs.append(str(e)))
        pg.add_init_script("let a=12345;Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}")
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))")
        pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbf.view.showcase", timeout=90000)
        pg.evaluate(HOOK, ["void", CAMS["front"]])   # the hook is taken before the first fight frames, so the moving mist has barely scrolled and does not depend on how long loading took
        pg.wait_for_function("window.__sbfFx&&window.__sbfFx.doc&&window.__sbfWarm", timeout=90000)
        for st in STAGES:
            for cn, c in CAMS.items():
                pg.evaluate(HOOK, [st, c]); pg.wait_for_function("window.__img", timeout=20000)   # 90 frames (the shader gate hides an object until its program has linked): the shader gate and any stage warm-up settle; the canvas itself, no page UI
                import base64; (out / f"{st}_{cn}.png").write_bytes(base64.b64decode(pg.evaluate("window.__img").split(",")[1]))
        ctx.close(); br.close(); srv.shutdown()
    return errs
if __name__ == "__main__":
    base = Path(sys.argv[1]); a, b = base / "merged", base / "nomerge"; a.mkdir(parents=True, exist_ok=True); b.mkdir(parents=True, exist_ok=True)
    c = base / "nomerge2"; c.mkdir(parents=True, exist_ok=True)
    import os
    q = os.environ.get("LOOK_Q", "")   # LOOK_Q="?nomerge=faces" compares "?nomerge=all" against that single switch off, to bisect
    if os.environ.get("LOOK_REUSE"):   # reuse the two ?nomerge baselines of an earlier run (bisecting): only the variant is shot
        import shutil; src = Path(os.environ["LOOK_REUSE"]); shutil.copytree(src / "nomerge", b, dirs_exist_ok=True); shutil.copytree(src / "nomerge2", c, dirs_exist_ok=True); e1 = shoot(q, a); e2 = []; bad = 0
        print("variant only"); sys.exit(0)
    e1 = shoot(q, a); e2 = shoot("?nomerge", b); shoot("?nomerge", c); bad = 0
    for f in sorted(b.glob("*.png")):   # control: the same build twice must match, or the harness is not deterministic
        d = ImageChops.difference(Image.open(f).convert("RGB"), Image.open(c / f.name).convert("RGB")); print("CONTROL", f.stem, sum(1 for px in d.getdata() if max(px) > 0))
    for f in sorted(a.glob("*.png")):
        d = ImageChops.difference(Image.open(f).convert("RGB"), Image.open(b / f.name).convert("RGB")); bb = d.getbbox()
        n = sum(1 for px in d.getdata() if max(px) > 0); mx = max(max(px) for px in d.getdata()) if bb else 0
        print(f"{f.stem:22s} differing px {n:7d}  max channel diff {mx}"); bad += n > 0
    print("errors", e1[:3], e2[:3]); print("LOOK-NEUTRAL" if not bad else f"{bad} images differ")


# same-page A/B: the page is built with ?nomerge, a frame is taken, the merges are applied to the live scene, the same frame is taken again.
APPLY = """()=>{const V=__sbf.view.showcase,sc=V.scene;let n=0;const arena=new Set(sc.children.filter((c,i)=>i<46&&c.isMesh));n+=V.tree.mergeStatic(sc,arena);
 for(const c of [...sc.children])if(c.isGroup&&c.children.length>1)n+=V.tree.mergeStatic(c);return n}"""
def same_page(out):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]); ctx = br.new_context(viewport={"width": 1280, "height": 720}, device_scale_factor=1); pg = ctx.new_page()
        pg.add_init_script("let a=12345;Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}")
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))")
        pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?nomerge"); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbf.view.showcase", timeout=90000)
        pg.evaluate(HOOK, ["void", CAMS["front"]]); pg.wait_for_function("window.__sbfFx&&window.__sbfFx.doc&&window.__sbfWarm", timeout=90000)
        import base64
        def shot(st, cn, c, tag):
            pg.evaluate(HOOK, [st, c]); pg.wait_for_function("window.__img", timeout=20000); (out / f"{st}_{cn}_{tag}.png").write_bytes(base64.b64decode(pg.evaluate("window.__img").split(",")[1]))
        shot("knight", "front", CAMS["front"], "warm")   # throw-away: the first shots after a fresh start are taken while shaders are still linking
        for st in STAGES:
            for cn, c in CAMS.items(): shot(st, cn, c, "before")
        print("merged objects:", pg.evaluate(APPLY))
        for st in STAGES:
            for cn, c in CAMS.items(): shot(st, cn, c, "after")
        br.close(); srv.shutdown()
