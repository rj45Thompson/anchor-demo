"""How big is a hit spark on the boss, and can you see through it? (green-star-burst)    py void-titan/polish/tools/spark_probe.py OUT
Starts a Vharaxis fight (3 CPUs) at 1280x640 and 800x400, sends one heavy pale-green hit on the boss, holds its spark still and saves a frame.
Exit 1 if the spark (speed lines included) is wider than 30 % of the screen's height or its middle is filled."""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
sys.path.insert(0, str(Path(__file__).resolve().parent))
from namecard_probe import serve, START

HOLD = """()=>{const v=__sbf.view,sp=v.sparks.find(q=>q.g.visible&&q.age<q.life&&q.om.color.getHexString()==='86efac');if(!sp)return false;
 sp.life=1000;sp.age=450;sp.held=true;return true}"""
MEASURE = """()=>{const v=__sbf.view,cam=v.cam,sp=v.sparks.find(q=>q.held&&q.g.visible);if(!sp)return null;
 const reach=g=>{const p=g.attributes.position;let m=0;for(let i=0;i<p.count;i++)m=Math.max(m,Math.hypot(p.getX(i),p.getY(i)));return m};
 const inner=g=>{const p=g.attributes.position,c=g.attributes.color;let a=0;for(let i=0;i<p.count;i++)if(Math.hypot(p.getX(i),p.getY(i))<.22)a=Math.max(a,c?c.getW(i):1);return a};
 const right=sp.g.position.clone().set(1,0,0).applyQuaternion(cam.quaternion);
 const px=R=>{const a=sp.g.position.clone().project(cam),b=sp.g.position.clone().addScaledVector(right,R).project(cam);return Math.abs(b.x-a.x)*innerWidth/2};
 const k=sp.g.scale.x,c=sp.g.position.clone().project(cam);
 return {share:+(2*px(k*Math.max(reach(sp.ln.geometry),reach(sp.st.geometry)))/innerHeight).toFixed(3),middleAlpha:+Math.max(inner(sp.st.geometry),inner(sp.co.geometry)).toFixed(2),
  x:(c.x+1)/2*innerWidth,y:(1-c.y)/2*innerHeight}}"""

srv, url = serve(); errors = []; bad = 0
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for W, H in ((1280, 640), (800, 400)):
            ctx = br.new_context(viewport={"width": W, "height": H}); pg = ctx.new_page()
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=60000)
            res = pg.evaluate(START, ["Storm", "vharaxis", 3])
            if res != "ok": print("FAILED", res); sys.exit(2)
            pg.wait_for_timeout(9000)
            held = False
            for i in range(20):
                pg.evaluate("()=>__sbf.app.S.fx.push(['b',1,3,-1.2,'#86efac',34,16,.22,'phys.big'])")
                pg.wait_for_timeout(30)
                held = pg.evaluate(HOLD)
                if held: break
            if not held: print("FAILED no spark"); sys.exit(2)
            pg.wait_for_timeout(1500)
            row = pg.evaluate(MEASURE)
            pg.screenshot(path=str(out / f"spark_{W}.png"))
            print(json.dumps({"size": f"{W}x{H}", "share_of_height": row["share"], "middle_alpha": row["middleAlpha"], "at": [round(row["x"]), round(row["y"])]}))
            if row["share"] > .30 or row["middleAlpha"] > .05: bad += 1
            ctx.close()
    finally:
        br.close(); srv.shutdown()
if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
print("FAIL" if bad else "PASS"); sys.exit(1 if bad else 0)
