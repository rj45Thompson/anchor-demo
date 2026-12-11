"""UC-PACE 4: a 2-player fight on one device has exactly two heroes (no CPU), and each answers its own slot's input."""
import sys
sys.path.insert(0, __file__.rsplit('/', 1)[0] if '/' in __file__ else '.')
from menu_flow import serve
from playwright.sync_api import sync_playwright
srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
with sync_playwright() as p:
    br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
    pg = br.new_page(); pg.add_init_script("localStorage.setItem('sbf-title-seen','1')"); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e))); pg.goto(url); pg.wait_for_selector("#bSolo", state="attached", timeout=30000); pg.wait_for_timeout(2500)
    r = pg.evaluate("""async()=>{const s=__sbf;s.app.role='local';s.app.mode='couch';s.startLocal([0,1],0);const S=s.app.S;(await import('./sim.js')).pickBoss(S,'champion');S.boss.state='idle';S.boss.next=99;
      const info=()=>({n:S.heroes.length,cpu:S.heroes.filter(h=>h.cpu).length,x:S.heroes.map(h=>+h.x.toFixed(2))});
      const a=info();s.slots[0].held.r=1;s.slots[1].held.l=1;s.stepN(30);s.slots[0].held.r=0;s.slots[1].held.l=0;return {a,b:info(),local:s.app.local.length}}""")
    print(r); br.close(); srv.shutdown()
ok = r['b']['n'] == 2 and r['b']['cpu'] == 0 and r['b']['x'][0] > r['a']['x'][0] + .5 and r['b']['x'][1] < r['a']['x'][1] - .5 and not errs
print('PASS couch_probe' if ok else 'FAIL couch_probe', errs[:2]); sys.exit(0 if ok else 1)
