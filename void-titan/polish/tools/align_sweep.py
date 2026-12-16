"""align-sweep-1: alignment of the menu screens at five aspects, measured from the page's own layout boxes.

RJ 12-10 (a 920x1000 screenshot: the info panel covered the hero carousel, arrows sat at different heights): "check alignments".
This opens TITLE, CREDITS, PROFILE, HERO SELECT, BOSS SELECT, PAUSE, SETTINGS, MOVE LIST and the END card (align-gate) at 1280x640, 920x1000, 1000x1000, 800x400 (touch) and 390x844 (touch)
and FAILS on any of:
  offscreen  - a visible button, heading, text line or input reaches outside the window (and the card cannot scroll it into view)
  overlap    - two visible controls (buttons, inputs) cover each other by more than 2 px both ways
  clipped    - a button's or heading's text is wider than its box (scrollWidth > clientWidth)
  offcentre  - a line of buttons in a .row sits more than 6 px off the row's centre, or centred text sits in an off-centre box
  overlay    - visible text from a higher layer (e.g. the boss name card) covers the screen's panel
Frames: polish/shots/align/<screen>_<w>x<h>.png (read them; the numbers alone are not the proof).

  py void-titan/polish/tools/align_sweep.py            # all screens, all aspects; exit 1 on any finding
  py void-titan/polish/tools/align_sweep.py --json     # findings as JSON lines
"""
import sys, json, threading, http.server, socketserver, functools
from pathlib import Path
from playwright.sync_api import sync_playwright

GAME = Path(__file__).resolve().parents[2]
ROOT = GAME.parent
OUT = GAME / "polish" / "shots" / "align"
ASPECTS = [(1280, 640, False), (920, 1000, False), (1000, 1000, False), (800, 400, True), (390, 844, True)]
# --plant CSS: inject a stylesheet (the planted fault); --aspect WxH: sweep one aspect only (align-gate)
PLANT = sys.argv[sys.argv.index("--plant") + 1] if "--plant" in sys.argv else None
ONLY = sys.argv[sys.argv.index("--aspect") + 1] if "--aspect" in sys.argv else None

# measured in the page: every finding names the screen, the element and the numbers
MEASURE_JS = r"""(card)=>{
 const C=document.getElementById(card), W=innerWidth, H=innerHeight, out=[];
 const vis=e=>{const r=e.getBoundingClientRect(),cs=getComputedStyle(e);return r.width>0&&r.height>0&&cs.visibility!=='hidden'&&cs.display!=='none'&&e.offsetParent!==null};
 const name=e=>(e.id?'#'+e.id:e.tagName.toLowerCase()+(e.className&&typeof e.className==='string'?'.'+e.className.split(' ')[0]:''))+(e.textContent?' "'+e.textContent.trim().slice(0,24)+'"':'');
 const scroller=(()=>{for(let e=C;e;e=e.parentElement){const cs=getComputedStyle(e);if(/(auto|scroll)/.test(cs.overflowY)&&e.scrollHeight>e.clientHeight+1)return e}
  for(const e of C.querySelectorAll('*')){const cs=getComputedStyle(e);if(/(auto|scroll)/.test(cs.overflowY)&&e.scrollHeight>e.clientHeight+1)return e}return null})();
 const els=[...C.querySelectorAll('button,input,h1,h2,h3,p,.kick,kbd,.row,li')].filter(vis);
 for(const e of els){const r=e.getBoundingClientRect();
  const offX=r.left<-1||r.right>W+1, offY=r.top<-1||r.bottom>H+1;
  if(offX||(offY&&!scroller))out.push({kind:'offscreen',el:name(e),rect:[r.left|0,r.top|0,r.right|0,r.bottom|0],win:[W,H]});
  if(/^(BUTTON|H1|H2|H3)$/.test(e.tagName)&&(e.scrollWidth>e.clientWidth+1))out.push({kind:'clipped',el:name(e),text:[e.scrollWidth,e.clientWidth]});}
 const ctl=els.filter(e=>/^(BUTTON|INPUT)$/.test(e.tagName));
 for(let i=0;i<ctl.length;i++)for(let j=i+1;j<ctl.length;j++){const a=ctl[i].getBoundingClientRect(),b=ctl[j].getBoundingClientRect();
  const ox=Math.min(a.right,b.right)-Math.max(a.left,b.left), oy=Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top);
  if(ox>2&&oy>2)out.push({kind:'overlap',el:name(ctl[i])+' x '+name(ctl[j]),by:[ox|0,oy|0]});}
 for(const row of C.querySelectorAll('.row')){if(!vis(row))continue;const rr=row.getBoundingClientRect(),cs=getComputedStyle(row);
  const L=rr.left+parseFloat(cs.paddingLeft),R=rr.right-parseFloat(cs.paddingRight),mid=(L+R)/2;
  // one line = boxes whose heights overlap (an input and a button of different heights share a line)
  const rs0=[...row.children].filter(vis).map(k=>k.getBoundingClientRect()).sort((a,b)=>a.top-b.top),lines=[];
  for(const r of rs0){const ln=lines.find(l=>Math.min(l.b,r.bottom)-Math.max(l.t,r.top)>Math.min(l.b-l.t,r.height)/2);
   if(ln){ln.rs.push(r);ln.t=Math.min(ln.t,r.top);ln.b=Math.max(ln.b,r.bottom)}else lines.push({t:r.top,b:r.bottom,rs:[r]})}
  for(const {rs} of lines){const l=Math.min(...rs.map(r=>r.left)),rt=Math.max(...rs.map(r=>r.right)),off=(l+rt)/2-mid;
   if(Math.abs(off)>6)out.push({kind:'offcentre',el:name(row)+' line of '+rs.length,by:off|0});}}
 // centred text in a box that is not itself centred in its parent (the title level line: max-width 400 px, margin 0, sat on the left)
 for(const e of els.filter(e=>/^(P|H1|H2|H3)$/.test(e.tagName)||e.classList.contains('kick'))){const cs=getComputedStyle(e);if(cs.textAlign!=='center'||cs.position==='absolute')continue;
  const P=e.parentElement,pr=P.getBoundingClientRect(),ps=getComputedStyle(P);if(ps.display.includes('flex')&&ps.flexDirection.startsWith('row'))continue;
  const mid=(pr.left+parseFloat(ps.paddingLeft)+pr.right-parseFloat(ps.paddingRight))/2,r=e.getBoundingClientRect(),off=(r.left+r.right)/2-mid;
  if(Math.abs(off)>6)out.push({kind:'offcentre',el:name(e)+' box in '+name(P).slice(0,20),by:off|0});}
 // text from another layer drawn over the panel (the boss name card stayed over the pause menu at 800x400 and 920x1000):
 // a visible text leaf outside the card, effective opacity > 0.05, inside the panel's box, in a layer with a higher z-index than the card
 const zOf=e=>{let z=0;for(;e&&e!==document.body;e=e.parentElement){const cs=getComputedStyle(e);if(cs.position!=='static'&&cs.zIndex!=='auto')z=Math.max(z,+cs.zIndex)}return z};
 const opOf=e=>{let o=1;for(;e;e=e.parentElement)o*=+getComputedStyle(e).opacity;return o};
 const panel=C.querySelector('.in')||C, pr=panel.getBoundingClientRect(), zc=zOf(C);
 // #rot (TURN SIDEWAYS) is skipped: it is the deliberate landscape gate that covers every screen on a portrait phone
 const rot=document.getElementById('rot');
 for(const e of document.querySelectorAll('body *')){if(C.contains(e)||e.contains(C)||(rot&&rot.contains(e))||e.children.length||!e.textContent.trim()||!vis(e))continue;
  const r=e.getBoundingClientRect(), ox=Math.min(r.right,pr.right)-Math.max(r.left,pr.left), oy=Math.min(r.bottom,pr.bottom)-Math.max(r.top,pr.top);
  if(ox>4&&oy>4&&zOf(e)>zc&&opOf(e)>0.05)out.push({kind:'overlay',el:name(e)+' over '+card,by:[ox|0,oy|0]});}
 return {out,scroll:!!scroller}}"""


def serve():
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    class S(socketserver.ThreadingTCPServer):
        # a page closed mid-download (the hub now streams its booth and yard models) aborts the socket; the server printed that as a traceback on
        # stderr, AFTER the PASS line, and check.py (which reads stdout + stderr) then saw no verdict at the end. Only a client hang-up is quiet;
        # any other server error still prints.
        def handle_error(self, request, client_address):
            import sys as _s
            if isinstance(_s.exc_info()[1], (ConnectionResetError, ConnectionAbortedError, BrokenPipeError)): return
            super().handle_error(request, client_address)
    srv = S(("127.0.0.1", 0), functools.partial(Q, directory=str(ROOT)))
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


def cards(pg):
    return pg.evaluate("[...document.querySelectorAll('.card')].filter(c=>!c.hidden&&c.id!=='rot'&&!c.classList.contains('ghost')).map(c=>c.id)")


def wait_card(pg, cid, what, tries=80):
    for _ in range(tries):
        if cards(pg) == [cid]: return
        pg.wait_for_timeout(100)
    raise RuntimeError(f"setup: {what}: wanted card {cid}, got {cards(pg)}")


def click(pg, bid):
    pg.evaluate(f"document.getElementById('{bid}').click()")


def sweep(br, url, w, h, touch, findings, errors):
    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch, is_mobile=touch and w < h)
    pg = ctx.new_page()
    pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    if PLANT:   # align-gate selftest: a known layout fault planted in the page; the sweep must go red on it
        pg.add_init_script("addEventListener('DOMContentLoaded',()=>{const s=document.createElement('style');s.textContent=%s;document.head.appendChild(s)})" % json.dumps(PLANT))
    pg.on("pageerror", lambda e: errors.append(f"{w}x{h} pageerror: {str(e)[:200]}"))
    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000); pg.wait_for_timeout(900)

    def measure(screen, cid):
        pg.wait_for_timeout(700)   # past the .45 s card fades
        # align-bets-flake: a loaded machine can still be sliding the buttons in (btnin moves them 22 px sideways): wait for every ending animation
        pg.evaluate("()=>Promise.allSettled(document.getAnimations().filter(a=>a.playState==='running'&&a.effect&&a.effect.getComputedTiming().iterations!==Infinity).map(a=>a.finished))")
        pg.screenshot(path=str(OUT / f"{screen}_{w}x{h}.png"))
        r = pg.evaluate(MEASURE_JS, cid)
        for f in r["out"]: findings.append({"screen": screen, "aspect": f"{w}x{h}", **f})

    try:
        wait_card(pg, "title", "title"); measure("title", "title")
        # align-gate: credits, hero select, boss select and the end card are swept too
        # the title is one press into the game's menu; its screens are entries of that menu (opened by script)
        click(pg, "bEnter"); wait_card(pg, "gamemenu", "the menu"); pg.wait_for_timeout(600)
        hub = lambda sid: pg.evaluate(f"__sbfHub.open('{sid}')")
        hub("theatre"); wait_card(pg, "hubsheet", "the theatre sheet"); measure("hubsheet", "hubsheet")
        click(pg, "bCredits"); wait_card(pg, "credits", "credits"); measure("credits", "credits")
        click(pg, "bCrBack"); wait_card(pg, "gamemenu", "credits back to the game menu"); measure("gamemenu", "gamemenu")
        hub("notice"); wait_card(pg, "profile", "profile"); measure("profile", "profile")
        click(pg, "bPrBack"); wait_card(pg, "gamemenu", "back to the game menu")
        # UC-SBF32 1: the bets card is at the Pit and bets on the next fight (swept with a stake placed so the results card carries its settlement rows too)
        hub("pit"); wait_card(pg, "lobby", "the casino"); pg.wait_for_function("!document.querySelector('#hall').hidden", timeout=8000); measure("casino", "lobby")
        pg.evaluate("document.querySelector('#hall [data-a=bets]').click()"); wait_card(pg, "bets", "bets card"); measure("bets", "bets")
        pg.evaluate("document.querySelector('#bpRows [data-t=win] [data-a=plus]').click();document.querySelector('#bpRows [data-t=combo] [data-a=plus]').click()")
        click(pg, "bpGo"); wait_card(pg, "lobby", "placed, back to the casino"); pg.wait_for_function("!document.querySelector('#hall').hidden", timeout=8000)
        pg.evaluate("document.querySelector('#hall [data-a=close]').click()"); wait_card(pg, "gamemenu", "casino closed"); pg.wait_for_timeout(900)
        # a fight to reach the pause menu, the path menu_flow walks; clicks by script so a portrait phone (TURN SIDEWAYS) is still measured
        pg.wait_for_timeout(600); hub("gate"); wait_card(pg, "hubsheet", "the boss gate")
        click(pg, "bSolo"); wait_card(pg, "select", "hero select"); pg.wait_for_timeout(600); measure("select", "select")
        click(pg, "bFight"); wait_card(pg, "bosssel", "boss select"); measure("bosssel", "bosssel")
        click(pg, "bsFight"); pg.wait_for_timeout(1500)   # UC-SBF32 1: straight into the fight, the slip rides it
        click(pg, "pause"); wait_card(pg, "pausemenu", "pause"); measure("pause", "pausemenu")
        click(pg, "pmSet"); wait_card(pg, "settings", "settings"); measure("settings", "settings")
        click(pg, "pmMoves"); wait_card(pg, "movelist", "move list"); measure("movelist", "movelist")   # UC-SBF32 3: the move list is in the fight's settings
        # the end card: back to the fight, the boss dies the way bossDie leaves it (menu_flow kill_boss); the sim ends the fight ~4.2 s later
        click(pg, "mlBack"); wait_card(pg, "settings", "move list back"); click(pg, "stBack"); wait_card(pg, "pausemenu", "settings back"); click(pg, "pmResume"); pg.wait_for_timeout(400)
        # seraph-red-slab-on-shoulder (gate): a portrait phone holds the fight behind TURN SIDEWAYS, so it is turned for the kill and turned back to measure the card
        portrait = touch and w < h
        if portrait: pg.evaluate("async()=>{if(document.fullscreenElement)await document.exitFullscreen()}"); pg.wait_for_timeout(400); pg.set_viewport_size({"width": h, "height": w}); pg.wait_for_timeout(600)
        pg.evaluate("(()=>{const b=__sbf.app.S.boss;b.hp=0;b.state='dying';b.st=0})()")
        wait_card(pg, "end", "end card", tries=200)
        if portrait: pg.evaluate("async()=>{if(document.fullscreenElement)await document.exitFullscreen()}"); pg.wait_for_timeout(400); pg.set_viewport_size({"width": w, "height": h}); wait_card(pg, "end", "end card turned back")
        pg.wait_for_timeout(1500); measure("end", "end")
    except RuntimeError as e:
        errors.append(f"{w}x{h} {e}")
    ctx.close()


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    srv = serve(); url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html"
    findings, errors = [], []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"])
        try:
            todo = [a for a in ASPECTS if not ONLY or f"{a[0]}x{a[1]}" == ONLY]
            if not todo: raise SystemExit(f"--aspect {ONLY}: not one of the five aspects")
            for w, h, touch in todo: sweep(br, url, w, h, touch, findings, errors)
        finally:
            br.close(); srv.shutdown()
    for f in findings: print(json.dumps(f) if "--json" in sys.argv else f"  {f['screen']:9} {f['aspect']:9} {f['kind']:9} {f.get('el','')} {f.get('rect') or f.get('by') or f.get('text') or ''}")
    for e in errors: print("  ERROR", e)
    print(f"align_sweep: {len(findings)} findings, {len(errors)} errors, frames in {OUT}")
    print("PASS" if not findings and not errors else "FAIL")
    sys.exit(0 if not findings and not errors else 1)


if __name__ == "__main__":
    main()
