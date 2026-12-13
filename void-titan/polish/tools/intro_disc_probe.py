"""Does the intro's projector disc keep clear of the boss bar, the coin pill, the name card and the heroes? (intro-disc-vs-hud, intro-disc-hides-hero)
And, from the moment it leaves to the moment it is gone, of the platforms too? (intro-disc-low)

    py void-titan/polish/tools/intro_disc_probe.py OUT

A real boss intro is played (nothing posed). Every ~100 ms of it the disc's rim is projected to the screen and boxed, and compared with
the boxes of the boss bar, the coin pill and the name card's two text lines while they show. Three screens x four bosses. A frame is
saved at about 2.2, 3.7, 4.0 and 4.4 s. Exit 1 on any overlap, or if the disc or the card was never seen (a probe that sees
nothing checks nothing), 3 on a page error. One headless browser.
"""
import sys, io
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import training_probe as T
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw

SIZES = [(1280, 640, False), (920, 1000, False), (800, 400, True)]
BOSSES = ["champion", "vharaxis", "sovereign", "knight"]
SHOTS = [2.2, 3.7, 4.0, 4.4]

START = """async([boss,hero])=>{const m=await import('./sim.js');const A=__sbf.app;
 const ch=m.ROSTER.findIndex(r=>r.n===hero);await __sbf.view.loadHero(ch);await __sbf.view.loadBoss(boss);
 __sbfProjector.rig.traverse(o=>{if(o.isMesh)o.onBeforeRender=(r,s,cam)=>{if(cam.isPerspectiveCamera)window.__cam=cam}});
 window.__boss=boss;A.role='local';A.mode='solo';__sbf.startLocal([ch],3,boss);return 'ok'}"""

SAMPLE = """async()=>{const m=await import('./sim.js');const p=__sbfProjector,S=__sbf.app.S,cam=window.__cam;const out={st:S&&S.b&&S.b.state==='intro'?S.b.st:null,t:p.t,disc:null,over:[],card:false};
 const box=e=>{if(!e)return null;const s=getComputedStyle(e);if(s.display==='none'||s.visibility==='hidden')return null;const r=e.getBoundingClientRect();return r.width&&r.height?[r.left,r.top,r.right,r.bottom]:null};
 const text=e=>{if(!e||!e.textContent)return null;const g=document.createRange();g.selectNodeContents(e);const r=g.getBoundingClientRect();return r.width?[r.left,r.top,r.right,r.bottom]:null};
 if(cam&&p.running&&p.rig.visible){const disc=p.rig.children[0].children[0],v=p.rig.position.clone(),pts=[];
  for(let i=0;i<48;i++)for(const y of [-.3,.3]){const a=i/48*Math.PI*2;v.set(Math.cos(a)*2.66,y,Math.sin(a)*2.66);disc.localToWorld(v);v.project(cam);pts.push([(v.x+1)/2*innerWidth,(1-v.y)/2*innerHeight])}
  const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),d=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
  if(d[3]>0&&d[1]<innerHeight)out.disc=d.map(Math.round)}
 const c=document.getElementById('cinema');out.card=!!c&&c.classList.contains('showName')&&+getComputedStyle(c.querySelector('.cinCard')).opacity>.15;
 const things={bossbar:box(document.getElementById('bossbar')),coins:box(document.getElementById('coinhud'))};
 // intro-disc-hides-hero: every hero from the feet to just over the head (the tag), as a screen box
 if(S)Object.values(S.heroes||{}).forEach((h,i)=>{const f=__sbf.view.mobScreen(h.x,h.y),u=__sbf.view.mobScreen(h.x,h.y+2.6),hw=(f[1]-u[1])*.22;if(hw>0)things['hero'+i]=[f[0]-hw,u[1],f[0]+hw,f[1]]});
 // intro-disc-low: from the moment it leaves (3.3 s) the disc covers no platform either (the slab's face, from its top down 0.5)
 if(S&&p.t>=3.3)(m.PLATS[window.__boss]||[]).forEach((q,i)=>{const a=__sbf.view.mobScreen(q[0],q[2]),b=__sbf.view.mobScreen(q[1],q[2]-.5);things['plat'+i]=[a[0],a[1],b[0],b[1]]});
 if(out.card){things.kick=text(c.querySelector('.cinKick'));things.name=text(c.querySelector('.cinName'))}
 if(out.disc){const d=out.disc;for(const [k,r] of Object.entries(things)){if(!r)continue;const w=Math.min(d[2],r[2])-Math.max(d[0],r[0]),h=Math.min(d[3],r[3])-Math.max(d[1],r[1]);if(w>2&&h>2)out.over.push([k,Math.round(w),Math.round(h)])}}
 out.heroes=Object.keys(things).filter(k=>k.startsWith('hero')).length;
 return out}"""


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    srv, url = T.serve(); errors = []; bad = 0; shots = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                for boss in BOSSES:
                    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch); pg = ctx.new_page()
                    pg.on("pageerror", lambda e: errors.append(str(e)))
                    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema&&window.__sbfProjector", timeout=60000)
                    pg.wait_for_timeout(1500)
                    pg.evaluate(START, [boss, "Storm"])
                    seen = cards = heroes = 0; hits = {}; todo = list(SHOTS)
                    for _ in range(90):
                        r = pg.evaluate(SAMPLE); heroes = max(heroes, r["heroes"])
                        seen += 1 if r["disc"] else 0; cards += 1 if r["card"] else 0
                        for k, ow, oh in r["over"]:
                            n, mw, mh = hits.get(k, (0, 0, 0)); hits[k] = (n + 1, max(mw, ow), max(mh, oh))
                        if todo and r["t"] >= todo[0]:
                            f = out / f"{boss}_{w}x{h}_{todo.pop(0)}.png"; f.write_bytes(pg.screenshot()); shots.append(f)
                        if r["t"] > 5: break
                        pg.wait_for_timeout(100)
                    ok = not hits and seen > 3 and cards > 3 and heroes > 0
                    bad += 0 if ok else 1
                    print(f"{boss} {w}x{h}: disc seen {seen}, card seen {cards}, heroes {heroes}, overlaps {hits or 0}  {'PASS' if ok else 'FAIL'}")
                    ctx.close()
        finally:
            br.close(); srv.shutdown()
    cols = len(SHOTS)
    rows = (len(shots) + cols - 1) // cols
    if rows:
        sheet = Image.new("RGB", (480 * cols, 320 * rows))
        for i, f in enumerate(shots):
            im = Image.open(f).convert("RGB"); im.thumbnail((480, 320)); sheet.paste(im, ((i % cols) * 480, (i // cols) * 320))
            ImageDraw.Draw(sheet).text(((i % cols) * 480 + 4, (i // cols) * 320 + 4), f.stem, fill=(255, 255, 0))
        sheet.save(out / "sheet.png")
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
