"""Where does the kill-frame hitch come from? Per frame around the kill: frame interval, time inside view.render, renderer.info programs/geometries/textures,
live coins/drops. Prints the frames >25 ms with the deltas. Local server, one browser.   py hitch_probe.py [W H]"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(Path(__file__).parent))
START = """async([boss])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(!m.pickBoss(A.S,boss))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=99999;return 'ok'}"""
REC = """()=>{const v=__sbf.view,R=v.showcase.composer.renderer,F=window.__p={rows:[],stop:false,last:performance.now(),rt:0,st:0};
 const r0=v.render;v.render=function(...a){const t=performance.now();const o=r0.apply(this,a);F.rt+=performance.now()-t;return o};
 F.sec={};const wrap=(o,n,tag)=>{if(!o||!o[n])return;const f=o[n];o[n]=function(...a){const t=performance.now();try{return f.apply(this,a)}finally{F.sec[tag]=(F.sec[tag]||0)+performance.now()-t}}};
 wrap(__sbfLens,'frame','lens.frame');wrap(v.showcase.composer,'render','composer.render');wrap(R,'compile','R.compile');wrap(R,'readPixels','readPx');wrap(__sbfAtmos,'update','atm.update');wrap(__sbfAtmos,'frame','atm.frame');wrap(__sbfLens,'splat','lens.splat');wrap(__sbfGore,'frame','gore.frame');{const f=__sbfGore.play;__sbfGore.play=function(ev){const t=performance.now();try{return f.call(this,ev)}finally{const d=performance.now()-t;if(d>1)F.sec['gp:'+ev[0]+':'+(ev[1]+'').slice(0,12)]=d}}};wrap(__sbfCoins,'frame','coins.frame');wrap(__sbfCoins,'event','coins.event');wrap(__sbf.view,'play','view.play');wrap(__sbfFx,'update','fx.update');wrap(__sbfFx,'spawn','fx.spawn');wrap(__sbfAtmos,'frame','atm.frame');wrap(__sbfCinema,'event','cin.event');wrap(__sbfProjector,'event','proj.event');
 const f=()=>{const n=performance.now(),d=n-F.last;F.last=n;const S=__sbf.app.S,i=R.info;
  F.rows.push({d:Math.round(d*10)/10,rt:Math.round(F.rt*10)/10,state:S.boss.state,st:Math.round(S.boss.st*100)/100,prog:i.programs.length,geo:i.memory.geometries,tex:i.memory.textures,coins:__sbfCoins.live(),calls:i.render.calls,tris:i.render.triangles});const sc={};for(const k in F.sec)sc[k]=Math.round(F.sec[k]*10)/10;F.rows[F.rows.length-1].sec=sc;F.sec={};F.rt=0;if(!F.stop)requestAnimationFrame(f)};requestAnimationFrame(f)}"""
def main():
    a = [x for x in sys.argv[1:] if x.isdigit()]; w = int(a[0]) if a else 1280; h = int(a[1]) if len(a) > 1 else 640
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            pg = br.new_page(viewport={"width": w, "height": h})
            pg.goto(url); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=30000)
            assert pg.evaluate(START, ["champion"]) == "ok"
            pg.wait_for_timeout(5000)
            pg.evaluate("()=>{for(const b of document.querySelectorAll('button'))if(b.textContent.trim()==='SKIP')b.click()}")
            pg.evaluate("()=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.next=999;S.boss.supT=999}")
            pg.keyboard.down("d"); pg.wait_for_timeout(500); pg.keyboard.up("d")
            for i in range(6):
                pg.keyboard.press("f"); pg.wait_for_timeout(130)
                pg.evaluate("()=>{const S=__sbf.app.S;if(S.boss.state==='idle'){S.boss.next=999;S.boss.supT=999}}")
            if "nowarm" not in sys.argv: pg.wait_for_function("window.__sbfWarm", timeout=60000)   # the boot-time shader warm-up of every boss model (view.js) is a one-off cost of its own
            pg.wait_for_timeout(1500)
            PN="()=>__sbf.view.showcase.composer.renderer.info.programs.map(p=>p.name+'|'+(p.cacheKey||'').slice(0,60))"
            before = pg.evaluate(PN); gb = pg.evaluate("()=>{const R=__sbf.view.showcase.composer.renderer;return R.info.memory.geometries}")
            pg.evaluate(REC)
            if "idle" in sys.argv: pg.wait_for_timeout(4000)
            elif "swing" in sys.argv:
                for i in range(6): pg.keyboard.press("f"); pg.wait_for_timeout(130)
                pg.wait_for_timeout(2000)
            cdp = None
            if "prof" in sys.argv:
                cdp = pg.context.new_cdp_session(pg); cdp.send("Profiler.enable"); cdp.send("Profiler.setSamplingInterval", {"interval": 100}); cdp.send("Profiler.start")
            pg.evaluate("()=>{__sbf.app.S.boss.hp=1}")
            for i in range(10):
                pg.keyboard.press("f"); pg.wait_for_timeout(100)
                if pg.evaluate("()=>__sbf.app.S.boss.state==='dying'"): break
            pg.wait_for_timeout(5500)
            if cdp:
                prof = cdp.send("Profiler.stop")["profile"]
                nodes = {n["id"]: n for n in prof["nodes"]}; t = 0; selfms = {}
                for sid, dt in zip(prof["samples"], prof["timeDeltas"]):
                    t += dt
                    if t < int(sys.argv[sys.argv.index("prof") + 1]) * 1000: 
                        cf = nodes[sid]["callFrame"]; k = "%s %s:%s" % (cf["functionName"] or "(anon)", cf["url"].split("/")[-1], cf["lineNumber"] + 1); selfms[k] = selfms.get(k, 0) + dt / 1000
                print("PROFILE first window: top self-time (ms)")
                for k, v in sorted(selfms.items(), key=lambda x: -x[1])[:22]: print("  %7.1f %s" % (v, k))
            after = pg.evaluate(PN); print("NEW PROGRAMS:", [x for x in after if x not in before])
            rows = pg.evaluate("()=>{window.__p.stop=true;return window.__p.rows}")
        finally:
            br.close()
    prev = None
    for k, r in enumerate(rows):
        if prev is not None and (r["d"] > 25 or r["prog"] != prev["prog"] or r["geo"] != prev["geo"] or r["tex"] != prev["tex"]):
            print(k, json.dumps(r), "| prev", prev["prog"], prev["geo"], prev["tex"])
        prev = r
    ds = sorted(r["d"] for r in rows); print("frames", len(rows), "median", ds[len(ds)//2], "worst", ds[-1])
main()
