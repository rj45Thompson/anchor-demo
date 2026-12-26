"""
The turn card, function only. (matchMedia for the card's query is faked by a switch on the page: window.__card, so a desktop headless page can 'turn' the phone; one extra check uses a real touch phone context for the CSS card.)
 SOLO: card up -> the game is paused (no foe moves, no life lost, music paused); phone turned back -> 3-2-1 with the game still frozen, then it goes on by itself, music playing again;
       turning twice quickly leaves no stuck pause and no silent music; a pause made by the player before the card stays his own.
 ONLINE (host + guest over net=local): the guest's card -> only the guest's seat is protected, nobody is paused; the protection ends after 20 s (the seat counts as normal then), no new protection within 10 s of coming back, protection again after that; the protected seat is drawn half transparent on the host and on the guest.
"""
import sys,os,time,threading,functools
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i,flush=True)
    if not g: bad.append(n)
FAKE="""window.__card=false;const mm=window.matchMedia.bind(window);window.matchMedia=(q)=>/orientation:\\s*portrait/.test(q)&&/pointer:\\s*coarse/.test(q)?{get matches(){return window.__card},media:q,addEventListener(){},removeEventListener(){},addListener(){},removeListener(){}}:mm(q)"""
FOES="()=>__swarm.foes.map(f=>[Math.round(f.x*100),Math.round(f.z*100)]).join(';')"
_h.acquire('swarmbreak turn-card.py',9)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist","--autoplay-policy=no-user-gesture-required"])
    # ---------------- solo
    c=b.new_context(viewport={'width':844,'height':390});c.add_init_script(FAKE);pg=c.new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    for _ in range(60):
        if pg.evaluate("__swarm.pool('grunt').length>0"):break
        pg.wait_for_timeout(1000)
    pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=5})");pg.wait_for_timeout(6000)
    lives0=pg.evaluate("__swarm.players[0].lives");music0=pg.evaluate("__swarm.musicPaused")
    ok('a foe is on the field to watch',pg.evaluate("__swarm.foes.length")>0,pg.evaluate("__swarm.foes.length"))
    pg.evaluate("window.__card=true");pg.wait_for_timeout(600)
    ok('card up: the game is paused by the card',pg.evaluate("__swarm.paused&&__swarm.cardPaused"))
    a=pg.evaluate(FOES);pg.wait_for_timeout(1500);b2=pg.evaluate(FOES)
    ok('nothing moves behind the card for 1.5 s',a==b2)
    ok('music is paused while the card shows',pg.evaluate("__swarm.musicPaused"),music0)
    pg.evaluate("window.__card=false");pg.wait_for_timeout(300)
    s1=pg.evaluate(FOES);cnt=pg.evaluate("__swarm.cardCount")
    ok('turned back: a 3-2-1 runs and the game is still frozen',pg.evaluate("__swarm.paused")and cnt>0,round(cnt,2))
    pg.wait_for_timeout(600);ok('the picture is visible and nothing moves during the 3-2-1',pg.evaluate(FOES)==s1 and pg.evaluate("document.querySelector('#cover').hidden"))
    pg.wait_for_timeout(1500)
    ok('then the game goes on by itself',not pg.evaluate("__swarm.paused") and not pg.evaluate("__swarm.cardPaused"))
    pg.wait_for_timeout(1500);ok('foes move again',pg.evaluate(FOES)!=s1)
    ok('music plays again, nobody lost a life behind the card',(not pg.evaluate("__swarm.musicPaused")) and pg.evaluate("__swarm.players[0].lives")==lives0)
    # turning twice quickly
    for dt_ in (0,.12,.12,.12):
        pg.wait_for_timeout(int(dt_*1000));pg.evaluate("window.__card=!window.__card")
    pg.wait_for_timeout(3500)
    ok('turning twice quickly: no stuck pause, card flag clear',not pg.evaluate("__swarm.paused") and not pg.evaluate("__swarm.cardPaused"),pg.evaluate("[__swarm.paused,__swarm.cardPaused,window.__card]"))
    ok('and the music is not silent',not pg.evaluate("__swarm.musicPaused"))
    # the player's own pause stays his own
    pg.evaluate("__swarm.pause()");pg.wait_for_timeout(300);pg.evaluate("window.__card=true");pg.wait_for_timeout(300);pg.evaluate("window.__card=false");pg.wait_for_timeout(2500)
    ok("the player's own pause is not undone by the card",pg.evaluate("__swarm.paused")and not pg.evaluate("__swarm.cardPaused"))
    c.close()
    # ---------------- a real touch phone context: the CSS card and the pause
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True);pg=c.new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(URL);pg.wait_for_function('window.__swarm',timeout=90000);pg.wait_for_timeout(1500)
    ok('real phone upright: the turn card is shown',pg.evaluate("getComputedStyle(document.querySelector('#turn')).display")=='flex')
    pg.evaluate("__swarm.pickMode('campaign')");pg.evaluate("document.querySelector('#go').click()");pg.wait_for_timeout(3000)
    pg.wait_for_timeout(3000);ok('real phone upright: the game is paused by the card (not just covered)',pg.evaluate("__swarm.state")=='play' and pg.evaluate("__swarm.paused&&__swarm.cardPaused"),pg.evaluate("[__swarm.state,__swarm.paused,__swarm.cardPaused]"))
    c.close()
    # ---------------- online
    c=b.new_context(viewport={'width':844,'height':390});c.add_init_script(FAKE);host=c.new_page();guest=c.new_page()
    for x in (host,guest): x.set_default_navigation_timeout(120000);x.on('pageerror',lambda e:print('PAGE ERROR',str(e)[:160],flush=True));x.on('console',lambda m:print('CONSOLE ERROR',m.text[:160],flush=True) if m.type=='error' else None)
    host.goto(URL+'?mode=rush&room=1&host=1&net=local');host.wait_for_function("window.__net",timeout=150000)
    code=host.evaluate("(()=>{const m=document.querySelector('#link').textContent.match(/join=([A-Z]{4})/);return m&&m[1]})()")
    guest.goto(URL+f'?join={code}&net=local');guest.wait_for_function("window.__net&&window.__net.hostId",timeout=150000)
    host.wait_for_function("window.__swarm&&__swarm.pool('grunt').length>0",timeout=120000)
    host.click('#go');guest.wait_for_function("__swarm.state==='play'",timeout=30000)
    GP="(()=>{const p=__swarm.players.find(q=>typeof q.dev==='string'&&q.dev.startsWith('net:'));return p})()"
    ST="""()=>{const p=__swarm.players.find(q=>typeof q.dev==='string'&&q.dev.startsWith('net:'));const op=[];p.a.g.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))op.push(m.opacity)});return {prot:!!p.prot,inv:p.inv,op:Math.min(...op)}}"""
    GST="""()=>{const p=__swarm.players.find(q=>q.dev==='me');const op=[];p.a.g.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))op.push(m.opacity)});return {prot:!!p.prot,op:Math.min(...op)}}"""
    host.wait_for_timeout(3000)
    ok('nobody is protected before any card',not host.evaluate(ST)['prot'])
    guest.evaluate("window.__card=true");host.wait_for_timeout(1000)
    ok('the host did NOT pause: the show runs for the others',not host.evaluate("__swarm.paused"))
    s=host.evaluate(ST);ok("the guest's seat is protected while its card shows",s['prot'] and s['inv']>0,s)
    ok('and drawn half transparent on the host',s['op']<.6,s['op'])
    g=guest.evaluate(GST);ok('and on the guest (its own seat)',g['prot'] and g['op']<.6,g)
    ok('the host seat is not protected',not host.evaluate("(()=>{const p=__swarm.players.find(q=>q.dev!==null&&!(typeof q.dev==='string'&&q.dev.startsWith('net:')));return !!p.prot})()"))
    host.wait_for_timeout(16000)
    ok('still protected at about 18 s',host.evaluate(ST)['prot'])
    host.wait_for_timeout(5000)
    ok('after 20 s the protection is over although the card is still up',not host.evaluate(ST)['prot'],host.evaluate(ST))
    ok('and the seat is opaque again',host.evaluate(ST)['op']>.99)
    guest.evaluate("window.__card=false");host.wait_for_timeout(1500)
    guest.evaluate("window.__card=true");host.wait_for_timeout(2500)
    ok('card again 1.5 s after returning: NO new protection (10 s rule)',not host.evaluate(ST)['prot'],host.evaluate(ST))
    guest.evaluate("window.__card=false");host.wait_for_timeout(11500)
    guest.evaluate("window.__card=true");host.wait_for_timeout(1500)
    ok('card after more than 10 s away from the card: protected again',host.evaluate(ST)['prot'])
    guest.evaluate("window.__card=false");host.wait_for_timeout(1500)
    ok('turned back: protection ends at once',not host.evaluate(ST)['prot'])
    b.close()
finally:
    srv.shutdown();_h.release()
if bad: print('FAILED',bad);sys.exit(1)
print('PASS turn card')
