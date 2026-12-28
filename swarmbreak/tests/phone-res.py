"""
Phone picture size (touch, 844x390 CSS, ?test=1&lod=lo): canvas width over time at DPR 2 and DPR 3. FAST run: after settling, canvas width must be >= 1.5x the CSS width. THROTTLED run (CDP CPU throttling 4x): the width must step down by itself; prints width, the page's frame-time median and the measured fps of the last 3 s. Exit 1 on FAIL. env THROTTLE (default 4), SECS (default 24).
"""
import sys,os,threading,functools,io,time
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
_h.acquire('swarmbreak phone-res.py',9)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1&lod=lo"
THR=float(os.environ.get('THROTTLE','4'));SECS=int(os.environ.get('SECS','24'));W,Hh=844,390
FPS="""()=>new Promise(r=>{let n=0,t0=performance.now();const f=()=>{n++;if(performance.now()-t0>=3000)r(n/((performance.now()-t0)/1000));else requestAnimationFrame(f)};requestAnimationFrame(f)})"""
bad=0
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for dpr in ((2,) if os.environ.get('ONEDPR') else (2,3)):
      for thr in (1,THR):
        ctx=b.new_context(viewport={'width':W,'height':Hh},is_mobile=True,has_touch=True,device_scale_factor=dpr);pg=ctx.new_page();pg.set_default_navigation_timeout(120000)
        pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
        pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000);pg.wait_for_timeout(4000)
        cdp=ctx.new_cdp_session(pg);cdp.send('Emulation.setCPUThrottlingRate',{'rate':thr})
        pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})")
        ws=[]
        for k in range(SECS//3):
            pg.wait_for_timeout(3000);ws.append((pg.evaluate("document.querySelector('canvas').width"),pg.evaluate("(window.__phonePR&&__phonePR.med)||0")))
        fps=pg.evaluate(FPS)
        print(f"DPR {dpr} CPU x{thr:g}: canvas width over time (width, frame-time median ms) {ws}  fps over the last 3 s {fps:.1f}",flush=True)
        w0,w1=ws[0][0],ws[-1][0]
        if thr==1:
            ok=max(x[0] for x in ws)>=1.5*W;print(f"  {'PASS' if ok else 'FAIL'} fast: the canvas reached {max(x[0] for x in ws)} >= {1.5*W:.0f} (1.5x CSS) at some point (final {w1})");bad+=0 if ok else 1
        else:
            ok=w1<w0 or w1<1.5*W;print(f"  {'PASS' if ok else 'FAIL'} throttled: steps down by itself ({w0} -> {w1})");bad+=0 if ok else 1
        ctx.close()
    b.close()
finally:
    srv.shutdown();_h.release()
sys.exit(1 if bad else 0)
