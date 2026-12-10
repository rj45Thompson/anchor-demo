"""Evidence for the cinema work (UC-SBF14, UC-SBF15 step 4, UC-SBF16 step 1): one mode per run, one headless browser, closed at the end.

    py void-titan/polish/tools/shot_cinema.py stages  OUT      # every stage in a live fight, god rays + fog on
    py void-titan/polish/tools/shot_cinema.py super   OUT      # a hero super: push-in, frames at 0.15 / 0.45 / 0.9 s after the cast
    py void-titan/polish/tools/shot_cinema.py kill    OUT      # the last blow: slow-motion orbit
    py void-titan/polish/tools/shot_cinema.py title   OUT      # first load: the flight and the logo (time is seeked, the real run is 17 s)
    py void-titan/polish/tools/shot_cinema.py intro   OUT [boss]   # a boss intro with its name card and captions
    py void-titan/polish/tools/shot_cinema.py fps     OUT      # mean frame time per boss with rays on (uses requestAnimationFrame, unthrottled)
Exit 1 on a page error or console.error, 2 if a fight could not be started.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
BOSSES = ["champion", "knight", "seraph", "sovereign", "vharaxis", "colossus"]
START = """async([hero,boss,cpus])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);if(ch<0)return 'no hero '+hero;
 const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(boss==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);if(!m.pickBoss(A.S,boss))return 'pick failed';return 'ok'}"""
CALM = "()=>{const A=__sbf.app,h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999;A.S.boss.next=999;return 'ok'}"


def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"


def shot(pg, out, name):
    f = out / name; pg.screenshot(path=str(f)); print(f)


def main():
    mode, out = sys.argv[1], Path(sys.argv[2]); before = mode.endswith("_before"); mode = mode.replace("_before", ""); out.mkdir(parents=True, exist_ok=True)
    arg = sys.argv[3] if len(sys.argv) > 3 else None
    srv, url = serve(); errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            if mode != "title":   # the title flight must not run in the fight modes: mark it seen before the page loads
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            if not before: pg.wait_for_function("window.__sbfCinema", timeout=30000)
            if mode == "stages":
                pg.add_init_script("1")
                for b in BOSSES:
                    r = pg.evaluate(START, ["Storm", b, 0])
                    if r != "ok": print("FAILED", b, r); sys.exit(2)
                    pg.wait_for_timeout(4800); pg.evaluate(CALM); pg.evaluate("__sbfCinema.endIntro()"); pg.wait_for_timeout(900)
                    shot(pg, out, f"stage_{b}.png")
                    pg.evaluate("()=>{const A=__sbf.app;A.S.phase='select'}"); pg.wait_for_timeout(200)
            elif mode == "rays":   # tune: arg = json of blurMat uniforms, one stage per call (arg2)
                tune = json.loads(arg); boss = sys.argv[4]
                r = pg.evaluate(START, ["Storm", boss, 0])
                pg.wait_for_timeout(4800); pg.evaluate(CALM); pg.evaluate("__sbfCinema.endIntro()")
                pg.evaluate("t=>{for(const k in t){(k==='dbg'?__sbfAtmos.pass.uniforms:__sbfAtmos.blurMat.uniforms)[k].value=t[k]}}", tune); pg.wait_for_timeout(700)
                shot(pg, out, f"rays_{boss}.png"); print(pg.evaluate("__sbfAtmos.probe()"))
            elif mode == "super":
                r = pg.evaluate(START, ["Ember", "champion", 1])
                if r != "ok": print("FAILED", r); sys.exit(2)
                pg.wait_for_timeout(4800); pg.evaluate(CALM); pg.evaluate("__sbfCinema.endIntro()"); pg.wait_for_timeout(900)
                shot(pg, out, "super_before.png")
                pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];h.cd=[0,0,0];h.act=null;__sbf.slots[0].pc.s2++}")
                t0 = 0
                for d in (0.15, 0.45, 0.9):
                    pg.wait_for_timeout(int((d - t0) * 1000)); t0 = d; shot(pg, out, f"super_{d:.2f}s.png")
            elif mode == "kill":
                r = pg.evaluate(START, ["Ember", "knight", 0])
                if r != "ok": print("FAILED", r); sys.exit(2)
                pg.wait_for_timeout(4800); pg.evaluate(CALM); pg.evaluate("__sbfCinema.endIntro()")
                pg.evaluate("()=>{const A=__sbf.app,h=A.S.heroes[0];A.S.boss.hp=3;h.cd=[0,0,0];h.act=null;__sbf.slots[0].pc.a++;__sbf.slots[0].pc.s0++}")
                ok = pg.wait_for_function("__sbf.app.S.boss.state==='dying'", timeout=8000)
                pg.wait_for_timeout(600); print("slow factor 0.6 s after the last blow:", pg.evaluate("__sbfCinema.state.slow"), " frame fit:", pg.evaluate("__sbfCinema.state.fit"))
                for i, d in enumerate((0.3, 0.9, 1.6, 2.4)):
                    pg.wait_for_timeout(300); shot(pg, out, f"kill_{i}_{d:.1f}s.png")
                print("slow factor", pg.evaluate("__sbfCinema.state.slow"))
            elif mode == "title":
                pg.wait_for_function("__sbfCinema.ready", timeout=40000)
                for i, t in enumerate((1.3, 8.9, 11.9, 14.0)):
                    pg.evaluate(f"__sbfCinema.seek({t})"); pg.wait_for_timeout(450); shot(pg, out, f"title_{i}_flight_{t}s.png")
                pg.evaluate("__sbfCinema.seek(15.55)"); pg.wait_for_timeout(260); shot(pg, out, "title_4_slam.png"); pg.wait_for_timeout(1000); shot(pg, out, "title_5_logo.png")
                pg.wait_for_timeout(1800); shot(pg, out, "title_6_card.png")
                print("seen flag", pg.evaluate("localStorage.getItem('sbf-title-seen')"))
            elif mode == "intro":
                boss = arg or "knight"
                r = pg.evaluate(START, ["Storm", boss, 1])
                if r != "ok": print("FAILED", r); sys.exit(2)
                t0 = 0
                for d in (0.5, 1.7, 3.8, 5.4):
                    pg.wait_for_timeout(int((d - t0) * 1000)); t0 = d; shot(pg, out, f"intro_{boss}_{d:.1f}s.png")
            elif mode == "fps":
                res = {}
                for b in BOSSES:
                    r = pg.evaluate(START, ["Storm", b, 2])
                    if r != "ok": print("FAILED", b, r); sys.exit(2)
                    pg.wait_for_timeout(5500)
                    pg.evaluate("()=>{const A=__sbf.app,h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999}")
                    # frame interval (vsync-capped) and the render call itself, synced with gl.finish so the GPU work counts
                    res[b] = pg.evaluate("""()=>new Promise(res=>{const v=__sbf.view,gl=document.querySelector('#view').getContext('webgl2'),r0=v.render,a=[],c=[];let l=performance.now(),n=0;
                      v.render=function(...x){const t=performance.now();const o=r0.apply(this,x);gl.finish();c.push(performance.now()-t);return o};
                      const f=t=>{a.push(t-l);l=t;if(++n<200)requestAnimationFrame(f);else{v.render=r0;a.sort((x,y)=>x-y);c.sort((x,y)=>x-y);res({frame:+a[100].toFixed(2),render:+c[100].toFixed(2),renderMean:+(c.reduce((s,x)=>s+x,0)/c.length).toFixed(2)})}};requestAnimationFrame(f)})""")
                    pg.evaluate("()=>{__sbf.app.S.phase='select'}"); pg.wait_for_timeout(200)
                print(json.dumps(res))
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:6]); sys.exit(1)


if __name__ == "__main__":
    main()
