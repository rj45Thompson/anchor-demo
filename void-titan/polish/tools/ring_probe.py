"""ring-under-feet: how far each hero's drawn feet and hips sit from the spot its floor ring is drawn on.

    py void-titan/polish/tools/ring_probe.py [hero_index ...]      (default: all heroes in ROSTER)

For every hero with a model, every clip is posed at five moments and the horizontal distance (metres) from the hero's origin
(where view.js puts the ring) to the middle of its two feet and to its hips is measured. Prints the worst per hero and clip,
and exits 1 when an idle pose has the feet more than LIMIT from the ring, or any clip has the hips more than LIMIT / 2 from it
(a stride legitimately puts the feet off centre, the hips never). One headless browser.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]
LIMIT = 0.3

JS = """async(i)=>{const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([i],0,'champion');const id=A.local[0].heroId;
 const R=__sbf.ROSTER[i],name=String(R.name||R.n||R.id||i);let o;for(let n=0;n<300;n++){await new Promise(r=>setTimeout(r,100));o=__sbfHeroes.get(id);if(o&&o.ch===i&&(o.ready))break}
 if(!o||!o.ready)return{name,err:'never ready: '+(o?'ch '+o.ch+' stick '+!!o.stick:'not drawn, screen heroes '+__sbfHeroes.size)};if(o.stick)return{name,stick:true};
 if(!o.bones.Hips)return{name,err:'no hips'};const V=o.g.position.constructor,v=()=>new V(),out={name,clips:{},feet:!!(o.bones['Foot.L']&&o.bones['Foot.R'])};
 const measure=()=>{o.g.updateMatrixWorld(true);const g=o.g.getWorldPosition(v()),h=o.bones.Hips.getWorldPosition(v());
  const d=p=>Math.hypot(p.x-g.x,p.z-g.z);let f=null;if(out.feet){const a=o.bones['Foot.L'].getWorldPosition(v()),b=o.bones['Foot.R'].getWorldPosition(v());f=a.add(b).multiplyScalar(.5)}
  return{hips:d(h),feet:f?d(f):null}};
 for(const [clip,act] of Object.entries(o.acts)){o.mixer.stopAllAction();act.reset();act.enabled=true;act.setEffectiveWeight(1);act.play();const dur=act.getClip().duration;
  let hips=0,feet=0;for(const q of [0,.25,.5,.75,.98]){act.time=dur*q;o.mixer.update(0);const m=measure();hips=Math.max(hips,m.hips);feet=Math.max(feet,m.feet??0)}
  out.clips[clip]={hips:+hips.toFixed(2),feet:+feet.toFixed(2)}}
 o.mixer.stopAllAction();o.cur=null;o.key=null;return out}"""


def main():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=str(ROOT)))
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    errors, bad = [], []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = br.new_page(viewport={"width": 1280, "height": 640})
            pg.on("pageerror", lambda e: errors.append(str(e)))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
            n = pg.evaluate("__sbf.ROSTER.length")
            for i in [int(x) for x in sys.argv[1:]] or range(n):
                r = pg.evaluate(JS, i)
                if r.get("stick"):
                    print(f"{i:2} {r['name']:10} stick figure (drawn from points, not measured)"); continue
                if r.get("err"):
                    print(f"{i:2} {r['name']:10} {r['err']}"); bad.append(r['name']); continue
                print(f"{i:2} {r['name']:10} " + "  ".join(f"{c} feet {m['feet']} hips {m['hips']}" for c, m in r["clips"].items()))
                idle = [m for c, m in r["clips"].items() if c == "Combat_Stance" or "idle" in c.lower()]
                if any(m["feet"] > LIMIT for m in idle) or any(m["hips"] > LIMIT / 2 for m in r["clips"].values()): bad.append(r['name'])
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS:", errors[:5])
    print("FAIL: hero drawn off its ring: " + ", ".join(bad) if bad else "PASS")
    sys.exit(1 if bad or errors else 0)


if __name__ == "__main__":
    main()
