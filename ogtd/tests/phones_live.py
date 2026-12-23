# Real phone pages on the live relay join a co-op game: three headless touch pages open join/#CODE (which hands the code to the relay's controller page),
# take seats in the lobby, keep them through the waves and appear on the end screen with their own stats. One browser, four contexts.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/phones_live.py [short]      (short = ?short=1: the game waits for the phones, then starts)
import sys,os,time,mimetypes,pathlib,re
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[2];LIVE='https://rj45thompson.github.io/anchor-demo/'
SHORT=len(sys.argv)>1 and sys.argv[1] in ('short','enter')
ENTER=len(sys.argv)>1 and sys.argv[1]=='enter'
MIME={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.webp':'image/webp','.glb':'model/gltf-binary','.css':'text/css','.html':'text/html','.png':'image/png','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff2':'font/woff2'}
def serve(route):
    rel=route.request.url[len(LIVE):].split('?')[0]
    if rel.endswith('/') or rel=='': rel+='index.html'
    f=ROOT/rel
    if f.is_file(): route.fulfill(status=200,body=f.read_bytes(),content_type=MIME.get(f.suffix.lower()) or mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
    else: route.fulfill(status=404,body='not found')
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
LOCK='C:/Users/r_jay/.claude/games-polish/.browser-lock-mine'
for _ in range(600):
    try: os.mkdir(LOCK); break
    except FileExistsError: time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"])
    hc=b.new_context(viewport={'width':1280,'height':720});hc.route(LIVE+'**',serve);host=hc.new_page();errs=[];host.on('pageerror',lambda e:errs.append(str(e)[:160]))
    host.goto(LIVE+'ogtd/coop.html'+('?short=1' if SHORT else ''),wait_until='domcontentloaded',timeout=60000)
    host.wait_for_function('window.__coop&&__coop.phones&&__coop.phones.code',timeout=60000);code=host.evaluate('__coop.phones.code')
    print('room code',code)
    if ENTER:
        ok('short wait: the waiting strip is up with the QR and the code',host.evaluate("!!document.querySelector('.lobby2 canvas')&&/Waiting for phones/.test(document.body.innerText)&&document.querySelector('.lobby2 .code').innerText.trim()==__coop.phones.code"))
        ok('short wait: it has not started by itself yet',host.evaluate("__coop.state==='lobby'"));host.screenshot(path='C:/Users/r_jay/.claude/games-polish/for-rj/ogtd_short_waiting.png')
        host.keyboard.press('Enter');host.wait_for_function("__coop.state==='play'",timeout=3000)
        ok('short wait: Enter starts at once with the one keys seat',host.evaluate("__coop.seats.length===1&&__coop.seats[0].kind==='screen'"))
        b.close();raise SystemExit(0 if not bad else 1)
    phones=[]
    for i in range(3):
        pc=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);pc.route(LIVE+'**',serve);pg=pc.new_page()
        pg.goto(LIVE+f'join/#{code}',wait_until='domcontentloaded',timeout=60000);pg.wait_for_url(re.compile(r'^https://phonepad-relay\.'),timeout=30000);phones.append(pg);pg.wait_for_timeout(1500)
        if i==0: print('controller page text:',pg.inner_text('body').replace('\n',' | ')[:200]);print('controller buttons:',pg.evaluate("[...document.querySelectorAll('button,[data-b],.btn')].map(e=>(e.dataset.b||'')+':'+(e.innerText||e.getAttribute('aria-label')||'').trim()).slice(0,14)"))
    host.wait_for_function("__coop.seats.filter(s=>s.kind==='phone').length===3||__coop.state==='over'",timeout=60000) if not SHORT else None
    if SHORT: host.wait_for_function("__coop.state==='play'",timeout=40000)
    elif True: pass
    seats=host.evaluate("__coop.seats.map(s=>s.kind)")
    if not SHORT:
        ok('lobby: the three phones took seats 1-3 (the waiting keys seat made room)',seats==['phone','phone','phone'],seats)
        ok('lobby: the lobby shows three joined slots',host.locator('.lobby2 .slot.in').count()==3)
        host.screenshot(path='C:/Users/r_jay/.claude/games-polish/for-rj/ogtd_phones_lobby.png')
        host.evaluate('__coop.start()')
    host.wait_for_function("__coop.state==='play'",timeout=20000)
    ok('play: three seats, all phones, three player panels',host.evaluate("__coop.c.n===3&&__coop.seats.every(s=>s.kind==='phone')")and host.locator('#cseats .cp').count()==3,host.evaluate("__coop.seats.map(s=>s.kind)"))
    host.evaluate("__coop.press(0,0);__coop.press(1,0);__coop.press(2,0)");host.wait_for_timeout(500)
    own=host.evaluate("Object.values(__coop.c.owner).sort()")
    ok('play: each phone seat built its own tower',own==[0,1,2],own)
    host.evaluate("__coop.advance(150)");host.wait_for_timeout(300)
    ok('play: after waves the phones still hold their seats and are connected',host.evaluate("__coop.state")in('play','over') and host.evaluate("__coop.seats.length===3&&__coop.seats.every(s=>s.kind==='phone')&&[0,1,2].every(k=>__coop.phones.connected(k))"))
    host.evaluate("__coop.advance(900)");host.wait_for_selector('.modal.over',timeout=20000)
    rows=host.locator('.modal.over .score > div');ok('over: one row per player',rows.count()==3,rows.count())
    txt=[rows.nth(i).inner_text().replace('\n',' ') for i in range(rows.count())]
    ok('over: every row has its own stats (built 1)',all('Built 1' in t for t in txt),txt)
    host.screenshot(path='C:/Users/r_jay/.claude/games-polish/for-rj/ogtd_phones_over.png')
    ok('no page errors on the big screen',not errs,errs[:2])
    b.close()
finally:
  try: os.rmdir(LOCK)
  except OSError: pass
if bad: print('FAILED',bad);sys.exit(1)
print('PASS phones live'+(' short' if SHORT else ''))
