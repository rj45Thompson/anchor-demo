# The join page (join/) and the pages that print an address. Real relay, the checkout served under the live address (the relay only hands out codes to it).
#   PYTHONIOENCODING=utf8 py -3 join/join_test.py
# 1. a real room code from Juke Box, Air Hockey and Party opens, via join/#CODE, the controller on the relay with that same code
# 2. no visible text, link, title or alt on the pages that print a join address names the relay host ("workers.dev") or the account ("tami-play")
import sys,os,time,mimetypes,pathlib,re
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
LIVE='https://rj45thompson.github.io/anchor-demo/'
LOCK='C:/Users/r_jay/.claude/games-polish/.browser-lock-mine'
RELAY_HOST='phonepad-relay.'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
MIME={'.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.svg':'image/svg+xml','.webp':'image/webp','.glb':'model/gltf-binary','.css':'text/css','.html':'text/html','.png':'image/png','.jpg':'image/jpeg','.ogg':'audio/ogg','.mp3':'audio/mpeg','.woff2':'font/woff2'}
def serve(route):
    rel=route.request.url[len(LIVE):].split('?')[0]
    if rel.endswith('/') or rel=='': rel+='index.html'
    f=ROOT/rel
    if f.is_file(): route.fulfill(status=200,body=f.read_bytes(),content_type=MIME.get(f.suffix.lower()) or mimetypes.guess_type(str(f))[0] or 'application/octet-stream')
    else: route.fulfill(status=404,body='not found')
TEXT="""()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const e=n.parentElement;if(!e||['SCRIPT','STYLE','NOSCRIPT'].includes(e.tagName))continue;const t=n.textContent.trim();if(t)out.push(t)}
  for(const e of document.querySelectorAll('[href],[title],[aria-label],[placeholder],[alt]'))for(const a of ['href','title','aria-label','placeholder','alt']){const v=e.getAttribute(a);if(v)out.push(a+'='+v)}
  return out}"""
def page_text(pg): return pg.evaluate(TEXT)
for _ in range(600):
    try: os.mkdir(LOCK); break
    except FileExistsError: time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"])
    def new(w=390,h=844):
        ctx=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=w<800);ctx.route(LIVE+'**',serve);pg=ctx.new_page();pg.errs=[];pg.on('pageerror',lambda e:pg.errs.append(str(e)[:160]));return ctx,pg
    # ---- 1: real codes from three games
    def jukebox(pg):
        pg.goto(LIVE+'jukebox/index.html',wait_until='domcontentloaded',timeout=60000);pg.wait_for_function("document.getElementById('code')&&/^[A-Z0-9]{4}$/.test(document.getElementById('code').textContent.trim())",timeout=60000);return pg.inner_text('#code').strip()
    def airhockey(pg):
        pg.goto(LIVE+'air-hockey/index.html',wait_until='domcontentloaded',timeout=60000);pg.wait_for_selector('#mp',timeout=60000);pg.wait_for_timeout(1500);pg.click('#mp',force=True)
        pg.wait_for_function("/^[A-Z0-9]{4}$/.test(document.getElementById('code').textContent.trim())",timeout=60000);return pg.inner_text('#code').strip()
    def party(pg):
        pg.goto(LIVE+'party/index.html',wait_until='domcontentloaded',timeout=60000);pg.wait_for_selector('#bph',timeout=60000);pg.wait_for_timeout(1500);pg.click('#bph',force=True)
        pg.wait_for_function("/^[A-Z0-9]{4}$/.test(document.getElementById('qrcode').textContent.trim())",timeout=60000);return pg.inner_text('#qrcode').strip()
    for name,fn in (('Juke Box',jukebox),('Air Hockey',airhockey),('Party',party)):
        ctx,pg=new()
        try:
            code=fn(pg)
            jp=ctx.new_page();jp.goto(LIVE+f'join/#{code}',wait_until='domcontentloaded',timeout=60000)
            jp.wait_for_url(re.compile(r'^https://phonepad-relay\.'),timeout=30000);url=jp.url
            ok(f'{name}: room code {code} typed on the join page link goes to the relay controller with the same code',url.endswith('/#'+code),url)
            jp.wait_for_timeout(2500);body=jp.inner_text('body')
            ok(f'{name}: the controller page loaded (not an error page)',len(body)>0 and '404' not in body[:40],body[:60])
            # typed by hand instead of the link
            jt=ctx.new_page();jt.goto(LIVE+'join/',wait_until='domcontentloaded',timeout=60000);jt.fill('#code',code.lower());jt.click('#go');jt.wait_for_url(re.compile(r'^https://phonepad-relay\.'),timeout=30000)
            ok(f'{name}: typing the code by hand (lower case) hands off the same way',jt.url.endswith('/#'+code),jt.url)
            ok(f'{name}: no page errors',not pg.errs,pg.errs[:2])
        except Exception as e: ok(f'{name}: room and join flow',False,repr(e)[:200])
        ctx.close()
    # ---- 2: nothing prints the relay host or the account
    JOIN_VISIBLE={'jukebox/index.html':None,'phonepad/index.html':None,'join/index.html':None}
    for path in JOIN_VISIBLE:
        ctx,pg=new(1000,800)
        try:
            pg.goto(LIVE+path,wait_until='domcontentloaded',timeout=60000);pg.wait_for_timeout(5000)
            t=page_text(pg);hit=[x for x in t if re.search(r'workers\.dev|tami-play|\btami\b',x,re.I)]
            ok(f'{path}: no visible text or link/title/alt names the relay host or the account ({len(t)} items)',not hit,hit[:3])
            if path!='join/index.html': ok(f'{path}: the join note names our join page',any('anchor-demo/join' in x for x in t),[x for x in t if 'open' in x.lower()][:2])
        except Exception as e: ok(f'{path}: scan',False,repr(e)[:200])
        ctx.close()
    b.close()
finally:
  try: os.rmdir(LOCK)
  except OSError: pass
if bad: print('FAILED',bad);sys.exit(1)
print('PASS join page and address text')
