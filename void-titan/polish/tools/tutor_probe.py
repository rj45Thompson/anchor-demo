"""Does the first-fight tutorial card sit on the boss bar, the banners or the party cards? (AAA audit aaa-center-stack, the
tutorial lane; backlog tutorial-card-place, tutor-yields-tell)

    py void-titan/polish/tools/tutor_probe.py OUT [boss ...]

For each of 1280x640, 920x1000 and 800x400 (touch) and each boss (default vharaxis, knight) it starts a fight with three CPU
allies on a FRESH profile (no stored brp-learn, so the tutorial shows), waits for #tutor, and samples every 150 ms for 12 s:
the tutorial card's box against the boss bar parts (#bossname, the HP bar, #effects, #team), both banner lanes (#warn, #warn2,
only while shown), the party cards (#party) and every damage number (.dmg). Prints one row per run with the number of samples
that overlapped and what with, saves the first frame that had a banner up (or the last frame), and exits 1 if any run
overlaps, never showed the card, or keeps the card up while your hero is at 11 % HP (tutorial-yields-danger), 2 if a fight could not be started, 3 on a page error. One headless browser, closed at the end.
"""
import sys, json
from pathlib import Path
from playwright.sync_api import sync_playwright
sys.path.insert(0, str(Path(__file__).resolve().parent))
from namecard_probe import serve, START, SIZES   # same local server, fight start and window sizes as the name card probe

SAMPLE = """()=>{const vis=e=>{if(!e||e.hidden)return null;const cs=getComputedStyle(e);if(cs.display==='none'||cs.visibility==='hidden'||+cs.opacity<0.05)return null;
  const b=e.getBoundingClientRect();return b.width&&b.height?{t:b.top,b:b.bottom,l:b.left,r:b.right}:null};
 const tu=vis(document.getElementById('tutor'));if(!tu)return {on:false};
 const others=['#bossname','#bossbar .bar','#effects','#team','#warn','#warn2','#party'].map(s=>[s,vis(document.querySelector(s))]);
 // damage numbers are body children like #tutor: one drawn BELOW the card (lower z-index) passes under it and is counted apart, never as text on text
 const zt=+getComputedStyle(document.getElementById('tutor')).zIndex||0;let under=0;
 document.querySelectorAll('.dmg').forEach(e=>{const b=vis(e);if(!b)return;if((+getComputedStyle(e).zIndex||0)<zt){if(Math.min(tu.r,b.r)>Math.max(tu.l,b.l)&&Math.min(tu.b,b.b)>Math.max(tu.t,b.t))under++;return}others.push(['.dmg',b])});
 const hits=[];for(const [s,b] of others){if(!b)continue;const w=Math.min(tu.r,b.r)-Math.max(tu.l,b.l),h=Math.min(tu.b,b.b)-Math.max(tu.t,b.t);
  if(w>1&&h>1)hits.push(s)}
 const banner=['#warn','#warn2'].some(s=>{const e=document.querySelector(s);return vis(e)&&e.textContent.trim()});
 return {on:true,hits,banner,under,box:[Math.round(tu.l),Math.round(tu.t),Math.round(tu.r),Math.round(tu.b)]}}"""


# tutorial-yields-danger: your hero at 11 % HP hides the card, healing brings the same step back
SETHP = """f=>{const A=__sbf.app;A.S.boss.hp=A.S.boss.max;for(const h of A.S.heroes)if(A.myIds.includes(h.id)){h.hp=h.maxHp*f;h.inv=999}return 1}"""
CARD = "()=>{const e=document.getElementById('tutor'),b=e.getBoundingClientRect();return {shown:!e.hidden&&b.width>0&&getComputedStyle(e).display!=='none',step:document.getElementById('tuN').textContent}}"


def danger(pg, out, tag):
    def at(f):
        for _ in range(6): pg.evaluate(SETHP, f); pg.wait_for_timeout(200)   # re-set: a healer ally would lift it
        return pg.evaluate(CARD)
    healthy = at(1.0); low = at(0.11); pg.screenshot(path=str(out / f"low_{tag}.png")); back = at(1.0)
    return {"healthy": healthy, "low": low, "back": back,
            "ok": healthy["shown"] and not low["shown"] and back["shown"] and back["step"] == healthy["step"]}


# aaa-tutorial-first-fight: nothing attacks while MOVE and JUMP are unlearned, and the fight starts once both are done
FIGHT = """()=>{const S=__sbf.app.S;return {attack:!['intro','idle','stag','dying'].includes(S.boss.state),cd:S.heroes.filter(h=>h.cpu).map(h=>h.cd.slice())}}"""


def lesson(pg, out, tag):
    def watch(secs, shot=None):
        attacks, casts, last = 0, 0, None
        for i in range(int(secs * 5)):
            pg.evaluate(SETHP, 1.0); pg.evaluate("__sbf.app.S.boss.fz={}"); s = pg.evaluate(FIGHT)   # hero and boss stay up and unfrozen: CPU freezes can hold the boss for the whole window
            attacks += s["attack"]
            if last: casts += sum(c > d + .5 for a, b in zip(s["cd"], last) for c, d in zip(a, b))
            last = s["cd"]
            if shot and i == 20: pg.screenshot(path=str(out / shot))
            pg.wait_for_timeout(200)
        return attacks, casts
    ha, hc = watch(8, f"lesson_{tag}.png")
    step = pg.evaluate(CARD)["step"]
    pg.keyboard.down("d"); pg.wait_for_timeout(500); pg.keyboard.up("d"); pg.wait_for_timeout(1200)
    pg.keyboard.down("Space"); pg.wait_for_timeout(150); pg.keyboard.up("Space"); pg.wait_for_timeout(1200)
    after = pg.evaluate(CARD)["step"]
    fa, fc = watch(15)   # CPU freezes can hold the boss for seconds
    why = pg.evaluate("()=>{const A=__sbf.app,S=A.S;return {phase:S.phase,boss:S.boss.state,next:S.boss.next,fz:S.boss.fz,lesson:S.lesson,menu:!!A.menuOpen,paused:!!A.paused,me:S.heroes.filter(h=>A.myIds.includes(h.id)).map(h=>[!!h.down,h.hp|0,h.maxHp|0])}}")
    return {"why": why if not fa else None,"held_attack_samples": ha, "held_casts": hc, "card_before": step, "card_after": after,
            "after_attack_samples": fa, "after_casts": fc,
            "ok": ha == 0 and hc == 0 and "1/" in step and "3/" in after and fa > 0}


def main():
    out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True)
    bosses = sys.argv[2:] or ["vharaxis", "knight"]
    srv, url = serve(); errors = []; bad = 0; rows = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            for w, h, touch in SIZES:
                for boss in bosses:
                    ctx = br.new_context(viewport={"width": w, "height": h}, has_touch=touch)
                    pg = ctx.new_page()
                    pg.on("pageerror", lambda e: errors.append(str(e)))
                    pg.add_init_script("localStorage.setItem('sbf-title-seen','1');localStorage.removeItem('brp-learn')")
                    pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view&&window.__sbfCinema", timeout=30000)
                    res = pg.evaluate(START, ["Storm", boss, 3])
                    if res != "ok": print("FAILED", boss, res); sys.exit(2)
                    try:
                        pg.wait_for_function("(()=>{const e=document.getElementById('tutor');return e&&!e.hidden})()", timeout=20000)
                    except Exception:
                        print(json.dumps({"size": f"{w}x{h}", "boss": boss, "samples": 0})); bad += 1; ctx.close(); continue
                    les = lesson(pg, out, f"{boss}_{w}x{h}")
                    if not les["ok"]: bad += 1; print("LESSON FAIL", json.dumps(les))
                    else: print("lesson", boss, f"{w}x{h}", json.dumps(les))
                    pg.wait_for_timeout(300)
                    n, over, withs, shot, box, under = 0, 0, {}, False, None, 0
                    for i in range(80):
                        pg.evaluate(SETHP, 1.0); s = pg.evaluate(SAMPLE)
                        if s["on"]:
                            n += 1; box = box or s["box"]; under += s["under"]
                            if s["hits"]:
                                over += 1
                                for k in s["hits"]: withs[k] = withs.get(k, 0) + 1
                            if not shot and s["banner"]:
                                pg.screenshot(path=str(out / f"tutor_{boss}_{w}x{h}.png")); shot = True
                        pg.wait_for_timeout(150)
                    if not shot: pg.screenshot(path=str(out / f"tutor_{boss}_{w}x{h}.png"))
                    d = danger(pg, out, f"{boss}_{w}x{h}")
                    if not d["ok"]: bad += 1; print("DANGER FAIL", json.dumps(d))
                    row = {"size": f"{w}x{h}", "boss": boss, "danger_ok": d["ok"], "samples": n, "overlapping": over, "with": withs, "dmg_under_card": under, "box": box}
                    rows.append(row); print(json.dumps(row))
                    if over or n == 0: bad += 1
                    ctx.close()
        finally:
            br.close(); srv.shutdown()
    (out / "tutor.json").write_text(json.dumps(rows, indent=1))
    if errors: print("PAGE ERRORS", errors[:3]); sys.exit(3)
    print("FAIL" if bad else "PASS", f"{bad} of {len(rows)} faults (overlap, no card, or the card staying up at low HP)")
    sys.exit(1 if bad else 0)


if __name__ == "__main__":
    main()
