"""Evidence frames for the pacing pass (RJ 12-10): the lens clears from the inside, the camera frames closer on small screens.

    py void-titan/polish/tools/shot_pace.py [out_dir]       (default polish/out/pace)

Per size (1280x640 desktop, 800x400 phone landscape): a three-hero fight with the heroes at both edges and the boss mid-Sweep (heroes in frame),
and a lens splat at 0, .15, .3, .45, .8 and 1.6 s (coverage and the clear share of the splat's middle printed). One headless Chromium.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "void-titan/polish/out/pace"
SIZES = [(1280, 640), (800, 400)]

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, log = [], {}
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for W, H in SIZES:
                pg = br.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)
                pg.goto(base); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfLens", timeout=30000)
                pg.evaluate("()=>{localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))}")
                pg.reload(); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfLens", timeout=30000)
                r = pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                    __sbf.startLocal([0],2);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';
                    const S=A.S;S.heroes.forEach((h,i)=>{h.x=[-10.3,0,10.3][i];h.inv=99;h.face=i===2?-1:1});return 'ok'}""")
                if r != "ok": print("FAILED:", r); sys.exit(2)
                pg.wait_for_timeout(3600)
                pg.evaluate("()=>{const S=__sbf.app.S;S.heroes.forEach(h=>{h.hp=h.maxHp;h.inv=99});import('./sim.js').then(m=>m.forceAttack(S,'sweep'))}")
                pg.wait_for_timeout(900)
                f = OUT / f"fight_{W}x{H}.png"; pg.screenshot(path=str(f)); print(f)
                fov = pg.evaluate("()=>__sbf.view.showcase.camera.fov"); log[f"fov_{W}"] = fov; print("fov", W, fov)
                # the lens: one big splat in the middle of the screen, then frames as it ages
                pg.evaluate("()=>{__sbf.app.S.boss.next=999;__sbf.app.S.boss.supT=999;__sbf.app.S.boss.state='idle';__sbf.app.paused=true;__sbfLens.clear();__sbfLens.splat(.5,.55,1.3,{grace:false})}")
                t0 = 0
                for t in [0.0, .15, .3, .45, .8, 1.6]:
                    pg.wait_for_timeout(int((t - t0) * 1000) + 30); t0 = t
                    f = OUT / f"lens_{W}x{H}_{int(t*100):03d}.png"; pg.screenshot(path=str(f))
                    m = pg.evaluate("()=>__sbfLens.measure(null)"); log[f"lens_{W}_{t}"] = m; print(f.name, json.dumps(m))
                pg.close()
        finally:
            br.close()
    (OUT / "pace.json").write_text(json.dumps(log, indent=1))
    if errors: print("ERRORS:", errors[:5]); sys.exit(1)

main()
