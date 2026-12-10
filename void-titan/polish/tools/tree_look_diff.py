"""Masked diff for tree_look.py output: pixels that differ between two builds of the SAME code (the control) are noise (mist, dither, time) and are masked;
what is left between merged and nomerge must be ~0.    py tree_look_diff.py DIR"""
import sys, glob, os
import numpy as np
from PIL import Image
from scipy.ndimage import binary_dilation
d = sys.argv[1]; tot = 0
for f in sorted(glob.glob(f"{d}/merged/*.png")):
    n = os.path.basename(f); L = lambda k: np.asarray(Image.open(f"{d}/{k}/{n}").convert("RGB")).astype(int)
    A, B, C = L("merged"), L("nomerge"), L("nomerge2")
    noise = binary_dilation(np.abs(B - C).max(2) > 3, iterations=2); diff = (np.abs(A - B).max(2) > 3) & ~noise
    print(f"{n[:-4]:18s} noise-masked {100*noise.mean():5.1f}%  merged-vs-nomerge differing px outside noise {diff.sum():6d} ({100*diff.mean():.3f}%)  max {np.abs(A-B).max(2)[~noise].max() if (~noise).any() else 0}"); tot += diff.sum()
print("TOTAL differing px outside noise:", tot)
