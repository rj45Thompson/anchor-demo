"""Bloom pass at strength 0 vs pass skipped: same page, same frame, per stage; the canvases must match.  py void-titan/polish/tools/tree_bloom_check.py"""
import sys, threading, functools, http.server, socketserver, base64, io
from pathlib import Path
import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).parent)); import tree_look as T
JS = """async([st,c,en,str])=>{const V=__sbf.view.showcase;V.setStage(st);V.tickStage(0);V.bloom.strength=str;let k=0,img=null;
 V.setHook(()=>{V.camera.position.set(c[0],c[1],c[2]);V.camera.lookAt(c[3],c[4],c[5]);V.bloom.enabled=en;V.bloom.strength=str;V.draw();if(++k===60)img=V.composer.renderer.domElement.toDataURL('image/png')});
 while(!img)await new Promise(r=>setTimeout(r,50));return img}"""
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *x): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(T.ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"]); pg = br.new_context(viewport={"width": 1280, "height": 720}).new_page()
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfWarm", timeout=90000)
    tot = 0
    for st in T.STAGES:
        for cn, c in T.CAMS.items():
            im = []
            for en, strn in ((True, 0.0), (False, 0.0)):
                im.append(np.asarray(Image.open(io.BytesIO(base64.b64decode(pg.evaluate(JS, [st, c, en, strn]).split(",")[1]))).convert("RGB")).astype(int))
            d = np.abs(im[0] - im[1]).max(2); print(f"{st}_{cn:6s} px>0 {(d>0).sum():6d} px>1 {(d>1).sum():6d} max {d.max()}"); tot += (d > 1).sum()
    print("TOTAL px>1:", tot); br.close(); srv.shutdown()
