"""Generate a sample image (examples/sample.png) to try the converter on."""

from pathlib import Path

from PIL import Image, ImageDraw

size = 400
img = Image.new("RGB", (size, size), "black")
draw = ImageDraw.Draw(img)
for r in range(size // 2, 0, -4):
    t = r / (size / 2)
    color = (int(255 * (1 - t)), int(120 + 100 * t), int(255 * t))
    draw.ellipse((size / 2 - r, size / 2 - r, size / 2 + r, size / 2 + r), fill=color)

out = Path(__file__).with_name("sample.png")
img.save(out)
print(f"Wrote {out}")
