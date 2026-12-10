"""py sheet.py out.png cols w h img1 img2 ...  - a contact sheet (debug helper for UC-SBF13 evidence)"""
import sys
from PIL import Image
out, cols, w, h, *ims = sys.argv[1:]; cols, w, h = int(cols), int(w), int(h)
rows = (len(ims) + cols - 1) // cols; o = Image.new('RGB', (cols * w, rows * h))
for i, p in enumerate(ims): o.paste(Image.open(p).convert('RGB').resize((w, h)), ((i % cols) * w, (i // cols) * h))
o.save(out); print(out)
