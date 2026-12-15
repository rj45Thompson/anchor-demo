#!/usr/bin/env python3
"""Link and asset checker for a GitHub Pages repo. Standard library only.

    python check_links.py                    local paths and history
    python check_links.py --external         plus every outside URL over HTTP
    python check_links.py --live             plus removed/moved paths on the live site
    python check_links.py --repo PATH        another repo (default: the current one)

Three result lists:
  BROKEN    a real link (HTML attribute, markdown link, CSS url, import) with no target
  MAYBE     a path-like string in JS or JSON with no target: read it before changing it
  GONE      a URL that existed in git history and no longer resolves

Exit code 1 when BROKEN or GONE is not empty.
"""
import argparse, concurrent.futures as cf, html, json, os, posixpath, re, subprocess, sys
import urllib.error, urllib.parse, urllib.request

UA = "link-checker/1.0"
SKIP_SOURCE = re.compile(r"(\.min\.js$|(^|/)(node_modules|vendor|third_party|emsdk)/|(^|/)licen[cs]e[^/]*$|\.jsonl$)", re.I)
# tests and build tools name fixtures and outputs that are not on the site
CODE_ONLY = re.compile(r"(^|/)(tests?|tools|checks|harness_scripts)/|\.test\.m?js$|\.browser\.mjs$")
EXT = (r"html?|md|js|mjs|css|json|png|jpe?g|webp|gif|svg|ico|mp3|ogg|wav|m4a|mp4|webm|glb|gltf|fbx|obj|"
       r"wasm|zip|pdf|woff2?|ttf|bin|gz|txt|py|cpp|h|cs|pl|jsonl|mid")
PATHISH = re.compile(r"^(?:(?:\.{1,2}/|/)?(?:[\w\-.%@+]+/)*[\w\-.%@+ ]*[\w\-%@+]\.(?:" + EXT +
                     r")|(?:\.{1,2}/)+(?:[\w\-.]+/)*)(?:[?#][^\s]*)?$", re.I)
NOT_A_LINK = re.compile(r"^(data:|blob:|mailto:|javascript:|tel:|about:|chrome:|ws:|wss:|#$)", re.I)
LOCALHOST = re.compile(r"^https?://(localhost|127\.|0\.0\.0\.0|\[::1\]|192\.168\.|10\.|[^/]*\.(local|test|example|invalid)\b|(www\.)?example\.(com|org|net))", re.I)
NAMESPACE = re.compile(r"^https?://(www\.w3\.org/(19|20)\d\d/|schemas\.|purl\.org/|ns\.adobe\.com)", re.I)


# prefixes that code adds to, not pages a reader opens
BASE_URLS = re.compile(r"^https?://(fonts\.(googleapis|gstatic)\.com/?$|api\.anthropic\.com(/v1/messages)?$|api\.github\.com/repos/$|"
                       r"[\w\-]+\.tami-play\.workers\.dev/?$|[\w\-]+\.tail\w+\.ts\.net|rj45thompson\.github\.io/anchor-demo-shards/shards/$|"
                       r"opengameart\.org/sites/default/files/$|upload\.wikimedia\.org/wikipedia/commons/$)", re.I)
# in JSON only these keys hold links; the rest are notes about where data came from
JSON_LINK = re.compile(r"""["'](?:href|url|src|page|link|thumb|img|image|poster|model|glb|audio|video|icon|start_url)["']\s*:\s*$""", re.I)


def git(repo, *args):
    env = {k: v for k, v in os.environ.items() if k != "GIT_EXEC_PATH"}
    return subprocess.run(["git", "-C", repo, "-c", "core.quotepath=off", *args], env=env,
                          capture_output=True, check=True).stdout.decode("utf-8", "replace")


class Site:
    def __init__(self, repo):
        self.repo = git(repo, "rev-parse", "--show-toplevel").strip()
        # staged and new files count, so a fix can be checked before it is committed
        listed = git(self.repo, "ls-files", "-z", "--cached", "--others", "--exclude-standard").split("\0")
        self.files = {p for p in listed if p and os.path.exists(os.path.join(self.repo, p))}
        self.dirs = {""}
        for f in self.files:
            while "/" in f:
                f = f.rsplit("/", 1)[0]
                self.dirs.add(f)
        self.jekyll = ".nojekyll" not in self.files
        m = re.search(r"github\.com[:/]([^/]+)/(.+?)(?:\.git)?\s*$", git(self.repo, "remote", "get-url", "origin"))
        self.owner, self.name = (m.group(1), m.group(2)) if m else ("", "")
        self.base = "https://%s.github.io/%s/" % (self.owner.lower(), self.name)

    def read(self, path):
        with open(os.path.join(self.repo, path), "rb") as f:
            return f.read().decode("utf-8", "replace")

    def hidden(self, path):
        """Jekyll does not publish names that start with _ . # or ~."""
        return self.jekyll and any(s[:1] in "_.#~" for s in path.split("/") if s)

    def resolve(self, path):
        """Repo file that the site serves for this path, or None."""
        path = path.strip("/")
        if self.hidden(path):
            return None
        if path in self.files:
            return path
        if path in self.dirs:
            for index in ("index.html", "index.md", "README.md"):
                p = posixpath.join(path, index)
                if p in self.files and (index == "index.html" or self.jekyll):
                    return p
        if self.jekyll and path.endswith(".html"):
            md = path[:-5] + ".md"
            if md in self.files:
                return md
            if path.endswith("index.html"):
                md = path[:-10] + "README.md"
                if md in self.files:
                    return md
        return None

    def own_path(self, url):
        """(path, kind) when a URL points back into this repo, else None."""
        u = url.split("#")[0].split("?")[0]
        low = u.lower()
        if low.startswith(self.base.lower()) or low + "/" == self.base.lower():
            return urllib.parse.unquote(u[len(self.base):]), "site"
        m = re.match(r"https?://(?:github\.com/%s/%s/(?:blob|tree)|raw\.githubusercontent\.com/%s/%s)/(?:main|master)/(.*)$"
                     % ((re.escape(self.owner), re.escape(self.name)) * 2), u, re.I)
        if m:
            return urllib.parse.unquote(m.group(1)).strip("/"), "repo"
        return None


def line_of(text, pos):
    return text.count("\n", 0, pos) + 1


def refs_in(path, text):
    """Yield (url, line, strict)."""
    low = path.lower()
    out = []

    def add(m, g=1, strict=True):
        out.append((m.group(g).strip(), line_of(text, m.start(g)), strict))

    if low.endswith((".html", ".htm", ".md")):
        body = text
        if low.endswith(".md"):
            blank = lambda m: re.sub(r"[^\n]", " ", m.group(0))
            body = re.sub(r"(?ms)^[ \t]*(```|~~~).*?^[ \t]*\1[^\n]*$", blank, body)
            body = re.sub(r"`[^`\n]*`", blank, body)
            for m in re.finditer(r"\]\(\s*<?((?:[^()\s<>]|\([^()\s]*\))+)>?(?:\s+\"[^\"]*\")?\s*\)", body):
                add(m)
            for m in re.finditer(r"(?m)^[ ]{0,3}\[[^\]^]+\]:\s+<?([^\s>]+)>?", body):
                add(m)
        # inline scripts are JS: their strings are looser than attributes
        scripts = [(m.start(1), m.end(1)) for m in re.finditer(r"(?is)<script\b[^>]*>(.*?)</script>", body)]
        inside = lambda p: any(a <= p < b for a, b in scripts)
        for m in re.finditer(r"""(?i)(?<![\w.\-])(?:href|src|poster|data-src|data-href|action)\s*=\s*(["'])(.*?)\1""", body):
            if not inside(m.start()):
                add(m, 2)
        for m in re.finditer(r"""(?i)\bsrcset\s*=\s*(["'])(.*?)\1""", body):
            if not inside(m.start()):
                for part in m.group(2).split(","):
                    if part.split():
                        out.append((part.split()[0], line_of(text, m.start()), True))
        for m in re.finditer(r"""url\(\s*(["']?)([^"')]+)\1\s*\)""", body):
            if not inside(m.start()) and PATHISH.match(m.group(2)):
                add(m, 2)
        for m in re.finditer(r"""(?i)http-equiv=["']refresh["'][^>]*url=([^"'>]+)""", body):
            add(m)
    if low.endswith(".css"):
        for m in re.finditer(r"""url\(\s*(["']?)([^"')]+)\1\s*\)""", text):
            add(m, 2)
        for m in re.finditer(r"""@import\s+(["'])([^"']+)\1""", text):
            add(m, 2)
    if low.endswith((".js", ".mjs", ".html", ".htm", ".json")) and not CODE_ONLY.search(path):
        seen_lines = set()
        if not low.endswith(".json"):
            for m in re.finditer(r"""(?:(?m:^|;)\s*(?:import|export)\b[^'"\n;]*?\bfrom\s*|(?m:^)\s*import\s*|\bimport(?:Scripts)?\(\s*|(?m:^)\s*\}\s*from\s*)(["'])((?:\.{1,2}/)[^"'\n$]+)\1""", text):
                add(m, 2)
                seen_lines.add((m.group(2), line_of(text, m.start(2))))
        for m in re.finditer(r"""(["'`])((?:(?!\1)[^\\\n]){2,200})\1""", text):
            s = m.group(2)
            if "${" in s or "*" in s or s.startswith(("http", "data:", "+")) or not PATHISH.match(s):
                continue
            if low.endswith(".json") and not JSON_LINK.search(text[max(0, m.start() - 40):m.start()]):
                continue
            key = (s, line_of(text, m.start(2)))
            # skip what the attribute pass already covers
            if key not in seen_lines and not any(o[:2] == key for o in out):
                add(m, 2, strict=False)
    # every outside URL, wherever it is written
    for m in re.finditer(r"""https?://[^\s"'<>`\\\]\[{}|^]+""", text):
        u = m.group(0).rstrip(".,;:!?*")
        while u.endswith(")") and u.count("(") < u.count(")"):
            u = u[:-1].rstrip(".,;:!?*")
        # a research log that says the address failed is the record of it, not a link to fix
        if re.match(r"[^\s\w]{0,2} ?\((HTTP [45]\d\d|host not found|domain not found|domain refuses|the fetch tool|timed out|connection refused)", text[m.end():m.end() + 40]):
            continue
        if "$" in u or "…" in u or u.endswith(("=", "://")) or text[m.end():m.end() + 1] in ("{", "<"):
            continue
        out.append((u, line_of(text, m.start()), True))
    return out


def fetch_curl(url):
    """Second opinion for no-answer URLs: curl uses the system's certificates as a browser does."""
    r = subprocess.run(["curl", "-sIL", "-m", "25", "-A", UA, "-o", os.devnull, "-w", "%{http_code}", url], capture_output=True)
    return int(r.stdout or 0)


def slugs(text, md):
    ids = set(re.findall(r"""\b(?:id|name)\s*=\s*["']([^"']+)["']""", text))
    if md:
        seen = {}
        for h in re.findall(r"(?m)^#{1,6}\s+(.+?)\s*#*\s*$", re.sub(r"(?ms)^```.*?^```", "", text)):
            h = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", h)
            s = re.sub(r"[^\w\- ]", "", re.sub(r"<[^>]+>", "", html.unescape(h)).lower()).replace(" ", "-")
            n = seen.get(s, 0)
            seen[s] = n + 1
            ids.add(s if not n else "%s-%d" % (s, n))
    return ids


def fetch(url):
    """HTTP status of a URL; 0 when no answer."""
    url = urllib.parse.quote(url.split("#")[0], safe=":/?&=%+,;@()!$'*~-._")
    last = 0
    for method in ("HEAD", "GET", "GET"):
        try:
            req = urllib.request.Request(url, method=method, headers={"User-Agent": UA, "Accept": "*/*"})
            with urllib.request.urlopen(req, timeout=20) as r:
                return r.status
        except urllib.error.HTTPError as e:
            last = e.code
        except Exception:
            last = 0
    return last


def fetch_all(urls):
    with cf.ThreadPoolExecutor(12) as pool:
        return dict(zip(urls, pool.map(fetch, urls)))


def check_tree(site):
    broken, maybe, external = [], [], {}
    counts = {"files": 0, "local": 0, "anchors": 0}
    loaders = {}  # script -> folders of the pages that load it: fetch() resolves from the page
    for p in site.files:
        if p.endswith((".html", ".htm")):
            for m in re.finditer(r"""<script[^>]+src=["']([^"'?#]+)""", site.read(p)):
                t = posixpath.normpath(posixpath.join(posixpath.dirname(p), m.group(1)))
                loaders.setdefault(posixpath.dirname(t), set()).add(posixpath.dirname(p))
    id_cache = {}
    # a name that exists somewhere is nearly always a base path plus a file name in code
    tails = set()
    for f in site.files:
        parts = f.split("/")
        tails.update("/".join(parts[i:]) for i in range(len(parts)))
        tails.update("/".join(parts[i:j]) for j in range(1, len(parts)) for i in range(j))
    mapped = set()  # import map names, from every page
    for p in site.files:
        if p.endswith((".html", ".htm")):
            for m in re.finditer(r"""(?is)<script\s+type=["']importmap["'][^>]*>(.*?)</script>""", site.read(p)):
                try:
                    mapped.update(json.loads(m.group(1)).get("imports", {}))
                except ValueError:
                    pass
    for src in sorted(site.files):
        if not src.lower().endswith((".md", ".html", ".htm", ".js", ".mjs", ".json", ".css")) or SKIP_SOURCE.search(src):
            continue
        text = site.read(src)
        counts["files"] += 1
        here = posixpath.dirname(src)
        for url, line, strict in refs_in(src, text):
            where = "%s:%d" % (src, line)
            url = html.unescape(url)
            if not url or NOT_A_LINK.match(url) or "${" in url or "{{" in url or "' +" in url:
                continue
            if url.startswith("//"):
                url = "https:" + url
            if re.match(r"(?i)https?://", url):
                own = site.own_path(url)
                if own:
                    path, kind = own
                    counts["local"] += 1
                    ok = site.resolve(path) if kind == "site" else (path in site.files or path in site.dirs)
                    if not ok:
                        broken.append((where, url, "not in repo"))
                elif not LOCALHOST.match(url) and not NAMESPACE.match(url) and not BASE_URLS.match(url) and re.match(r"(?i)https?://[\w\-]+\.[\w.\-]+", url):
                    external.setdefault(url, []).append(where)
                continue
            if re.match(r"^[a-zA-Z][\w+.\-]*:", url):
                continue
            path, _, frag = url.partition("#")
            path = urllib.parse.unquote(path.split("?")[0])
            counts["local"] += 1
            if path == "":
                target = src
            else:
                if path.startswith("/"):
                    prefix = "/%s/" % site.name
                    bases = [path[len(prefix):] if path.startswith(prefix) else None]
                else:
                    folders = [here]
                    if not strict:
                        d = here
                        while d:
                            d = posixpath.dirname(d)
                            folders.append(d)
                        for k, v in loaders.items():
                            if k == here:
                                folders.extend(v)
                    elif src.endswith((".js", ".mjs")) and not path.startswith("."):
                        folders.extend(loaders.get(here, ()))
                    bases = [posixpath.normpath(posixpath.join(f, path)) for f in folders]
                target = None
                for b in bases:
                    if b is None or b.startswith(".."):
                        continue
                    b = "" if b == "." else b
                    target = site.resolve(b)
                    # GitHub shows folders even with no index page; the site does not
                    if target:
                        break
                if target is None:
                    tail = re.sub(r"^(\.{1,2}/)+", "", path).strip("/")
                    if not strict and (" " in path or tail in tails or tail in site.dirs):
                        continue
                    if url in mapped or any(k.endswith("/") and url.startswith(k) for k in mapped):
                        continue
                    note = "hidden from the site by Jekyll" if any(b in site.files for b in bases if b) else "missing"
                    (broken if strict else maybe).append((where, url, note))
                    continue
            if frag and strict and not site.hidden(src) and target.endswith((".md", ".html")) and not frag.startswith((":~:", "!", "/")):
                if target not in id_cache:
                    body = site.read(target)
                    id_cache[target] = (slugs(body, target.endswith(".md")),
                                        target.endswith(".html") and "location.hash" in body or "<script" in body)
                ids, dynamic = id_cache[target]
                counts["anchors"] += 1
                if urllib.parse.unquote(frag) not in ids and not dynamic and "=" not in frag:
                    broken.append((where, url, "no such anchor"))
    return broken, maybe, external, counts


def old_paths(site, ref):
    """Every path ever committed on ref that the site no longer serves."""
    ever = set(git(site.repo, "log", ref, "-m", "--no-renames", "--pretty=format:", "--name-only", "-z").replace("\n", "\0").split("\0"))
    ever = {p for p in ever if p and not site.hidden(p)}
    removed = sorted(p for p in ever if not site.resolve(p))
    # folder URLs: a folder that once had an index page
    folders = {posixpath.dirname(p) for p in ever if posixpath.basename(p) == "index.html"}
    removed += sorted(f + "/" for f in folders if f and not site.resolve(f))
    moves = {}
    log = git(site.repo, "log", ref, "-M", "--diff-filter=R", "--pretty=format:", "--name-status")
    for row in reversed(log.splitlines()):
        parts = row.split("\t")
        if len(parts) == 3:
            moves[parts[1]] = parts[2]
    for p in list(moves):
        t, seen = moves[p], {p}
        while t in moves and t not in seen and not site.resolve(t):
            seen.add(t)
            t = moves[t]
        moves[p] = t
    return len(ever), removed, moves


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--repo", default=".")
    ap.add_argument("--ref", default="HEAD", help="history to walk for old URLs")
    ap.add_argument("--external", action="store_true")
    ap.add_argument("--live", action="store_true")
    ap.add_argument("--json", help="write the full result here")
    a = ap.parse_args()
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    site = Site(a.repo)
    broken, maybe, external, counts = check_tree(site)
    total, gone, moves = old_paths(site, a.ref)
    print("site %s  jekyll=%s" % (site.base, site.jekyll))
    print("checked: %d source files, %d local refs, %d anchors, %d historic paths, %d outside URLs%s"
          % (counts["files"], counts["local"], counts["anchors"], total, len(external),
             "" if a.external else " (not fetched)"))

    dead, unsure = [], []
    if a.external:
        for url, code in fetch_all(sorted(external)).items():
            if code == 0:
                code = fetch_curl(url)
            if code in (404, 410) or code == 0:
                dead.append((url, code, external[url]))
            elif code >= 400:
                unsure.append((url, code, external[url]))
    live = {}
    if a.live and gone:
        live = fetch_all([site.base + p for p in gone])

    print("\nBROKEN %d" % len(broken))
    for where, url, why in broken:
        print("  %s  %s  (%s)" % (where, url, why))
    print("\nMAYBE %d" % len(maybe))
    for where, url, why in maybe:
        print("  %s  %s  (%s)" % (where, url, why))
    print("\nGONE %d" % len(gone))
    for p in gone:
        print("  %s%s%s" % (p, "  -> " + moves[p] if p in moves else "",
                            "  live=%d" % live[site.base + p] if live else ""))
    if a.external:
        for title, rows in (("DEAD OUTSIDE (404, 410, no answer)", dead), ("REFUSED THE CHECKER (check by hand)", unsure)):
            print("\n%s %d" % (title, len(rows)))
            for url, code, wheres in rows:
                print("  %d %s  [%s%s]" % (code, url, wheres[0], " +%d" % (len(wheres) - 1) if len(wheres) > 1 else ""))
    if a.json:
        with open(a.json, "w", encoding="utf-8") as f:
            json.dump({"broken": broken, "maybe": maybe, "gone": gone, "moves": moves, "dead": dead,
                       "refused": unsure, "live": live, "external": external}, f, indent=1)
    sys.exit(1 if broken or gone or dead else 0)


if __name__ == "__main__":
    main()
