"""Compare original croup outlines and prepared alpha at native coordinates."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from prepare_assets import HORSE_CELLS, cutout

sheet = Image.open(HERE.parent / 'Март_Лошадь_5.png').convert('RGB')
board = Image.new('RGB', (2400, 5 * 240), '#345463')
draw = ImageDraw.Draw(board)
# These windows include only the top of the haunches, in source-cell space.
WINDOWS = {'standing': (220, 140, 400, 240), 'angry': (170, 260, 350, 360),
           'happy': (310, 135, 490, 235), 'curious': (390, 110, 570, 210),
           'away': (130, 90, 310, 190)}
for row, (pose, bounds) in enumerate(HORSE_CELLS.items()):
    cell = sheet.crop(bounds)
    window = WINDOWS[pose]
    # Cutout returns cropped pixels; its RGB allows locating the crop exactly.
    import cv2
    variants = [cell.convert('RGBA')]
    for restore in (False, True):
        cut = cutout(cell, horse_pose=pose, light_coat=True, dappled_croup=restore)
        match = cv2.matchTemplate(np.array(cell), np.array(cut)[:, :, :3], cv2.TM_SQDIFF)
        _, _, offset, _ = cv2.minMaxLoc(match)
        canvas = Image.new('RGBA', cell.size)
        canvas.paste(cut, offset)
        variants.append(canvas)
    for column, image in enumerate(variants):
        image = image.crop(window).resize((720, 400))
        # Show only upper 200px of the 4x crop (50 native pixels).
        image = image.crop((0, 0, 720, 200))
        x, y = column * 800, row * 240
        board.paste(image, (x + 40, y + 30), image)
        draw.text((x + 8, y + 4), f'{pose} / {("source", "before", "restored")[column]} / {window}', fill='white')
        for xx in range(window[0], window[2], 20):
            px = x + 40 + (xx - window[0]) * 4
            draw.text((px, y + 18), str(xx), fill='white')
        for yy in range(window[1], window[1] + 50, 10):
            draw.text((x + 4, y + 30 + (yy - window[1]) * 4), str(yy), fill='white')
board.save(HERE / 'dappled-croup-review.jpg', quality=98)
