"""CRITICAL! beside your hero (crit-word-over-own-body).  py void-titan/polish/tools/crit_side_probe.py OUT
Volt on the Sovereign at 1280x640 and 800x400: fires a crit event with the hero still on each side of the boss and running away from it
during the word's life, and samples how many px of the word lie over the hero's body box. Saves a crop per case; exit 1 if any case overlaps."""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(Path(__file__).resolve().parent))
from namecard_probe import serve, START

RUN = """async([x0,speed,ms])=>{const A=__sbf.app,h=A.S.heroes[0],c=__sbf.view.showcase.camera;let x=x0,on=true,last=performance.now();
 const hold=()=>{if(!on)return;h.x=x;h.y=0;h.vx=0;h.vy=0;h.hp=h.maxhp||100;h.inv=9;h.iv=9;requestAnimationFrame(hold)};hold();
 const wait=t=>new Promise(r=>setTimeout(r,t));await wait(1600);
 for(const e of document.querySelectorAll('.dmg'))if(e.textContent==='CRITICAL!')e.textContent='';await wait(1000);
 A.S.fx.push(['crit',h.id,h.x,h.y+2,50]);
 let worst=0,seen=0,n=0,box=null;const t0=performance.now();last=t0;
 await new Promise(done=>{const f=()=>{const now=performance.now();x+=speed*(now-last)/1000;last=now;
  const e=[...document.querySelectorAll('.dmg.crit')].find(e=>e.textContent==='CRITICAL!'&&e.style.display!=='none'&&+e.style.opacity>.25);
  if(e){seen++;const b=e.getBoundingClientRect(),P=(px,py)=>{const v=new c.position.constructor(px,py,0).project(c);return [(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight]};
   const a=P(h.x-.5,2.0),z=P(h.x+.5,.2),L=Math.min(a[0],z[0]),R=Math.max(a[0],z[0]),T=Math.min(a[1],z[1]),B=Math.max(a[1],z[1]);
   const w=Math.min(b.right,R)-Math.max(b.left,L),hh=Math.min(b.bottom,B)-Math.max(b.top,T);if(w>0&&hh>0){n++;worst=Math.max(worst,Math.round(Math.min(w,hh)))}
   box={w:[Math.round(b.left),Math.round(b.top),Math.round(b.width),Math.round(b.height)],h:[Math.round(L),Math.round(T),Math.round(R-L),Math.round(B-T)]}}
  if(now-t0<ms)requestAnimationFrame(f);else done()};f()});
 window.__stop=()=>{on=false};return {seen,over:n,worst_px:worst,box}}"""
CASES = [("left-still", -6, 0), ("right-still", 6, 0), ("left-run", -4, -7), ("right-run", 4, 7)]

srv, url = serve(); errors = []; bad = 0
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for W, H, touch in ((1280, 640, False), (800, 400, True)):
            ctx = br.new_context(viewport={"width": W, "height": H}, has_touch=touch); pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
            res = pg.evaluate(START, ["Volt", "sovereign", 0])
            if res != "ok": print("FAILED", res); sys.exit(2)
            pg.wait_for_timeout(7000)
            for name, x0, sp in CASES:
                r = pg.evaluate(RUN, [x0, sp, 330])
                b = r["box"]
                if b:
                    l = min(b["w"][0], b["h"][0]) - 40; t = min(b["w"][1], b["h"][1]) - 40
                    rr = max(b["w"][0] + b["w"][2], b["h"][0] + b["h"][2]) + 40; bb = max(b["w"][1] + b["w"][3], b["h"][1] + b["h"][3]) + 40
                    l, t = max(0, l), max(0, t)
                    if min(W, rr) > l and min(H, bb) > t:
                        pg.screenshot(path=str(out / f"{name}_{W}.png"), clip={"x": l, "y": t, "width": min(W, rr) - l, "height": min(H, bb) - t})
                pg.evaluate("()=>__stop()")
                print(json.dumps({"size": W, "case": name, **r}))
                if not r["seen"] or r["over"]: bad += 1
            ctx.close()
    finally:
        br.close(); srv.shutdown()
if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
print("FAIL" if bad else "PASS"); sys.exit(1 if bad else 0)