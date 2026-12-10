"""Evidence for the projector disc (UC-SBF21): one mode per run, one headless browser, closed at the end.

    py void-titan/polish/tools/shot_projector.py frames OUT [boss ...]   # descent, mid-sweep etch, finished grid, impact pulse (sim paused, time seeked)
    py void-titan/polish/tools/shot_projector.py fps OUT                 # render-call ms with the projector idle (finished deck), per boss
Exit 1 on a page error or console.error, 2 if a fight could not be started.
"""
import sys, json
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
from shot_cinema import serve, START, shot, BOSSES  # noqa
from playwright.sync_api import sync_playwright


def main():
    mode, out = sys.argv[1], Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
    bosses = sys.argv[3:] or ["knight", "vharaxis"]
    reduce = "reduce" in bosses; noproj = "noproj" in bosses; phone = "phone" in bosses   # noproj: the projector switched off, to see what the stage looks like without it
    bosses = [b for b in bosses if b not in ("reduce", "noproj", "phone")]
    srv, url = serve(); errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            pg = br.new_page(**({"viewport": {"width": 390, "height": 760}, "has_touch": True, "is_mobile": True} if phone else {"viewport": {"width": 1280, "height": 640}}), reduced_motion="reduce" if reduce else "no-preference")
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfProjector", timeout=30000)
            if noproj: pg.evaluate("()=>{__sbfProjector.frame=()=>{}}")
            if mode == "frames":
                for b in bosses:
                    # start the fight and freeze the sim in its intro at a chosen time: the projector follows the sim's intro timer
                    r = pg.evaluate(START, ["Storm", b, 0])
                    if r != "ok": print("FAILED", b, r); sys.exit(2)
                    pg.evaluate("()=>{__sbf.app.paused=true;const S=__sbf.app.S;S.boss.state='intro';S.boss.st=0;S.heroes[0].hp=S.heroes[0].maxHp=99999;S.heroes[0].inv=999}")
                    for tag, t in (("1_descent", .55), ("2_sweep_early", 1.6), ("3_sweep_mid", 2.2), ("4_sweep_late", 2.8)):
                        pg.evaluate(f"()=>{{__sbf.app.S.boss.st={t}}}"); pg.wait_for_timeout(500)
                        shot(pg, out, f"{b}_{tag}_{t}s.png")
                    # the opening over: finished deck, then an impact pulse
                    pg.evaluate("()=>{const S=__sbf.app.S;S.boss.state='idle';S.boss.st=0;S.boss.rise=S.boss.rest;__sbfProjector.hold(6)}"); pg.wait_for_timeout(900)
                    pg.evaluate("()=>{__sbfProjector.release()}"); pg.wait_for_timeout(900)
                    shot(pg, out, f"{b}_5_finished.png")
                    pg.evaluate("()=>{const v=__sbf.view;v.play(['k',1.2,.06]);v.play(['b',-5,.2,0,'#8b5cf6',40,12,.7,'boss.big']);}")
                    pg.wait_for_timeout(120); shot(pg, out, f"{b}_6_pulse_a.png")
                    pg.wait_for_timeout(200); shot(pg, out, f"{b}_7_pulse_b.png")
                    print(pg.evaluate("__sbfProjector.state()"))
                    pg.evaluate("()=>{__sbf.app.paused=false;__sbf.app.S.phase='select'}"); pg.wait_for_timeout(200)
            elif mode == "open":   # render-call ms (gl.finish-synced) during the opening itself: from 0.9 s to 3.1 s of the intro, where the sweep runs
                res = {}
                for b in bosses or ["knight"]:
                    pg.evaluate("()=>{if(__sbf.app.S)__sbf.app.S.phase='select'}"); pg.wait_for_timeout(300)
                    pg.evaluate("""()=>{window.__c=[];const v=__sbf.view,gl=document.querySelector('#view').getContext('webgl2'),r0=v.render;if(!window.__r0)window.__r0=r0;
                      v.render=function(...x){const t=performance.now();const o=window.__r0.apply(this,x);gl.finish();const B=__sbf.app.S&&__sbf.app.S.boss;window.__c.push([B&&B.state==='intro'?B.st:-1,performance.now()-t]);return o}}""")
                    r = pg.evaluate(START, ["Storm", b, 0])
                    if r != "ok": print("FAILED", b, r); sys.exit(2)
                    pg.wait_for_timeout(5200)
                    res[b] = pg.evaluate("""()=>{const a=window.__c.filter(x=>x[0]>=.9&&x[0]<=3.1).map(x=>x[1]).sort((x,y)=>x-y),o=window.__c.filter(x=>x[0]===-1).slice(5).map(x=>x[1]).sort((x,y)=>x-y);
                      if(!a.length)return {all:window.__c.length,sample:window.__c.slice(0,5)};return {opening:{n:a.length,median:+a[a.length>>1].toFixed(2),p90:+a[Math.floor(a.length*.9)].toFixed(2)},after:{n:o.length,median:o.length?+o[o.length>>1].toFixed(2):null}}}""")
                print(json.dumps(res))
            elif mode == "fps":
                res = {}
                for b in bosses or BOSSES:
                    r = pg.evaluate(START, ["Storm", b, 2])
                    if r != "ok": print("FAILED", b, r); sys.exit(2)
                    pg.wait_for_timeout(6500)
                    pg.evaluate("()=>{const A=__sbf.app,h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999}")
                    res[b] = pg.evaluate("""()=>new Promise(res=>{const v=__sbf.view,gl=document.querySelector('#view').getContext('webgl2'),r0=v.render,c=[];let n=0;
                      v.render=function(...x){const t=performance.now();const o=r0.apply(this,x);gl.finish();c.push(performance.now()-t);return o};
                      const f=()=>{if(++n<200)requestAnimationFrame(f);else{v.render=r0;c.sort((x,y)=>x-y);res({render:+c[100].toFixed(2)})}};requestAnimationFrame(f)})""")
                    pg.evaluate("()=>{__sbf.app.S.phase='select'}"); pg.wait_for_timeout(200)
                print(json.dumps(res))
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:6]); sys.exit(1)


if __name__ == "__main__":
    main()
