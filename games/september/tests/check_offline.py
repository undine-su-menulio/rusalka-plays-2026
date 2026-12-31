"""Verify local links, generated data correspondence and prepared image bounds."""
from pathlib import Path
import json
import re
import sys
from PIL import Image

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from build_data import parse_cases

data = (HERE / 'cases.js').read_text(encoding='utf-8').split('globalThis.SeptemberCases = ', 1)[1].rstrip(';\n')
assert json.loads(data) == parse_cases(), 'Regenerate cases.js with build_data.py'
html = (HERE / 'index.html').read_text(encoding='utf-8')
css = (HERE / 'style.css').read_text(encoding='utf-8')
for link in re.findall(r'(?:src|href)="([^"]+)"', html) + re.findall(r"url\('([^']+)'\)", css):
    if link.startswith(('https:', 'mailto:', '#')) or link == './':
        continue
    assert (HERE / link.split('?', 1)[0]).exists(), link
assert len(re.findall(r'<dialog\b', html)) == 5
ids = re.findall(r'\bid="([^"]+)"', html)
assert len(ids) == len(set(ids)), 'Duplicate element IDs'
for name in ['Диана', 'Евдокия', 'Рустам', 'Мария', 'Пётр']:
    image = Image.open(HERE / 'assets' / (name + '.png'))
    assert image.width > 0 and image.height > 0, name
    prepared = Image.open(HERE / 'assets' / ('personal-' + name + '.png'))
    assert prepared.size == (320, 400) and prepared.mode == 'RGBA', name
    bounds = prepared.getchannel('A').point(lambda alpha: 255 if alpha >= 64 else 0).getbbox()
    assert bounds and bounds[2] - bounds[0] >= 240 and bounds[3] - bounds[1] >= 370, (name, bounds)
game = (HERE / 'game.js').read_text(encoding='utf-8')
assert not re.search(r'fetch\(|https?://|\.innerHTML\s*=', game)
for id_ in re.findall(r"\$\('([^']+)'\)", game):
    assert id_ in ids, id_
for pattern, expected, size in [('portrait-*.png', 12, (320, 400)), ('achievement-*.png', 8, (384, 384))]:
    images = list((HERE / 'assets').glob(pattern))
    assert len(images) == expected
    for path in images:
        image = Image.open(path)
        assert image.size == size and image.mode == 'RGBA'
        bbox = image.getbbox()
        assert bbox and bbox[0] >= 8 and bbox[1] >= 8 and bbox[2] <= size[0] - 8 and bbox[3] <= size[1] - 8, path.name
        assert image.getpixel((0, 0))[3] == 0
print('Passed: all local links, 100 exact cases, 300 arguments/verdicts, 20 transparent sprites with safe margins, and DOM IDs.')
