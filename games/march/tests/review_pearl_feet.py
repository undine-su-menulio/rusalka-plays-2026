"""Coordinate reference for local cleanup below the pearl horse's hooves."""
from pathlib import Path
import sys
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from prepare_assets import cutout, place, HORSE_CELLS
poses = ['standing', 'angry', 'happy', 'curious', 'away']
board = Image.new('RGB', (1600, 660), '#345463')
draw = ImageDraw.Draw(board)
for i, pose in enumerate(poses):
    image = Image.open(HERE / f'assets/horse-1-{pose}.webp').convert('RGBA').crop((0, 340, 800, 540))
    x, y = (i % 2) * 800, (i // 2) * 220
    board.paste(image, (x, y + 20), image)
    draw.text((x + 8, y + 2), pose, fill='white')
    for xx in range(100, 800, 50):
        draw.line((x + xx, y + 20, x + xx, y + 219), fill='#658087')
        draw.text((x + xx, y + 25), str(xx), fill='white')
    for yy in (400, 450, 480, 500, 520):
        draw.line((x, y + 20 + yy - 340, x + 799, y + 20 + yy - 340), fill='#658087')
        draw.text((x + 4, y + 20 + yy - 340), str(yy), fill='white')
board.save(HERE / 'pearl-feet-coordinates.jpg', quality=98)
detail = Image.new('RGB', (1000, 5 * 200), '#345463')
draw = ImageDraw.Draw(detail)
for i, pose in enumerate(poses):
    image = Image.open(HERE / f'assets/horse-1-{pose}.webp').convert('RGBA').crop((180, 450, 680, 540)).resize((1000, 180))
    detail.paste(image, (0, i * 200 + 20), image)
    draw.text((4, i * 200 + 2), pose, fill='white')
detail.save(HERE / 'pearl-feet-detail.jpg', quality=98)
comparison = Image.new('RGB', (2000, 5 * 200), '#345463')
draw = ImageDraw.Draw(comparison)
sheet = Image.open(HERE.parent / 'Март_Лошадь_1.png')
for i, pose in enumerate(poses):
    original = cutout(sheet.crop(HORSE_CELLS[pose]), existing_alpha=True,
                      horse_pose=pose, light_coat=True)
    if pose == 'angry':
        original = original.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
    original = place(original, (800, 540))
    current = Image.open(HERE / f'assets/horse-1-{pose}.webp').convert('RGBA')
    for column, image in enumerate((original, current)):
        image = image.crop((180, 450, 680, 540)).resize((1000, 180))
        comparison.paste(image, (column * 1000, i * 200 + 20), image)
        draw.text((column * 1000 + 4, i * 200 + 2), f'{pose} / {"before" if column == 0 else "cleaned"}', fill='white')
comparison.save(HERE / 'pearl-hooves-review.jpg', quality=98)
