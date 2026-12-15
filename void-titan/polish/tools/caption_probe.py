"""Does the boss intro's bottom caption keep clear of the controls drawn over it? (caption-bar-covers-boss-feet: the boss itself stands behind the stage, z -22,
so the caption is never on its feet; what can cover words is a touch button)

    py void-titan/polish/tools/caption_probe.py OUT

A real boss intro is played at 800x400 touch, 1280x640 and 920x1000. Every 100 ms while a caption shows, its plate (the .cinCap box)
is read and compared with every visible button. Saves one frame per size. Prints each line's plate and the buttons over it; exit 1 if\nbuttons cover more than a rim of it or the plate was never seen
(a probe that sees nothing checks nothing), 3 on a page error. One headless browser.
"""
import sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import training_probe as T
from playwright.sync_api import sync_playwright

SIZES = [(1280, 640, False), (920, 1000, False), (800, 400, True)]
START = """async([boss,hero])=>{const m=await import('./sim.js');const A=__sbf.app;
 const ch=m.ROSTER.findIndex(r=>r.n===hero);await __sbf.view.loadHero(ch);await __sbf.view.loadBoss(boss);
 A.role='local';A.mode='solo';__sbf.startLocal([ch],3,boss);return 'ok'}"""
SAMPLE = """()=>{const S=__sbf.app.S,c=document.getElementById('cinema');const cap=c&&c.querySelector('.cinCap');
 const B=S&&S.boss,out={t:B?B.st:null,plate:null,boss:null,text:cap?cap.textContent:''};
 if(cap&&c.classList.contains('showCap')&&+getComputedStyle(cap).opacity>.5){const r=cap.getBoundingClientRect();out.plate=[r.left,r.top,r.right,r.bottom].map(Math.round)}
 if(out.plate){const P=out.plate,tr=document.createRange();tr.selectNodeContents(cap);const T=tr.getBoundingClientRect(),seen={};   // the words' own box, not the faded plate around them
  for(let x=T.left;x<=T.right;x+=4)for(let y=T.top;y<=T.bottom;y+=4)for(const e of document.elementsFromPoint(x,y)){if(c.contains(e)||e===document.body||e===document.documentElement||e.tagName==='CANVAS')break;const k=(e.id||e.className||e.tagName).toString().slice(0,24);seen[k]=(seen[k]||0)+16;break}   // the first thing above the words
  out.hits=Object.entries(seen).map(([k,v])=>[k,v,1]);out.words=[T.left,T.top,T.right,T.bottom].map(Math.round)} return out}"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = T.serve(); errors = []; seen_any = False; covered = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch); pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append(str(e)))
                pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=60000)
                pg.wait_for_timeout(1500); pg.evaluate(START, ["champion", "Storm"])
                lines = {}   # caption text -> the sample with the most button overlap (or the first)
                for _ in range(80):
                    r = pg.evaluate(SAMPLE)
                    if r["plate"]:
                        area = sum(x[1] * x[2] for x in r["hits"])
                        if r["text"] not in lines or area > lines[r["text"]][0]:
                            lines[r["text"]] = (area, r, pg.screenshot())
                    pg.wait_for_timeout(100)
                if not lines:
                    print(f"{w}x{h}: caption never seen"); ctx.close(); continue
                seen_any = True
                for text, (area, r, png) in lines.items():
                    (out / f"cap_{w}x{h}.png").write_bytes(png)
                    print(f"{w}x{h}: {text!r} words {r['words']}, over the words: {r['hits'] or 'nothing'}")
                    if area > 160: covered.append((w, h, text, r["hits"]))   # more than a rim: some of the words sit under a control
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    if covered: print("CAPTION UNDER A CONTROL", covered); sys.exit(1)
    sys.exit(0 if seen_any else 1)


main()
