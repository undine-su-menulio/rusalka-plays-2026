"""Slice the user-supplied embrace sheet, preserving its RGB and alpha pixels."""
from pathlib import Path
import hashlib
import json

from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / 'Март_Объятия.png'
CELLS = [
    (0, 0, 484, 543),
    (484, 0, 966, 543),
    (966, 0, 1448, 543),
    (0, 543, 490, 1086),
    (490, 543, 966, 1086),
]
SIZE = (520, 580)


def build():
    sheet = Image.open(SOURCE).convert('RGBA')
    if sheet.size != (1448, 1086):
        raise ValueError('Embrace sheet size changed: review crop boundaries before rebuilding.')
    digest = hashlib.sha256(SOURCE.read_bytes()).hexdigest()
    assets = HERE / 'assets'
    assets.mkdir(exist_ok=True)
    records = []
    board = Image.new('RGB', (SIZE[0] * 5, SIZE[1] + 40), '#fbfcf6')
    draw = ImageDraw.Draw(board)
    for number, bounds in enumerate(CELLS, 1):
        crop = sheet.crop(bounds)
        # Equal canvas, native scale, common baseline. No stretching or rematting.
        offset = ((SIZE[0] - crop.width) // 2, 18)
        frame = Image.new('RGBA', SIZE)
        frame.paste(crop, offset)
        name = f'hug-{number}.webp'
        frame.save(assets / name, lossless=True, exact=True, method=6)
        records.append({'output': name, 'horse_id': number, 'source': SOURCE.name,
                        'source_sha256': digest, 'crop': bounds, 'offset': offset,
                        'size': list(SIZE), 'processing': 'crop-only; original RGBA preserved'})
        background = Image.new('RGBA', SIZE, '#fbfcf6')
        background.alpha_composite(frame)
        board.paste(background.convert('RGB'), ((number - 1) * SIZE[0], 40))
        draw.text(((number - 1) * SIZE[0] + 16, 12), f'{number} / hug', fill='#304b3b')
    (HERE / 'ending-manifest.json').write_text(
        json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    board.save(HERE / 'ending-review.jpg', quality=94)
    print('Prepared 5 embrace frames; supplied sheet unchanged.')
    return records


if __name__ == '__main__':
    build()
