"""The BUILD WITH US screen (SUGGEST, YOUR SUGGESTIONS, FORK THE GAME) in a real headless browser, against the local lab:
test/mods_lab.mjs must be running (the game on :8840, the real relay under wrangler dev on :8831, the stand-in Messages API on :8832,
the stand-in Discord webhooks on :8833). Every step reads the page's state and FAILS on a missing screen, a wrong state, or any page
error / console.error; each step also writes a PNG for a person to look at.

    node test/mods_lab.mjs              # in one terminal
    py test/suggest_walk.py [SHOTS_DIR]  # default: ../_mods_shots (gitignored)
"""
import hashlib
import hmac
import sys
import urllib.parse
import urllib.request
from pathlib import Path

SHOTS = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parents[2] / "_mods_shots"
SHOTS.mkdir(parents=True, exist_ok=True)
BASE = "http://127.0.0.1:8840/index.html"
RELAY_URL = "http://127.0.0.1:8831"
RELAY = "?relay=" + RELAY_URL
ADMIN_KEY = "standin-admin-key"   # lab_parts.mjs COMMON_VARS
VIEW = {"width": 1280, "height": 720}


class Fail(Exception):
    pass


def page(br, url, errors, tag, view=VIEW, skip_title=True):
    pg = br.new_page(viewport=view)
    if skip_title:
        pg.add_init_script("localStorage.setItem('sbf-title-seen','1')")
    pg.on("pageerror", lambda e: errors.append(f"[{tag}] pageerror: {str(e)[:300]}"))
    # the one expected failure: the refused-link step's /suggest answers 400
    pg.on("console", lambda m: m.type == "error" and "status of 400" not in m.text and errors.append(f"[{tag}] console: {m.text[:300]}"))
    pg.on("response", lambda r: r.status >= 400 and not (r.status == 400 and r.url.endswith("/suggest")) and errors.append(f"[{tag}] HTTP {r.status} {r.url}"))
    pg.goto(url)
    pg.wait_for_function("window.__sbf&&window.__sbf.view", timeout=30000)
    pg.wait_for_timeout(800)
    return pg


def shot(pg, name):
    p = SHOTS / (name + ".png")
    pg.screenshot(path=str(p))
    print("  shot", p)


def need(cond, what):
    if not cond:
        raise Fail(what)
    print("  ok  ", what)


def open_screen(pg):
    pg.evaluate("document.querySelector('#bMods').click()")
    pg.wait_for_selector("#mods:not([hidden]) .mrow")


def mark(ticket, action):
    sig = hmac.new(ADMIN_KEY.encode(), f"cgb|{ticket}|{action}".encode(), hashlib.sha256).hexdigest()[:32]
    data = urllib.parse.urlencode({"sig": sig}).encode()
    with urllib.request.urlopen(urllib.request.Request(f"{RELAY_URL}/admin/{ticket}/{action}", data=data, method="POST")) as r:
        return r.read().decode()


def main():
    from playwright.sync_api import sync_playwright
    errors = []
    with sync_playwright() as p:
        br = p.chromium.launch(args=["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"])
        try:
            pg = page(br, BASE + RELAY, errors, "main")
            open_screen(pg)
            side, lst = pg.inner_text("#modSide"), pg.inner_text("#modList")
            need("SUGGEST A CHANGE" in side and pg.is_visible("#sText"), "the screen opens on the SUGGEST box")
            need(pg.inner_text("#mods h2") == "BUILD WITH US", "the header says BUILD WITH US")
            need("FORK THE GAME" in lst and "BUILT-IN" not in lst and "Glass Cannons" not in lst, "the list has SUGGEST and FORK, and no built-in mods")
            need(not pg.query_selector("#mChatTop") and "MOD CHAT" not in pg.inner_text("#mods"), "the MOD CHAT is gone")
            need(pg.locator(".mex").count() == 4, "4 example ideas are shown")
            shot(pg, "s01_suggest_box")

            pg.click(".mex >> nth=0")
            need(pg.input_value("#sText") == "Add a new arcade game where you stack falling crates", "an example fills the box")
            pg.fill("#sName", "Walk Tester")
            pg.click("#sSend")
            pg.wait_for_function("document.querySelector('#modSide h3').textContent.startsWith('THANKS! TICKET #')", timeout=20000)
            ticket = int(pg.inner_text("#modSide h3").split("#")[1])
            need("#%d Add a new arcade game" % ticket in pg.inner_text("#modList"), "YOUR SUGGESTIONS lists ticket #%d" % ticket)
            need("with the team for review" in pg.inner_text("#modList"), "the ticket says it is with the team")
            shot(pg, "s02_ticket")

            pg.click("#sAgain")
            pg.fill("#sText", "check out www.spam-site.com for cheap coins")
            pg.click("#sSend")
            pg.wait_for_function("document.querySelector('#mMsg').textContent.includes('Links are not allowed')", timeout=15000)
            need(pg.get_attribute("#mMsg", "class") == "merr", "a link is refused with a reason, in red")
            shot(pg, "s03_refused_link")

            pg.click(".mrow[data-src=fork]")
            need(pg.get_attribute("#fGo", "data-href") == "https://github.com/rj45Thompson/anchor-demo/fork", "FORK ON GITHUB opens the fork page")
            need("Create fork" in pg.inner_text("#modSide") and "YOUR-NAME.github.io" in pg.inner_text("#modSide"), "the fork steps are shown")
            shot(pg, "s04_fork")

            need("Marked live. Posted in #deployments" in mark(ticket, "live"), "RJ's LIVE link marks ticket #%d live" % ticket)
            pg.click("#mBack")
            pg.wait_for_timeout(400)
            open_screen(pg)
            pg.wait_for_selector("#cgbToast:not([hidden])", timeout=15000)
            need(pg.inner_text("#cgbToast") == "Your suggestion #%d is LIVE in the game!" % ticket, "the game says the suggestion is live")
            need("LIVE in the game" in pg.inner_text("#modList"), "the ticket row says LIVE")
            shot(pg, "s05_live_toast")
            pg.close()

            pg = page(br, BASE + RELAY, errors, "again")
            open_screen(pg)
            pg.wait_for_timeout(1500)
            need(not pg.is_visible("#cgbToast"), "the live news is shown once, not on every visit")
            pg.close()

            pg = page(br, BASE + RELAY, errors, "title")   # the intro already seen, as a returning player: the title card is up at once
            need(pg.text_content("#title h1") == "COMMUNITYGAME BUILDER" and pg.is_visible("#title h1"), "the title card says COMMUNITY GAME BUILDER")
            need(pg.title() == "Community Game Builder", "the tab says Community Game Builder")
            shot(pg, "s06_title")
            pg.close()

            pg = page(br, BASE, errors, "norelay")
            open_screen(pg)
            need("not available right now" in pg.inner_text("#modSide") and not pg.query_selector("#sText"), "with no relay the box says so and offers the Discord")
            shot(pg, "s07_no_relay")
            pg.close()

            pg = page(br, BASE + RELAY, errors, "phone", view={"width": 844, "height": 390})
            open_screen(pg)
            pg.wait_for_timeout(1500)   # the card's fade-in
            shot(pg, "s08_phone_landscape")
            pg.close()
        finally:
            br.close()
    if errors:
        raise Fail("page errors:\n  " + "\n  ".join(errors))
    print("PASS suggest walk")


if __name__ == "__main__":
    try:
        main()
    except Fail as e:
        print("FAIL", e)
        sys.exit(1)
