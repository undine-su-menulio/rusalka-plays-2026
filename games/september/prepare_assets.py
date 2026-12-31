"""Cut supplied September artwork; never modify source images.

Requires Pillow, numpy and scipy. Background removal is border-connected:
cream areas enclosed by drawn outlines (pages, faces, clothing) are preserved.
"""
from pathlib import Path
import json
from shutil import copy2

import numpy as np
from PIL import Image, ImageDraw
from scipy.ndimage import binary_propagation, label

HERE = Path(__file__).resolve().parent
ASSETS = HERE / 'assets'
ASSETS.mkdir(exist_ok=True)


def cut_subject(tile, background, tolerance, size, single_subject=False):
    tile = tile.convert('RGBA')
    rgb = np.asarray(tile)[..., :3].astype(float)
    alpha = np.asarray(tile)[..., 3].copy()
    distance = np.linalg.norm(rgb - np.array(background), axis=2)
    candidate = (distance < tolerance) | (alpha < 32)
    seeds = np.zeros_like(candidate)
    seeds[0, :] = candidate[0, :]
    seeds[-1, :] = candidate[-1, :]
    seeds[:, 0] = candidate[:, 0]
    seeds[:, -1] = candidate[:, -1]
    outside = binary_propagation(seeds, mask=candidate)
    alpha[outside] = 0
    alpha[alpha < 32] = 0
    if single_subject:
        components, count = label(alpha > 0)
        assert count
        sizes = np.bincount(components.ravel())
        sizes[0] = 0
        alpha[components != sizes.argmax()] = 0
    tile.putalpha(Image.fromarray(alpha))
    bbox = tile.getbbox()
    assert bbox, 'Empty crop'
    tile = tile.crop(bbox)
    tile.thumbnail((size[0] - 24, size[1] - 24), Image.Resampling.LANCZOS)
    result = Image.new('RGBA', size)
    result.alpha_composite(tile, ((size[0] - tile.width) // 2, (size[1] - tile.height) // 2))
    return result, bbox


def main():
    manifest = {'sources_untouched': True, 'assets': []}
    for name, source in [('menu', 'Сентябрь_Фон.png'),
                         ('desk', 'Сентябрь_Фон_Рабочий стол.png'),
                         ('evening', 'Сентябрь_Фон_Вечер.png')]:
        image = Image.open(HERE.parent / source).convert('RGB')
        image.save(ASSETS / f'{name}.webp', quality=92, method=6)
        manifest['assets'].append({'file': f'{name}.webp', 'source': source, 'crop': None})

    sheet = Image.open(HERE.parent / 'Сентябрь_Иллюстрации.png')
    icons = []
    for row in range(2):
        for col in range(4):
            box = (round(col * sheet.width / 4), round(row * sheet.height / 2),
                   round((col + 1) * sheet.width / 4), round((row + 1) * sheet.height / 2))
            tile, bbox = cut_subject(sheet.crop(box), (243, 234, 215), 30, (384, 384))
            filename = f'achievement-{row * 4 + col + 1:02}.png'
            tile.save(ASSETS / filename, optimize=True)
            icons.append(tile)
            manifest['assets'].append({'file': filename, 'cell': box, 'subject_bbox': bbox})

    sheet = Image.open(HERE.parent / 'Сентябрь_Персонажи.png')
    portraits = []
    # Ignore the ragged outside edge, not any part of the actual portraits.
    xs = [18, 316, 620, 928, 1236]
    ys = [28, 426, 826, 1232]
    for row in range(3):
        for col in range(4):
            box = (xs[col], ys[row], xs[col + 1], ys[row + 1])
            tile, bbox = cut_subject(sheet.crop(box), (246, 230, 207), 32, (320, 400), single_subject=True)
            filename = f'portrait-{row * 4 + col + 1:02}.png'
            tile.save(ASSETS / filename, optimize=True)
            portraits.append(tile)
            manifest['assets'].append({'file': filename, 'cell': box, 'subject_bbox': bbox})

    fonts = ASSETS / 'fonts'
    fonts.mkdir(exist_ok=True)
    for name in ['comfortaa-regular.ttf', 'comfortaa-bold.ttf', 'OFL.txt']:
        copy2(HERE.parent / 'Декабрь' / 'assets' / 'fonts' / name, fonts / name)

    review = Image.new('RGB', (1200, 1130), '#e9dfc8')
    draw = ImageDraw.Draw(review)
    for i, tile in enumerate(icons):
        tile = tile.copy()
        tile.thumbnail((260, 240))
        x, y = (i % 4) * 300, (i // 4) * 260
        review.paste(tile, (x + (300 - tile.width) // 2, y + 10), tile)
        draw.text((x + 12, y + 240), f'Achievement {i + 1:02}', fill='#48372c')
    for i, tile in enumerate(portraits):
        tile = tile.copy()
        tile.thumbnail((175, 270))
        x, y = (i % 6) * 200, 530 + (i // 6) * 300
        review.paste(tile, (x + (200 - tile.width) // 2, y), tile)
        draw.text((x + 12, y + 275), f'Portrait {i + 1:02}', fill='#48372c')
    review.save(HERE / 'asset-review.jpg', quality=92)
    (HERE / 'asset-manifest.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding='utf-8')
    print('Prepared 3 backgrounds, 8 isolated achievements, 12 isolated portraits and local fonts.')


if __name__ == '__main__':
    main()
