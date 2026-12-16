# review-bossripper-3: words = a hero that will not download says so in plain words and the message goes away; retry = the next try downloads it again; repeat = holding P or Esc does not flip the pause menu
import sys; from _ui import *
case = sys.argv[1]; bad = []
FAIL = """async()=>{const {ROSTER}=await import('./sim.js');for(let ch=0;ch<ROSTER.length;ch++){if(ROSTER[ch].stick)continue;
  const ok=await __sbf.view.loadHero(ch).then(()=>1,()=>0);if(!ok)return {ch,n:ROSTER[ch].n}}return null}"""
with sync_playwright() as p:
    port = serve(); b, pg = page(p, port, 'land')
    if case == 'repeat':
        pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
          await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight')}""")
        pg.wait_for_function("()=>__sbf.app.S&&__sbf.app.S.phase==='play'", timeout=30000); pg.wait_for_timeout(2500)
        for code, key in (('KeyP', 'p'), ('Escape', 'Escape')):
            fire = lambda rep: pg.evaluate("([c,k,r])=>{document.body.dispatchEvent(new KeyboardEvent('keydown',{code:c,key:k,repeat:r,bubbles:true}))}", [code, key, rep])
            fire(False); pg.wait_for_timeout(500)
            if pg.evaluate("document.querySelector('#pausemenu').hidden"): bad.append(f'{code} does not open the pause menu'); continue
            fire(True); pg.wait_for_timeout(500)
            if pg.evaluate("document.querySelector('#pausemenu').hidden"): bad.append(f'holding {code} closed the pause menu and ran the fight')
            else: fire(False); pg.wait_for_timeout(500)
            if not pg.evaluate("document.querySelector('#pausemenu').hidden"): bad.append(f'a second {code} press does not close it'); pg.click('#pmResume'); pg.wait_for_timeout(500)
    else:
        block = lambda u: '.glb' in u
        pg.route(block, lambda r: r.abort())
        h = pg.evaluate(FAIL)
        if not h: bad.append('no hero download could be made to fail')
        elif case == 'words':
            t = pg.evaluate("(()=>{const e=document.querySelector('#err');return e&&e.checkVisibility()?e.textContent:''})()")
            pg.screenshot(path=f'{SHOTS}/br3_words.png')
            if h['n'].lower() not in t.lower() or 'connection' not in t: bad.append(f'message is not plain: {t!r}')
            if '.glb' in t or '/' in t or 'fetch' in t.lower(): bad.append(f'message shows a path or the browser error: {t!r}')
            pg.wait_for_timeout(8500)
            if pg.evaluate("!!document.querySelector('#err')?.checkVisibility()"): bad.append('message is still over the game after 8 s')
        else:
            pg.unroute(block)
            r = pg.evaluate("ch=>__sbf.view.loadHero(ch).then(()=>'',e=>String(e&&e.message||e))", h['ch'])
            if r: bad.append(f"{h['n']} stays unloadable after the connection is back: {r}")
    b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
