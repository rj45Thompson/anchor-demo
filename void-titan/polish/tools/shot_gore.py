"""Evidence frames for the blood and the destructible heroes (UC-SBF17 / UC-SBF18). One headless Chromium, closed at the end.

    py void-titan/polish/tools/shot_gore.py [out_dir]        (default polish/out/gore)

Scenes (each prints the file it wrote; exit 2 if a scene cannot be set up, 1 on any page error):
  bighit        a big hit on the boss, 0.25 s after: the spray
  fight20       20 s of a real fight (solo + 2 CPU heroes): splats on the walkway, decals on the boss, wound tints
  limb_<hero>   a sword arm / a leg / the head taken off a Meshy hero; the limb lying on the deck, the stump bleeding
  regrow        the same hero 0.12 s after the limbs pop back
  stick_burst   Doodle (a stickman) bursting into ink-and-blood pieces
  stick_limb    Sketch losing an arm
  setting_<x>   the same big hit + a severed arm under Off, Normal and Extra
"""
import sys, os, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "void-titan/polish/out/gore"


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 720}, device_scale_factor=1)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)

            def start(hero, cpus, boss="champion", blood="extra", wait=3500):
                pg.goto(base + f"?cpus={cpus}"); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfGore", timeout=30000)
                pg.evaluate("b=>{localStorage.setItem('sbf_settings',JSON.stringify({blood:b,sound:false}))}", blood)
                pg.reload(); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfGore", timeout=30000)
                r = pg.evaluate("""async([name,cpus,id])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                    const ch=__sbf.ROSTER.findIndex(r=>r.n===name);if(ch<0)return 'no hero '+name;__sbf.startLocal([ch],cpus);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);if(!m.pickBoss(A.S,id))return 'pick failed';return 'ok'}""", [hero, cpus, boss])
                if r != "ok": print("FAILED:", r); sys.exit(2)
                pg.wait_for_timeout(wait)

            def heroid(i=0): return pg.evaluate("i=>__sbf.app.S.heroes[i].id", i)
            def shot(name, clip=None):
                f = OUT / f"{name}.png"; pg.screenshot(path=str(f)); print(f)
                if name.startswith(("limb", "regrow", "stick", "setting")):   # a close crop around the hero (it is small in the full frame)
                    c = OUT / f"{name}_crop.png"; pg.screenshot(path=str(c), clip={"x": 440, "y": 430, "width": 400, "height": 225}); print(c)
                    if name.startswith("limb"):   # and a close crop on the first flying limb
                        pt = pg.evaluate("()=>{const c=__sbfGore.debug.chunks[0];if(!c)return null;const v=c.g.position.clone().project(__sbf.view.showcase.camera);return [(v.x+1)/2*1280,(1-v.y)/2*720]}")
                        if pt:
                            z = OUT / f"{name}_limb.png"; pg.screenshot(path=str(z), clip={"x": max(0, pt[0] - 130), "y": max(0, pt[1] - 73), "width": 260, "height": 146}); print(z)
            def keep_alive():   # a still scene: the hero cannot die between the call and the frame
                pg.evaluate("()=>{for(const h of __sbf.app.S.heroes){h.hp=h.maxHp}}")
            def stats(): return pg.evaluate("__sbfGore.debug.stats")

            # 1. a big hit on the boss
            start("Blade", 0); keep_alive()
            pg.evaluate("()=>{__sbf.view.play(['tx','80',1.5,13,-.5,'#ffe066',24]);__sbf.view.play(['tx','60',-2,9,-.5,'#ffe066',24])}")
            pg.wait_for_timeout(260); shot("bighit"); print("stats", stats())

            # 2. the fight, 20 s, with CPU heroes helping
            start("Blade", 2, wait=500)
            pg.wait_for_timeout(19500); shot("fight20"); print("stats", stats())
            if os.environ.get("GORE_DIAG"):   # which layer draws the red shards? hide the gore meshes, then the limbs, and look again
                for name, js in (("gore instanced meshes", "()=>{__sbf.view.showcase.scene.traverse(o=>{if(o.isInstancedMesh&&(o.name.startsWith('gore')||o.material.type==='MeshLambertMaterial'))o.visible=false})}"),
                                 ("limb chunks", "()=>{__sbfGore.debug.chunks.forEach(c=>c.g.visible=false)}")):
                    pg.evaluate(js); pg.wait_for_timeout(300); shot("fight20_hide_" + name.split()[0])
                sys.exit(0)
            pg.wait_for_timeout(2500); shot("fight22"); print("stats", stats())

            # 3. dismemberment on three rigs
            for hero in ("Blade", "Zen", "Rivet", "Frost"):
                start(hero, 0); keep_alive(); hid = heroid()
                parts = pg.evaluate("id=>__sbfGore.debug.parts(id)", hid); print(hero, "parts", parts)
                pg.evaluate("id=>{__sbfGore.debug.sever(id,'leg.L')}", hid) if "leg.L" in parts else None
                pg.evaluate("id=>{__sbfGore.debug.sever(id,'arm.R')}", hid) if "arm.R" in parts else pg.evaluate("id=>{__sbfGore.debug.sever(id,'head')}", hid)
                keep_alive(); pg.wait_for_timeout(2300); shot(f"limb_{hero}"); print("lost", pg.evaluate("id=>__sbfGore.debug.lost(id)", hid), stats())
                if hero == "Blade":
                    pg.wait_for_timeout(1500); shot("limb_Blade_later")
                    pg.evaluate("id=>__sbfGore.debug.regrow(id)", hid); pg.wait_for_timeout(120); shot("regrow_pop"); pg.wait_for_timeout(900); shot("regrow_done")
                    print("after regrow lost", pg.evaluate("id=>__sbfGore.debug.lost(id)", hid))

            # 4. stickmen
            start("Doodle", 0); keep_alive(); hid = heroid(); pg.evaluate("id=>__sbfGore.debug.burst(id)", hid); pg.wait_for_timeout(450); shot("stick_burst_early")
            pg.wait_for_timeout(2200); shot("stick_burst"); print(stats())
            start("Sketch", 0); keep_alive(); hid = heroid(); pg.evaluate("id=>__sbfGore.debug.sever(id,'arm.1')", hid); pg.evaluate("id=>__sbfGore.debug.sever(id,'leg.2')", hid)
            keep_alive(); pg.wait_for_timeout(1800); shot("stick_limb")

            # 5. the three settings, same scene
            for b in ("off", "normal", "extra"):
                start("Aegis", 0, blood=b); keep_alive(); hid = heroid()
                pg.evaluate("id=>{__sbf.view.play(['tx','80',1.5,13,-.5,'#ffe066',24]);__sbf.view.play(['tx','-30',__sbf.app.S.heroes[0].x,3,0,'#ff6b81',16]);try{__sbfGore.debug.sever(id,'arm.R')}catch(e){}}", hid)
                keep_alive(); pg.wait_for_timeout(1500); shot(f"setting_{b}"); print(b, stats(), "mode", pg.evaluate("__sbfGore.mode"))
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:8]); sys.exit(1)
    print("no page errors")


if __name__ == "__main__":
    main()
