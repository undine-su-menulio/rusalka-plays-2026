import json
import re
import base64
from pathlib import Path
from html.parser import HTMLParser
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent


class Page(HTMLParser):
    def __init__(self):
        super().__init__()
        self.ids = []
        self.links = []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        for key in ['src', 'href']:
            if key in attrs:
                self.links.append(attrs[key])


page = Page()
page.feed((ROOT / 'index.html').read_text(encoding='utf-8'))
assert len(page.ids) == len(set(page.ids)), 'Duplicate DOM IDs'
for link in page.links:
    if re.match(r'https?://|mailto:', link):
        assert link in ['mailto:marikasakowa@gmail.com', 'https://t.me/oilunem'], f'External dependency: {link}'
        continue
    if not link.startswith('#'):
        assert (ROOT / link.split('?')[0]).exists(), link
script = (ROOT / 'game.js').read_text(encoding='utf-8') + (ROOT / 'export.js').read_text(encoding='utf-8')
for key in re.findall(r"\$\('([^']+)'\)", script):
    assert key in page.ids, f'Missing DOM ID: {key}'
css = ''.join((ROOT / name).read_text(encoding='utf-8') for name in ['style.css', 'chrome.css', 'workshop.css', 'finish.css'])
for url in re.findall(r"url\(['\"]?([^)'\"]+)", css):
    assert (ROOT / url).exists(), url
data = (ROOT / 'data.js').read_text(encoding='utf-8')
entries = json.loads(data.split('window.AugustArt = ', 1)[1].rstrip(';\n'))
assert len(entries) == len(list((ROOT / 'assets').glob('Август_Изображение_*.png')))
tiles = 0
for art in entries:
    export = (ROOT / f"assets/export/{art['id']}.js").read_text(encoding='utf-8')
    grids = json.loads(export.split(',', 1)[1].rsplit(');', 1)[0])
    full_export = (ROOT / f"assets/export/full-{art['id']}.js").read_text(encoding='utf-8')
    encoded_full = full_export.split('data:image/png;base64,', 1)[1].split('"', 1)[0]
    assert base64.b64decode(encoded_full) == (ROOT / f"assets/Август_Изображение_{art['id']}.png").read_bytes(), 'Whole export differs from original'
    for grid, encoded_tiles in grids.items():
        cols, rows = map(int, grid.split('x'))
        assert len(encoded_tiles) == cols * rows
        for index, encoded in enumerate(encoded_tiles):
            assert base64.b64decode(encoded.split(',', 1)[1]) == (ROOT / art['base'] / grid / f'{index}.webp').read_bytes(), 'Export tile differs from game tile'
    folder = ROOT / art['base']
    with Image.open(folder / 'full.webp') as full:
        assert full.size == ((1080, 1440) if art['portrait'] else (1440, 1080))
    assert (folder / 'cover.webp').exists()
    assert len(grids) == 3, 'Each artwork must have three export grids'
    for cols, rows in [(4, 3), (8, 6), (12, 9)]:
        if art['portrait']:
            cols, rows = rows, cols
        expected_size = 1440 // max(cols, rows)
        for index in range(cols * rows):
            with Image.open(folder / f'{cols}x{rows}' / f'{index}.webp') as tile:
                assert tile.size == (expected_size, expected_size), (art['id'], index)
            tiles += 1
font = (ROOT / 'assets/export/font.js').read_text(encoding='utf-8').split('base64,', 1)[1].split('"', 1)[0]
assert base64.b64decode(font) == (ROOT / 'assets/fonts/comfortaa-regular.ttf').read_bytes()
print(f'PASS: {len(entries)} pictures, {tiles} square tiles, matching offline tile exports, local fonts, and all DOM IDs.')
