"""Prepare only supplied May artwork. Originals are read-only; no color keying."""
from pathlib import Path
import hashlib
import json
import shutil

import cv2
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / 'Май_Изображения'
POSES = ['sit', 'stand', 'run-1', 'run-2', 'run-3', 'run-4', 'prepare',
         'jump', 'double', 'apex', 'fall', 'land', 'compress', 'brake', 'mishap']
PLATFORMS = [(330, 0, 695, 211), (820, 0, 1440, 212), (40, 214, 610, 417),
             (610, 236, 1175, 419), (1176, 214, 1733, 418), (433, 492, 708, 617),
             (925, 433, 1345, 617), (171, 623, 1604, 859)]


def extract(image):
    rgba = np.array(image.convert('RGBA'))
    # Background veil is alpha 0–12; white fur and pearls have high alpha.
    # Never key by RGB: white/blue artwork stays intact.
    alpha = np.clip((rgba[:, :, 3].astype(float) - 16) / 232, 0, 1)
    count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > .4).astype('uint8'))
    if count < 2:
        raise ValueError('Empty artwork cell')
    main = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
    near = cv2.dilate((labels == main).astype('uint8'), np.ones((19, 19), 'uint8'))
    rgba[:, :, 3] = np.rint(alpha * near * 255).astype('uint8')
    result = Image.fromarray(rgba)
    bounds = result.getchannel('A').point(lambda a: 255 if a > 20 else 0).getbbox()
    return result.crop(bounds), bounds


def build():
    assets = HERE / 'assets'
    assets.mkdir(parents=True, exist_ok=True)
    manifest = []
    def record(source, output, **kwargs):
        manifest.append(dict(source=source.name, output=output,
                             source_sha256=hashlib.sha256(source.read_bytes()).hexdigest(), **kwargs))
    previews = []
    source = SOURCE / 'Май_Персонаж.png'
    sheet = Image.open(source)
    xs = [0, 325, 635, 980, 1295, 1619]
    ys = [0, 320, 630, 971]
    for i, pose in enumerate(POSES):
        row, col = divmod(i, 5)
        bounds = (xs[col], ys[row], xs[col + 1], ys[row + 1])
        cut, crop = extract(sheet.crop(bounds))
        canvas = Image.new('RGBA', (380, 330))
        offset = ((380 - cut.width) // 2, 312 - cut.height)
        canvas.paste(cut, offset)
        name = f'cat-{pose}.webp'
        canvas.save(assets / name, lossless=True, exact=True)
        record(source, name, cell=bounds, crop=crop, offset=offset, size=canvas.size,
               foot_anchor=[190, 306 if pose == 'sit' else 312], processing='alpha-only; native scale')
        previews.append((pose, canvas))
    source = SOURCE / 'Май_Платформа.png'
    sheet = Image.open(source)
    for i, bounds in enumerate(PLATFORMS, 1):
        cut, crop = extract(sheet.crop(bounds))
        name = f'platform-{i}.webp'
        cut.save(assets / name, lossless=True, exact=True)
        # Contact lies inside the horizontal stone top, not on its rear edge
        # or flowers. All values are measured in the untouched source sheet.
        tops = [60, 61, 271, 271, 272, 530, 468, 684]
        record(source, name, cell=bounds, crop=crop, size=cut.size,
               surface_y=tops[i - 1] - bounds[1] - crop[1])
    for i in range(1, 16):
        source = SOURCE / f'Май_Фон_{i}.png'
        name = f'background-{i}.webp'
        Image.open(source).save(assets / name, quality=91, method=6)
        record(source, name)
    fonts = assets / 'fonts'
    fonts.mkdir(exist_ok=True)
    for name in ['comfortaa-regular.ttf', 'comfortaa-semibold.ttf']:
        shutil.copy2(HERE.parent / 'Март/assets/fonts' / name, fonts / name)
    (HERE / 'asset-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    board = Image.new('RGB', (1900, 1020), '#66878e')
    draw = ImageDraw.Draw(board)
    for i, (label, image) in enumerate(previews):
        x, y = (i % 5) * 380, (i // 5) * 340
        board.paste(image, (x, y + 10), image)
        draw.text((x + 12, y + 5), label, fill='white')
    board.save(HERE / 'character-review.jpg', quality=95)
    from stitch_backgrounds import build as stitch_backgrounds
    stitch_backgrounds()
    from prepare_collectibles import build as prepare_collectibles
    prepare_collectibles()
    print(f'Prepared {len(manifest)} May assets. Originals unchanged.')


if __name__ == '__main__':
    build()
