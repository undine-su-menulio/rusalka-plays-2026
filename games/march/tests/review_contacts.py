"""Diagnostic board from supplied sprites using contacts.js native anchors."""
from pathlib import Path
import re
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parents[1]


def main():
    source = (HERE / 'contacts.js').read_text(encoding='utf-8')
    hero_points = {key: (pose, int(x), int(y)) for key, pose, x, y in re.findall(
        r"(hand|stroke|comb): \{ pose: '([^']+)', point: \[(\d+), (\d+)\]", source)}
    rows = re.findall(r'(\d): \{ hand: \[(\d+), (\d+)\], stroke: \[(\d+), (\d+)\], comb: \[(\d+), (\d+)\]', source)
    width, height = 800, 450
    board = Image.new('RGB', (width * 3, height * 5), '#edf1e7')
    labels = ImageDraw.Draw(board)
    for row, values in enumerate(rows):
        horse_id, *coordinates = map(int, values)
        for column, action in enumerate(['hand', 'stroke', 'comb']):
            tx, ty = coordinates[column * 2:column * 2 + 2]
            pose, hx, hy = hero_points[action]
            horse_scale = height * .77 / 540
            person_scale = height * .64 / 510
            horse_x, horse_y = width * .26, height * .16
            gap = 13 * person_scale + 2 if action == 'hand' else 0
            person_x = horse_x + tx * horse_scale - hx * person_scale - gap
            person_y = horse_y + ty * horse_scale - hy * person_scale
            image = Image.open(HERE / 'assets/background-1.webp').convert('RGBA').resize((width, height))
            for name, x, y, scale in [(f'horse-{horse_id}-happy', horse_x, horse_y, horse_scale),
                                       (f'hero-{pose}', person_x, person_y, person_scale)]:
                sprite = Image.open(HERE / f'assets/{name}.webp')
                sprite = sprite.resize((round(sprite.width * scale), round(sprite.height * scale)), Image.Resampling.LANCZOS)
                image.alpha_composite(sprite, (round(x), round(y)))
            board.paste(image.convert('RGB'), (column * width, row * height))
            labels.text((column * width + 12, row * height + 12), f'{horse_id} / {action}', fill='#304b3b')
    board.save(HERE / 'contact-review.jpg', quality=94)


if __name__ == '__main__':
    main()
