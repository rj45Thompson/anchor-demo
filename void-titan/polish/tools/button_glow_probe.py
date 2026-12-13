"""go-button-glow: no menu button spills light past its box, at rest, on hover, focused or pressed.

    py void-titan/polish/tools/button_glow_probe.py [outdir]

Reads every loaded style rule that styles a menu button and fails on an outer box-shadow with a blur or a spread and a light colour
(an inset rim and a dark drop shadow are not glow). Then, at 1280x640 and 800x400, reads the computed shadow of the main button on
the title, the Boss Gate sheet and the pause menu, idle and hovered, and saves a frame of each when an outdir is given.
Exits 1 on any failed row. One headless browser.
"""
import sys, threading, functools, http.server, socketserver
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[3]

HALO = r"""
const halo = v => !!v && v!=='none' && v.split(/,(?![^(]*\))/).some(s=>{
  if(/\binset\b/.test(s)) return false;
  const col = (s.match(/#[0-9a-f]{3,8}\b|rgba?\([^)]*\)|var\([^)]*\)/i)||[''])[0];
  const n = s.replace(col,'').match(/-?[\d.]+/g)||[];
  if(!(+n[2]>0) && !(+n[3]>0)) return false;
  let h = col.replace('#',''); let rgb;
  if(col.startsWith('rgb')) rgb = col.match(/[\d.]+/g).slice(0,3).map(Number);
  else if(col.startsWith('var')||!col) return true;
  else { if(h.length<6) h=[...h].map(c=>c+c).join(''); rgb=[0,2,4].map(i=>parseInt(h.slice(i,i+2),16)); }
  return Math.max(...rgb) > 40;
});
"""
RULES = "()=>{" + HALO + r"""
  const out=[];
  const walk = list => { for(const r of list){
    if(r.cssRules && !r.selectorText){ walk(r.cssRules); continue; }
    const sel=r.selectorText; if(!sel||!r.style) continue;
    if(!/(button|#pause\b|\.tgo\b)/.test(sel)) continue;
    if(halo(r.style.boxShadow)) out.push(sel+' -> '+r.style.boxShadow);
  }};
  for(const s of document.styleSheets){ let l; try{ l=s.cssRules }catch(e){ continue } walk(l); }
  return out;
}"""
ONE = "sel=>{" + HALO + r"""
  const b=document.querySelector(sel); if(!b||!b.getClientRects().length) return null;
  const v=getComputedStyle(b).boxShadow; return {shadow:v, halo:halo(v)};
}"""


def main():
    out = Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else None
    if out: out.mkdir(parents=True, exist_ok=True)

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
            for w, h in ((1280, 640), (800, 400)):
                pg = br.new_page(viewport={"width": w, "height": h})
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=90000); pg.wait_for_timeout(2500)

                def row(name, sel, shot):
                    pg.mouse.move(2, h - 2); pg.wait_for_timeout(400)
                    for state in ("idle", "hover"):
                        if state == "hover": pg.hover(sel); pg.wait_for_timeout(400)
                        r = pg.evaluate(ONE, sel)
                        ok = bool(r) and not r["halo"]
                        print(f"{w}x{h} {'ok  ' if ok else 'FAIL'} {name} {state}: {r['shadow'] if r else 'button not on screen'}")
                        if not ok: bad.append(f"{w}x{h} {name} {state}")
                        if out: pg.screenshot(path=str(out / f"{shot}_{state}_{w}x{h}.png"))

                if w == 1280:
                    rules = pg.evaluate(RULES)
                    print(f"style rules with a halo on a menu button: {len(rules)}")
                    for x in rules: print("   ", x)
                    if rules: bad.append("style rules")
                row("title", "#bEnter", "title")
                pg.mouse.move(2, h - 2); pg.keyboard.press("KeyE")
                pg.wait_for_function("window.__sbfHub&&!__sbfHub.anim&&__sbf.lobby.me&&!document.querySelector('#lobby').hidden", timeout=30000)
                pg.evaluate("(async()=>{const m=await import('./hubstations.js');const s=m.byId['gate'];__sbf.lobby.place(s.door.x*.9,s.door.z*.9,s.yaw+Math.PI)})()")
                pg.wait_for_function("__sbfHub.near==='gate'", timeout=8000); pg.keyboard.press("KeyE")
                pg.wait_for_selector("#bSolo", state="visible", timeout=8000)
                row("boss gate", "#bSolo", "gate")
                pg.evaluate("()=>{const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],0,'champion')}")
                pg.evaluate("document.querySelectorAll('.card:not(#rot)').forEach(c=>c.hidden=true)")
                pg.wait_for_selector("#pause", state="visible", timeout=30000)
                pg.wait_for_timeout(1500); pg.click("#pause"); pg.wait_for_selector("#pmResume", state="visible", timeout=8000)
                row("pause", "#pmResume", "pause")
                pg.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS:", errors[:5]); bad.append("page errors")
    print("FAIL: " + ", ".join(bad) if bad else "PASS")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
