"""aaa-rotate-pauses probe: does a local fight on an upright phone stop while TURN SIDEWAYS shows, and run again once the phone turns?

390x844 touch page, a solo fight started the way seraph_probe starts one, then:
  1. wait for the fight (phase play, the HUD up) and for #rot to be visible
  2. read sim time S.t, wait 2 s of wall time, read it again   -> PASS needs < 0.02 s
  3. turn the viewport to 844x390 (landscape), wait 1.5 s     -> PASS needs #rot hidden, the pause menu closed and S.t moving again
Frames: polish/out/rot_probe/<tag>_portrait.png and <tag>_landscape.png. Exit 1 on FAIL. Usage: py rot_probe.py [--tag before|after]
"""
import argparse, json, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
import check  # noqa: E402  (serve lives there)

STATE = """()=>{const A=__sbf.app,S=A.S,v=s=>{const e=document.querySelector(s);return !!e&&getComputedStyle(e).display!=='none'&&!e.hidden};
 return {t:S?S.t:null,phase:S?S.phase:null,paused:!!A.paused,rot:v('#rot'),pausemenu:v('#pausemenu'),hud:v('#hud'),
         rotNote:v('#rotNote'),portrait:matchMedia('(orientation:portrait) and (pointer:coarse)').matches}}"""


def main():
    ap = argparse.ArgumentParser(); ap.add_argument("--tag", default="run"); a = ap.parse_args()
    from playwright.sync_api import sync_playwright
    root = HERE.parents[2]
    out = HERE.parent / "out" / "rot_probe"; out.mkdir(parents=True, exist_ok=True)
    srv = check.serve(root)
    url = f"http://127.0.0.1:{srv.server_address[1]}/void-titan/index.html?shadercheck=1"
    res = {"tag": a.tag}
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist", "--autoplay-policy=no-user-gesture-required"])
        try:
            ctx = br.new_context(viewport={"width": 390, "height": 844}, has_touch=True, is_mobile=True, device_scale_factor=1)
            ctx.add_init_script("localStorage.setItem('sbf-title-seen','1')")
            pg = ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)[:200]))
            pg.goto(url); pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=60000)
            pg.evaluate("""async(id)=>{const m=await import('./sim.js');const A=__sbf.app;A.role='local';A.mode='solo';__sbf.startLocal([0],2);
                await new Promise(r=>setTimeout(r,300));await __sbf.view.loadBoss(id);m.pickBoss(A.S,id)}""", "knight")
            pg.wait_for_function("()=>{const S=__sbf.app.S;return S&&S.phase==='play'}", timeout=30000)
            pg.wait_for_timeout(1500)
            s1 = pg.evaluate(STATE); pg.wait_for_timeout(2000); s2 = pg.evaluate(STATE)
            pg.screenshot(path=str(out / f"{a.tag}_portrait.png"))
            # the game asks for fullscreen on touch, and a fullscreen window refuses a resize: turn the phone through CDP instead
            cdp = ctx.new_cdp_session(pg)
            cdp.send("Emulation.setDeviceMetricsOverride", {"width": 844, "height": 390, "deviceScaleFactor": 1, "mobile": True,
                                                            "screenOrientation": {"type": "landscapePrimary", "angle": 90}})
            pg.wait_for_timeout(600)
            s3 = pg.evaluate(STATE); pg.wait_for_timeout(1500); s4 = pg.evaluate(STATE)
            import base64   # pg.screenshot re-applies Playwright's own 390x844 viewport, so the landscape frame comes from CDP
            (out / f"{a.tag}_landscape.png").write_bytes(base64.b64decode(cdp.send("Page.captureScreenshot", {"format": "png"})["data"]))
            res.update(portrait_a=s1, portrait_b=s2, land_a=s3, land_b=s4, errors=errs)
        finally:
            br.close(); srv.shutdown()
    adv_portrait = s2["t"] - s1["t"]; adv_land = s4["t"] - s3["t"]
    fails = []
    if not (s1["rot"] and s2["rot"]): fails.append("TURN SIDEWAYS not shown in portrait")
    if s2["pausemenu"]: fails.append("pause menu drawn under the TURN SIDEWAYS card")
    if adv_portrait >= 0.02: fails.append(f"sim ran {adv_portrait:.2f} s in 2 s under the card")
    if s4["rot"]: fails.append("card still up in landscape")
    if s4["pausemenu"]: fails.append("pause menu still open after turning")
    if adv_land <= 0.2: fails.append(f"sim only ran {adv_land:.2f} s in 1.5 s after turning")
    if errs: fails.append(f"{len(errs)} page errors")
    res.update(adv_portrait=round(adv_portrait, 3), adv_land=round(adv_land, 3), fails=fails)
    (out / f"{a.tag}.json").write_text(json.dumps(res, indent=1))
    print(json.dumps({k: res[k] for k in ("tag", "adv_portrait", "adv_land", "fails")}))
    print("PASS" if not fails else "FAIL")
    sys.exit(1 if fails else 0)


if __name__ == "__main__":
    main()
