"""Evidence for UC-SBF13 (boss body attacks): freeze-frames of one boss attack at exact SIM times.

    py void-titan/polish/tools/shot_body.py <boss> <attack> <out_prefix> <t1> [t2 ...] [--heroes ch:x,ch:x] [--grab-free]

Starts a local fight with the given heroes (ROSTER index:x; default Storm at x 3), pauses the fight loop, forces the attack, then
for every time steps the sim to exactly that time (fixed 1/60 s steps, no CPU), lets the view settle for 0.5 s of real frames on
that frozen state, and saves a PNG. --grab-free: the other heroes swing at the hand during the hold (to show the free).
Unlike shot_attack.py the frame times are sim time, so the pose can be judged against what the sim says.
Exits 2 if the fight or the attack cannot be started, 1 on any page error. One headless browser, closed at the end.
"""
import sys, threading, functools, http.server, socketserver, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]


def main():
    spec = sys.argv[sys.argv.index('--heroes') + 1] if '--heroes' in sys.argv else '0:3'
    heroes = [(int(c), float(x)) for c, x in (p.split(':') for p in spec.split(','))]
    args = [a for a in sys.argv[1:] if not a.startswith('--') and a != spec]
    boss, atk, prefix, times = args[0], args[1], args[2], sorted(float(x) for x in args[3:])
    free = '--grab-free' in sys.argv

    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?cpus=0"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            started = pg.evaluate("""async([id,atk,heroes])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';
                __sbf.startLocal([heroes[0][0]],0);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);
                if(id==='colossus')A.S.done=m.BOSSES.filter(x=>!x.mega).map(x=>x.id);
                for(const [ch] of heroes.slice(1))m.addHero(A.S,{ch,cpu:false,owner:'test'});
                if(!m.pickBoss(A.S,id))return 'pick failed';await new Promise(r=>setTimeout(r,4500));A.paused=true;
                const S=A.S;Object.assign(S.boss,{state:'idle',st:0,rise:S.boss.rest,next:99,supT:99});
                heroes.forEach(([,x],i)=>Object.assign(S.heroes[i],{x,y:0,vx:0,inv:0,hp:S.heroes[i].maxHp,act:null}));
                if(!m.BOSS_ATTACKS[atk])return 'no attack '+atk;m.forceAttack(S,atk,{tid:S.heroes[0].id});window.__bt=0;return 'ok'}""", [boss, atk, heroes])
            if started != "ok":
                print("FAILED:", started); sys.exit(2)
            for i, t in enumerate(times):
                info = pg.evaluate("""async([t,free])=>{const S=__sbf.app.S,m=await import('./sim.js');const n=Math.round((t-window.__bt)*60);
                    for(let k=0;k<n;k++){const I={};for(const h of S.heroes)I[h.id]=free&&h!==S.heroes[0]?(Math.abs(S.boss.gx-h.x)>1.2?(S.boss.gx>h.x?{r:1}:{l:1}):{a:1}):{};
                      m.step(S,1/60,I);if(S.boss.state==='idle'){S.boss.next=99;S.boss.supT=99}__sbf.app.fxLocal.push(...S.fx);S.fx.length=0}
                    window.__bt=t;await new Promise(r=>setTimeout(r,500));const b=S.boss;
                    return {state:b.state,st:+b.st.toFixed(2),body:b.body,held:S.heroes.map(h=>h.held||0),hp:S.heroes.map(h=>Math.round(h.hp)),gdmg:b.gdmg,gneed:b.gneed}}""", [t, free])
                out = Path(f"{prefix}_{i}_{t:.2f}s.png"); out.parent.mkdir(parents=True, exist_ok=True)
                pg.screenshot(path=str(out)); print(out, json.dumps(info))
        finally:
            br.close(); srv.shutdown()
    if errors:
        print("PAGE ERRORS:", errors[:5]); sys.exit(1)


if __name__ == "__main__":
    main()
