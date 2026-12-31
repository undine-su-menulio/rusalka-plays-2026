"""Compare current light coats with conservative mattes without altering assets."""
from pathlib import Path
import sys
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from prepare_assets import HORSE_CELLS, cutout, place


def main():
    numbers = (2, 3, 4) if '--others' in sys.argv else (1, 5)
    board = Image.new('RGB', (2500, len(numbers) * 2 * 350), '#345463')
    draw = ImageDraw.Draw(board)
    for row, number in enumerate(numbers):
        sheet = Image.open(HERE.parent / f'Март_Лошадь_{number}.png')
        for col, (pose, bounds) in enumerate(HORSE_CELLS.items()):
            old = Image.open(HERE / f'assets/horse-{number}-{pose}.webp').convert('RGBA')
            crop = cutout(sheet.crop(bounds), existing_alpha=number in (1, 3),
                          horse_pose=pose, light_coat=True)
            if pose == 'angry':
                crop = crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            new = place(crop, (800, 540))
            for variant, image in enumerate((old, new)):
                thumb = image.copy()
                thumb.thumbnail((490, 320), Image.Resampling.LANCZOS)
                x, y = col * 500, (row * 2 + variant) * 350
                board.paste(thumb, (x + (500 - thumb.width) // 2, y + 25), thumb)
                draw.text((x + 8, y + 4), f'{number} / {pose} / {"before" if variant == 0 else "conservative"}', fill='white')
    board.save(HERE / ('other-coats-review.jpg' if '--others' in sys.argv else 'light-coats-review.jpg'), quality=95)


if __name__ == '__main__':
    main()
