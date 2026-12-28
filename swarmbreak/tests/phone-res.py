"""
Phone picture size (touch, 844x390 CSS, DPR 2, ?test=1&lod=lo): RUNS fresh matches of 60 s with fights (waves running, foes on screen, calm gaps between waves). For each: canvas width every 3 s, the fps over the LAST 20 s (must be >= 57, or the match settled at the lowest size and says what fps that gives), the size changes (from, to, foes on screen, paused, longest frame in the next 1.5 s), the number of changes (<= 4), the localStorage value, and a second page load that must start at the remembered size. Also: no change while foes are on screen; no step UP after a step down in a match.
HITCH LIMIT 70 ms for ONE size change (decided by the producer 2026-12-28; it was 50): a resize of the multisampled targets takes 3-4 frames at 60 Hz, and it happens only with no foe on screen. With a CPU throttle of N the limit is 35 ms x N.
env RUNS (default 3), THROTTLE (default 1), SECS (default 60). Exit 1 on FAIL.
"""
import sys,os,threading,functools,io,time,json
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import _h
from _h import *
_h.acquire('swarmbreak phone-res.py',9)
srv=S(('127.0.0.1',0),functools.partial(H,directory=_h.ROOT));threading.Thread(target=srv.serve_forever,daemon=True).start()
URL=f"http://127.0.0.1:{srv.server_address[1]}/swarmbreak/?test=1&lod=lo"
THR=float(os.environ.get('THROTTLE','1'));SECS=int(os.environ.get('SECS','60'));RUNS=int(os.environ.get('RUNS','3'));W,Hh=844,390
FPS20="""()=>{window.__fpsP=new Promise(r=>{let n=0,t0=performance.now();const f=()=>{n++;if(performance.now()-t0>=20000)r(n/((performance.now()-t0)/1000));else requestAnimationFrame(f)};requestAnimationFrame(f)});return 1}"""
bad=0
def enter(b,dpr,ctx=None):
    ctx=ctx or b.new_context(viewport={'width':W,'height':Hh},is_mobile=True,has_touch=True,device_scale_factor=dpr)
    pg=ctx.new_page();pg.set_default_navigation_timeout(120000)
    pg.goto(URL);pg.wait_for_function('window.__swarm&&window.__smashed',timeout=90000);pg.wait_for_timeout(1500)
    pg.click('#go');pg.wait_for_function("__swarm.state==='play'",timeout=60000)
    return ctx,pg
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path="C:/Program Files/Google/Chrome/Application/chrome.exe",args=["--use-angle=d3d11","--ignore-gpu-blocklist"])
    for run in range(RUNS):
        ctx,pg=enter(b,2);pg.wait_for_timeout(3000)
        cdp=ctx.new_cdp_session(pg);cdp.send('Emulation.setCPUThrottlingRate',{'rate':THR})
        pg.evaluate("__swarm.players.forEach(p=>{p.inv=1e9;p.lives=9})")
        ws=[];armed=False;fps=None
        for k in range(SECS//3):
            if k==(SECS-20)//3 and not armed: pg.evaluate(FPS20);armed=True
            if k%4==3: pg.evaluate("(()=>{const s=__swarm;s.clearField();s.queue.length=0})()")   # a calm moment between waves
            if k%4==0: pg.evaluate("(()=>{const s=__swarm;s.room=0;s.startRoom();s.players.forEach(p=>{p.inv=1e9;p.lives=9})})()")   # the next wave
            pg.wait_for_timeout(3000);ws.append(pg.evaluate("document.querySelector('canvas').width"))
        fps=pg.evaluate("window.__fpsP")
        lg=pg.evaluate("__phonePR.log");ch=pg.evaluate("__phonePR.changes");mem=pg.evaluate("localStorage.getItem('swarmbreak-pr')")
        lowest=ws[-1]<=W*.75+1
        ok=fps>=57 or lowest
        print(f"run {run+1} CPU x{THR:g}: canvas width every 3 s {ws}\n  fps over the last 20 s: {fps:.1f}  {'PASS' if fps>=57 else ('PASS (settled at the lowest size, fps given)' if lowest else 'FAIL')}",flush=True)
        if not ok: bad+=1
        print(f"  size changes (from, to, foes, paused, longest frame ms): {[(c['from'],c['to'],c['foes'],c['paused'],c['maxMs']) for c in lg]}  count {ch}",flush=True)
        ok=ch<=4;print(f"  {'PASS' if ok else 'FAIL'} at most 4 changes in the match ({ch})");bad+=0 if ok else 1
        badc=[c for c in lg if c['foes']>0 and not c['paused'] and c['state']=='play'];ok=not badc;print(f"  {'PASS' if ok else 'FAIL'} no size change while foes are on screen");bad+=0 if ok else 1
        up=any(lg[i]['to']>lg[j]['to'] for j in range(len(lg)) for i in range(j+1,len(lg)) if lg[j]['to']<lg[j]['from']);ok=not up;print(f"  {'PASS' if ok else 'FAIL'} no step up after a step down");bad+=0 if ok else 1
        if lg:
            mx=max(c['maxMs'] for c in lg);lim=70 if THR==1 else 35*THR;ok=mx<=lim;print(f"  {'PASS' if ok else 'FAIL'} longest frame at a change {mx} ms <= {lim:g} (hitch limit 70 ms: decided by the producer 2026-12-28; was 50)");bad+=0 if ok else 1
        print(f"  localStorage swarmbreak-pr = {mem}",flush=True)
        if run==0:
            pg.close();ctx2,pg2=enter(b,2,ctx);w0=pg2.evaluate("document.querySelector('canvas').width");rem=pg2.evaluate("__phonePR.remembered")
            m=json.loads(mem) if mem else None;exp=round(W*m['r']) if m else None
            ok=bool(rem) and exp is not None and abs(w0-exp)<=2;print(f"  second page load starts at width {w0} (remembered {m and m['r']} -> expect {exp}), remembered flag {rem}: {'PASS' if ok else 'FAIL'}",flush=True);bad+=0 if ok else 1
        ctx.close()
    b.close()
finally:
    srv.shutdown();_h.release()
sys.exit(1 if bad else 0)
