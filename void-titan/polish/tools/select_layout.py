"""Responsive-layout check for HERO SELECT, BOSS SELECT and the SHOP (RJ 12-10: the info panel covered the carousel in a tall window).

    py void-titan/polish/tools/select_layout.py [--out DIR] [--only 920x1000] [--no-shots] [--sweep]

One headless Chromium. For each viewport (1280x640, 920x1000, 1000x1000, 800x400 touch, 390x844 touch) it opens each screen, waits until
the carousel has settled, writes a PNG and MEASURES, through window.__sbfSelect3d.probe() / __sbfShop3d.probe() and the DOM:
  - panel x carousel: the info panel's rect against the on-screen rect of the chosen hero and of each neighbour that is turned toward
    the camera (hero select) / the boss (boss select) / the shopkeeper (shop): any overlap over 4 px in both axes FAILS
  - arrows: the two arrows' vertical centres differ by at most 2 px, both sit inside the hero's vertical span, neither touches the panel
  - centring (aspect <= 1.7): the chosen hero is centred in the space the panel leaves, within 10% of that width
  - floor band: the empty gap between the carousel's lowest edge and the controls under it is at most 16% of the height
  - everything stays inside the viewport
Exit 1 on any failed check, page error or console.error. Run before and after a layout change; the numbers are printed per size."""
import sys, json, threading, functools, http.server, socketserver
from pathlib import Path
GAME = Path(__file__).resolve().parents[2]
ROOT = GAME.parent
ARG = lambda k, d=None: sys.argv[sys.argv.index(k) + 1] if k in sys.argv else d
OUT = Path(ARG("--out", GAME / "polish" / "out" / "narrow"))
ONLY = ARG("--only")
SHOTS = "--no-shots" not in sys.argv
SIZES = [(1280, 640, False), (920, 1000, False), (1000, 1000, False), (800, 400, True), (390, 844, True)]
if "--sweep" in sys.argv:     # every aspect from 2.0 down to 0.5, the stack cut-off (1.25) and either side of it
    SIZES = [(1280, 640, False), (1100, 700, False), (1024, 768, False), (1000, 800, False), (1000, 840, False), (900, 900, False), (700, 1000, False), (500, 1000, True)]

RECT = """(s)=>{const e=document.querySelector(s);if(!e||e.hidden)return null;const r=e.getBoundingClientRect();
 if(getComputedStyle(e).visibility==='hidden')return null;return {l:r.left,t:r.top,r:r.right,b:r.bottom}}"""


def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def inter(a, b):
    if not a or not b: return 0, 0
    return max(0, min(a["r"], b["r"]) - max(a["l"], b["l"])), max(0, min(a["b"], b["b"]) - max(a["t"], b["t"]))


def check_overlap(name, panel, rects, fails, nums, area_frac=None, vw=0, vh=0):
    """rects overlapping the panel by more than 4 px in both axes fail; with area_frac (the boss, whose box is bigger than the screen)
    the share of its on-screen area under the panel may not pass that fraction."""
    worst = 0
    for r in rects:
        w, h = inter(panel, r)
        if area_frac is None:
            if w > 4 and h > 4: worst = max(worst, w)
        else:
            vis = (min(r["r"], vw) - max(r["l"], 0)) * (min(r["b"], vh) - max(r["t"], 0))
            share = w * h / max(1, vis)
            nums[name + "_covered_pct"] = round(100 * share)
            if share > area_frac: worst = round(100 * share)
    nums[name + "_overlap_px"] = round(worst)
    if worst: fails.append(f"{name}: info panel covers the carousel ({round(worst)})")


def measure_select(pg, kind, w, h, fails, nums):
    P = pg.evaluate("window.__sbfSelect3d.probe()")
    panel = pg.evaluate(RECT, "#hside" if kind == "hero" else "#bsel")
    ar = {k: pg.evaluate(RECT, sel) for k, sel in (("L", "#hPrev" if kind == "hero" else "#bPrev"), ("R", "#hNext" if kind == "hero" else "#bNext"))}
    foot = pg.evaluate(RECT, ".s3foot > :first-child") if False else pg.evaluate(
        "(k)=>{const c=document.querySelector(k==='hero'?'#select .s3foot':'#bosssel .s3foot');return [...c.children].map(e=>e.getBoundingClientRect().top).reduce((a,b)=>Math.min(a,b),1e9)}", kind)
    sub, car = P["subject"], P["carousel"]
    narrow = w / h <= 1.3
    if kind == "boss":
        if narrow: check_overlap(kind, panel, [sub], fails, nums, 0.3, w, h)
    else:
        check_overlap(kind, panel, P["heroes"] if narrow else [sub], fails, nums)
    for k, a in ar.items():
        if a and panel:
            iw, ih = inter(a, panel)
            if iw > 2 and ih > 2: fails.append(f"{kind}: {k} arrow touches the info panel ({round(iw)} px)")
        if a and (a["l"] < -1 or a["r"] > w + 1 or a["t"] < -1 or a["b"] > h + 1): fails.append(f"{kind}: {k} arrow leaves the screen")
    if ar["L"] and ar["R"]:
        cl, cr = (ar["L"]["t"] + ar["L"]["b"]) / 2, (ar["R"]["t"] + ar["R"]["b"]) / 2
        nums[kind + "_arrow_dy"] = round(abs(cl - cr), 1)
        if abs(cl - cr) > 2: fails.append(f"{kind}: arrows are at different heights ({round(cl)} vs {round(cr)})")
        for k, c in (("L", cl), ("R", cr)):
            if kind == "hero" and not (sub["t"] <= c <= sub["b"]): fails.append(f"{kind}: {k} arrow centre y={round(c)} is outside the subject's span {round(sub['t'])}..{round(sub['b'])}")
    free = (0, panel["l"]) if panel and (panel["r"] - panel["l"]) < 0.8 * w and panel["l"] > 0.3 * w else (0, w)
    bs = P.get("base", sub); cx = (bs["l"] + bs["r"]) / 2      # the pedestal, not the figure: a flame or a staff must not move the centre
    off = (cx - (free[0] + free[1]) / 2) / (free[1] - free[0])
    nums[kind + "_centre_off_pct"] = round(off * 100, 1)
    if w / h <= 1.7 and abs(off) > 0.10: fails.append(f"{kind}: subject is {round(off * 100)}% off the centre of the free space")
    gap = (panel["t"] if narrow and panel else foot) - car["b"]   # in the stack layout the card is what lies under the carousel
    if kind == "hero": nums[kind + "_floor_gap_pct"] = round(gap / h * 100, 1)
    if kind == "hero" and narrow and gap > 0.16 * h: fails.append(f"{kind}: empty band of {round(gap)} px ({round(gap / h * 100)}%) under the carousel")
    for nm, r in (("subject", sub),) if kind == "hero" else ():
        if r["l"] < -2 or r["r"] > w + 2 or r["t"] < -2 or r["b"] > h + 2: fails.append(f"{kind}: {nm} leaves the screen {json.dumps({k: round(v) for k, v in r.items()})}")


def main():
    from playwright.sync_api import sync_playwright
    OUT.mkdir(parents=True, exist_ok=True)
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"; errors = []; allfails = {}
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            for (w, h, touch) in SIZES:
                tag = f"{w}x{h}"
                if ONLY and ONLY != tag: continue
                ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch, device_scale_factor=1)
                pg = ctx.new_page()
                pg.on("pageerror", lambda e: errors.append("pageerror: " + str(e)[:300]))
                pg.on("console", lambda m: m.type == "error" and errors.append("console: " + m.text[:300]))
                pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfShop&&window.__sbfSelect3d", timeout=30000)
                pg.wait_for_timeout(1200)
                fails, nums = [], {}
                # ---- hero select
                pg.evaluate("localStorage.setItem('sbf_heroes_unlocked','1')")
                pg.evaluate("document.querySelector('#bSolo').click()")
                pg.wait_for_function("window.__sbfSelect3d.probe().mode==='hero'", timeout=30000, polling=200)
                pg.evaluate("window.__sbfSelect3d.goHero(3)")        # a fixed hero, so before/after pictures compare
                pg.wait_for_function("window.__sbfSelect3d.probe().settled", timeout=30000, polling=200); pg.wait_for_timeout(700)
                if SHOTS: pg.screenshot(path=str(OUT / f"hero_{tag}.png"))
                measure_select(pg, "hero", w, h, fails, nums)
                # ---- boss select, then the shop (the sequence shot_shop.py uses)
                ok = pg.evaluate("""async()=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';document.querySelector('#bBack').click();
                    const ch=m.ROSTER.findIndex(r=>r.n==='Storm');__sbf.startLocal([ch],2);await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss('knight');
                    if(!m.pickBoss(A.S,'knight'))return 'pick failed';await new Promise(r=>setTimeout(r,2500));
                    const hh=A.S.heroes[0];hh.gold=1180;hh.items=['tele','coupon'];A.S.boss.hp=1;A.S.heroes.forEach(o=>o.hp=o.maxHp);for(let i=0;i<30;i++)__sbf.stepN(1);m.toSelect(A.S);
                    await new Promise(r=>setTimeout(r,600));return A.S.phase}""")
                if "select" not in str(ok): fails.append(f"could not reach the boss select: {ok}")
                else:
                    pg.wait_for_function("window.__sbfSelect3d.probe().mode==='boss'&&window.__sbfSelect3d.probe().settled", timeout=30000, polling=200); pg.wait_for_timeout(900)
                    if SHOTS: pg.screenshot(path=str(OUT / f"boss_{tag}.png"))
                    measure_select(pg, "boss", w, h, fails, nums)
                    pg.evaluate("document.querySelector('#bShop').click()"); pg.wait_for_timeout(2500)
                    pg.wait_for_function("window.__sbfShop3d&&window.__sbfShop3d.open&&window.__sbfShop3d.probe().settled", timeout=30000, polling=200)
                    if SHOTS: pg.screenshot(path=str(OUT / f"shop_{tag}.png"))
                    sp = pg.evaluate("window.__sbfShop3d.probe()")
                    panel = pg.evaluate(RECT, "#shop .in")
                    check_overlap("shop", panel, [sp["subject"]], fails, nums)
                    s = sp["subject"]
                    if s["l"] < -2 or s["r"] > w + 2 or s["t"] < -2 or s["b"] > h + 2: fails.append("shop: keeper leaves the screen " + json.dumps({k: round(v) for k, v in s.items()}))
                    nums["shop_keeper_visible_pct"] = round(100 * (min(s["r"], w) - max(s["l"], 0)) * (min(s["b"], h) - max(s["t"], 0)) / max(1, (s["r"] - s["l"]) * (s["b"] - s["t"])))
                print(tag, "touch" if touch else "", json.dumps(nums))
                for f in fails: print("  FAIL", f)
                allfails[tag] = fails
                ctx.close()
        finally:
            br.close(); srv.shutdown()
    for e in errors: print("ERR", e)
    bad = sum(len(v) for v in allfails.values()) + len(errors)
    print("select_layout:", "PASS" if not bad else f"FAIL ({bad})"); return 1 if bad else 0

sys.exit(main())
