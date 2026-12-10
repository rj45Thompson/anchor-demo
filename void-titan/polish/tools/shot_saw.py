"""Evidence frames for the chainsaw upgrade and the screen blood (RJ 12-10). One headless Chromium, closed at the end.

    py void-titan/polish/tools/shot_saw.py [out_dir]        (default polish/out/saw)

Scenes (each prints the file it wrote and what is on the lens: coverage of the screen, coverage of your hero's window, drips):
  rev_<s>       Titan holds the saw trigger on the boss for s seconds (0.4 stage 1, 1.3 stage 2, 2.6 full spin): saw, sparks, stream
  saw_<t>       the same, then the trigger is let go: the lens after t s (splat, running drips, fading, clean)
  hold8         8 s of full-spin cutting: the lens never passes its cap and your hero's window stays mostly clear (series in json)
  heavy_<t>     one heavy up close (no saw): the lens splat it makes, then its run and fade
  stick         Doodle (a stickman) with the saw at full spin
  setting_<x>   2.6 s of saw under Off, Normal and Extra: Off leaves the lens clean
Exit 1 on any page error or console.error, 2 if a scene cannot be set up. Writes lens.json with every measurement.
"""
import sys, os, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "void-titan/polish/out/saw"
W, H = 1280, 720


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
            pg = br.new_page(viewport={"width": W, "height": H}, device_scale_factor=1)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)

            def start(hero, blood="extra", saw=True, x=0.0):
                pg.goto(base); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfLens", timeout=30000)
                pg.evaluate("b=>{localStorage.setItem('sbf_settings',JSON.stringify({blood:b,sound:false}))}", blood)
                pg.reload(); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfLens", timeout=30000)
                r = pg.evaluate("""async([name,saw,x])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                    const ch=__sbf.ROSTER.findIndex(r=>r.n===name);if(ch<0)return 'no hero '+name;__sbf.startLocal([ch],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';
                    const h=A.S.heroes[0];if(saw)h.items.push('saw');h.x=x;h.face=1;return 'ok'}""", [hero, saw, x])
                if r != "ok": print("FAILED:", r); sys.exit(2)
                calm(); pg.wait_for_timeout(3200); calm()

            def calm():   # a still scene: the boss does not attack, the hero cannot be hurt, the hero stays at the boss
                pg.evaluate("()=>{const S=__sbf.app.S,b=S.boss;b.next=999;b.supT=999;S.mobs=[];for(const h of S.heroes){h.hp=h.maxHp;h.inv=99}}")

            def hero_uv():
                return pg.evaluate("""()=>{const S=__sbf.app.S,h=S.heroes[0],o=__sbfHeroes.get(h.id);const v=new __sbf.view.showcase.THREE.Vector3(o.x,(o.y||0)+1.3,0).project(__sbf.view.showcase.camera);return [(v.x+1)/2,(v.y+1)/2]}""")

            def lens(): return pg.evaluate("hp=>__sbfLens.measure(hp)", hero_uv())

            def shot(name):
                f = OUT / f"{name}.png"; pg.screenshot(path=str(f)); m = lens(); log[name] = m; print(f, json.dumps(m))
                return m

            def hold(sec, then_release=True):
                pg.evaluate("()=>__sbf.press(0,'a',true)")
                t = 0
                while t < sec:
                    step = min(.5, sec - t); pg.wait_for_timeout(int(step * 1000)); calm(); t += step
                if then_release: pg.evaluate("()=>__sbf.press(0,'a',false)")

            def state(): return pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];return {rev:+h.sawR.toFixed(2),cut:h.sawC,bossHp:Math.round(__sbf.app.S.boss.hp)}}")

            # 1. revving up: stage 1, 2-3 and full spin, frames taken WHILE the trigger is held
            start("Titan")
            pg.evaluate("()=>__sbf.press(0,'a',true)")
            held = 0
            for s in (0.4, 1.3, 2.6):
                pg.wait_for_timeout(int((s - held) * 1000)); held = s; calm()
                st = state(); log[f"rev_{s}_state"] = st; print("state", st)
                shot(f"rev_{s}")
            pg.evaluate("()=>__sbf.press(0,'a',false)")
            # 2. let go: the lens over time
            for t, name in ((0.25, "saw_0.25"), (1.5, "saw_1.5"), (4.0, "saw_4"), (9.0, "saw_9")):
                pg.wait_for_timeout(int((t - (0 if name == "saw_0.25" else prev)) * 1000)); calm(); prev = t; shot(name)

            # 3. 8 s at full spin: the cap and the hero window, sampled every 0.5 s
            start("Titan")
            pg.evaluate("()=>__sbf.press(0,'a',true)")
            series = []
            for i in range(16):
                pg.wait_for_timeout(500); calm(); series.append(lens())
            shot("hold8"); pg.evaluate("()=>__sbf.press(0,'a',false)")
            log["hold8_series"] = series
            print("hold8 coverage", [s["coverage"] for s in series], "hero", [s["hero"] for s in series])

            # 4. one heavy up close, no saw
            start("Titan", saw=False)
            pg.evaluate("()=>{__sbf.slots[0].pc.hv++}")
            prev = 0
            for t in (0.3, 1.5, 4.0):
                pg.wait_for_timeout(int((t - prev) * 1000)); prev = t; calm(); shot(f"heavy_{t}")

            # 5. a stickman with the saw
            start("Doodle")
            hold(2.6, then_release=False); shot("stick"); pg.evaluate("()=>__sbf.press(0,'a',false)")

            # 6. the Blood setting rules the lens
            for b in ("off", "normal", "extra"):
                start("Titan", blood=b)
                hold(2.6, then_release=False); shot(f"setting_{b}"); pg.evaluate("()=>__sbf.press(0,'a',false)")
        finally:
            br.close(); srv.shutdown()
    (OUT / "lens.json").write_text(json.dumps(log, indent=1))
    if errors:
        print("PAGE ERRORS:"); [print(" ", e) for e in errors[:20]]; sys.exit(1)
    print("no page errors")


if __name__ == "__main__":
    main()
