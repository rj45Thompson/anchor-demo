# Co-op on a phone-sized screen, portrait 390x844 and landscape 844x390, with 1 and 4 seats, in the lobby and in play:
# every button is at least 44x44, nothing runs off the screen, no two controls overlap, button text fits, the board is not under the HUD.
import sys,os,time,pathlib;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
RECTS="""(sel)=>[...document.querySelectorAll(sel)].filter(e=>!e.hidden&&e.offsetParent!==null||getComputedStyle(e).position==='fixed').map(e=>{const r=e.getBoundingClientRect();return {id:e.id||e.className.toString().slice(0,18)||e.tagName,x:r.left,y:r.top,w:r.width,h:r.height,txt:(e.innerText||'').slice(0,18),ov:e.scrollWidth>e.clientWidth+1&&getComputedStyle(e).overflow!=='hidden'?1:0,clip:e.scrollWidth>e.clientWidth+1?1:0}})"""
def inter(a,b): return a['x']<b['x']+b['w']-0.5 and b['x']<a['x']+a['w']-0.5 and a['y']<b['y']+b['h']-0.5 and b['y']<a['y']+a['h']-0.5
def contains(a,b): return a['x']<=b['x']+.5 and a['y']<=b['y']+.5 and a['x']+a['w']>=b['x']+b['w']-.5 and a['y']+a['h']>=b['y']+b['h']-.5
def check(pg,label,W,H,btnsel,boxsel):
    bt=pg.evaluate(RECTS,btnsel);bx=pg.evaluate(RECTS,boxsel)
    small=[b for b in bt if b['w']<44-0.5 or b['h']<44-0.5]
    ok(f'{label}: {len(bt)} buttons, all >= 44x44',len(bt)>0 and not small,[(b['id'],round(b['w']),round(b['h'])) for b in small])
    off=[b['id'] for b in bt+bx if b['x']<-0.5 or b['y']<-0.5 or b['x']+b['w']>W+0.5 or b['y']+b['h']>H+0.5]
    ok(f'{label}: nothing off the screen',not off,off)
    allr=bt+bx;seen=set();hits=[]
    for i,a in enumerate(allr):
        for j,b in enumerate(allr):
            if i<j and inter(a,b) and not (contains(a,b) or contains(b,a)): hits.append((a['id'],b['id']))   # Pause sits inside the stats plate on purpose
    ok(f'{label}: no two controls overlap',not hits,hits[:4])
    clip=[b['id']+':'+b['txt'] for b in bt if b['clip']]
    ok(f'{label}: button text fits',not clip,clip)
def join_four(pg):
    pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(300)
    for i in range(3): pg.evaluate(f"window.__pads[{i}]={{down:[0]}}");pg.wait_for_timeout(180);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(180)
    pg.wait_for_selector('#bJoinScreen',timeout=10000);pg.click('#bJoinScreen');pg.wait_for_function('__coop.seats.length===4',timeout=5000);pg.wait_for_timeout(400)
LOBBY_JS="""()=>{
  const L=document.querySelector('.modal.lobby .lobby2');if(!L)return null;
  const R=e=>{const r=e.getBoundingClientRect();return {id:e.id||e.className.toString().slice(0,18)||e.tagName,x:r.left,y:r.top,w:r.width,h:r.height}};
  const vis=e=>{const cs=getComputedStyle(e),r=e.getBoundingClientRect();return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0};
  const fonts=[];const walk=document.createTreeWalker(L,NodeFilter.SHOW_TEXT);let n;
  while(n=walk.nextNode()){if(!n.textContent.trim())continue;const e=n.parentElement;if(!vis(e))continue;fonts.push([n.textContent.trim().slice(0,24),parseFloat(getComputedStyle(e).fontSize)])}
  const btns=[...L.querySelectorAll('.btn')].filter(vis).map(R);
  const boxes=[...L.querySelectorAll('.slot,canvas,.code,.lnote,.logo')].filter(vis).map(R);
  const lb=L.querySelector('.lbody');
  return {fonts,btns,boxes,scroll:[lb.scrollHeight,lb.clientHeight],hscroll:[L.scrollWidth,L.clientWidth],start:R(L.querySelector('#bStart')),how:!!L.querySelector('#bHow'),
    slots:[...L.querySelectorAll('.slot')].map(e=>[e.className,R(e).h])}}"""
BOX_JS="""()=>{
  const L=document.querySelector('.modal.lobby .lobby2');if(!L)return null;const P=L.getBoundingClientRect();
  const vis=e=>{const cs=getComputedStyle(e),r=e.getBoundingClientRect();return cs.display!=='none'&&cs.visibility!=='hidden'&&r.width>0&&r.height>0};
  const bad=[];
  for(const e of L.querySelectorAll('.btn,.slot,.slot .who,.slot b,.slot .dev,.optline .btn,canvas')){
    if(!vis(e))continue;const r=e.getBoundingClientRect(),par=e.parentElement.getBoundingClientRect(),id=(e.id||e.className.toString().slice(0,14)||e.tagName)+':'+(e.textContent||'').trim().slice(0,10);
    if(r.left<par.left-1||r.right>par.right+1||r.top<par.top-1||r.bottom>par.bottom+1)bad.push(['outside parent',id]);
    if(r.left<P.left+8||r.right>P.right-8||r.top<P.top+8||r.bottom>P.bottom-8)bad.push(['outside panel',id]);
    if(e.scrollWidth>e.clientWidth+1&&!e.matches('canvas'))bad.push(['text cut',id,e.scrollWidth,e.clientWidth]);
    if(e.matches('.btn')){const rg=document.createRange();rg.selectNodeContents(e);const q=rg.getBoundingClientRect();if(q.width>0&&(q.left<r.left+8||q.right>r.right-8))bad.push(['text over the ornament',id,Math.round(q.left-r.left),Math.round(r.right-q.right)])}}
  return bad}"""
def lobby_checks(pg,label,W,H):
    bad=pg.evaluate(BOX_JS);ok(f'{label}: every button, seat and picture sits inside its parent and the panel, no text cut or over the ornament',bad==[],bad[:5])
    r=pg.evaluate(LOBBY_JS)
    ok(f'{label}: the lobby is there',r is not None)
    small=[f for f in r['fonts'] if f[1]<14-0.01]
    ok(f'{label}: no text under 14 px ({len(r["fonts"])} text nodes)',not small,small[:4])
    sb=[b for b in r['btns'] if b['w']<44-0.5 or b['h']<44-0.5]
    ok(f'{label}: {len(r["btns"])} buttons, all >= 44x44',len(r['btns'])>0 and not sb,[(b['id'],round(b['w']),round(b['h'])) for b in sb])
    off=[b['id'] for b in r['btns']+r['boxes'] if b['x']<-0.5 or b['y']<-0.5 or b['x']+b['w']>W+0.5 or b['y']+b['h']>H+0.5]
    ok(f'{label}: everything inside the viewport',not off,off)
    ok(f'{label}: nothing cut off (no inner scroll needed, no sideways overflow)',r['scroll'][0]<=r['scroll'][1]+1 and r['hscroll'][0]<=r['hscroll'][1]+1,r['scroll']+r['hscroll'])
    allr=r['btns']+r['boxes'];hits=[]
    for i,a in enumerate(allr):
        for j,b in enumerate(allr):
            if i<j and inter(a,b) and not (contains(a,b) or contains(b,a)): hits.append((a['id'],b['id']))
    ok(f'{label}: no overlaps',not hits,hits[:4])
    st=r['start'];ok(f'{label}: Start is on screen and >= 44 high',st['y']>=0 and st['y']+st['h']<=H and st['h']>=44,st)
    pg.click('#bHow');pg.wait_for_timeout(250)
    hw=pg.evaluate("""()=>{const p=document.querySelector('#howplate .panel');if(!p)return null;const c=document.querySelector('#bHowClose').getBoundingClientRect(),r=p.getBoundingClientRect(),t=document.querySelector('#howplate .how'),f=parseFloat(getComputedStyle(t).fontSize);return {inside:r.left>=0&&r.top>=0&&r.right<=innerWidth&&r.bottom<=innerHeight,close:[c.width,c.height],font:f,scrolls:t.scrollHeight>t.clientHeight,closeInside:c.bottom<=innerHeight&&c.top>=0}}""")
    ok(f'{label}: How to play opens a plate that fits the screen, text >= 14 px, Close >= 44',hw and hw['inside'] and hw['font']>=14 and hw['close'][0]>=44 and hw['close'][1]>=44 and hw['closeInside'],hw)
    pg.click('#bHowClose');pg.wait_for_timeout(200)
    ok(f'{label}: Close closes it and the lobby is still there',pg.evaluate("!document.querySelector('#howplate')&&!!document.querySelector('#bStart')"))
for W,H,tag in (() if os.environ.get('ONLY_LIVE') else ((390,844,'portrait'),(844,390,'landscape'),(915,412,'wide-short'),(1280,720,'desktop'))):
    for seatsN in (1,4):
        with coop(W,H,mobile=(W<1000)) as pg:
            if seatsN==4: join_four(pg)
            ok(f'{tag} {seatsN}: {seatsN} seats',pg.evaluate("__coop.seats.length")==seatsN)
            lobby_checks(pg,f'{tag} {seatsN} lobby',W,H)
            pg.screenshot(path=f'{SHOTS}/ogtd_coop_{tag}_{seatsN}seat_lobby.png')
            pg.click('#bStart');pg.wait_for_timeout(1500)
            if tag in ('wide-short','desktop'): continue
            pg.evaluate("__coop.pilots.forEach(p=>p.menu=null)")
            for i in range(seatsN): pg.evaluate(f"__coop.press({i},0)")
            pg.wait_for_timeout(400)
            check(pg,f'{tag} {seatsN} play',W,H,"#cbar .btn, #bPause","#cstats, #cseats .cp")
            # the board is not hidden under the HUD: its four corners lie outside every HUD box
            r=pg.evaluate("""(()=>{const v=__coop.view,b=__coop.c.g.board;const W=b.kind==='maze'?b.gw*b.cell:b.cols*b.tile,H=b.kind==='maze'?b.gh*b.cell:b.rows*b.tile;const pts=[[0,0],[W,0],[W,H],[0,H]].map(([x,y])=>v.screen(x,y));
              const boxes=[...document.querySelectorAll('#cstats,#cseats .cp,#cbar .btn')].map(e=>e.getBoundingClientRect());
              const hid=pts.filter(([x,y])=>boxes.some(r=>x>r.left&&x<r.right&&y>r.top&&y<r.bottom)).length;
              return {hid,pts:pts.map(p=>p.map(Math.round))}})()""")
            ok(f'{tag} {seatsN} play: the whole board is clear of the HUD',r['hid']==0,r)
            pg.screenshot(path=f'{SHOTS}/ogtd_coop_{tag}_{seatsN}seat_play.png')
            ok(f'{tag} {seatsN}: no page errors',not pg.errs,pg.errs)
# the live QR: relay reachable, real room code, decoded from a screenshot of the canvas
try:
    import cv2,numpy as np
    from PIL import Image
    for W,H in ((915,412),(844,390),(390,844)):
        with live_coop(W,H) as pg:
            try: pg.wait_for_function('window.__coop&&__coop.phones&&__coop.phones.code',timeout=30000)
            except Exception: pass
            ph=pg.evaluate("__coop.phones?{code:__coop.phones.code,join:__coop.phones.join}:null")
            if not ph: print('SKIP live QR: relay not reachable from here');break
            pg.wait_for_timeout(500);pg.screenshot(path=f'{SHOTS}/ogtd_coop_lobby_live_qr_{W}x{H}.png')
            pg.locator('.lobby2 canvas:not(.preview)').screenshot(path=f'{SHOTS}/_qr.png')
            img=cv2.imread(f'{SHOTS}/_qr.png');val,_,_=cv2.QRCodeDetector().detectAndDecode(cv2.resize(img,None,fx=2,fy=2,interpolation=cv2.INTER_NEAREST))
            box=pg.evaluate("(()=>{const r=document.querySelector('.lobby2 canvas:not(.preview)').getBoundingClientRect();return [r.width,r.height]})()")
            ok(f'live QR {W}x{H}: decodes from the screenshot to the join link',val==ph['join'] or ph['join'] in val,(val,ph['join']))
            ok(f'live QR {W}x{H}: the room code on screen is {ph["code"]}, code text >= 28 px',pg.evaluate("parseFloat(getComputedStyle(document.querySelector('.lobby2 .code')).fontSize)")>=28 and pg.inner_text('.lobby2 .code').strip()==ph['code'])
            need=160 if H<=420 else 110
            ok(f'live QR {W}x{H}: the QR is at least {need} px square',min(box)>=need,box)
            lobby_checks(pg,f'live {W}x{H}',W,H)
            # a player who already tapped something on this screen keeps their seat (it is no longer the waiting default), so three pads make four seats without the join button; otherwise the button is offered
            pg.evaluate("window.__pads=[{down:[]},{down:[]},{down:[]}]");pg.wait_for_timeout(300)
            for i in range(3): pg.evaluate(f"window.__pads[{i}]={{down:[0]}}");pg.wait_for_timeout(180);pg.evaluate(f"window.__pads[{i}]={{down:[]}}");pg.wait_for_timeout(180)
            if pg.locator('#bJoinScreen').count(): pg.click('#bJoinScreen');pg.wait_for_timeout(400)
            ok(f'live {W}x{H}: four seats at the table',pg.evaluate("__coop.seats.length")==4,pg.evaluate("__coop.seats.map(s=>s.kind)"))
            lobby_checks(pg,f'live {W}x{H} 4 seats',W,H)
except ImportError as e: print('SKIP live QR decode:',e)
if bad: print('FAILED',bad);sys.exit(1)
print('PASS co-op phone viewports')
