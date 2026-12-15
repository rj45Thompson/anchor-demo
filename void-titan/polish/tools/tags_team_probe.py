"""Evidence for tags-vs-team-row: a hero high in the air must not have its name tag on the TEAM pips row (800x400 Champion).

    py void-titan/polish/tools/tags_team_probe.py champion OUT_PREFIX 800 400 1
Holds the hero at the top of a jump for 4 s, samples every 100 ms whether any .tag box meets #team. Exit 1 on any overlap or page error."""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
START = """async([boss,cpus])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(boss==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);if(!m.pickBoss(A.S,boss))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999;return 'ok'}"""
def main():
    boss, prefix = sys.argv[1], sys.argv[2]
    w = int(sys.argv[3]) if len(sys.argv) > 3 else 1280; h = int(sys.argv[4]) if len(sys.argv) > 4 else 640
    cpus = int(sys.argv[5]) if len(sys.argv) > 5 else 4
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            pg = br.new_page(viewport={"width": w, "height": h}, has_touch=h < 500)
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.on("console", lambda m: errors.append(m.text) if m.type == "error" else None)
            pg.goto(url); pg.wait_for_function("window.__sbf&&__sbf.view", timeout=30000)
            r = pg.evaluate(START, [boss, cpus])
            if r != "ok": print("start:", r); sys.exit(2)
            pg.wait_for_timeout(2500)
            pg.evaluate("()=>{__sbf.app.S.boss.next=999}")
            pg.evaluate("()=>{const A=__sbf.app;A.S.heroes.forEach(x=>{x.hp=Math.max(1,x.maxHp*.7)})}")
            pg.wait_for_timeout(600)
            pg.evaluate("()=>{const A=__sbf.app;A.S.heroes.forEach(x=>{x.hp=x.maxHp});window.__jt=setInterval(()=>{const h=A.S.heroes[0];h.y=11;h.x=-2;h.vx=0;h.vy=0},16)}")
            n=0;bad=0
            for i in range(40):
                pg.wait_for_timeout(100)
                r=pg.evaluate("()=>{const t=document.getElementById('team').getBoundingClientRect();let o=0,v=0;document.querySelectorAll('.tag').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width)return;v++;if(r.right>t.left&&r.left<t.right&&r.bottom>t.top&&r.top<t.bottom)o++});return [o,v,t.width,t.height]}")
                n+=1;bad+=1 if r[0] else 0
                if i==0: print('team rect',r)
            print('FRAMES',n,'overlap',bad); errors.extend(['tag on TEAM row'] if bad else [])
        finally:
            br.close()
    print("errors:", errors[:3]); sys.exit(1 if errors else 0)
main()


