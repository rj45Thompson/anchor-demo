"""Two pages play one match over the local stand-in for the network. py -3 volley/tests/online.py
Checks: the friend joins by code, their keys move the second kid on the host, the score and the result reach them, and leaving hands their kid back."""
import functools, http.server, os, socket, sys, threading, time
from playwright.sync_api import sync_playwright
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
s = socket.socket(); s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]; s.close()
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
Quiet.extensions_map = {**Quiet.extensions_map, '.js': 'text/javascript'}
srv = http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = f'http://127.0.0.1:{port}/volley/?net=local'
bad = []
def check(ok, what):
    print(('  ok   ' if ok else '  FAIL ') + what, flush=True)
    if not ok: bad.append(what)
def wait(page, js, seconds=15):
    try: page.wait_for_function(js, timeout=seconds * 1000); return True
    except Exception: return False
print('--- online', flush=True)
with sync_playwright() as pw:
    br = pw.chromium.launch(executable_path='C:/Program Files/Google/Chrome/Application/chrome.exe', headless=True, args=['--ignore-gpu-blocklist', '--use-angle=d3d11'])
    ctx = br.new_context(viewport={'width': 640, 'height': 360})
    ctx.add_init_script('window.__slamTest = true')
    errors = []
    def page():
        p = ctx.new_page(); p.on('pageerror', lambda e: errors.append(str(e)))
        p.goto(URL); assert wait(p, "window.__slam && window.__slam.screen === 'title'", 40)
        return p
    def press(p, label):
        p.bring_to_front()
        wait(p, f"window.__slam && window.__slam.buttons().some(b => b.label === '{label}')")   # six pages on one PC: a screen may take a moment
        b = next(x for x in p.evaluate('window.__slam.buttons()') if x['label'] == label)
        p.mouse.click(b['x'] + b['w'] / 2, b['y'] + b['h'] / 2); time.sleep(0.4)
    host = page()
    press(host, 'PLAY'); press(host, 'PLAY WITH A FRIEND'); press(host, 'HOST: TEAM UP')
    check(wait(host, "window.__slam.net && window.__slam.net.room"), 'online: hosting opens a room')
    code = host.evaluate('window.__slam.net.code')
    guest = page()
    press(guest, 'PLAY'); press(guest, 'PLAY WITH A FRIEND'); press(guest, 'JOIN A GAME')
    guest.fill('#code', code.lower()); press(guest, 'JOIN')
    host.bring_to_front()
    check(wait(host, "window.__slam.screen === 'play' && window.__slam.m.players[1].human === 1"), 'online: the friend joins by code and takes the second kid')
    guest.bring_to_front(); time.sleep(0.5)
    host.bring_to_front()
    check(wait(guest, "window.__slam.screen === 'play' && window.__slam.m && window.__slam.m.me === 1"), 'online: the friend sees the match')
    guest.bring_to_front()
    guest.keyboard.down('s'); time.sleep(0.6)
    host.bring_to_front(); time.sleep(0.9)
    held = host.evaluate('window.__slam.m.players[1].z')
    guest.bring_to_front(); guest.keyboard.up('s'); time.sleep(0.5)
    check(held > 1.5, f'online: the friend holding S walks their kid toward the camera on the host (z={held:.2f})')
    host.evaluate("(() => { const m = window.__slam.m; m.score = [15, 9]; m.winner = 0; m.wonBy = 0; m.phase = 'point'; m.phaseT = 2.05; })()")
    host.bring_to_front()
    check(wait(host, "window.__slam.screen === 'over'"), 'online: the match ends on the host')
    time.sleep(1.2)
    guest.bring_to_front()
    check(wait(guest, "window.__slam.screen === 'over' && window.__slam.m.score.join() === '15,9'"), 'online: the score and the result reach the friend')
    check(guest.evaluate("window.__slam.buttons().map(b => b.label).filter(l => l !== 'TO THE ARCADE').join()") == 'LEAVE', 'online: the friend gets LEAVE, the host decides the rematch')
    press(host, 'REMATCH'); time.sleep(1.2)
    guest.bring_to_front()
    check(wait(guest, "window.__slam.screen === 'play' && window.__slam.m.score.join() === '0,0'"), 'online: a rematch starts for both')
    press_pause = guest.keyboard.press('Escape'); time.sleep(0.4)
    press(guest, 'QUIT')
    host.bring_to_front()
    check(wait(host, "window.__slam.m && window.__slam.m.players[1].human === null"), 'online: when the friend leaves, the computer takes their kid back')
    # versus: the friend is on the other side of the net
    host.close(); guest.close()
    host = page()
    press(host, 'PLAY'); press(host, 'PLAY WITH A FRIEND'); press(host, 'HOST: VERSUS')
    check(wait(host, "window.__slam.net && window.__slam.net.room"), 'online: hosting a versus room opens')
    code = host.evaluate('window.__slam.net.code')
    guest = page()
    press(guest, 'PLAY'); press(guest, 'PLAY WITH A FRIEND'); press(guest, 'JOIN A GAME')
    guest.fill('#code', code); press(guest, 'JOIN')
    host.bring_to_front()
    check(wait(host, "window.__slam.screen === 'play' && window.__slam.m.players[2].human === 1 && window.__slam.m.players[1].human === null"), 'online: in versus the friend takes a kid on the other team')
    guest.bring_to_front(); time.sleep(0.5)
    host.bring_to_front()
    check(wait(guest, "window.__slam.m && window.__slam.m.me === 2"), 'online: the versus friend knows which kid is theirs')
    host.evaluate("(() => { const m = window.__slam.m; m.score = [9, 15]; m.winner = 1; m.wonBy = 1; m.phase = 'point'; m.phaseT = 2.05; })()")
    check(wait(host, "window.__slam.screen === 'over'"), 'online: the versus match ends')
    time.sleep(1.2)
    guest.bring_to_front()
    check(wait(guest, "window.__slam.screen === 'over' && window.__slam.m.winner === 1"), 'online: the versus result reaches the friend')
    # four players: three friends in one room, a kid each
    host.close(); guest.close()
    host = page()
    press(host, 'PLAY'); press(host, 'PLAY WITH A FRIEND'); press(host, 'HOST: FOUR PLAYERS')
    check(wait(host, "window.__slam.net && window.__slam.net.room"), 'online: hosting a four-player room opens')
    code = host.evaluate('window.__slam.net.code')
    def join():
        g = page()
        press(g, 'PLAY'); press(g, 'PLAY WITH A FRIEND'); press(g, 'JOIN A GAME')
        g.fill('#code', code); press(g, 'JOIN')
        return g
    friends = []
    for n in range(4):
        friends.append(join())
        host.bring_to_front()
        check(wait(host, f"window.__slam.net.friends.size === {n + 1}"), f'online: friend {n + 1} is in the room (four phones fit: the TV kid is the last seat)')
    check(host.evaluate('window.__slam.screen') == 'online', 'online: a four-player match waits for the host to start it')
    late = join()
    late.bring_to_front()
    check(wait(late, "window.__slam.net && window.__slam.net.say === 'THAT GAME IS FULL'"), 'online: a fifth phone is told THAT GAME IS FULL')
    late.close()
    press(host, 'START THE MATCH')
    check(wait(host, "window.__slam.screen === 'play' && window.__slam.m.players.every(q => q.human !== null)"), 'online: all four kids have a phone')
    time.sleep(1.2)
    seats = []
    for g in friends:
        g.bring_to_front()
        check(wait(g, "window.__slam.screen === 'play' || window.__slam.screen === 'pause'"), 'online: a friend sees the four-player match')
        seats.append(g.evaluate('window.__slam.m.me'))
        host.bring_to_front(); time.sleep(0.3)
    check(sorted(seats) == [0, 1, 2, 3], f'online: four phones hold four different kids, the TV one included {seats}')
    friends[0].close()
    host.bring_to_front()
    check(wait(host, f"window.__slam.m.players[{seats[0]}].human === null && window.__slam.net.friends.size === 3"), 'online: one friend leaving hands only their kid to the computer')
    # the TV takes its kid only when somebody presses a key on it: then only three phones fit
    host.close()
    for g in friends: 
        try: g.close()
        except Exception: pass
    host = page()
    press(host, 'PLAY'); press(host, 'PLAY WITH A FRIEND'); press(host, 'HOST: FOUR PLAYERS')
    check(wait(host, "window.__slam.net && window.__slam.net.room"), 'online: a second four-player room opens')
    code = host.evaluate('window.__slam.net.code')
    f2 = [join()]
    host.bring_to_front()
    check(wait(host, "window.__slam.net.friends.size === 1"), 'online: first phone in')
    press(host, 'START THE MATCH')
    check(wait(host, "window.__slam.screen === 'play'"), 'online: the match runs')
    host.bring_to_front(); host.keyboard.press('d'); time.sleep(0.4)
    check(host.evaluate('window.__slam.net.tv === true && window.__slam.m.players[0].human === 0'), 'online: a key on the TV takes the TV kid')
    for n in range(2):
        f2.append(join()); host.bring_to_front()
        check(wait(host, f"window.__slam.net.friends.size === {n + 2}"), f'online: phone {n + 2} still fits (3 phones + the TV player)')
    last = join(); last.bring_to_front()
    check(wait(last, "window.__slam.net && window.__slam.net.say === 'THAT GAME IS FULL'"), 'online: with the TV playing, a fourth phone is told THAT GAME IS FULL')
    host.bring_to_front()
    check(host.evaluate('[...window.__slam.net.friends.keys()].sort().join()') == '1,2,3', 'online: the phones hold seats 1, 2 and 3, never the TV kid')
    check(not errors, f'online: no page errors {errors[:3]}')
    br.close()
print('all ok' if not bad else f'{len(bad)} FAILED')
sys.exit(1 if bad else 0)
