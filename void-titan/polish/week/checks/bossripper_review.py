# review-bossripper-2: hidden = a solo fight pauses when the app is switched away; rotate = Back (Escape) twice on the TURN SIDEWAYS card leaves the fight paused
import sys; from _ui import *
case = sys.argv[1]; bad = []
START = """async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0);
  await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');m.pickBoss(A.S,'knight')}"""
PLAY = "()=>{const S=__sbf.app.S;return S&&S.phase==='play'}"
with sync_playwright() as p:
    port = serve(); b, pg = page(p, port, 'port' if case == 'rotate' else 'land')
    if True:
        pg.evaluate(START); pg.wait_for_function(PLAY, timeout=30000); pg.wait_for_timeout(2500)
        if case == 'hidden':
            if pg.evaluate('__sbf.app.paused'): bad.append('paused before anything happened')
            pg.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>true});document.dispatchEvent(new Event('visibilitychange'))}""")
            pg.wait_for_timeout(400)
            t0 = pg.evaluate('__sbf.app.S.elapsed'); pg.wait_for_timeout(2500); t1 = pg.evaluate('__sbf.app.S.elapsed')
            if t1 - t0 > .2: bad.append(f'fight ran {t1-t0:.1f} s while the app was away')
            pg.evaluate("""()=>{Object.defineProperty(document,'hidden',{configurable:true,get:()=>false});document.dispatchEvent(new Event('visibilitychange'))}""")
            pg.wait_for_timeout(800)
            if not pg.evaluate("!document.querySelector('#pausemenu').hidden"): bad.append('no pause menu waiting on return')
            else:
                pg.screenshot(path=f'{SHOTS}/br2_hidden_land.png'); pg.click('#pmResume'); pg.wait_for_timeout(1500)
                if pg.evaluate('__sbf.app.paused'): bad.append('RESUME does not resume')
        else:
            if not pg.evaluate('__sbf.app.paused'): bad.append('first upright fight not paused')
            for i in (1, 2): pg.keyboard.press('Escape'); pg.wait_for_timeout(900)
            st = pg.evaluate("()=>({paused:!!__sbf.app.paused,rot:document.querySelector('#rot').checkVisibility(),menu:!document.querySelector('#pausemenu').hidden})")
            if not st['rot'] or st['menu']: bad.append(f'expected TURN SIDEWAYS alone after Back twice: {st}')
            elif not st['paused']: bad.append('Back twice on TURN SIDEWAYS un-pauses the fight behind the card')
    b.close()
print('FAIL ' + '; '.join(bad) if bad else 'ok   ' + case); sys.exit(1 if bad else 0)
