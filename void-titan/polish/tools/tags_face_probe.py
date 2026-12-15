"""Evidence for stacked-tag-lands-on-boss-face: no name tag box meets the boss's face box (view.faceRect) while heroes stand together
or jump under the boss, at the sizes the item names.

    py void-titan/polish/tools/tags_face_probe.py champion OUT_PREFIX 800 400 1
Sweeps the first hero over the arena (the CPU ally follows), every 180 ms compares every .tag rect with the face box; writes one frame with
the face box outlined. Exit 1 on any overlap or page error."""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[3]
START = """async([boss,cpus])=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],cpus);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(boss);
 if(boss==='colossus')A.S.done=m.BOSSES.filter(b=>!b.mega).map(b=>b.id);if(!m.pickBoss(A.S,boss))return 'pick failed';const h=A.S.heroes[0];h.hp=h.maxHp=99999;h.inv=999;return 'ok'}"""
CHECK = """()=>{if(typeof __sbf.view.faceRect!=='function')return {err:'faceRect missing; keys '+Object.keys(__sbf.view).slice(-12).join(',')};const f=__sbf.view.faceRect();if(!f)return {err:'no face rect'};const o=[];document.querySelectorAll('.tag').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width)return;if(r.right>f.left&&r.left<f.right&&r.bottom>f.top&&r.top<f.bottom)o.push(e.textContent+' '+Math.round(r.left)+','+Math.round(r.top))});const cx=(f.left+f.right)/2,cw=f.width*.4,c=[cx-cw,f.bottom,cx+cw,f.bottom+f.height*1.6],ch=[];document.querySelectorAll('.tag').forEach(e=>{const r=e.getBoundingClientRect();if(!r.width)return;const mx=(r.left+r.right)/2,my=(r.top+r.bottom)/2;if(mx>c[0]&&mx<c[2]&&my>c[1]&&my<c[3])ch.push(e.textContent+' '+Math.round(mx)+','+Math.round(my))});return {f:[f.left,f.top,f.right,f.bottom].map(Math.round),o,ch,c}}"""
def main():
    boss, prefix = sys.argv[1], sys.argv[2]
    w = int(sys.argv[3]) if len(sys.argv) > 3 else 1280; h = int(sys.argv[4]) if len(sys.argv) > 4 else 640
    cpus = int(sys.argv[5]) if len(sys.argv) > 5 else 1
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []; n = 0; hits = []; chest = []  # cpu-tag-sits-on-boss-chest: a tag whose centre is on the chest box under the face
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
            shot = False
            for hx in range(-6, 8):
                for hy in range(-2, 12):
                    pg.evaluate("([x,y])=>{window.__jt&&clearInterval(window.__jt);const A=__sbf.app;window.__jt=setInterval(()=>{for(const h of A.S.heroes){h.y=y;h.x=x+(h===A.S.heroes[0]?0:1.5);h.vx=0;h.vy=0}},16)}", [hx, hy])
                    pg.wait_for_timeout(180)
                    c = pg.evaluate(CHECK); n += 1
                    if c.get('err'): errors.append(c['err']); continue
                    if c['o']: hits.append((hx, hy, c['o']))
                    if c['ch']:
                        if not chest: pg.screenshot(path=prefix + f"_chest_{w}x{h}.png"); print('first chest hit at', hx, hy, c['ch'], [round(v) for v in c['c']])
                        chest.append((hx, hy, c['ch']))
                    if not shot and hx == 0 and hy == 4:
                        pg.evaluate("(f)=>{const d=document.createElement('div');d.style.cssText=`position:fixed;left:${f[0]}px;top:${f[1]}px;width:${f[2]-f[0]}px;height:${f[3]-f[1]}px;border:1px solid #0f0;z-index:99999;pointer-events:none`;document.body.appendChild(d)}", c['f'])
                        pg.screenshot(path=prefix + f"_face_{w}x{h}.png"); shot = True
                        print('face box', c['f'])
        finally:
            br.close()
    print("FRAMES", n, "overlaps", len(hits), hits[:6])
    if hits: errors.append('tag on boss face x%d' % len(hits))
    print('CHEST', len(chest), chest[:6])
    if chest: errors.append('tag on boss chest x%d' % len(chest))
    print("errors:", errors[:3]); sys.exit(1 if errors else 0)
main()