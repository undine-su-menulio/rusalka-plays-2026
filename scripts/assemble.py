"""Copy the twelve local games once, preserving originals and existing target files.

Run from any directory: python -X utf8 scripts/assemble.py
Pillow is required only for the small homepage covers.
"""
import json
import re
import shutil
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT.parent
MONTHS = [
    ('Январь', 'january', 'Навстречу новым историям', 'assets/moscow.webp'),
    ('Февраль', 'february', 'Тепло внутри', 'assets/Фон_Новый_2.png'),
    ('Март', 'march', 'Дикие лошади', 'assets/background-1.webp'),
    ('Апрель', 'april', 'Найди равновесие', 'assets/background.png'),
    ('Май', 'may', 'Кошачьими тропами', 'assets/background-1.webp'),
    ('Июнь', 'june', 'Секреты Босфора', 'assets/background-1.webp'),
    ('Июль', 'july', 'На одной волне', 'assets/entrance.webp'),
    ('Август', 'august', 'Расписной август', 'assets/prepared/1/full.webp'),
    ('Сентябрь', 'september', 'Право на баллы', 'assets/menu.webp'),
    ('Октябрь', 'october', 'Общий ритм', 'assets/background.png'),
    ('Ноябрь', 'november', 'Город говорит', 'assets/intro-background.png'),
    ('Декабрь', 'december', 'Согрей декабрь', 'assets/background.png'),
]


def run():
    manifest = []
    for number, (month, slug, title, background) in enumerate(MONTHS, 1):
        source, target = SOURCE / month, ROOT / 'games' / slug
        if target.exists():
            raise SystemExit(f'Target already exists; no files overwritten: {target}')
        shutil.copytree(source, target, ignore=shutil.ignore_patterns('__pycache__', '*.pyc', '.git', 'Thumbs.db', '.DS_Store'))
        index = target / 'index.html'
        html = index.read_text(encoding='utf-8')
        # Change only the shared brand link; keep game-specific home controls intact.
        html, count = re.subn(r'(<a\b[^>]*\bclass="[^"]*\bbrand\b[^"]*"[^>]*\bhref=")\./(")', r'\g<1>../../index.html\2', html)
        assert count == 1, f'Expected one brand link in {month}'
        index.write_text(html, encoding='utf-8')
        cover = ROOT / 'assets' / 'months' / f'{slug}.webp'
        cover.parent.mkdir(parents=True, exist_ok=True)
        with Image.open(source / background) as image:
            # Keep the entire recognisable scene; CSS chooses the preview crop.
            image = image.convert('RGB')
            image.thumbnail((800, 600), Image.Resampling.LANCZOS)
            image.save(cover, 'WEBP', quality=85, method=6)
        manifest.append({'number': number, 'month': month, 'slug': slug, 'title': title,
                         'href': f'games/{slug}/index.html', 'cover': f'assets/months/{slug}.webp',
                         'source_background': background})
        print(f'Copied {month} -> games/{slug}')
    fonts = ROOT / 'assets' / 'fonts'
    fonts.mkdir(parents=True, exist_ok=True)
    for name in ['comfortaa-regular.ttf', 'comfortaa-semibold.ttf', 'comfortaa-bold.ttf', 'OFL.txt']:
        source = SOURCE / 'Август' / 'assets' / 'fonts' / name
        if source.exists():
            shutil.copy2(source, fonts / name)
    (ROOT / 'months.json').write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print('All source folders left unchanged. No git operations or uploads performed.')


if __name__ == '__main__':
    run()
