"""duet_check.py - Duet Night (a mode of Juke Box Legend) on a phone held sideways (844 x 390), in headless Chrome with a
fake microphone that plays a known pitch. Checks what the singer can SEE: the note they are singing, a marker on the
lane at that pitch, and a plain message when the mic is blocked or silent. Direct, through the old karaoke/ address,
and from the arcade cabinet's iframe.

    py jukebox/tests/duet_check.py [shots_dir]

Needs Playwright for Python, Google Chrome, and the network (three.js from a CDN).
"""
import functools
import http.server
import math
import os
import socketserver
import struct
import sys
import tempfile
import threading
import wave

from playwright.sync_api import sync_playwright

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
SHOTS = sys.argv[1] if len(sys.argv) > 1 else None
TMP = tempfile.mkdtemp(prefix="duet-mic-")
fails = []


def check(name, ok, detail=""):
    print(("ok   " if ok else "FAIL ") + name + ("" if ok or not detail else f": {detail}"))
    if not ok:
        fails.append(name)


def wav(name, parts, rate=48000):
    """parts: [(hz, amplitude, seconds)]; a voice-like tone (fundamental and one harmonic). Chrome loops it."""
    path = os.path.join(TMP, name)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        for hz, amp, sec in parts:
            w.writeframes(b"".join(
                struct.pack("<h", int(32767 * amp * (math.sin(2 * math.pi * hz * i / rate)
                                                     + 0.4 * math.sin(4 * math.pi * hz * i / rate)) / 1.4))
                for i in range(int(rate * sec))))
    return path


# What is really on screen: the element's own text, if its box is inside the viewport and nothing hides it.
SEEN = """(pattern) => {
  const re = new RegExp(pattern, 'i'), out = [];
  for (const el of document.querySelectorAll('body *')) {
    const own = [...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.textContent).join(' ').trim();
    const all = el.matches('[data-say]') ? el.textContent.trim() : own;
    if (!all || !re.test(all)) continue;
    const r = el.getBoundingClientRect(), s = getComputedStyle(el);
    if (r.width && r.height && r.top >= 0 && r.left >= 0 && r.bottom <= innerHeight + 1 && r.right <= innerWidth + 1
        && s.visibility !== 'hidden' && +s.opacity > 0.1) out.push(all);
  }
  return out;
}"""


def seen(frame, pattern, timeout=8000):
    step = 250
    for _ in range(timeout // step):
        got = frame.evaluate(SEEN, pattern)
        if got:
            return got
        frame.wait_for_timeout(step)
    return []


def marker(frame):
    """The voice marker the lane drew, and whether its centre pixel is bright (so it is really painted)."""
    return frame.evaluate("""() => {
      const v = window.jukebox.duet.state().voice, c = document.querySelector('#duet canvas');
      if (!v || !v.shown) return null;
      const k = c.width / c.clientWidth, d = c.getContext('2d').getImageData(v.x * k, v.y * k, 1, 1).data;
      const r = c.getBoundingClientRect();
      return { note: v.note, midi: v.midi, y: v.y, bright: Math.max(d[0], d[1], d[2]), onScreen:
        r.top + v.y > 0 && r.top + v.y < innerHeight && r.left + v.x > 0 && r.left + v.x < innerWidth };
    }""")


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.ThreadingTCPServer.daemon_threads = True
server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_address[1]}/"


def shot(page, name):
    if SHOTS:
        os.makedirs(SHOTS, exist_ok=True)
        page.screenshot(path=os.path.join(SHOTS, name + ".png"))


def run(p, label, mic=None, arcade=False, size=(844, 390), path="jukebox/?mode=duet"):
    args = ["--use-fake-device-for-media-stream", "--autoplay-policy=no-user-gesture-required"]
    args += ["--use-fake-ui-for-media-stream", f"--use-file-for-fake-audio-capture={mic}"] if mic else ["--deny-permission-prompts"]
    browser = p.chromium.launch(channel="chrome", args=args)
    page = browser.new_page(viewport={"width": size[0], "height": size[1]}, has_touch=True, is_mobile=True)
    errors = []
    page.on("pageerror", lambda e: errors.append(str(e)))
    if arcade:
        # one-lobby: the arcade's address leads to the night street; go in, stand at the cabinet, press PLAY
        page.add_init_script("localStorage.setItem('sbf-title-seen','1')")
        page.goto(BASE + "arcade/?offline")
        page.wait_for_function("window.__arcade && __arcade.hall && __arcade.hall.ready", timeout=60000)
        page.wait_for_timeout(600)
        page.evaluate("import('../arcade/places.js').then((m) => { const s = m.PLACED.find((s) => s.cab.id === 'jukebox'); __arcade.lobby.place(s.front.x, s.front.z, Math.PI); })")
        page.wait_for_function("__arcade.near === 'jukebox'", timeout=15000)
        page.tap("#hubAct")
        frame = page.wait_for_selector("#arcGame iframe").content_frame()
        # in the cabinet: turn the menu to Duet Night and go
        frame.wait_for_function("window.jukebox && window.jukebox.duet", timeout=90000)
        for _ in range(8):
            if frame.inner_text("#mtitle") == "Duet Night":
                break
            frame.tap("#mnext")
        frame.tap("#maction")
    else:
        page.goto(BASE + path)
        frame = page.main_frame
    frame.wait_for_function("window.jukebox && window.jukebox.duet && window.jukebox.duet.state().open", timeout=90000)
    frame.tap("#duet [data-id=start]")
    return browser, page, frame, errors


with sync_playwright() as p:
    a3 = wav("a3.wav", [(220.0, 0.3, 6)])
    e4 = wav("e4.wav", [(329.63, 0.3, 6)])
    quiet = wav("quiet.wav", [(220.0, 0.012, 6)])  # a phone held at arm's length with no gain: about -44 dB
    silent = wav("silent.wav", [(220.0, 0.0, 6)])

    ys = {}
    for label, mic, arcade, name in (("direct A3", a3, False, "A3"), ("direct E4", e4, False, "E4"),
                                     ("quiet A3", quiet, False, "A3"), ("arcade A3", a3, True, "A3")):
        browser, page, frame, errors = run(p, label, mic=mic, arcade=arcade)
        page.wait_for_timeout(5500)  # past the count-in, into the first notes
        got = seen(frame, rf"\b{name}\b")
        check(f"{label}: the sung note {name} is written on screen", bool(got), "no visible text names it")
        m = marker(frame)
        check(f"{label}: a voice marker is painted on the lane at {name}",
              bool(m and m["note"] == name and m["onScreen"] and m["bright"] > 150), f"marker={m}")
        if m:
            ys[label] = m["y"]
        lane = frame.evaluate("document.querySelector('#duet canvas').getBoundingClientRect().toJSON()")
        height = frame.evaluate("innerHeight")
        check(f"{label}: the whole lane and the lyric line fit the screen",
              lane["top"] >= 0 and frame.evaluate("document.querySelector('#duet [data-id=lyric-now]').getBoundingClientRect().bottom") <= height + 1,
              f"lane={lane['top']:.0f}..{lane['bottom']:.0f} of {height}")
        shot(page, label.replace(" ", "-"))
        check(f"{label}: no page errors", not errors, "; ".join(errors))
        browser.close()

    # the height is the pitch: E4 is seven semitones from A3 (five, once the voice is folded to the octave nearest the note the
    # song is on, which depends on where the recording is at 5.5 s), so the two markers sit well apart and neither is pinned
    check("the marker for E4 is drawn at a different height from the marker for A3",
          "direct E4" in ys and "direct A3" in ys and abs(ys["direct E4"] - ys["direct A3"]) > 30, f"y={ys}")

    for label, arcade in (("blocked mic", False), ("blocked mic in arcade", True)):
        browser, page, frame, errors = run(p, label, arcade=arcade)
        got = seen(frame, r"mic\w* (is )?(blocked|not allowed)")
        check(f"{label}: a plain message says the mic is blocked", bool(got))
        shot(page, label.replace(" ", "-"))
        browser.close()

    browser, page, frame, errors = run(p, "silent mic", mic=silent)
    got = seen(frame, r"can.?t hear you", timeout=14000)
    check("silent mic: a plain message says it cannot hear the singer", bool(got))
    shot(page, "silent-mic")
    browser.close()

    browser, page, frame, errors = run(p, "old address", mic=a3, path="karaoke/")
    check("the old Duet Night address lands in Duet Night", "/jukebox/" in page.url, page.url)
    browser.close()

    browser, page, frame, errors = run(p, "portrait", mic=a3, size=(390, 844))
    page.wait_for_timeout(5500)
    check("portrait: the sung note is written on screen", bool(seen(frame, r"\bA3\b")))
    shot(page, "portrait-A3")
    browser.close()

server.shutdown()
print(f"{len(fails)} failed")
sys.exit(1 if fails else 0)
