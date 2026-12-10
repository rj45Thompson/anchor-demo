"""Frame cost at phone size: 800x400 landscape, touch emulation (pointer:coarse, so the game takes its phone path: pixel ratio
1.5, quarter-res god rays, fewer particles, no SMAA), device scale 3 like a current phone.

    py void-titan/polish/tools/phone_fps.py [out.json]

Per stage (title, hero select, boss select, shop, and a fight against each boss with 2 CPU heroes, sampled 6 s into the fight):
the REAL render cost - composer.render() wrapped and followed by gl.finish(), so the GPU work is inside the number (the same way
shot_cinema.py fps does it) - median and p90 over 150 frames, plus the frame interval. One headless Chromium, closed at the end.
What this is NOT: a phone. It is this PC's GPU drawing the phone path at phone resolution. A stage over BUDGET_MS here is over on
any phone; under it here says nothing certain about a phone's slower GPU.
Exit 1 if any stage's median render cost is over BUDGET_MS (default 16 ms), on a page error, or if the page is not on its phone path.
"""
import sys, json, threading, functools, http.server, socketserver, os
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
BUDGET = float(os.environ.get("BUDGET_MS", "16"))
BOSSES = ["champion", "knight", "seraph", "sovereign", "vharaxis", "colossus"]
START = """async([hero,boss,cpus])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);
 const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(boss==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);if(!m.pickBoss(A.S,boss))return 'pick failed';return 'ok'}"""
MEASURE = """(n)=>new Promise(res=>{const cp=__sbf.view.showcase.composer,gl=document.querySelector('#view').getContext('webgl2'),r0=cp.render,a=[],c=[];let l=performance.now(),k=0;
 cp.render=function(...x){const t=performance.now();const o=r0.apply(this,x);gl.finish();c.push(performance.now()-t);return o};
 const f=t=>{a.push(t-l);l=t;if(++k<n)requestAnimationFrame(f);else{cp.render=r0;a.sort((x,y)=>x-y);c.sort((x,y)=>x-y);const q=(v,p)=>+v[Math.min(v.length-1,Math.floor(v.length*p))].toFixed(2);
  res({render:q(c,.5),renderP90:q(c,.9),frame:q(a,.5),frameP90:q(a,.9),samples:c.length,dpr:__sbf.view.showcase.composer.renderer?__sbf.view.showcase.composer.renderer.getPixelRatio():null,live:window.__sbfFx?__sbfFx.live:null})}};requestAnimationFrame(f)})"""


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / "void-titan/polish/out/phone_fps.json"

    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, res = [], {}
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--disable-gpu-vsync", "--disable-frame-rate-limit"])
        try:
            ctx = br.new_context(viewport={"width": 800, "height": 400}, device_scale_factor=3, is_mobile=True, has_touch=True)
            pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf_settings',JSON.stringify({blood:'extra',sound:false}))")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfFx&&window.__sbfFx.doc", timeout=60000)
            coarse = pg.evaluate("matchMedia('(pointer:coarse)').matches")
            if not coarse:
                print("FAIL: the page is not on its phone path (pointer:coarse false)"); sys.exit(1)
            pg.wait_for_timeout(2500); res["title"] = pg.evaluate(MEASURE, 150)
            pg.evaluate("document.querySelector('#bSolo').click()"); pg.wait_for_timeout(3500); res["hero_select"] = pg.evaluate(MEASURE, 150)
            pg.evaluate("()=>{const A=__sbf.app;A.role='local';A.mode='solo';document.querySelector('#bBack').click();__sbf.startLocal([0],2)}")
            pg.wait_for_timeout(4500); res["boss_select"] = pg.evaluate(MEASURE, 150)
            pg.evaluate("()=>{const h=__sbf.app.S.heroes[0];h.gold=900}"); pg.evaluate("document.querySelector('#bShop').click()")
            pg.wait_for_function("window.__sbfShop3d&&window.__sbfShop3d.open", timeout=20000); pg.wait_for_timeout(3000); res["shop"] = pg.evaluate(MEASURE, 150)
            pg.evaluate("document.querySelector('#shop [data-close]').click()"); pg.wait_for_timeout(500)
            for b in BOSSES:
                pg.evaluate("()=>{__sbf.app.S&&(__sbf.app.S.phase='select')}"); pg.wait_for_timeout(200)
                r = pg.evaluate(START, ["Storm", b, 2])
                if r != "ok": print("FAILED", b, r); sys.exit(2)
                pg.wait_for_timeout(6000)
                pg.evaluate("()=>{for(const h of __sbf.app.S.heroes){h.hp=h.maxHp=99999;h.inv=999}}")
                res["fight_" + b] = pg.evaluate(MEASURE, 150)
            ctx.close()
        finally:
            br.close(); srv.shutdown()
    out.parent.mkdir(parents=True, exist_ok=True); out.write_text(json.dumps(res, indent=1))
    over = [k for k, v in res.items() if v["render"] > BUDGET]
    for k, v in res.items():
        print(f"{k:16s} render median {v['render']:6.2f} ms  p90 {v['renderP90']:6.2f}  frame {v['frame']:6.2f} ms  particles {v['live']}{'  <-- OVER' if k in over else ''}")
    if errors: print("PAGE ERRORS:", errors[:6]); sys.exit(1)
    print("RESULT", "FAIL" if over else "PASS", f"(budget {BUDGET} ms median render; {out})")
    sys.exit(1 if over else 0)


if __name__ == "__main__":
    main()
