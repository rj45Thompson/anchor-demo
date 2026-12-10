"""Skip a gate that already passed on exactly these game files (token and time saving, RJ 12-10).

    py void-titan/polish/tools/gate_cache.py NAME -- COMMAND ARGS...

The key is NAME + the command + the md5 of every game file the gates read (void-titan/*.js|mjs|json|html|css, server/, sfx/, fx/, heroes/,
bosses/, clips/, shop/, ui/; polish/out and the caches are left out). If this key PASSED before, it prints "CACHED PASS <when>" and exits 0
without running anything. Otherwise it runs the command, streams its last lines, and records a pass only when it exits 0 - a failure is
never cached, so a red gate always runs again.
"""
import hashlib, json, subprocess, sys, time
from pathlib import Path

GAME = Path(__file__).resolve().parents[2]
STORE = GAME / "polish" / ".gate_cache.json"
DIRS = ["server", "sfx", "fx", "heroes", "bosses", "clips", "shop", "ui", "mods-relay"]


def fingerprint():
    h = hashlib.md5()
    files = [p for p in GAME.glob("*") if p.is_file() and p.suffix in (".js", ".mjs", ".json", ".html", ".css")]
    for d in DIRS:
        if (GAME / d).is_dir():
            files += [p for p in (GAME / d).rglob("*") if p.is_file() and "node_modules" not in p.parts]
    for p in sorted(files):
        h.update(str(p.relative_to(GAME)).encode()); h.update(p.read_bytes())
    return h.hexdigest()


def main():
    if "--" not in sys.argv or sys.argv.index("--") < 2:
        print(__doc__); sys.exit(2)
    name = sys.argv[1]; cmd = sys.argv[sys.argv.index("--") + 1:]
    key = name + "|" + " ".join(cmd) + "|" + fingerprint()
    store = json.loads(STORE.read_text(encoding="utf-8")) if STORE.exists() else {}
    if key in store:
        print(f"CACHED PASS {name} ({store[key]}): no game file changed since it passed"); return
    p = subprocess.run(cmd, cwd=GAME.parent, capture_output=True, text=True, encoding="utf-8", errors="replace")
    out = (p.stdout + p.stderr).strip().splitlines()
    print("\n".join(out[-6:]))
    if p.returncode == 0:
        store = {k: v for k, v in store.items() if not k.startswith(name + "|")}; store[key] = time.strftime("%Y-%m-%d %H:%M")
        STORE.write_text(json.dumps(store, indent=1), encoding="utf-8")
    sys.exit(p.returncode)


if __name__ == "__main__":
    main()
