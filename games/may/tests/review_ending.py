"""Export end-camera artwork crops for visual review without changing sources."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parents[1]
layout = json.loads((HERE / 'background-layout.json').read_text(encoding='utf-8'))
panorama = Image.new('RGB', (layout['width'], 710))
x = 0
for i, width in enumerate(layout['tileWidths']):
    panorama.paste(Image.open(HERE / 'assets' / f'background-{i + 1}.webp'), (x, 0))
    x += width
board = Image.new('RGB', (2400, 710), '#ffffff')
for i, width in enumerate([500, 850, 1600]):
    camera = min(layout['worldWidth'] - width, 19662 - width * .32)
    offset = camera * (layout['width'] - width) / (layout['worldWidth'] - width)
    crop = panorama.crop((round(offset), 0, round(offset) + width, 650))
    draw = ImageDraw.Draw(crop)
    cat_x = 19662 - camera
    draw.ellipse((cat_x - 18, 500, cat_x + 18, 520), fill='turquoise')
    crop.thumbnail((790, 650))
    board.paste(crop, (i * 800, 0))
board.save(HERE / 'ending-camera-review.jpg', quality=95)
