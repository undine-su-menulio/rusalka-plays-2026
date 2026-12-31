"""Prepare local July assets without modifying any supplied source artwork."""
from pathlib import Path
from PIL import Image, ImageDraw
import hashlib
import json
import shutil

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent / 'Июль_Отрисовка_Персонажей'
PEOPLE = [
    ('anta', 'Анта', 'Anta'), ('vanessa', 'Ванесса', 'Vanessa'),
    ('derya', 'Дерья Ходжа', 'Derya Hoca'), ('jawad', 'Джавад', 'Jawad'),
    ('can', 'Джан Ходжа', 'Can Hoca'), ('lana', 'Лана', 'Lana'),
    ('madina', 'Мадина', 'Madina'), ('mari', 'Мари', 'Mari'),
    ('maria', 'Мария', 'Maria'), ('mariem', 'Марьем', 'Mariem'),
    ('menna', 'Менна', 'Menna'), ('salma', 'Сальма', 'Salma'),
    ('hana', 'Хана', 'Hana'), ('hafsa', 'Хафса', 'Hafsa'),
    ('sadin', 'Шадин', 'Şadin'), ('seyda', 'Шейда Ходжа', 'Şeyda Hoca'),
    ('enes', 'Энес Ходжа', 'Enes Hoca'),
]
ORIGINS = {
    'anta': ['sn'], 'vanessa': ['de'], 'derya': ['tr'], 'jawad': ['lb'],
    'can': ['tr'], 'lana': ['rs'], 'madina': ['kz'], 'mari': ['ge'],
    'maria': ['ru'], 'mariem': ['tn'], 'menna': ['eg'], 'salma': ['ma'],
    'hana': ['ba'], 'hafsa': ['al'], 'sadin': ['sa', 'sd'],
    'seyda': ['tr'], 'enes': ['tr'],
}
COUNTRIES = {
    'sn': {'ru': 'Сенегал', 'tr': 'Senegal'},
    'de': {'ru': 'Германия', 'tr': 'Almanya'},
    'tr': {'ru': 'Турция', 'tr': 'Türkiye'},
    'lb': {'ru': 'Ливан', 'tr': 'Lübnan'},
    'rs': {'ru': 'Сербия', 'tr': 'Sırbistan'},
    'kz': {'ru': 'Казахстан', 'tr': 'Kazakistan'},
    'ge': {'ru': 'Грузия', 'tr': 'Gürcistan'},
    'ru': {'ru': 'Россия', 'tr': 'Rusya'},
    'tn': {'ru': 'Тунис', 'tr': 'Tunus'},
    'eg': {'ru': 'Египет', 'tr': 'Mısır'},
    'ma': {'ru': 'Марокко', 'tr': 'Fas'},
    'ba': {'ru': 'Босния и Герцеговина', 'tr': 'Bosna-Hersek'},
    'al': {'ru': 'Албания', 'tr': 'Arnavutluk'},
    'sa': {'ru': 'Саудовская Аравия', 'tr': 'Suudi Arabistan'},
    'sd': {'ru': 'Судан', 'tr': 'Sudan'},
}
PLACES = [
    ('waterfall', 'Водопад Гирлевик Шелалеси', 'Водопад Гирлевик', 'Girlevik Şelalesi'),
    ('eksisu', 'Парк минеральных вод Экшису', 'Парк Экшису', 'Ekşisu Mesire Alanı'),
    ('uzungol', 'Озеро Узунгёль в Трабзоне', 'Озеро Узунгёль', 'Uzungöl · Trabzon'),
    ('altintepe', 'Алтын Тепе', 'Алтынтепе', 'Altıntepe'),
    ('cherry', 'Вишнёвый сад на даче декана', 'Вишнёвый сад', 'Dekanın yazlığındaki vişne bahçesi'),
    ('entrance', 'Въезд в университет Erzincan Binali Yıldırım Üniversitesi', 'У ворот университета', 'Erzincan Binali Yıldırım Üniversitesi · Giriş'),
    ('campus', 'Территория университета Erzincan Binali Yıldırım Üniversitesi', 'Университетский парк', 'Erzincan Binali Yıldırım Üniversitesi · Kampüs'),
    ('kemah', 'Кемах', 'Кемах', 'Kemah'),
    ('kemaliye', 'Кемалие', 'Кемалие', 'Kemaliye'),
]


def prepare():
    assets = ROOT / 'assets'
    editorial = ROOT / 'editorial'
    assets.mkdir(parents=True, exist_ok=True)
    editorial.mkdir(exist_ok=True)
    records, people, places = [], [], []
    sheet = Image.new('RGB', (1200, 4 * 250), '#f5eddf')
    draw = ImageDraw.Draw(sheet)
    for i, (slug, ru, tr) in enumerate(PEOPLE + [('ball', 'Мяч', 'Top')]):
        path = SOURCE / f'{ru}.png'
        image = Image.open(path).convert('RGBA')
        alpha = image.getchannel('A')
        bbox = alpha.point(lambda a: 255 if a > 40 else 0).getbbox()
        if not bbox:
            raise ValueError(f'Empty image: {path}')
        image.putalpha(alpha.point(lambda a: 0 if a < 18 else a))
        image = image.crop(bbox)
        # Keep native cropped character resolution for HiDPI and fullscreen.
        # Only the ball is capped; character art is never pre-downsampled.
        if slug == 'ball':
            image.thumbnail((650, 850), Image.Resampling.LANCZOS)
        image.save(assets / f'{slug}.webp', lossless=True, method=4)
        thumb = image.copy()
        thumb.thumbnail((175, 212), Image.Resampling.LANCZOS)
        x, y = i % 6 * 200, i // 6 * 250
        sheet.paste(thumb, (x + (200 - thumb.width)//2, y + 28), thumb)
        draw.text((x + 10, y + 7), slug, fill='#49362e')
        record = {'source': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                  'output': f'{slug}.webp', 'crop': list(bbox), 'size': list(image.size)}
        records.append(record)
        if slug != 'ball':
            people.append({'id': slug, 'ru': ru, 'tr': tr, 'facing': 1, 'countries': ORIGINS[slug]})
    sheet.crop((0, 0, 1200, 750)).save(editorial / 'characters.jpg', quality=92)
    backgrounds = Image.new('RGB', (1000, ((len(PLACES) + 1) // 2) * 305), '#f5eddf')
    draw = ImageDraw.Draw(backgrounds)
    for i, (slug, filename, ru, tr) in enumerate(PLACES):
        path = SOURCE / f'Фон_{filename}.png'
        image = Image.open(path).convert('RGB')
        image.thumbnail((1672, 1000), Image.Resampling.LANCZOS)
        image.save(assets / f'{slug}.webp', quality=92, method=4)
        thumb = image.copy()
        thumb.thumbnail((490, 275), Image.Resampling.LANCZOS)
        x, y = i % 2 * 500, i // 2 * 305
        backgrounds.paste(thumb, (x, y + 25))
        draw.text((x + 10, y + 5), slug, fill='#49362e')
        places.append({'id': slug, 'ru': ru, 'tr': tr})
        records.append({'source': path.name, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(),
                        'output': f'{slug}.webp', 'size': list(image.size)})
    backgrounds.save(editorial / 'backgrounds.jpg', quality=92)
    fonts = assets / 'fonts'
    fonts.mkdir(exist_ok=True)
    for weight in ['regular', 'semibold', 'bold']:
        shutil.copy2(ROOT.parent/'Январь'/'assets'/'fonts'/f'comfortaa-{weight}.ttf', fonts/f'comfortaa-{weight}.ttf')
    shutil.copy2(ROOT.parent/'Июнь'/'assets'/'fonts'/'Comfortaa-OFL.txt', fonts/'Comfortaa-OFL.txt')
    (editorial/'assets.json').write_text(json.dumps(records, ensure_ascii=False, indent=2)+'\n', encoding='utf-8')
    data = {'people': people, 'places': places, 'countries': COUNTRIES}
    (ROOT/'data.js').write_text('window.JULY_DATA = '+json.dumps(data, ensure_ascii=False, indent=2)+';\n', encoding='utf-8')
    print(f'Prepared {len(PEOPLE)} characters, ball, {len(PLACES)} backgrounds; originals unchanged.')


if __name__ == '__main__':
    prepare()
