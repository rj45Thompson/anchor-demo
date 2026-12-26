# Layout rows of the balance branch: the x3 card is in view (no scrolling) at 390 and 360 wide and sideways, in the order plain, plain, right, wrong..., weak;
# and the wave plates ("Wave 8" + names) are at most 2 lines at 390 and 360 wide for every wave of the first map.
#   py -3 ogtd/tests/layout_ui.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
OUT=r'C:/Users/r_jay/.claude/games-polish/for-rj/'
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
LINES=r"""(()=>{const S=__ogtd.S,g=__ogtd.g,out=[];
 const info=document.getElementById('nextInfo');
 const textRects=(el)=>{const w=document.createTreeWalker(el,NodeFilter.SHOW_TEXT),rs=[];let n;while(n=w.nextNode()){if(!n.nodeValue.trim())continue;const r=document.createRange();r.selectNodeContents(n);for(const q of r.getClientRects())if(q.width>0.5)rs.push(q)}return rs};
 const linesOf=(el)=>{const tops=[];for(const q of textRects(el).filter(q=>!el.querySelector('.tmr')||true)){const t=Math.round(q.top/3);if(!tops.includes(t))tops.push(t)}return tops.length};
 if(!__ogtd.drawSignFor)return {error:'no drawSignFor hook'};
 const countLines=(rs)=>{const L=[];for(const q of rs){const l=L.find(x=>Math.min(x.b,q.bottom)-Math.max(x.t,q.top)>=0.5*Math.min(x.b-x.t,q.height));if(l){l.t=Math.min(l.t,q.top);l.b=Math.max(l.b,q.bottom)}else L.push({t:q.top,b:q.bottom})}return L.length};
 for(let n=1;n<=24;n++){const a=S.adviseWave(g,n);
   __ogtd.drawSignFor(a,n,'58s');
   if(!__ogtd.drawSignFor)return {error:'no drawSignFor hook'};
   const sg=info.querySelector('.sign'),tm=info.querySelector('.tmr'),tr=tm.getBoundingClientRect();let over=false,clip=false;
   const l12=[...sg.querySelectorAll('b')];const own=(el)=>{const o=[];for(const b of l12){const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let nd;while(nd=w.nextNode()){if(!nd.nodeValue.trim())continue;const r=document.createRange();r.selectNodeContents(nd);for(const q of r.getClientRects())if(q.width>0.5)o.push(q)}}return o};
   for(const q of own())if(q.right>tr.left+0.5&&q.left<tr.right-0.5&&q.bottom>tr.top+0.5&&q.top<tr.bottom-0.5)over=true;
   for(const b of sg.querySelectorAll('b'))if(b.scrollWidth>sg.clientWidth+1)clip=true;
   out.push({n,sw:sg.clientWidth,lines:countLines(own()),over,clipped:clip,t:sg.innerText.replace(/\n/g,' / '),fs:[...sg.querySelectorAll('b')].map(b=>getComputedStyle(b).fontSize)})}
 return out})()"""
for W,H,fmt in ((390,844,'390'),(360,740,'360'),(915,412,'landscape')):
    with coop(W,H,True) as pg:
        base=pg.url.replace('coop.html','')
        pg.goto(base+'?test=1&wave=8',wait_until='domcontentloaded',timeout=120000)
        try: pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000)
        except Exception: print('PAGE NOT READY',fmt,pg.errs[:3]);raise
        pg.wait_for_timeout(1200)
        pg.evaluate("(()=>{const g=__ogtd.g;for(const e in g.elem)g.elem[e]=3;g.towers.length=0;g.creeps.length=0;g.live={};g.phase='break';g.timer=60;__ogtd.closeModal()})()");pg.wait_for_timeout(500)
        c=pg.evaluate("__ogtd.tapTargets()")['good'][0];pg.touchscreen.tap(c['x'],c['y']);pg.wait_for_timeout(800)
        info=pg.evaluate("""(()=>{const box=document.querySelector('#sheet .cards').getBoundingClientRect();return [...document.querySelectorAll('#sheet .cards .card')].map(b=>{const r=b.getBoundingClientRect();return {id:b.dataset.tower,fx:b.dataset.fx||'plain',l:Math.round(r.left),r:Math.round(r.right),inView:r.left>=box.left-1&&r.right<=box.right+1&&r.top>=0&&r.bottom<=innerHeight}})})()""")
        order=[x['fx'] for x in info]
        ok(f'{fmt}: card order plain, plain, right, then wrong ones, then weak {order}',order[:3]==['plain','plain','good'] and order.index('weak')>max(i for i,x in enumerate(order) if x=='half'))
        good=[x for x in info if x['fx']=='good'][0]
        ok(f'{fmt}: the x3 card is fully in view without scrolling {good}',good['inView'])
        pg.screenshot(path=OUT+f'ogtd_after_cards_order_{fmt}.png')
        pg.keyboard.press('Escape');pg.wait_for_timeout(300)
        rows=pg.evaluate(LINES)
        if isinstance(rows,dict): ok(f'{fmt}: countdown plate test hook',False,rows)
        else:
            worst=max(rows,key=lambda r:r['lines']);over=[r for r in rows if r['lines']>2 or r['over'] or r['clipped']]
            bossrows=[r for r in rows if r['n'] in (10,20)]
            ok(f'{fmt}: before a boss wave the element line is at least 16 px ({[(r["n"],r["fs"][1],r["t"]) for r in bossrows]})',all(float(r['fs'][1][:-2])>=16 for r in bossrows))
            ok(f'{fmt}: the COUNTDOWN plate (with the seconds) is at most 2 lines for every wave, the text never touches the seconds and is never clipped; worst {worst["lines"]} lines: {worst["t"]!r}',not over,over[:3])
        pg.goto(base+'?test=1&wave=8',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(1500)
        live=pg.evaluate(r"""(()=>{const s=document.querySelector('#nextInfo .sign'),tm=document.querySelector('#nextInfo .tmr'),tr=tm.getBoundingClientRect();const tops=new Set();let over=false,clip=false;
 for(const b of s.querySelectorAll('b')){if(b.scrollWidth>b.clientWidth+1)clip=true;const w=document.createTreeWalker(b,NodeFilter.SHOW_TEXT);let nd;while(nd=w.nextNode()){if(!nd.nodeValue.trim())continue;const r=document.createRange();r.selectNodeContents(nd);for(const q of r.getClientRects()){if(q.width<=.5)continue;tops.add(Math.round(q.top/3));if(q.right>tr.left+.5&&q.left<tr.right-.5&&q.bottom>tr.top+.5&&q.top<tr.bottom-.5)over=true}}}
 return {lines:tops.size,over,clip,text:s.innerText.replace(/\n/g,' / ')}})()""")
        ok(f'{fmt}: the live plate of wave 8 reads on two lines, text not under the seconds, not clipped {live}',live['lines']==2 and not live['over'] and not live['clip'])
        pg.evaluate("(()=>{const a=__ogtd.S.adviseWave(__ogtd.g,8);__ogtd.view.banner({n:8,rank:a.rank,kinds:a.kinds.map(k=>k.id)});__ogtd.view.incoming(Object.assign({e:'incoming'},a))})()");pg.wait_for_timeout(500)
        ok(f'{fmt}: no wave banner or "Next" strip while the countdown plate is open',pg.evaluate("document.querySelectorAll('.wbanner').length")==0)
        pg.screenshot(path=OUT+f'ogtd_after_plate_wave8_{fmt}.png')
        pg.goto(base+'?test=1&wave=20',wait_until='domcontentloaded',timeout=120000);pg.wait_for_function('window.__ogtd&&__ogtd.g',timeout=90000);pg.wait_for_timeout(900)
        hp=pg.evaluate("(()=>{const l=document.querySelector('#nextInfo .l2');return l?[l.innerText,getComputedStyle(l).fontSize]:null})()")
        ok(f'{fmt}: the live plate before the wave-20 boss: {hp}',bool(hp) and 'Dawn' in hp[0] and float(hp[1][:-2])>=16);pg.screenshot(path=OUT+f'ogtd_after_plate_boss_hint_{fmt}.png')
        ok(f'{fmt}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS layout')
