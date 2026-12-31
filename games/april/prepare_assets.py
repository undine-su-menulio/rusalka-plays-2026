"""Prepare only copies of the supplied April artwork. Requires Pillow."""
from pathlib import Path
from shutil import copy2
from PIL import Image

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'assets'
ASSETS.mkdir(parents=True, exist_ok=True)
sheet = Image.open(ROOT.parent / 'Апрель персонаж.png').convert('RGBA')
for row in range(3):
    for col in range(4):
        tile = sheet.crop((col * sheet.width // 4, row * sheet.height // 3,
                           (col + 1) * sheet.width // 4, (row + 1) * sheet.height // 3))
        # The supplied transparent areas contain brightly coloured RGB values
        # at alpha 1. Remove only barely visible noise, not painted details.
        tile.putalpha(tile.getchannel('A').point(lambda a: 0 if a < 24 else a))
        box = tile.getbbox()
        if box:
            tile = tile.crop(box)
        tile.thumbnail((284, 338), Image.Resampling.LANCZOS)
        output = Image.new('RGBA', (320, 370))
        output.alpha_composite(tile, ((320 - tile.width) // 2, (370 - tile.height) // 2))
        output.save(ASSETS / f'pose-{row * 4 + col + 1:02}.png', optimize=True)
copy2(ROOT.parent / 'Апрель_Фон.png', ASSETS / 'background.png')
second = Image.open(ROOT.parent / 'Апрель персонаж_2.png').convert('RGBA')
# Seven intact cells; the two damaged cells in the bottom row are not used.
for i, (row, col) in enumerate([(0, 0), (0, 1), (0, 2), (1, 0), (1, 1), (1, 2), (2, 0)], 13):
    tile = second.crop((col * second.width // 3, row * second.height // 3,
                        (col + 1) * second.width // 3, (row + 1) * second.height // 3))
    tile.putalpha(tile.getchannel('A').point(lambda a: 0 if a < 24 else a))
    box = tile.getbbox()
    if box:
        tile = tile.crop(box)
    tile.thumbnail((300, 350), Image.Resampling.LANCZOS)
    output = Image.new('RGBA', (320, 370))
    output.alpha_composite(tile, ((320 - tile.width) // 2, (370 - tile.height) // 2))
    output.save(ASSETS / f'pose-{i:02}.png', optimize=True)
fonts = ASSETS / 'fonts'
fonts.mkdir(exist_ok=True)
source_fonts = ROOT.parent / 'Декабрь' / 'assets' / 'fonts'
for font in source_fonts.iterdir():
    if font.suffix.lower() in ('.ttf', '.txt'):
        copy2(font, fonts / font.name)
copy2(ROOT.parent / 'Октябрь' / 'typography.css', ROOT / 'typography.css')
print('Prepared 19 poses, background, local fonts and typography.')
