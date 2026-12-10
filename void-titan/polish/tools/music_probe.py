"""Prove the music in a real fight: start a solo fight, read the audio graph, the music state, then take the boss to its last phase and mute.

    py void-titan/polish/tools/music_probe.py [boss]

Prints the audio graph (the music node), the music's stage and intensity per boss phase, what the class meters read, and whether mute silences it.
One headless browser; exits 1 on any page error or failed expectation. Nobody has listened: this proves the wiring and the levels, not the sound.
"""
import functools, http.server, socketserver, sys, threading, json
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
BOSS = sys.argv[1] if len(sys.argv) > 1 else "champion"

JS = r"""async([boss])=>{
 const m=await import('./sim.js'),A=__sbf.app,V=__sbf.view,sfx=(await import('./sfx.js')).sfx,wait=t=>new Promise(r=>setTimeout(r,t));
 A.role='local';A.mode='solo';__sbf.startLocal([0],2);await wait(300);await V.loadBoss(boss);
 if(m.pickBoss(A.S,boss)!==true&&!A.S.b)return {error:'pick failed'};
 sfx.unlock();await wait(1500);
 const out={},snap=()=>({stage:V.music.stage,active:V.music.active,intensity:+V.music.intensity.toFixed(2),graph:V.music.graph(),sfx:sfx.graph()});
 for(let i=0;i<60&&A.S.boss.state==='intro';i++)await wait(500);   // the boss rises first; the bed stays quiet until it has
 out.introEnded=A.S.boss.state!=='intro';out.fightPh=A.S.phase;out.boss=A.S.bossId;out.phase1=snap();
 // phase 2 and 3 are set the way the sim does (b.phase), then a frame later the view has followed
 for(const ph of [2,3]){A.S.boss.phase=ph;await wait(1200);out['phase'+ph]=snap()}
 out.ctxState=sfx.ctx().state;
 const peak=async()=>{let mx=-200;for(let i=0;i<20;i++){await wait(50);const L=sfx.levels();if(L.music&&L.music.rms>mx)mx=L.music.rms}return +mx.toFixed(1)};
 out.musicRms=await peak();
 V.audio.muted=true;await wait(500);out.mutedRms=await peak();V.audio.muted=false;
 return out}"""


def main():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errs = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--autoplay-policy=no-user-gesture-required", "--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 960, "height": 480})
            pg.on("pageerror", lambda e: errs.append(str(e)))
            pg.on("console", lambda m: m.type == "error" and errs.append(m.text))
            pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
            pg.mouse.click(400, 300)
            r = pg.evaluate(JS, [BOSS])
        finally:
            br.close(); srv.shutdown()
    print(json.dumps(r, indent=1))
    bad = list(errs)
    if "error" not in r:
        if not r["phase1"]["active"] or r["phase1"]["stage"] != BOSS: bad.append("music not playing the boss's stage in phase 1")
        if not (r["phase1"]["intensity"] < r["phase2"]["intensity"] < r["phase3"]["intensity"] == 1): bad.append("intensity does not rise to 1 by the last phase")
        if not r["phase1"]["sfx"]["music"]: bad.append("no music node in the audio graph")
        if r["musicRms"] < -70: bad.append("music bus is silent")
        if r["mutedRms"] > -70: bad.append("mute does not silence the music")
    else:
        bad.append(r["error"])
    print("FAIL: " + "; ".join(bad) if bad else "PASS")
    sys.exit(1 if bad else 0)


main()
