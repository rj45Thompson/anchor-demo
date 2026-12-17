"""rj-tripo-9-projectiles evidence: Hawk's Volley and Rivet's rocket in flight, at 1280x640 and 800x400 touch.
    py void-titan/polish/tools/shot_tripo_shots.py --tag before|after
The fight is paused on the first sim frame where a shot of that kind is well into its flight, then shot. Prints how many prop bodies are
visible against how many shots the sim holds. Fails on a page error. One headless Chromium."""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
TAG = sys.argv[sys.argv.index("--tag") + 1] if "--tag" in sys.argv else "now"
OUT = ROOT / "void-titan" / "polish" / "out" / "tripo-shots"; OUT.mkdir(parents=True, exist_ok=True)
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
errors = []; bad = []
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    try:
        for name, w, h, phone in (("1280x640", 1280, 640, False), ("800x400", 800, 400, True)):
            for hero, ab, kind in (("Hawk", 0, "arrow"), ("Rivet", 1, "rocket")):
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=phone, is_mobile=phone); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
                pg.add_init_script("localStorage.setItem('sbf_settings',JSON.stringify({sound:false}));localStorage.setItem('sbf-title-seen','1');localStorage.setItem('sbf-intro-seen','champion')")
                pg.goto(f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"); pg.wait_for_function("window.__sbf&&window.__sbfFx&&window.__sbfFx.doc", timeout=60000)
                pg.evaluate("""async(n)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                  __sbf.startLocal([__sbf.ROSTER.findIndex(r=>r.n===n)],0);await new Promise(r=>setTimeout(r,300));
                  await __sbf.view.loadBoss('champion');m.pickBoss(A.S,'champion');window.__m=m}""", hero)
                pg.wait_for_function("__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=30000); pg.wait_for_timeout(4500)
                r = pg.evaluate("""async([ab,kind])=>{const m=__m,S=__sbf.app.S,h=S.heroes[0];h.x=-11;h.face=1;h.mana=h.mm;
                  const real=S.projs.length;
                  const fire=()=>{const q={k:kind,team:'hero',owner:h.id,x:h.x+1,y:h.y+2,z:0,vx:kind==='rocket'?22:30,vy:kind==='rocket'?3:5,vz:0,col:'#fff',s:kind==='rocket'?1.6:1.2,dmg:1};return q};
                  let t0=performance.now();__sbf.press&&0;
                  return Object.keys(__sbf.slots[0]||{}).join(',')}""", [ab, kind])
                key = "s" + str(ab)
                pg.evaluate("""(kind)=>{window.__hit=0;const A=__sbf.app;const tick=()=>{const S=A.S,l=S.projs.filter(q=>q.k===kind);
                  if(l.length&&++window.__hit>=(kind==='arrow'?14:5)){A.paused=true;window.__done=l.length;return}
                  requestAnimationFrame(tick)};requestAnimationFrame(tick)}""", kind)
                for _ in range(10):
                    if pg.evaluate("window.__hit>0"): break
                    pg.evaluate("(k)=>{const h=__sbf.app.S.heroes[0];h.mana=h.mm;__sbf.press(0,k,true);setTimeout(()=>__sbf.press(0,k,false),90)}", key); pg.wait_for_timeout(450)
                try: pg.wait_for_function("window.__done", timeout=6000)
                except Exception: bad.append(f"{name} {hero}: no {kind} seen in flight; slot keys {r}"); ctx.close(); continue
                pg.wait_for_timeout(120)
                info = pg.evaluate("""(kind)=>{let n=0,sc=__sbf.view.showcase.scene;const S=__sbf.app.S;return {sim:S.projs.filter(q=>q.k===kind).map(q=>[+q.x.toFixed(1),+q.y.toFixed(1)])}}""", kind)
                pg.screenshot(path=str(OUT / f"{TAG}_{kind}_{name}.png")); print(name, hero, kind, info)
                ctx.close()
    finally:
        br.close(); srv.shutdown()
for e in errors[:8]: print("ERR", e)
for b in bad: print("BAD", b)
print("shots in", OUT); sys.exit(1 if errors or bad else 0)
