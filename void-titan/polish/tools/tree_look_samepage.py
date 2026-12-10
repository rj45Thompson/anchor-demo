"""Same-page A/B look check (see tree_look.py same_page): py void-titan/polish/tools/tree_look_samepage.py OUTDIR"""
import sys, glob, os
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent)); import tree_look as T
out = Path(sys.argv[1]); out.mkdir(parents=True, exist_ok=True); T.same_page(out); tot = 0
for f in sorted(out.glob("*_before.png")):
    A = np.asarray(Image.open(f).convert("RGB")).astype(int); B = np.asarray(Image.open(str(f).replace("_before", "_after")).convert("RGB")).astype(int); d = np.abs(A - B).max(2)
    print(f"{f.stem[:-7]:20s} px>0 {(d>0).sum():7d}  px>3 {(d>3).sum():7d}  max {d.max()}"); tot += (d > 3).sum()
print("TOTAL px>3:", tot)
