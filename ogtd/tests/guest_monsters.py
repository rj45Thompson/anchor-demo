# A snapshot with every new creep kind (packed, sent as JSON, unpacked as a guest would) is drawn as painted sprites in BOTH lanes of the
# two-lane screen (together.html). Needs no relay: the lobby is enough. (online.browser.mjs does the same for a real guest.)
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/guest_monsters.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
FEED="""async (feedView)=>{
  const S=await import('/ogtd/rules/sim.js'),M=await import('/ogtd/rules/match.js'),N=await import('/ogtd/mp/snap.js'),T=await import('/ogtd/rules/threat.js');
  const kinds=[...Object.keys(T.TYPES).filter(k=>k!=='grunt'),...T.BOSSES.map(b=>b.id)];
  const m=M.newMatch({kind:'race'});
  for(const g of m.p)kinds.forEach((type,i)=>{const boss=type.startsWith('boss');const c=S.spawnCreep(g,{wave:1,armor:'fire',hp:1000,type,rank:boss?'boss':'wave',fly:type==='flyer'||type==='bossWyrm',shield:type==='warden'?400:0,aura:type==='medic',burrow:type==='burrower',spd:1});c.stunUntil=1e9;const l=g.board.legs[i%3];c.x=l.ax+(l.bx-l.ax)*((i%5)/5);c.y=l.ay+(l.by-l.ay)*((i%5)/5)+ (i%2?30:-30);if(type==='burrower')c.hidden=true;});
  const guest=N.unpack(JSON.parse(JSON.stringify(N.pack(m,[[],[]]))),null,true);
  return await feedView(guest,kinds.length)}"""
with coop(1280,720) as pg:
    pg.goto(pg.url.replace('coop.html','together.html'),wait_until='domcontentloaded',timeout=90000);pg.wait_for_function('window.__mp&&window.__mp.stage&&window.__mp.stage.panes',timeout=90000);pg.wait_for_timeout(1200)
    js=FEED.replace("async (feedView)=>{","async ()=>{const feedView=async(guest,n)=>{const out=[];for(const x of __mp.stage.panes){x.view.setBoard(guest.p[x.p].board);x.view.sync(guest.p[x.p],0.016,1);out.push([x.p,[...x.view.creeps.values()].filter(e=>e.sprite).length,n])}return out};",1)
    res=pg.evaluate(js)
    ok('together.html: both lanes draw all 13 kinds as painted sprites',len(res)==2 and all(a==b for _,a,b in res),res)
    pg.wait_for_timeout(500);pg.screenshot(path=SHOTS+'/ogtd_guest_two_lane_monsters.png')
    ok('together.html: no page errors',not pg.errs,pg.errs[:2])
# the single guest view (online.html) is checked inside online.browser.mjs, where there is a real guest
if bad: print('FAILED',bad);sys.exit(1)
print('PASS guest monsters')
