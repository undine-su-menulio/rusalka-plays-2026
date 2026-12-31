"""Slice the supplied March sheets; never overwrite the source artwork.

Requirements: Pillow, numpy, opencv-python. Cutouts are a first-pass matte,
not newly generated artwork. Contact poses still need in-scene review.
"""
from pathlib import Path
import hashlib
import json
import shutil

import cv2
import numpy as np
from PIL import Image, ImageDraw

from matting import refine_hair
from prepare_endings import build as build_endings
from pearl_hooves import clean_pearl_hooves
from dappled_croup import restore_croup

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent
ASSETS = HERE / 'assets'
HORSE_CELLS = {
    'standing': (0, 0, 495, 512),
    'angry': (495, 0, 995, 512),
    'happy': (995, 0, 1536, 512),
    'curious': (0, 512, 800, 1024),
    'away': (800, 512, 1536, 1024),
}
HERO_POSES = ['standing', 'sit', 'apple', 'carrot', 'stroke-head',
              'stroke-neck', 'comb', 'call', 'hand', 'happy']
ACTION_CELLS = [
    (0, 170, 419, 565), (419, 170, 663, 565),
    (663, 170, 895, 565), (895, 170, 1240, 565),
    (1240, 170, 1518, 565), (1518, 170, 1845, 565),
    (1845, 170, 2172, 565),
]
ACTION_IDS = ['sit', 'apple', 'carrot', 'stroke', 'comb', 'call', 'hand']


def cutout(image, existing_alpha=False, horse_pose=None, light_coat=False, dappled_croup=False):
    rgba = np.array(image.convert('RGBA'))
    rgb = rgba[:, :, :3].copy()
    if existing_alpha:
        # Sheet 3 already has a useful matte; sheet 1 has a residual pale veil.
        alpha = rgba[:, :, 3].astype(float)
        low = 100 if np.percentile(alpha, 15) > 15 else 8
        alpha = np.clip((alpha - low) / (248 - low), 0, 1)
    else:
        h, w = rgb.shape[:2]
        mask = np.full((h, w), cv2.GC_PR_BGD, np.uint8)
        # The outer cell margin is the supplied paper, not part of the subject.
        mask[:4] = mask[-4:] = cv2.GC_BGD
        mask[:, :4] = mask[:, -4:] = cv2.GC_BGD
        lab = cv2.cvtColor(rgb, cv2.COLOR_RGB2LAB).astype(float)
        border = np.concatenate([lab[:6].reshape(-1, 3), lab[-6:].reshape(-1, 3),
                                 lab[:, :6].reshape(-1, 3), lab[:, -6:].reshape(-1, 3)])
        paper = np.median(border, axis=0)
        difference = np.linalg.norm(lab - paper, axis=2)
        mask[difference > 19] = cv2.GC_PR_FGD
        mask[difference > 42] = cv2.GC_FGD
        mask[:4] = mask[-4:] = cv2.GC_BGD
        mask[:, :4] = mask[:, -4:] = cv2.GC_BGD
        cv2.grabCut(rgb, mask, None, np.zeros((1, 65)), np.zeros((1, 65)),
                    5, cv2.GC_INIT_WITH_MASK)
        alpha = np.isin(mask, [cv2.GC_FGD, cv2.GC_PR_FGD]).astype(float)
        alpha = cv2.GaussianBlur(alpha, (3, 3), .45)
    # Ivory/silver highlights are indistinguishable from paper by color alone.
    # Keep their source-alpha/GrabCut silhouette instead of punching holes in
    # luminous locks with the additional paper-color hair key.
    if horse_pose and not light_coat:
        alpha = refine_hair(rgb, alpha, horse_pose)
    if dappled_croup:
        alpha = restore_croup(alpha, horse_pose)
    # Discard isolated remnants of a neighboring cell, not the loose hair
    # immediately surrounding the main figure. Keep the source RGB untouched.
    count, labels, stats, _ = cv2.connectedComponentsWithStats((alpha > .12).astype(np.uint8))
    if count > 1:
        main = 1 + np.argmax(stats[1:, cv2.CC_STAT_AREA])
        neighborhood = cv2.dilate((labels == main).astype(np.uint8), np.ones((11, 11), np.uint8))
        alpha *= neighborhood
    rgba[:, :, 3] = (alpha * 255).astype(np.uint8)
    result = Image.fromarray(rgba)
    bounds = result.getchannel('A').point(lambda v: 255 if v > 28 else 0).getbbox()
    if not bounds:
        raise ValueError('Empty cutout')
    return result.crop(bounds)


def place(image, size):
    """Keep native relative scale between poses, aligned along one baseline."""
    canvas = Image.new('RGBA', size)
    if image.width > size[0] - 16 or image.height > size[1] - 16:
        image.thumbnail((size[0] - 16, size[1] - 16), Image.Resampling.LANCZOS)
    canvas.alpha_composite(image, ((size[0] - image.width) // 2, size[1] - image.height - 8))
    return canvas


def build():
    ASSETS.mkdir(exist_ok=True)
    records = []
    previews = []
    for number in range(1, 6):
        path = SOURCE / f'Март_Лошадь_{number}.png'
        sheet = Image.open(path)
        digest = hashlib.sha256(path.read_bytes()).hexdigest()
        for pose, bounds in HORSE_CELLS.items():
            crop = cutout(sheet.crop(bounds), existing_alpha=number in (1, 3),
                          horse_pose=pose, light_coat=number in (1, 3, 5),
                          dappled_croup=number == 5)
            if pose == 'angry':
                crop = crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            image = place(crop, (800, 540))
            if number == 1:
                image = clean_pearl_hooves(image, pose)
            name = f'horse-{number}-{pose}.webp'
            image.save(ASSETS / name, lossless=True, method=4)
            records.append({'output': name, 'source': path.name, 'crop': bounds,
                            'source_sha256': digest,
                            'matte': 'pearl-local-hooves-v4' if number == 1 else
                            'dappled-local-croup-v4' if number == 5 else
                            'light-coat-conservative-v3' if number == 3 else 'hair-refined-v2'})
            previews.append((f'{number} / {pose}', image))
        background = SOURCE / f'Март_Фон_{number}.png'
        Image.open(background).save(ASSETS / f'background-{number}.webp', quality=94, method=4)
        records.append({'output': f'background-{number}.webp', 'source': background.name,
                        'source_sha256': hashlib.sha256(background.read_bytes()).hexdigest()})
    path = SOURCE / 'Март_Отрисованный персонаж.png'
    sheet = Image.open(path)
    digest = hashlib.sha256(path.read_bytes()).hexdigest()
    for index, pose in enumerate(HERO_POSES):
        row, column = divmod(index, 5)
        bounds = (round(column * sheet.width / 5), row * 512,
                  round((column + 1) * sheet.width / 5), (row + 1) * 512)
        # The seated skirt slightly crosses the nominal column boundary.
        if pose == 'sit':
            bounds = (280, 0, 615, 512)
        elif pose == 'stroke-neck':
            bounds = (0, 512, 320, 1024)
        crop = cutout(sheet.crop(bounds))
        image = place(crop, (320, 510))
        name = f'hero-{pose}.webp'
        image.save(ASSETS / name, lossless=True, method=4)
        records.append({'output': name, 'source': path.name, 'crop': bounds,
                        'source_sha256': digest, 'matte': 'first-pass'})
        previews.append((f'hero / {pose}', image))
    path = SOURCE / 'Март_Действия.png'
    sheet = Image.open(path)
    for action, bounds in zip(ACTION_IDS, ACTION_CELLS):
        crop = sheet.crop(bounds)
        crop.thumbnail((360, 240), Image.Resampling.LANCZOS)
        crop.save(ASSETS / f'action-{action}.webp', lossless=True, method=4)
        records.append({'output': f'action-{action}.webp', 'source': path.name, 'crop': bounds,
                        'source_sha256': hashlib.sha256(path.read_bytes()).hexdigest()})
    fonts = ASSETS / 'fonts'
    fonts.mkdir(exist_ok=True)
    for name in ['comfortaa-regular.ttf', 'comfortaa-semibold.ttf']:
        shutil.copy2(SOURCE / 'Январь' / 'assets' / 'fonts' / name, fonts / name)
    (HERE / 'asset-manifest.json').write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    render_reviews(previews)
    build_endings()
    print(f'Prepared {len(records)} assets; source artwork unchanged. Review asset-review.jpg.')


def render_reviews(previews):
    board = Image.new('RGB', (1500, 7 * 220), '#c4d2c5')
    draw = ImageDraw.Draw(board)
    for index, (label, image) in enumerate(previews):
        row, col = divmod(index, 5)
        thumb = image.copy()
        thumb.thumbnail((290, 190), Image.Resampling.LANCZOS)
        board.paste(thumb, (col * 300 + (300 - thumb.width) // 2, row * 220 + 20), thumb)
        draw.text((col * 300 + 8, row * 220 + 4), label, fill='#233a32')
    board.save(HERE / 'asset-review.jpg', quality=92)
    dark = Image.new('RGB', (2500, 5 * 350), '#345463')
    draw = ImageDraw.Draw(dark)
    for index, (label, image) in enumerate(previews[:25]):
        row, col = divmod(index, 5)
        thumb = image.copy()
        thumb.thumbnail((490, 320), Image.Resampling.LANCZOS)
        dark.paste(thumb, (col * 500 + (500 - thumb.width) // 2, row * 350 + 25), thumb)
        draw.text((col * 500 + 8, row * 350 + 4), label, fill='white')
    dark.save(HERE / 'asset-review-dark.jpg', quality=95)


def build_light_coats(numbers=(1, 3, 5)):
    """Rebuild light coats/golden hair only; leave dark-haired coats untouched."""
    manifest = HERE / 'asset-manifest.json'
    records = json.loads(manifest.read_text(encoding='utf-8'))
    for number in numbers:
        path = SOURCE / f'Март_Лошадь_{number}.png'
        sheet = Image.open(path)
        for pose, bounds in HORSE_CELLS.items():
            crop = cutout(sheet.crop(bounds), existing_alpha=number in (1, 3),
                          horse_pose=pose, light_coat=True, dappled_croup=number == 5)
            if pose == 'angry':
                crop = crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            name = f'horse-{number}-{pose}.webp'
            image = place(crop, (800, 540))
            if number == 1:
                image = clean_pearl_hooves(image, pose)
            image.save(ASSETS / name, lossless=True, method=4)
            record = next(row for row in records if row['output'] == name)
            record['matte'] = ('pearl-local-hooves-v4' if number == 1 else
                               'dappled-local-croup-v4' if number == 5 else 'light-coat-conservative-v3')
    manifest.write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    previews = []
    for record in records:
        name = record['output']
        if name.startswith(('horse-', 'hero-')):
            previews.append((name.removesuffix('.webp'), Image.open(ASSETS / name).convert('RGBA')))
    render_reviews(previews)
    print(f'Rebuilt {len(numbers) * 5} sprites; other assets and originals unchanged.')


if __name__ == '__main__':
    import sys
    if '--pearl-and-dappled' in sys.argv:
        build_light_coats((1, 5))
    elif '--pearl-hooves' in sys.argv:
        build_light_coats((1,))
    elif '--light-coats' in sys.argv:
        build_light_coats()
    else:
        build()
