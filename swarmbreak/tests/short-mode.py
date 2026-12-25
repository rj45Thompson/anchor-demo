# ?short=1: straight into a match, ends by itself in well under 60 s with the real results screen and a working Play again;
# online: ?short=1&host=1 hosts and starts when a guest arrives, the guest (?short=1&join=CODE) sees the same results screen. Two pages over ?net=local.
import sys,os,time,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
_h.acquire('swarmbreak short-mode.py',8)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
OVER="!document.querySelector('#cover').hidden&&__swarm.state==='over'"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    c=b.new_context(viewport={'width':1280,'height':720});pg=c.new_page();pg.set_default_navigation_timeout(120000)
    t0=time.time();pg.goto(URL+'?short=1&net=local');pg.wait_for_function("window.__swarm&&__swarm.state==='play'",timeout=60000)
    ok('short=1 goes straight into a match (no menu click)',pg.evaluate("document.querySelector('#cover').hidden"),round(time.time()-t0,1))
    pg.wait_for_function(OVER,timeout=60000);el=time.time()-t0
    ok('the results screen is reached in under 60 s wall-clock',el<60,round(el,1))
    h=pg.inner_html('#msg');ok('real results screen: mode label, winnings and a player row',('SHORT SHOW' in h) and ('Winnings' in h) and ('P1' in h),h[:120])
    ok('button says Play again',pg.inner_text('#go').strip()=='Play again')
    pg.screenshot(path=SHOTS+'/smashed-short-result.png')
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=30000)
    ok('Play again restarts the show',pg.evaluate("document.querySelector('#cover').hidden")and pg.evaluate("__swarm.room")==0)
    pg.wait_for_function(OVER,timeout=60000);ok('and it ends again',True)
    c.close()
    # online
    c=b.new_context(viewport={'width':1280,'height':720});host=c.new_page();guest=c.new_page()
    for x in (host,guest): x.set_default_navigation_timeout(120000)
    host.goto(URL+'?short=1&host=1&net=local');host.wait_for_function("window.__net",timeout=60000)
    code=host.evaluate("(()=>{const m=document.querySelector('#link').textContent.match(/join=([A-Z]{4})/);return m&&m[1]})()")
    ok('host has a room code',bool(code),code)
    guest.goto(URL+f'?short=1&join={code}&net=local');guest.wait_for_function("window.__net&&window.__net.hostId",timeout=60000)
    t1=time.time()
    guest.wait_for_function("__swarm.state==='play'&&document.querySelector('#cover').hidden",timeout=30000)
    ok('the host started the show when the guest arrived',host.evaluate("__swarm.state")=='play')
    host.wait_for_function(OVER,timeout=60000);guest.wait_for_function("!document.querySelector('#cover').hidden&&document.querySelector('#msg').innerHTML.includes('Winnings')",timeout=30000)
    ok('host and guest both reach the results screen in under 60 s',time.time()-t1<60,round(time.time()-t1,1))
    gh=guest.inner_html('#msg');ok('guest sees the real results rows for both players',('P1' in gh) and ('P2' in gh) and ('SHORT SHOW' in gh),gh[:140])
    a,bb=host.inner_text('#msg').split(),guest.inner_text('#msg').split()
    ok('guest card has the same words as the host card',a==bb,(a[:6],bb[:6]))
    ok('guest card keeps the prize pictures',host.evaluate("document.querySelectorAll('#msg img').length")==guest.evaluate("document.querySelectorAll('#msg img').length"))
    # a stranger in the same room: says "hi", then sends pictures and markup of its own; and the real host turning bad
    evil=c.new_page();evil.goto(URL+'TEST_URLS.md');hid=guest.evaluate("__net.hostId")
    EV='<img src=x onerror="window.__owned=1"><script>window.__owned=1</script><div style="position:fixed;background:url(//evil.example/x)" onclick="window.__owned=1">WORDS<svg onload="window.__owned=1"></svg><iframe srcdoc="x"></iframe></div>'
    evil.evaluate("""([code,EV])=>{const ch=new BroadcastChannel('smashed-'+code);window.ch=ch;ch.postMessage({kind:'msg',name:'hi',data:{},from:'evil'});ch.postMessage({kind:'msg',name:'snap',data:{st:'over',res:EV,p:[]},from:'evil'})}""",[code,EV]);guest.wait_for_timeout(500)
    ok('a stranger who says hi does not become the host',guest.evaluate("__net.hostId")==hid)
    r=guest.evaluate("""async(EV)=>{const N=await import(new URL('../swarmbreak/net.js',document.baseURI).href),d=document.createElement('div');document.body.append(d);d.append(N.safeCard(EV));await new Promise(r=>setTimeout(r,600));const q=N.clean({res:EV,p:[[true,1,2,0,true,3,EV,EV]],ids:[EV]});const h=document.createElement('p');h.innerHTML=q.p[0][6]+q.ids[0];const out={owned:!!window.__owned,html:d.innerHTML,kids:h.children.length};d.remove();return out}""",EV)
    ok('markup from the network never runs and only words are left',not r['owned'] and 'WORDS' in r['html'] and not any(w in r['html'].lower() for w in ('onerror','onclick','script','svg','iframe','evil.example','fixed')),r)
    ok('words in the score line cannot make markup',r['kids']==0)
    evil.close()
    guest.screenshot(path=SHOTS+'/smashed-short-result-guest.png')
    host.click('#go');guest.wait_for_function("__swarm.state==='play'&&document.querySelector('#cover').hidden",timeout=30000)
    ok('host Play again puts the guest back in the show',True)
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS short mode')
