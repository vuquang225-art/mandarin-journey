"""Render PNG app icons (PWA / iOS home screen) from the 中 logo. Needs Pillow and a Kai font."""
import os, sys
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets", "icons")
FONT = next((f for f in [r"C:\Windows\Fonts\STKAITI.TTF", r"C:\Windows\Fonts\msyh.ttc"] if os.path.exists(f)), None)
if not FONT: sys.exit("No CJK font found")
RED = (224, 83, 61)

def icon(size, rounded, glyph_ratio):
    s = size * 4  # supersample
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if rounded: d.rounded_rectangle([0, 0, s - 1, s - 1], radius=int(s * 0.22), fill=RED)
    else: d.rectangle([0, 0, s, s], fill=RED)
    f = ImageFont.truetype(FONT, int(s * glyph_ratio))
    d.text((s / 2, s / 2), "中", font=f, fill="white", anchor="mm")
    img = img.resize((size, size), Image.LANCZOS)
    if not rounded: img = img.convert("RGB")
    return img

for name, size, rounded, ratio in [("icon-192.png", 192, True, .62), ("icon-512.png", 512, True, .62),
                                   ("maskable-512.png", 512, False, .48), ("apple-touch-icon.png", 180, False, .6)]:
    icon(size, rounded, ratio).save(os.path.join(OUT, name), optimize=True)
    print("wrote", name)
