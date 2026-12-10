"""Token-saving code lookup for the game (RJ 12-10: "make sure token saving techniques are on and in the loop like Roslyn or code cache").

The game's files are long one-line statements (a line can pass 1,000 characters), so reading a file to find one function costs thousands
of tokens. This answers the usual questions from an index instead, and prints at most WIDTH characters of any line.

    py void-titan/polish/tools/code_index.py find NAME        # where NAME is declared: file:line and a short snippet
    py void-titan/polish/tools/code_index.py grep TEXT [N]    # every line containing TEXT (first N, default 20), snippet around the hit
    py void-titan/polish/tools/code_index.py around FILE LINE [K]   # K lines either side (default 3), each cut to WIDTH around the line's start
    py void-titan/polish/tools/code_index.py list FILE        # the declarations in one file, in order

The index is rebuilt automatically when any game file changed (it keys on every file's size and mtime), so it is never stale.
A miss from `find` means no declaration matched the patterns below - it is UNKNOWN, not ABSENT: try `grep`.
"""
import json, os, re, sys
from pathlib import Path

GAME = Path(__file__).resolve().parents[2]
CACHE = GAME / "polish" / ".code_index.json"
WIDTH = 220
SRC = [p for p in list(GAME.glob("*.js")) + list(GAME.glob("*.mjs")) + list((GAME / "server").glob("*.js")) + list((GAME / "mods-relay").glob("*.js"))]
DECL = re.compile(r"(?:\bfunction\s+([A-Za-z_$][\w$]*)|\bclass\s+([A-Za-z_$][\w$]*)|\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=|"
                  r"(?:^|[,{]\s*)([A-Za-z_$][\w$]*)\s*:\s*(?:\{|\[|\(|function)|^\s*([A-Za-z_$][\w$]*)\s*\([^)]*\)\s*\{)")


def stamp():
    return {str(p.relative_to(GAME)): [p.stat().st_size, int(p.stat().st_mtime)] for p in SRC}


def build():
    st = stamp()
    if CACHE.exists():
        old = json.loads(CACHE.read_text(encoding="utf-8"))
        if old.get("stamp") == st:
            return old
    idx = {}
    for p in SRC:
        rel = str(p.relative_to(GAME)).replace("\\", "/")
        for i, line in enumerate(p.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
            for m in DECL.finditer(line):
                name = next(g for g in m.groups() if g)
                idx.setdefault(name, []).append([rel, i, m.start()])
    out = {"stamp": st, "idx": idx}
    CACHE.write_text(json.dumps(out), encoding="utf-8")
    return out


def lines(rel):
    return (GAME / rel).read_text(encoding="utf-8", errors="replace").splitlines()


def snip(text, at=0):
    a = max(0, at - 40)
    s = text[a:a + WIDTH]
    return ("..." if a else "") + s + ("..." if a + WIDTH < len(text) else "")


def main():
    if len(sys.argv) < 3:
        print(__doc__); sys.exit(2)
    cmd, arg = sys.argv[1], sys.argv[2]
    if cmd == "find":
        hits = build()["idx"].get(arg, [])
        if not hits:
            print(f"UNKNOWN: no declaration of {arg} matched (try: grep {arg})"); sys.exit(1)
        for rel, i, col in hits:
            print(f"{rel}:{i}  {snip(lines(rel)[i - 1], col)}")
    elif cmd == "grep":
        n = int(sys.argv[3]) if len(sys.argv) > 3 else 20; k = 0
        for p in SRC:
            rel = str(p.relative_to(GAME)).replace("\\", "/")
            for i, line in enumerate(p.read_text(encoding="utf-8", errors="replace").splitlines(), 1):
                j = line.find(arg)
                if j >= 0:
                    print(f"{rel}:{i}  {snip(line, j)}"); k += 1
                    if k >= n:
                        print(f"(first {n}; pass a larger N for more)"); return
        if not k:
            print(f"no line contains {arg!r}"); sys.exit(1)
    elif cmd == "around":
        rel, at = arg, int(sys.argv[3]); kk = int(sys.argv[4]) if len(sys.argv) > 4 else 3; L = lines(rel)
        for i in range(max(1, at - kk), min(len(L), at + kk) + 1):
            print(f"{i:5}{'>' if i == at else ' '} {snip(L[i - 1])}")
    elif cmd == "list":
        idx = build()["idx"]; rows = sorted((i, name) for name, hs in idx.items() for r, i, _ in hs if r == arg.replace("\\", "/"))
        for i, name in rows:
            print(f"{arg}:{i}  {name}")
    else:
        print(__doc__); sys.exit(2)


if __name__ == "__main__":
    main()
