"""chart_recordings.py - charts the bundled recordings (songs/music/) once, so the game has its notes at once
instead of listening to the song on the player's phone first. Writes songs/charts/<id>.json.

    py jukebox/tools/chart_recordings.py          (Playwright for Python and Google Chrome)
"""
import functools
import http.server
import json
import os
import socketserver
import threading

from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, "..", ".."))
OUT = os.path.join(HERE, "..", "songs", "charts")

CHART = """async (entry) => {
  const { chartFile } = await import('./js/songfile.js');
  const ctx = new AudioContext();
  const buffer = await ctx.decodeAudioData(await (await fetch('songs/music/' + entry.file)).arrayBuffer());
  const { song } = await chartFile(buffer, { title: entry.title });
  song.artist = entry.author;
  return JSON.stringify(song, (k, v) => typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
}"""


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):
        pass


socketserver.ThreadingTCPServer.daemon_threads = True
server = socketserver.ThreadingTCPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=ROOT))
threading.Thread(target=server.serve_forever, daemon=True).start()
os.makedirs(OUT, exist_ok=True)
with sync_playwright() as p:
    browser = p.chromium.launch(channel="chrome")
    page = browser.new_page()
    page.goto(f"http://127.0.0.1:{server.server_address[1]}/jukebox/")
    for entry in json.load(open(os.path.join(HERE, "..", "songs", "music", "credits.json"), encoding="utf-8")):
        song = json.loads(page.evaluate(CHART, entry))
        with open(os.path.join(OUT, entry["id"] + ".json"), "w", encoding="utf-8", newline="\n") as f:
            json.dump(song, f, separators=(",", ":"))
            f.write("\n")
        print(f"{entry['id']}: {song['duration']:.0f}s, {song['bpm']} bpm, {len(song['guitar'])} guitar, "
              f"{len(song['parts']['bass'])} bass, {len(song['parts']['drums'])} drums")
    browser.close()
server.shutdown()
