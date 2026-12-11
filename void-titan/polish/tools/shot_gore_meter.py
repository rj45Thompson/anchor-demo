"""Evidence for the GORE meter and the WIPER (UC-SBF23). One headless Chromium, closed at the end.

    py void-titan/polish/tools/shot_gore_meter.py [out_dir] [--only desk|touch|portrait|nums]     (default polish/out/gore_meter)

For each viewport (1280x640, 800x400 touch, 390x844 touch portrait) it starts a fight, then at gore 100 / 50 / 0 (set by CLICKING the real slider)
fires the SAME burst (boss hits, a hero hit, a severed arm, six lens splats; Math.random seeded) and saves a frame + the lens coverage.
Then at full gore it holds the wiper blade mid-sweep (a frozen sweep clock) and saves a frame, and after the sweep another, with the lens coverage
before / mid / after. `nums` prints the gore sound gain at 100 / 50 / 0 by logging every gain the real sfx.play writes.
Exit 1 on a page error, 2 when a scene cannot be set up.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
args = [a for a in sys.argv[1:] if not a.startswith("--")]
only = sys.argv[sys.argv.index("--only") + 1] if "--only" in sys.argv else None
if only and only in args: args.remove(only)
OUT = Path(args[0]) if args else ROOT / "void-titan/polish/out/gore_meter"
LAYOUT = {"1280x640": dict(viewport={"width": 1280, "height": 640}), "920x1000": dict(viewport={"width": 920, "height": 1000}), "1000x1000": dict(viewport={"width": 1000, "height": 1000}),
          "800x400t": dict(viewport={"width": 800, "height": 400}, has_touch=True, is_mobile=True), "844x390t": dict(viewport={"width": 844, "height": 390}, has_touch=True, is_mobile=True),
          "667x375t": dict(viewport={"width": 667, "height": 375}, has_touch=True, is_mobile=True)}
OVERLAP_JS = """()=>{const q=s=>[...document.querySelectorAll(s)].filter(e=>e.offsetParent!==null||getComputedStyle(e).position==='fixed').map(e=>({s,r:e.getBoundingClientRect()})).filter(o=>o.r.width>0&&o.r.height>0);
  const mine=[...q('#goreTrack'),...q('#goreLab'),...q('#goreWipe')],others=[...q('#bossbar'),...q('#party'),...q('#pause'),...q('#team'),...q('#warn'),...q('.ctl .btn'),...q('.ctl .sp'),...q('.ctl .stick'),...q('#effects'),...q('#room')];
  const hit=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom,out=[];
  for(const m of mine){const r=m.r;if(r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight)out.push(m.s+' offscreen');for(const o of others)if(hit(r,o.r))out.push(m.s+' overlaps '+o.s+' '+Math.round(o.r.left)+','+Math.round(o.r.top))}
  return {track:!!document.querySelector('#goreTrack'),findings:out}}"""
VIEWS = {"desk": dict(viewport={"width": 1280, "height": 640}),
         "touch": dict(viewport={"width": 800, "height": 400}, has_touch=True, is_mobile=True),
         "portrait": dict(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True)}
SEED = "(()=>{let a=12345;Math.random=()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})()"


def main():
    OUT.mkdir(parents=True, exist_ok=True)

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    base = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []; result = {}
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            if only == "layout":
                for name, kw in LAYOUT.items():
                    ctx = br.new_context(device_scale_factor=1, **kw); pg = ctx.new_page()
                    pg.on("pageerror", lambda e: errors.append(str(e)))
                    pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf-intro-seen','champion');")
                    pg.goto(base + "?cpus=2"); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
                    pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([__sbf.ROSTER.findIndex(r=>r.n==='Blade')],2);
                        await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');m.pickBoss(A.S,'champion')}""")
                    pg.wait_for_timeout(2500)
                    r = pg.evaluate(OVERLAP_JS); print(name, json.dumps(r)); result[name] = r
                    pg.screenshot(path=str(OUT / f"layout_{name}.png")); ctx.close()
                OUT.joinpath("layout.json").write_text(json.dumps(result, indent=1)); br.close(); srv.shutdown()
                if errors: print("PAGE ERRORS:", errors[:5]); sys.exit(1)
                sys.exit(1 if any(v["findings"] for v in result.values()) else 0)
            for name, kw in VIEWS.items():
                if only and only not in (name, "nums") : continue
                if only == "nums" and name != "desk": continue
                ctx = br.new_context(device_scale_factor=1, **kw); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.on("console", lambda m: errors.append("console.error: " + m.text) if m.type == "error" else None)
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf-intro-seen','champion');")
                pg.goto(base + "?cpus=0"); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfGore", timeout=30000)
                pg.evaluate("()=>{const s=JSON.parse(localStorage.getItem('sbf_settings')||'{}');s.sound=" + ("true" if only == "nums" else "false") + ";localStorage.setItem('sbf_settings',JSON.stringify(s))}")
                pg.reload(); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfGore", timeout=30000)
                pg.evaluate(SEED)
                r = pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                    const ch=__sbf.ROSTER.findIndex(r=>r.n==='Blade');__sbf.startLocal([ch],0);
                    await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');if(!m.pickBoss(A.S,'champion'))return 'pick failed';return 'ok'}""")
                if r != "ok": print("FAILED:", r); sys.exit(2)
                pg.wait_for_timeout(3500)
                if name == "portrait":
                    f = OUT / "portrait.png"; pg.screenshot(path=str(f)); print(f)
                    ctx.close(); continue

                def keep(): pg.evaluate("()=>{for(const h of __sbf.app.S.heroes){h.hp=h.maxHp}}")
                def track(): return pg.evaluate("()=>{const r=document.querySelector('#goreTrack').getBoundingClientRect();return [r.left,r.top,r.width,r.height]}")
                def set_level(L):
                    # UC-SBF23b: the level's one control is the Options slider (#stGore); the fight HUD has no slider any more
                    pg.evaluate("(L)=>{const st=document.querySelector('#stGore');st.value=Math.round(L*100);st.dispatchEvent(new Event('input'))}", L)
                    return pg.evaluate("()=>[JSON.parse(localStorage.getItem('brp-save')).settings.gore,String(Math.round(__sbfGoreUI.level()*100)),!document.querySelector('#goreWipe').hidden]")
                def burst():
                    pg.evaluate("""()=>{__sbf.view.lens.clear();const v=__sbf.view,A=__sbf.app,h=A.S.heroes[0];
                        v.play(['tx','80',1.5,13,-.5,'#ffe066',24]);v.play(['tx','60',-2,9,-.5,'#ffe066',24]);v.play(['tx','45',0,11,-.5,'#ffe066',24]);
                        v.play(['tx','-30',h.x,3,0,'#ff6b81',16]);try{__sbfGore.debug.sever(h.id,'arm.R')}catch(e){}
                        for(const [u,w,pw] of [[.2,.7,1.2],[.5,.55,1],[.78,.72,1.2],[.35,.3,.9],[.62,.35,.9],[.9,.5,1]])v.lens.splat(u,w,pw)}""")
                def cov(): return pg.evaluate("()=>__sbf.view.lens.measure()")["coverage"]
                def shot(n, clip=True):
                    f = OUT / f"{name}_{n}.png"; pg.screenshot(path=str(f)); print(f); return f
                res = {}
                if only != "nums":
                    for L in (1, .5, 0):
                        print(name, "slider", L, set_level(L)); keep(); burst(); pg.wait_for_timeout(900); keep()
                        res[f"cov@{int(L*100)}"] = cov(); res[f"drops@{int(L*100)}"] = pg.evaluate("()=>__sbfGore.debug.stats")
                        shot(f"gore{int(L*100)}")
                    # the wiper at full gore: hold the blade mid-sweep, then let it finish
                    set_level(1); keep(); burst(); pg.wait_for_timeout(500); keep()
                    res["wipe_btn_visible"] = pg.evaluate("()=>!document.querySelector('#goreWipe').hidden")
                    res["cov_before_wipe"] = cov(); shot("wipe0_before")
                    pg.evaluate("()=>{window.__t=100;globalThis.__sbfWipeNow=()=>window.__t}")
                    pg.evaluate("()=>__sbfGoreUI.wipe()")
                    for t in (100.05, 100.1, 100.15, 100.21):
                        pg.evaluate("t=>{window.__t=t}", t); pg.wait_for_timeout(120)
                    keep(); res["cov_mid_wipe"] = cov(); shot("wipe1_mid")
                    pg.evaluate("()=>{window.__t=100.6}"); pg.wait_for_timeout(400)
                    res["cov_after_wipe"] = cov(); res["sweeping_after"] = pg.evaluate("()=>__sbfGoreUI.sweeping"); shot("wipe2_after")
                    # repeatable: after the cooldown a second press works
                    pg.evaluate("()=>{window.__t=101}"); burst(); pg.wait_for_timeout(300)
                    res["second_press"] = pg.evaluate("()=>__sbfGoreUI.wipe()")
                    # not at less than full
                    pg.evaluate("()=>{window.__t=102}"); pg.wait_for_timeout(300); set_level(.9)
                    res["btn_hidden_at_90"] = pg.evaluate("()=>document.querySelector('#goreWipe').hidden"); res["wipe_at_90"] = pg.evaluate("()=>__sbfGoreUI.wipe()")
                    set_level(1)
                    # the Q key
                    pg.evaluate("()=>{window.__t=103}"); pg.wait_for_timeout(300); pg.keyboard.press("KeyQ"); pg.wait_for_timeout(100)
                    res["q_key_sweeping"] = pg.evaluate("()=>__sbfGoreUI.sweeping")
                else:
                    # the gore sound gain: log every gain the real sfx.play writes
                    pg.mouse.click(600, 300); pg.wait_for_timeout(500)
                    pg.evaluate("""async()=>{const {sfx}=await import('./sfx.js');window.__sfx=sfx;window.__w=[];
                        const og=AudioContext.prototype.createGain;AudioContext.prototype.createGain=function(){const g=og.call(this),p=g.gain,d=Object.getOwnPropertyDescriptor(AudioParam.prototype,'value');
                            Object.defineProperty(p,'value',{set(v){if(window.__cap)window.__w.push(v);d.set.call(p,v)},get(){return d.get.call(p)}});return g};
                        sfx.unlock();for(const k of ['hit_acid','hurt','down','punch'])await sfx.load(k)}""")
                    pg.wait_for_timeout(300)
                    for L in (1, .5, 0):
                        set_level(L); out = {}
                        for k in ('saw_gore', 'hurt', 'down', 'punch'):
                            pg.evaluate("()=>{window.__w=[]}")
                            for _ in range(5): pg.evaluate("k=>{window.__cap=true;__sfx.play(k);window.__cap=false}", k); pg.wait_for_timeout(180)
                            w = pg.evaluate("()=>window.__w.filter(v=>v>0)"); out[k] = round(sum(w) / len(w), 4) if w else 0.0
                            pg.wait_for_timeout(700)
                        res[f"sfx_gain@{int(L*100)}"] = out
                print(name, json.dumps(res)); result[name] = res
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    (OUT / "numbers.json").write_text(json.dumps(result, indent=1))
    if errors:
        print("PAGE ERRORS:", errors[:8]); sys.exit(1)
    print("no page errors")


if __name__ == "__main__":
    main()
