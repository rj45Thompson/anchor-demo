"""rj-chain-4: the move list from the hero screen and from pause, and a landed string's name, at the 5 aspects."""
import functools, http.server, socketserver, sys, threading
from pathlib import Path
ROOT = Path('D:/code/anchor-demo-polish'); sys.path.insert(0, str(ROOT / 'void-titan/polish/tools'))
import menu_flow

SHOTS = Path(sys.argv[sys.argv.index('--shots') + 1]); SHOTS.mkdir(parents=True, exist_ok=True)
SIZES = [(1280, 640, False), (920, 1000, False), (1000, 1000, False), (800, 400, True), (390, 844, True)]


class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass


def main():
    from playwright.sync_api import sync_playwright
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors = []; bad = []
    def ok(c, what):
        if not c: bad.append(what)
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        for w, h, touch in SIZES:
            tag = f"{w}x{h}"
            ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch)
            ctx.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.setItem('brp-learn','{\"tut\":1}')")
            pg = ctx.new_page(); pg.on("pageerror", lambda e: errors.append(str(e)[:300]))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(1200)
            pg.evaluate("document.querySelectorAll('.card').forEach(c=>c.hidden=c.id!=='select')")
            pg.wait_for_timeout(900)
            pg.screenshot(path=str(SHOTS / f"select_{tag}.png"))
            box = pg.evaluate("(()=>{const r=document.querySelector('#bMoves').getBoundingClientRect(),e=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2);return [r.x>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,e&&e.id]})()")
            ok(box == [True, 'bMoves'], f"{tag} MOVES is not pressable on screen: {box}")
            pg.evaluate("document.querySelector('#bMoves').click()"); pg.wait_for_timeout(700)
            st = pg.evaluate("({open:!document.querySelector('#movelist').hidden,rows:document.querySelectorAll('#mlBody table.mls tr').length,over:getComputedStyle(document.querySelector('#select')).visibility})")
            ok(st == {'open': True, 'rows': 6, 'over': 'hidden'}, f"{tag} list from the hero screen: {st}")
            pg.screenshot(path=str(SHOTS / f"list_{tag}.png"))
            pg.keyboard.press('ArrowRight'); pg.wait_for_timeout(200)
            ok(pg.evaluate("!document.querySelector('#movelist').hidden"), f"{tag} an arrow closed the list")
            pg.keyboard.press('Escape'); pg.wait_for_timeout(500)
            st = pg.evaluate("[document.querySelector('#movelist').hidden,document.querySelector('#select').hidden,getComputedStyle(document.querySelector('#select')).visibility]")
            ok(st == [True, False, 'visible'], f"{tag} Esc did not return to the hero screen: {st}")
            pg.evaluate("document.querySelector('#bMoves').click()"); pg.wait_for_timeout(500)
            pg.evaluate("document.querySelector('#mlBack').click()"); pg.wait_for_timeout(500)
            st = pg.evaluate("[document.querySelector('#movelist').hidden,document.querySelector('#select').hidden]")
            ok(st == [True, False], f"{tag} BACK did not return to the hero screen: {st}")
            if touch and h > w: ctx.close(); continue   # a phone held upright gets TURN SIDEWAYS instead of a fight
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(1200)
            walk =menu_flow.Walker(pg, "chainlist", errors); walk.start_solo_fight()
            pg.wait_for_function("__sbf.app.S.phase==='play'&&__sbf.app.S.boss.state!=='intro'", timeout=40000)
            pg.evaluate("""()=>{const a=__sbf.app,S=a.S,h=S.heroes.find(h=>!h.cpu);S.heroes=[h];h.x=-1.6;
              window.__keep=setInterval(()=>{Object.assign(S.boss,{state:'idle',st:0,next:999,supT:999,hp:S.boss.max});S.mobs=[];h.inv=999;h.hp=h.maxHp},16)}""")
            pg.wait_for_timeout(3500)
            pg.evaluate("""()=>{const h=__sbf.app.S.heroes[0];__sbf.view.play(['tx','SQUALL BREAKER \u00b7 RUSH',h.x,h.y+3.4,0,'#f43f5e',19,h.id])}""")
            pg.wait_for_timeout(350)
            st = pg.evaluate("""(()=>[...document.querySelectorAll('body *')].filter(e=>e.textContent==='SQUALL BREAKER \u00b7 RUSH'&&e.getClientRects().length).map(e=>{const r=e.getBoundingClientRect();return [e.closest('.dmg')?'float':'banner',Math.round(r.x),Math.round(r.right),Math.round(r.bottom/innerHeight*100)]}))()""")
            ok(len(st) == 1 and st[0][0] == 'banner' and st[0][1] >= 0 and st[0][2] <= w and st[0][3] < 33, f"{tag} the move name: {st}")
            pg.screenshot(path=str(SHOTS / f"name_{tag}.png"))
            pg.evaluate("__sbf.menus.togglePause()"); pg.wait_for_timeout(400)
            pg.evaluate("document.querySelector('#pmSet').click()"); pg.wait_for_timeout(400)
            pg.evaluate("document.querySelector('#pmMoves').click()"); pg.wait_for_timeout(600)
            st = pg.evaluate("({open:!document.querySelector('#movelist').hidden,rows:document.querySelectorAll('#mlBody table.mls tr').length,wide:document.querySelector('#mlBody').scrollWidth-document.querySelector('#mlBody').clientWidth})")
            ok(st['open'] and st['rows'] == 6 and st['wide'] <= 1, f"{tag} list from pause: {st}")
            pg.screenshot(path=str(SHOTS / f"pause_{tag}.png"))
            ctx.close()
        br.close()
    srv.shutdown()
    bad += errors
    for b in bad: print('FAIL', b)
    print('PASS chain_list_probe' if not bad else f'{len(bad)} findings')


main()
