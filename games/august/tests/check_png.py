"""Validate PNG downloads: python tests/check_png.py [--whole] 1 path.png [4 path.png]."""
import sys
from pathlib import Path
from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent


def check(number, filename, whole=False):
    with Image.open(ROOT / f'assets/Август_Изображение_{number}.png') as source:
        portrait = source.height > source.width
        original = source.convert('RGB')
    cols, rows = (6, 8) if portrait else (8, 6)
    size, gap, frame = 180, 6, 16
    width, height = cols * size + (cols - 1) * gap + frame * 2, rows * size + (rows - 1) * gap + frame * 2
    if whole:
        width, height = original.size
    with Image.open(filename) as downloaded:
        assert downloaded.format == 'PNG', 'Not a PNG file'
        downloaded.load()  # Decode the whole file; reject truncated/corrupt downloads.
        assert downloaded.size == (width, height + 150), 'Wrong dimensions'
        image = downloaded.convert('RGB')
        if whole:
            assert ImageChops.difference(image.crop((0, 0, width, height)), original).getbbox() is None, 'Whole artwork pixels changed'
        else:
            assert image.getpixel((0, 0)) == (185, 172, 142), 'Missing tiled board frame'
            for index in range(cols * rows):
                with Image.open(ROOT / f'assets/prepared/{number}/{cols}x{rows}/{index}.webp') as tile:
                    expected = tile.convert('RGB').getpixel((size // 2, size // 2))
                x, y = frame + (index % cols) * (size + gap) + size // 2, frame + (index // cols) * (size + gap) + size // 2
                actual = image.getpixel((x, y))
                assert max(abs(a - b) for a, b in zip(expected, actual)) <= 16, f'Wrong tile {index}; allow subtle glaze highlight'
        # Both caption levels must contain actual painted text.
        for top, bottom, label in [(20, 78, 'title'), (85, 135, 'name and date')]:
            area = image.crop((40, height + top, width - 40, height + bottom))
            dark = area.convert('L').point(lambda value: 255 if value < 160 else 0)
            assert dark.getbbox() is not None, f'Missing {label} in downloaded PNG'
    print(f'PASS: panel {number}: valid PNG {image.width}x{image.height}, '
          f'{"whole original unchanged" if whole else "48 correct glazed game tiles"}, visible title and name/date line.')


if __name__ == '__main__':
    args = sys.argv[1:]
    whole = '--whole' in args
    if whole:
        args.remove('--whole')
    if len(args) < 2 or len(args) % 2:
        raise SystemExit(__doc__)
    for index in range(0, len(args), 2):
        check(int(args[index]), args[index + 1], whole)
