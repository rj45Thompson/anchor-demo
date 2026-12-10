"""Fetch single sound files out of the Sonniss #GameAudioGDC 2019 bundle zips without downloading a whole part.

    py void-titan/polish/tools/sfx_fetch.py "<file name inside the bundle>" [...] [--dst D:/_sonniss/raw]

The official mirror (listed in D:/_sonniss/index/part<N>.json "url") serves the part zips with HTTP range requests, so the zip's
central directory and then only the one member's bytes are read. The member is written under --dst at its own path inside the
bundle ("Sonniss.com - GDC 2019 - Game Audio Bundle Part 3of8/<pack>/<file>.wav"), which is where sfx_build.py finds sources.
A name that is not in the index, or is in it more than once, is an error; nothing is guessed.
"""
import argparse, io, json, os, sys, urllib.request, zipfile

INDEX = "D:/_sonniss/index"


class HttpFile(io.RawIOBase):
    """A read-only, seekable file over HTTP range requests (what zipfile needs)."""

    def __init__(self, url):
        self.url, self.pos = url, 0
        req = urllib.request.Request(url, method="HEAD")
        with urllib.request.urlopen(req, timeout=60) as r:
            self.size = int(r.headers["Content-Length"])
            if r.headers.get("Accept-Ranges", "").lower() != "bytes":
                raise SystemExit(f"{url}: the server does not take range requests")
        self.got = 0

    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos

    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos

    def read(self, n=-1):
        if n is None or n < 0:
            n = self.size - self.pos
        n = min(n, self.size - self.pos)
        if n <= 0:
            return b""
        req = urllib.request.Request(self.url, headers={"Range": f"bytes={self.pos}-{self.pos + n - 1}"})
        with urllib.request.urlopen(req, timeout=120) as r:
            if r.status != 206:
                raise SystemExit(f"{self.url}: asked for a range, got HTTP {r.status}")
            b = r.read()
        if len(b) != n:
            raise SystemExit(f"{self.url}: short range read {len(b)} of {n}")
        self.pos += n
        self.got += n
        return b

    def readinto(self, buf):
        b = self.read(len(buf))
        buf[:len(b)] = b
        return len(b)


def locate(name):
    hits = []
    for f in sorted(os.listdir(INDEX)):
        if f.startswith("part") and f.endswith(".json"):
            d = json.load(open(os.path.join(INDEX, f), encoding="utf-8"))
            hits += [(d["url"], r["name"]) for r in d["rows"] if r["name"].rsplit("/", 1)[-1] == name]
    if len(hits) != 1:
        raise SystemExit(f"{name!r}: found {len(hits)} times in {INDEX}/part*.json")
    return hits[0]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("names", nargs="+")
    ap.add_argument("--dst", default="D:/_sonniss/raw")
    a = ap.parse_args()
    for name in a.names:
        url, member = locate(name)
        out = os.path.join(a.dst, *member.split("/"))
        if os.path.exists(out):
            print("have", member)
            continue
        hf = HttpFile(url)
        with zipfile.ZipFile(io.BufferedReader(hf, buffer_size=1 << 20)) as z:
            info = z.getinfo(member)
            os.makedirs(os.path.dirname(out), exist_ok=True)
            data = z.read(info)   # zipfile checks the CRC
        open(out, "wb").write(data)
        print(f"got {member} ({len(data) / 1e6:.1f} MB, {hf.got / 1e6:.1f} MB read over the network)")


if __name__ == "__main__":
    main()
