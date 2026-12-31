"""Prepare static June artwork; supplied originals are never modified."""
from pathlib import Path
from PIL import Image, ImageDraw
import hashlib
import json
import shutil

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent
ASSETS = ROOT / 'assets'
ITEMS = [
    ('cormorant', 'Баклан'), ('gull', 'Чайка'), ('flying-gull', 'Летящая чайка'),
    ('angler', 'Рыболов'), ('magnolia', 'Магнолия'), ('ticket', 'Билет'),
    ('ferry', 'Пассажирский кораблик'), ('swimmer', 'Пловец'),
    ('sandals', 'Сланцы'), ('flag', 'Турецкий флаг'), ('nazar', 'Назар'),
    ('cargo', 'Торговый корабль'),
]


def prepare():
    ASSETS.mkdir(parents=True, exist_ok=True)
    editorial = ROOT / 'editorial'
    editorial.mkdir(exist_ok=True)
    report = []
    sheet = Image.new('RGB', (1100, 3 * 220), '#ecebe5')
    draw = ImageDraw.Draw(sheet)
    for index, (slug, name) in enumerate(ITEMS + [('loupe', None)]):
        path = SOURCE / (f'Июнь_Персонажи_{name}.png' if name else 'Июнь_Лупа.png')
        image = Image.open(path).convert('RGBA')
        # Generated files contain near-invisible alpha specks far from the
        # subject. Ignore these for cropping and remove only very faint noise.
        alpha = image.getchannel('A')
        bbox = alpha.point(lambda a: 255 if a > 40 else 0).getbbox()
        assert bbox, path
        image.putalpha(alpha.point(lambda a: 0 if a < 16 else a))
        image = image.crop(bbox)
        image.thumbnail((850, 850), Image.Resampling.LANCZOS)
        image.save(ASSETS / f'{slug}.webp', lossless=True, method=6)
        thumb = image.copy()
        thumb.thumbnail((190, 165), Image.Resampling.LANCZOS)
        col, row = index % 5, index // 5
        sheet.paste(thumb, (col * 220 + (220-thumb.width)//2, row*220+30), thumb)
        draw.text((col*220+12, row*220+8), slug, fill='#344841')
        report.append({'source': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                       'alphaBounds': list(bbox), 'output': f'{slug}.webp', 'size': list(image.size)})
    sheet.save(editorial / 'items.jpg', quality=94)
    backgrounds = Image.new('RGB', (1000, 5*305), '#ecebe5')
    draw = ImageDraw.Draw(backgrounds)
    for number in range(1, 6):
        path = SOURCE / ('Июнь_Фон.png' if number == 1 else f'Июнь_Фон_{number}.png')
        image = Image.open(path).convert('RGB')
        image.save(ASSETS / f'background-{number}.webp', quality=94, method=6)
        thumb = image.resize((500, 281), Image.Resampling.LANCZOS)
        # Two-column space reserved for convenient coordinate annotations later.
        backgrounds.paste(thumb, (0,(number-1)*305+24))
        draw.text((12,(number-1)*305+5), f'BACKGROUND {number}', fill='#344841')
        report.append({'source':path.name, 'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),
                       'output':f'background-{number}.webp','size':list(image.size)})
    backgrounds.crop((0,0,500,1525)).save(editorial/'backgrounds.jpg',quality=95)
    fonts = ASSETS / 'fonts'
    fonts.mkdir(exist_ok=True)
    for name in ['regular', 'semibold', 'bold']:
        shutil.copy2(SOURCE/'Январь'/'assets'/'fonts'/f'comfortaa-{name}.ttf', fonts/f'comfortaa-{name}.ttf')
    shutil.copy2(SOURCE/'Апрель'/'assets'/'fonts'/'OFL.txt', fonts/'Comfortaa-OFL.txt')
    (editorial/'assets.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print('Prepared 12 objects, loupe, 5 backgrounds and local fonts.')


if __name__ == '__main__':
    prepare()
