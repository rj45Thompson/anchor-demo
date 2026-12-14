# aaa-profile-grid: the PROFILE panel, measured. py profile_probe.py [--frames DIR]
# 1 the panel is on the screen; 2 every row of stat tiles holds the same count; 3 BACK UP / RESTORE / BACK are on screen, cover no
# stat and need no scroll; 3a after BACK UP the code box and COPY are on screen and not under the buttons. Exit 1 on any finding.
import sys
from pathlib import Path
import align_sweep as A
from playwright.sync_api import sync_playwright

FRAMES = Path(sys.argv[sys.argv.index("--frames") + 1]) if "--frames" in sys.argv else A.GAME / "polish" / "out" / "profile_probe"
SIZES = [(1280, 640, False), (920, 1000, False), (800, 400, True)]
# every number a player can have, long ones: a new save shows zeros, which hide a label or value that no longer fits its tile
FACTS = """()=>{const W=innerWidth,H=innerHeight,P=document.querySelector('#profile .mpanel'),p=P.getBoundingClientRect(),
 box=e=>e.getBoundingClientRect(),over=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1,
 tiles=[...document.querySelectorAll('#prBody .grid div')],btns=['bPrBackup','bPrRestore','bPrBack'].map(i=>document.getElementById(i)),out=[];
 if(p.top<-1||p.bottom>H+1||p.left<-1||p.right>W+1)out.push('panel off screen: '+[p.top|0,p.bottom|0]+' in '+H);
 const rows={};for(const t of tiles){const y=Math.round(box(t).top);rows[y]=(rows[y]||0)+1}
 if(new Set(Object.values(rows)).size>1)out.push('uneven tile rows: '+Object.values(rows).join('/'));
 for(const t of tiles)for(const c of t.children)if(c.scrollWidth>t.clientWidth+1)out.push('text wider than its tile: '+t.textContent);
 for(const b of btns){const r=box(b);if(r.top<-1||r.bottom>H+1||r.bottom>p.bottom+1)out.push(b.id+' outside the panel or screen');
  for(const t of tiles)if(over(r,box(t))){out.push(b.id+' covers a stat tile');break}
  const g=document.createRange();g.selectNodeContents(b);if(new Set([...g.getClientRects()].map(q=>Math.round(q.top))).size>1||b.scrollWidth>b.clientWidth+1)out.push(b.id+' label wraps or is cut')}
 if(new Set(btns.map(b=>Math.round(box(b).top))).size>1)out.push('the three buttons are not on one row');
 if(P.scrollHeight>P.clientHeight+1)out.push('panel scrolls by '+(P.scrollHeight-P.clientHeight)+' px before BACK UP');
 return out}"""
CODE = """()=>{const out=[],H=innerHeight,i=document.getElementById('prCode').getBoundingClientRect(),c=document.getElementById('bPrCopy').getBoundingClientRect(),
 f=document.getElementById('bPrBack').getBoundingClientRect();
 for(const [n,r] of [['code box',i],['COPY',c]]){if(r.top<0||r.bottom>H)out.push(n+' off screen after BACK UP');
  if(Math.min(r.bottom,f.bottom)-Math.max(r.top,f.top)>1)out.push(n+' under the button row after BACK UP')}
 return out}"""


def main():
    FRAMES.mkdir(parents=True, exist_ok=True)
    srv = A.serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    bad = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                pg = ctx.new_page(); pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.on("pageerror", lambda e: bad.append(f"pageerror {str(e)[:200]}"))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000); pg.wait_for_timeout(900)
                A.click(pg, "bEnter"); A.wait_card(pg, "lobby", "the hub"); pg.wait_for_timeout(600)
                pg.evaluate("__sbfHub.open('notice')"); A.wait_card(pg, "profile", "profile"); pg.wait_for_timeout(1400)
                pg.screenshot(path=str(FRAMES / f"profile_{w}x{h}.png"))
                found = pg.evaluate(FACTS)
                A.click(pg, "bPrBackup"); pg.wait_for_timeout(700)
                pg.screenshot(path=str(FRAMES / f"code_{w}x{h}.png"))
                found += pg.evaluate(CODE)
                for f in found: bad.append(f"{w}x{h} {f}")
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for b in bad: print("  " + b)
    print(f"profile_probe: {len(bad)} findings, frames in {FRAMES}")
    print("PASS" if not bad else "FAIL")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
