"""aegis-discs-cover-party: the pack's block shield sprite has a solid teal centre that hid the party. This writes a see-through copy.

    py void-titan/polish/tools/fx_hollow.py

Reads the pack texture (left as it is), scales it 2x with a smooth filter (no stair steps) and keeps the bright ring and band while the
dark centre fill drops to FILL of its alpha. The effect is pointed at the copy by map.tune in fx_map.json (fxtune.js, key 'tex').
"""
from pathlib import Path
from PIL import Image

FX = Path(__file__).resolve().parents[2] / "fx"
SRC, OUT = FX / "T_VFX_Shield_01_Mask_eda3e6.webp", FX / "T_VFX_Shield_01_Mask_hollow.webp"
FILL = 0.12            # share of the pack's alpha the centre fill keeps
DARK, BRIGHT = 100, 170  # green channel: the fill is ~90, the ring and band ~125-240; between the two the alpha is blended


def main():
    im = Image.open(SRC).convert("RGBA")
    px = []
    for y in range(im.height):
        for x in range(im.width):
            r, g, b, a = im.getpixel((x, y))
            k = min(1.0, max(0.0, (g - DARK) / (BRIGHT - DARK)))
            px.append((r, g, b, round(a * (FILL + (1 - FILL) * k))))
    out = Image.new("RGBA", im.size)
    out.putdata(px)
    out.resize((im.width * 2, im.height * 2), Image.LANCZOS).save(OUT, quality=80, alpha_quality=90, method=6)   # small: the download stays under 45 MB
    print("wrote", OUT.name, OUT.stat().st_size, "bytes")


main()
