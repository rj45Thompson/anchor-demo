# Two players in the arcade, against a LOCAL lobby server only (never the live one): they see each other and each other's walking, chat,
# make a party, and go from the arcade into one Boss Ripper room together; back in the arcade they are still a party.
#   cd void-titan/server && npx -y wrangler@4 dev --port 8799 --ip 127.0.0.1        (in another terminal)
#   py -3 arcade/tests/online.py ws://127.0.0.1:8799 [screenshot-folder]
import functools, http.server, pathlib, socketserver, sys, threading
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parents[2]
SERVER = sys.argv[1]
assert SERVER.startswith('ws://127.0.0.1:'), 'a local server only'
SHOTS = pathlib.Path(sys.argv[2]) if len(sys.argv) > 2 else None


class H(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript', '.mjs': 'text/javascript'}
    def log_message(self, *a): pass


class S(socketserver.ThreadingTCPServer):
    daemon_threads = True
    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], ConnectionError): super().handle_error(request, client_address)


srv = S(('127.0.0.1', 0), functools.partial(H, directory=str(ROOT))); threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = f'http://127.0.0.1:{srv.server_address[1]}/'
step = 'start'
CARDS = "[...document.querySelectorAll('.card')].filter(c=>!c.hidden&&c.id!=='rot'&&!c.classList.contains('ghost')).map(c=>c.id).join()"

with sync_playwright() as p:
    br = p.chromium.launch(args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    errs = []

    def player(name):
        c = br.new_context(viewport={'width': 1100, 'height': 650}); pg = c.new_page()
        pg.on('pageerror', lambda e: errs.append(name + ' ' + str(e)[:200]))
        pg.add_init_script(f"localStorage.setItem('sbf-title-seen','1');if(!localStorage.getItem('brp-save'))localStorage.setItem('sbf_name','{name}')")
        # arcade-profile: a first visit makes the profile (name and avatar) first; Enter in the name box enters the hall, which then goes online
        pg.goto(BASE + 'arcade/?server=' + SERVER); pg.wait_for_function("window.__arcade&&!document.querySelector('#profile').hidden", timeout=60000)
        pg.fill('#lName', name); pg.press('#lName', 'Enter')
        pg.wait_for_function("window.__arcade&&__arcade.net==='online'&&document.querySelector('#profile').hidden", timeout=60000)
        return pg

    def until(pg, js, what, t=20000):
        global step
        step = what; pg.wait_for_function(js, timeout=t); print('ok   ' + what, flush=True)

    try:
        a, b = player('Aster'), player('Brann')
        two = "__arcade.lobby.avs.size===2&&[...__arcade.lobby.avs.values()].every(v=>v.hero)"
        until(a, two, 'A sees two players with their heroes'); until(b, two, 'B sees two players')
        until(a, "[...document.querySelectorAll('.ltag:not(.npc)')].some(t=>t.textContent.includes('Brann'))", "A sees B's name")
        x = b.evaluate("[...__arcade.lobby.avs.values()].find(v=>v.id!==__arcade.lobby.id).x")
        a.keyboard.down('KeyD'); a.wait_for_timeout(600); a.keyboard.up('KeyD')
        until(b, f"[...__arcade.lobby.avs.values()].find(v=>v.id!==__arcade.lobby.id).x>{x}+1.5", "B sees A walk")
        a.fill('#lChatIn', 'hello from the arcade'); a.press('#lChatIn', 'Enter'); a.evaluate('document.activeElement.blur()')
        until(b, "document.querySelector('#lChatLog').textContent.includes('hello from the arcade')", 'B reads the chat line')
        at = b.evaluate("(()=>{const m=__arcade.lobby.me;return [m.x,m.z]})()")
        a.evaluate(f"__arcade.lobby.place({at[0]}+1.2,{at[1]},3.14)"); a.wait_for_timeout(600); a.keyboard.press('KeyF')
        until(b, "!document.querySelector('#lInviteBox').hidden", "B gets A's invite"); b.keyboard.press('KeyY')
        until(a, "__arcade.lobby.partyN===2", 'A leads a party of two'); until(b, "__arcade.lobby.partyN===2", 'B is in the party')
        if SHOTS: SHOTS.mkdir(parents=True, exist_ok=True); a.screenshot(path=str(SHOTS / 'online_party.png'))
        a.click('#lNow')
        for pg, who in ((a, 'A'), (b, 'B')):
            step = who + ' reaches the fight'; pg.wait_for_url('**/void-titan/**', timeout=20000)
            pg.wait_for_function("window.__sbf&&__sbf.app.role==='guest'&&!document.querySelector('#select').hidden||window.__sbf&&__sbf.app.role==='guest'&&!document.querySelector('#bosssel').hidden", timeout=60000)
        until(a, "__sbf.app.link&&__sbf.app.snap&&__sbf.app.snap.h.length===2", 'both heroes are in one room', 30000)
        ra, rb = a.evaluate('__sbf.app.link.room'), b.evaluate('__sbf.app.link.room')
        assert ra == rb, f'two rooms {ra} {rb}'
        for pg in (a, b):
            step = 'back to the menu'; pg.wait_for_function(f"{CARDS}==='bosssel'", timeout=20000); pg.click('#bsLeave')
            pg.wait_for_function(f"{CARDS}==='gamemenu'", timeout=20000); pg.click('#gmBack'); pg.wait_for_url('**/arcade/**', timeout=15000)
        until(a, "window.__arcade&&__arcade.net==='online'&&__arcade.lobby.partyN===2", 'back in the arcade, still a party', 40000)
        print('FAIL page errors ' + str(errs[:3]) if errs else 'ok   arcade online: every check'); code = 1 if errs else 0
    except Exception as e:
        print(f'FAIL {step}: {str(e).splitlines()[0][:300]} {errs[:3]}'); code = 1
        for n, pg in (('A', a), ('B', b)): print(n, pg.url, pg.evaluate("window.__arcade?[__arcade.net,__arcade.lobby.partyN,__arcade.lobby.avs.size,sessionStorage.getItem('arcade-party'),document.querySelector('#lShard').textContent]:null"))
    br.close()
sys.exit(code)
