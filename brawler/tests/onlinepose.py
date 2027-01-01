# TWO PLAYERS ONLINE, two real pages: both heroes are thrown down and get up in every way (kick-up, roll, nearly, missed and hammering), the host by his own keys, the friend by his own keys on his own screen, pressing when HIS ring says so.
# Both pages write down what they draw of both heroes; it has to be the same, and the second getting up must not be drawn like the first.   py -3 brawler/tests/onlinepose.py <folder for pictures>
import http.server, functools, io, os, socket, sys, threading
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..')); OUT = os.path.abspath(sys.argv[1]); os.makedirs(OUT, exist_ok=True)
class Quiet(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}
    def log_message(self, *a): pass
with socket.socket() as s: s.bind(('127.0.0.1', 0)); PORT = s.getsockname()[1]
if PORT == 8799: raise SystemExit('got port 8799, run again')
threading.Thread(target=http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(Quiet, directory=ROOT)).serve_forever, daemon=True).start()
bad = []; errors = []; row = []
def check(ok, what):
    print(('ok   ' if ok else 'FAIL ') + what, flush=True)
    if not ok: bad.append(what)
# what is drawn: the made fall, the made rise, the roll, or the rag doll
LOG = '''() => { window.__draw = (f) => { const P = __suds.view.puppets.get(f.id); return !P ? '?' : P.actor.state === 'ragdoll' ? 'ragdoll' : P.clip === 'roll' ? 'roll' : P.fallQ ? P.fallQ.on : '-'; }; window.__log = [[], []]; window.__gap = 0; let last = performance.now(); const go = () => { const now0 = performance.now(); window.__gap = Math.max(window.__gap, now0 - last); last = now0; const g = __suds.g; g.players.forEach((f, i) => { const L = window.__log[i], lies = f.state === 'down' || f.state === 'getup', now = lies ? [f.state, f.tech || 0, +(f.rise || 0).toFixed(2), f.rung || 0, window.__draw(f)].join(' ') : 'up'; if (L[L.length - 1] !== now) L.push(now); }); requestAnimationFrame(go); }; go(); }'''
# gap: the longest pause between two pictures since the throw (ms); a page that hangs for half a second cannot draw the fall
# each page stands still in the middle of the getting up and says where head and hips are drawn
HALT = '''(i) => new Promise((ok) => { const t0 = performance.now(), go = () => { const g = __suds.g, f = g.players[i], P = __suds.view.puppets.get(f.id); if (f.state === 'getup' && f.t >= 0.55 * f.rise - 0.02 || performance.now() - t0 > 6000) { g.hitstop = 30; const T = f.t, want = f.state === 'getup' ? 0.55 * f.rise : f.t; f.t = want; __suds.view.draw(g, 0, 0); { P.root.updateMatrixWorld(true); const at = (b) => { const e = P.actor.bones[b].matrixWorld.elements; return [e[12], e[13]]; }, h = at('Head'), q = at('Hips'); ok({state: f.state, t: +T.toFixed(2), gap: Math.round(window.__gap), draw: window.__draw(f), head: +h[1].toFixed(2), hips: +q[1].toFixed(2), lean: +(h[0] - q[0]).toFixed(2)}); } } else requestAnimationFrame(go); }; go(); })'''
# the press: given by a real key event on the page of whoever lies there, when the ring of THAT page says so
PRESS = '''([i, how, side]) => new Promise((ok) => { const t0 = performance.now(), key = (c, t) => dispatchEvent(new KeyboardEvent(t, {code: c, key: c, bubbles: true})); let done = false; const go = () => { const g = __suds.g, f = g.players[i], r = __suds.core.ringOf(g, f);
  if (side && f.state === 'down') key('KeyD', 'keydown');
  if (!done && f.state === 'down' && (how === 'now' ? r?.now : how === 'near' ? r?.near : how === 'soon' ? r && r.k < 0.85 : false)) { done = true; key('KeyJ', 'keydown'); setTimeout(() => key('KeyJ', 'keyup'), 50); }
  if (done && how === 'soon' && f.state === 'down' && Math.floor(performance.now() / 90) % 2) { key('KeyJ', 'keydown'); setTimeout(() => key('KeyJ', 'keyup'), 40); }
  if (performance.now() - t0 > 5200) { key('KeyD', 'keyup'); key('KeyJ', 'keyup'); ok(done); } else requestAnimationFrame(go); }; go(); })'''
# thrown by a real blow: Mother Iron's slam from the outer side, the other hero far enough away; she is gone as soon as he flies
THROW = '''(i) => { const g = __suds.g, C = __suds.core, p = g.players[i]; g.hitstop = 0; g.spawnT = 1e9; g.fighters = g.fighters.filter((f) => f.team !== 1); window.__log = [[], []]; g.players.forEach((q, k) => { q.x = 14 + k * 5; q.z = 2.2; q.hp = 100; q.inv = q.safe = 0; q.state = 'idle'; q.downAt = null; });
  const s = i ? 1 : -1, f = C.spawnForTest(g, 'crumb', p.x + s * 1.5, 2.2); f.face = -s; f.think = 1e9; f.hp = f.max = 999; f.state = 'attack'; f.move = 'slam'; f.t = 0.5; f.hits = []; const go = () => { if (p.state === 'down' || p.state === 'ko') g.fighters = g.fighters.filter((o) => o !== f); else requestAnimationFrame(go); }; go(); }'''
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', headless=True, timeout=60000, args=['--use-angle=d3d11', '--enable-gpu', '--mute-audio', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'])
    c = b.new_context(viewport={'width': 800, 'height': 450}); host, guest = c.new_page(), c.new_page()
    for pg in (host, guest):
        pg.set_default_timeout(90000); pg.on('pageerror', lambda e: errors.append(str(e))); pg.goto(f'http://127.0.0.1:{PORT}/brawler/?net=local', wait_until='commit'); pg.wait_for_function('window.__suds && !document.body.classList.contains("booting")', timeout=120000)
    host.bring_to_front(); host.click('#start'); host.click('#online'); host.click('#host'); host.wait_for_selector('#go'); code = host.inner_text('#panel h1').strip()
    guest.bring_to_front(); guest.click('#start'); guest.click('#online'); guest.fill('#code', code); guest.click('#join')
    host.bring_to_front(); host.wait_for_function("document.querySelector('#go') && !document.querySelector('#go').disabled"); host.click('#go')
    if host.locator('[data-pick]').count(): host.click('[data-pick=mags]'); host.click('[data-pick=dez]')
    host.evaluate('() => { __suds.g.spawnT = 1e9; }'); guest.wait_for_function("__suds.mode === 'play' && __suds.g.players.length === 2"); host.wait_for_timeout(1500)
    for pg in (host, guest): pg.evaluate(LOG)
    for i in (0, 1):   # once without judging: the first fall of a page loads and compiles; said here so that a skipped fall is seen
        for pg in (host, guest): pg.evaluate('() => { window.__log = [[], []]; window.__gap = 0; }')
        host.evaluate(THROW, i); host.wait_for_timeout(3500)
        for pg, n in ((host, 'host'), (guest, 'guest')): print(f'     first fall of player {i + 1} on the page of the {n}: longest pause {pg.evaluate("Math.round(window.__gap)")} ms, drew', pg.evaluate('(i) => window.__log[i]', i), flush=True)
    for i, who in enumerate(('host', 'guest')):
        me = (host, guest)[i]
        for how, side, name in (('now', 0, 'kick-up'), ('soon', 0, 'missed, then hammering'), ('now', 1, 'roll'), ('near', 0, 'nearly')):
            for pg in (host, guest): pg.evaluate('() => { window.__log = [[], []]; window.__gap = 0; }')
            me.bring_to_front(); me.evaluate('([f, a]) => { window.__done = null; (' + PRESS + ')(a).then((v) => { window.__done = [v]; }); }', [0, [i, how, side]])
            for pg in (host, guest): pg.evaluate('(i) => { window.__halt = null; (' + HALT + ')(i).then((v) => { window.__halt = v; }); }', i)
            host.evaluate(THROW, i); host.wait_for_function('window.__halt'); guest.wait_for_function('window.__halt'); A, G = host.evaluate('window.__halt'), guest.evaluate('window.__halt')
            for pg, n in ((host, 'host'), (guest, 'guest')): pg.bring_to_front(); im = Image.open(io.BytesIO(pg.screenshot())).convert('RGB'); row.append((im, f'{who}: {name}: seen by the {n}'))
            me.bring_to_front(); guest.evaluate('() => { __suds.g.hitstop = 0; }'); host.evaluate('() => { __suds.g.hitstop = 0; }'); me.wait_for_function('window.__done'); host.wait_for_timeout(400)
            a, g = host.evaluate('window.__log'), guest.evaluate('window.__log')
            # the friend's screen gets 15 pictures a second, so a step shorter than that may be missing there: each of his has to be one of the host's, in the same order, and the getting up itself the same
            def sub(x, y): it = iter(y); return all(q in it for q in x)
            rule = lambda L: [' '.join(q.split()[:4]) for q in L if q != 'up']
            check(all(sub(rule(g[k]), rule(a[k])) for k in (0, 1)) and rule(g[i])[-1:] == rule(a[i])[-1:] != [], f'{who}: {name}: the same in the rules on both screens   {rule(a[i])[-1:]}' + ('' if sub(rule(g[i]), rule(a[i])) else f'   host {a[i]}   guest {g[i]}'))
            check(A['draw'] == G['draw'] and 'ragdoll' not in (A['draw'], G['draw']) and abs(A['head'] - G['head']) < 0.3 and abs(A['hips'] - G['hips']) < 0.3, f'{who}: {name}: drawn the same   host {A}   guest {G}' + ('' if A['draw'] == G['draw'] else f'   guest drew {g[i]}'))
    S = Image.new('RGB', (4 * 480, 4 * 270))
    for k, (im, t) in enumerate(row): im = im.resize((480, 270), Image.LANCZOS); ImageDraw.Draw(im).text((130, 256), t, fill='yellow'); S.paste(im, (k % 4 * 480, k // 4 * 270))
    S.save(f'{OUT}/pose.png')
    check(not errors, f'no errors on either page {errors[:3]}')
print('all passed' if not bad else f'{len(bad)} FAILED', flush=True); os._exit(1 if bad else 0)
