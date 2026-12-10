"""Evidence for one hero ability: start a solo fight with that hero, fire the ability, and save frames (UC-SBF11/12 step 5).

    py void-titan/polish/tools/shot_special.py <hero> <ability 0|1|2|basic> <boss> <out_prefix> [delays_s ...] [--x X]
    e.g. py void-titan/polish/tools/shot_special.py Ember 2 champion polish/out/fx/ember_inferno 0.3 1.2 2.0

One headless browser, closed at the end; exits 2 if the fight or the ability cannot be started, 1 on any page error.
The game is served from the tree this file sits in, so a copy of the tree (an older commit) shoots its own version.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    a = [x for x in sys.argv[1:]]
    xpos = None
    if "--x" in a:
        i = a.index("--x"); xpos = float(a[i + 1]); del a[i:i + 2]
    hero, ab, boss, prefix = a[0], a[1], a[2], a[3]
    delays = [float(x) for x in a[4:]] or [0.5]

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *x): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")   # no 17 s title flight on the first load
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            started = pg.evaluate("""async([hero,boss,x])=>{const m=await import('./sim.js');const ch=m.ROSTER.findIndex(r=>r.n===hero);if(ch<0)return 'no hero '+hero;
                const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([ch],0);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
                if(boss==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);if(!m.pickBoss(A.S,boss))return 'pick failed';
                const t0=performance.now();while(A.S.boss.state==='intro'&&performance.now()-t0<20000)await new Promise(r=>setTimeout(r,50));   // a boss cannot be hurt in its intro
                A.S.boss.next=99;await new Promise(r=>setTimeout(r,1800));const h=A.S.heroes[0];if(x!==null)h.x=x;h.hp=h.maxHp=9999;h.inv=99;A.S.boss.next=99;return 'ok'}""", [hero, boss, xpos])
            if started != "ok":
                print("FAILED:", started); sys.exit(2)
            key = "a" if ab == "basic" else "s" + ab
            fired = pg.evaluate("""async(k)=>{const A=__sbf.app,h=A.S.heroes[0];h.cd=[0,0,0];h.act=null;h.sup=null;__sbf.slots[0].pc[k]++;await new Promise(r=>setTimeout(r,60));
                return k==='a'?!!h.act:(h.cd[+k[1]]>0||!!h.sup)}""", key)
            if not fired:
                print("FAILED: ability did not fire"); sys.exit(2)
            t0 = 0.0
            for i, d in enumerate(sorted(delays)):
                pg.wait_for_timeout(int((d - t0) * 1000)); t0 = d
                out = Path(f"{prefix}_{i}_{d:.1f}s.png"); out.parent.mkdir(parents=True, exist_ok=True)
                pg.screenshot(path=str(out)); print(out)
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
