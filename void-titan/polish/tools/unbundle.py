"""Split a browser-saved JSON bundle {name: dataURL} from Downloads into files: unbundle.py bundle.json outdir"""
import json, sys, base64
from pathlib import Path
d = json.load(open(sys.argv[1])); out = Path(sys.argv[2]); out.mkdir(parents=True, exist_ok=True)
for n, u in d.items():
    (out / n).write_bytes(base64.b64decode(u.split(",", 1)[1])); print(out / n)
