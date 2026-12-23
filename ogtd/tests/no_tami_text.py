# No visible text in the lobby, the two-player screen or the online page names the relay's account (RJ's rule). Real relay, so the real room code and join note render.
#   PYTHONIOENCODING=utf8 py -3 ogtd/tests/no_tami_text.py
import sys,os;sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from _coop_h import *
bad=[]
def ok(n,g,i=''):
    print(('ok   ' if g else 'FAIL ')+n,i)
    if not g: bad.append(n)
TEXT="""()=>{const out=[];const w=document.createTreeWalker(document.body,NodeFilter.SHOW_TEXT);let n;
  while(n=w.nextNode()){const e=n.parentElement;if(!e||['SCRIPT','STYLE','NOSCRIPT'].includes(e.tagName))continue;const t=n.textContent.trim();if(t)out.push(t)}
  const attrs=[...document.querySelectorAll('[href],[title],[aria-label],[placeholder],[alt]')].flatMap(e=>['href','title','aria-label','placeholder','alt'].map(a=>e.getAttribute(a)).filter(Boolean));
  return {text:out,attrs}}"""
for page,wait in (('coop.html',None),('together.html','#bStart, .modal'),('online.html','.modal, button')):
    with live_coop(1280,720,page) as pg:
        if page=='coop.html':
            try: pg.wait_for_function('__coop.phones&&__coop.phones.code',timeout=30000)
            except Exception: pass
        elif page=='together.html': pg.wait_for_timeout(6000)
        pg.wait_for_timeout(800)
        r=pg.evaluate(TEXT)
        hit=[t for t in r['text']+r['attrs'] if 'tami' in t.lower()]
        ok(f'{page}: no visible text or link/title attribute contains "tami" ({len(r["text"])} text nodes)',not hit,hit[:3])
        if page=='coop.html': ok('coop.html: the join note names our own join page',any('anchor-demo/join' in t for t in r['text']),[t for t in r['text'] if 'open' in t.lower()][:2])
        ok(f'{page}: no page errors',not pg.errs,pg.errs[:2])
if bad: print('FAILED',bad);sys.exit(1)
print('PASS no tami text')
