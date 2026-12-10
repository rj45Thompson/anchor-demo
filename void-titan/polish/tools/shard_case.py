"""The 'giant red shards' case, forced: a Cosmic Champion fight with blood OFF and no CPUs, the fight loop paused, and the pack
effect that drew the shards (dark.big = Piloto AOE_Explosion_Dark, its Flecks_Clipped_Alpha layer) played ON THE BOSS at the boss
'big' scale, exactly as view.js burst() plays a dark element's big hit there. Frames at fixed effect times, time stepped by hand.

    py void-titan/polish/tools/shard_case.py OUT_DIR [effect=dark.big]

Prints, per frame, the live particles of that effect: how many, the largest world size, how many sit past the arena front
(z > nearZ, which fx.js does not draw) and the largest size ON SCREEN after fx.js's screen cap. One headless Chromium, closed at the end.
Serves the tree it sits in, so a copy of an older commit shoots its own version (the before frames).
"""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
OUT = Path(sys.argv[1]); OUT.mkdir(parents=True, exist_ok=True)
EFF = sys.argv[2] if len(sys.argv) > 2 else "dark.big"
STATS = """(id)=>{const F=__sbfFx,cam=__sbf.view.showcase.camera,V=cam.position.constructor,v=new V(),H=innerHeight,f=H/2/Math.tan(cam.fov*Math.PI/360);
 const sc=F.doc.map.scale,near=sc.nearZ??1e9;let n=0,maxW=0,past=0,maxPx=0;
 for(const p of F.parts){if(p.I.id!==id)continue;n++;const w=Math.max(p.sz,p.sy*(p.L.mode==='Stretch'?(p.L.lengthScale||1):1));maxW=Math.max(maxW,w);if(p.z>near){past++;continue}
  v.set(p.x,p.y,p.z).applyMatrix4(cam.matrixWorldInverse);const d=-v.z;if(d<=.05)continue;let px=w*f/d;
  const cap=p.L.blend==='add'?sc.screenCapAdd:sc.screenCapAlpha;if(cap!=null)px=Math.min(px,cap*H);maxPx=Math.max(maxPx,px)}
 return {n,maxW:+maxW.toFixed(2),pastArenaFront:past,maxScreenPx:Math.round(maxPx)}}"""


def main():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 720})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf-intro-seen','champion');localStorage.setItem('sbf_settings',JSON.stringify({blood:'off',sound:false}))")
            pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&window.__sbfFx&&window.__sbfFx.doc", timeout=60000)
            r = pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([m.ROSTER.findIndex(r=>r.n==='Shade')],0);
                await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('champion');return m.pickBoss(A.S,'champion')?'ok':'pick failed'}""")
            if r != "ok": print("FAILED", r); sys.exit(2)
            pg.wait_for_timeout(5500)
            pg.evaluate("()=>{const A=__sbf.app;A.S.boss.next=999;const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999;A.paused=true;__sbfFx.timeScale=0}")
            # where view.js puts a dark element's big hit on the boss: hurtBoss sends z -0.6 at the hit height; a head-height hit is 'on the boss'
            pt = pg.evaluate("""(id)=>{const F=__sbfFx,K=F.doc.map.scale,b=__sbf.app.S.boss;F.spawn(id,b.x||0,9,-.6,{scale:K.bossBig});return [b.x||0,9,-.6,K.bossBig]}""", EFF)
            print("spawned", EFF, "at", pt)
            t = 0.0
            for target in (0.25, 0.6, 1.0, 1.6):
                while t < target - 1e-6:
                    pg.evaluate("()=>__sbfFx.step(1/60)"); t += 1 / 60
                pg.wait_for_timeout(250)
                f = OUT / f"{EFF.replace('.', '_')}_{target:.2f}s.png"; pg.screenshot(path=str(f))
                print(f, json.dumps(pg.evaluate(STATS, EFF)))
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
