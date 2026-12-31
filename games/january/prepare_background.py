"""Join supplied overlapping Moscow illustrations without editing the originals.

Requires Pillow only. Offsets were checked against shared architectural details;
editorial/analyze_backgrounds.py records the optional OpenCV matching analysis.
"""
from pathlib import Path
import hashlib
import json
from PIL import Image

ROOT = Path(__file__).resolve().parent
ASSETS = ROOT / 'assets'
# Horizontal placements of each next image relative to the preceding original.
SHIFTS = [1947, 1698, 1673, 1944]


def prepare_background():
    first = ROOT.parent / 'Январь_Фон_1.png'
    if not first.exists():
        first = ROOT.parent / 'Январь_Фон.png'
    paths = [first] + [ROOT.parent / f'Январь_Фон_{i}.png' for i in range(2, 6)]
    images = [Image.open(path).convert('RGB') for path in paths]
    assert all(image.height == 724 for image in images), 'Review alignment if source dimensions change.'
    assert [image.width for image in images] == [2172, 2172, 2172, 2172, 2003], 'Review alignment if source dimensions change.'
    panorama = images[0].copy()
    placements = [0]
    joins = []
    for index, (image, shift) in enumerate(zip(images[1:], SHIFTS), 1):
        x = placements[-1] + shift
        overlap = panorama.width - x
        # Match the same building once, rather than keeping two copies. A short
        # feather around the middle of the overlap smooths paper/colour variation.
        centre = overlap // 2
        feather = min(96, overlap // 2)
        start = centre - feather // 2
        gradient = Image.new('L', (overlap, 1))
        gradient.putdata([round(255 * max(0, min(1, (p-start)/feather))) for p in range(overlap)])
        mask = gradient.resize((overlap, image.height))
        seam = Image.composite(image.crop((0, 0, overlap, image.height)),
                               panorama.crop((x, 0, panorama.width, image.height)), mask)
        result = Image.new('RGB', (x + image.width, image.height))
        result.paste(panorama, (0, 0))
        result.paste(image, (x, 0))
        result.paste(seam, (x, 0))
        panorama = result
        placements.append(x)
        joins.append({'between':[index,index+1], 'overlapRemoved':overlap,
                      'cutX':x+centre, 'featherPixels':feather})
    ASSETS.mkdir(exist_ok=True)
    panorama.save(ASSETS / 'moscow-panorama.webp', quality=94, method=6)
    report = {'size':list(panorama.size), 'placements':placements, 'joins':joins,
              'sources':[{'file':path.name,'sha256':hashlib.sha256(path.read_bytes()).hexdigest()} for path in paths]}
    (ROOT/'editorial'/'background-stitch.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    # Inspectable strips show each transition at a useful size without shrinking
    # the entire long panorama beyond recognition.
    sheet = Image.new('RGB', (1000, 4*362), '#f0ece8')
    for row, join in enumerate(joins):
        cut = join['cutX']
        sample = panorama.crop((cut-750, 0, cut+750, panorama.height))
        sample = sample.resize((1000,362), Image.Resampling.LANCZOS)
        sheet.paste(sample, (0,row*362))
    sheet.save(ROOT/'editorial'/'background-joins.jpg', quality=94)
    overview = panorama.copy()
    overview.thumbnail((2500,724),Image.Resampling.LANCZOS)
    overview.save(ROOT/'editorial'/'background-overview.jpg',quality=94)
    print(f'Prepared 5-part Moscow panorama: {panorama.width} x {panorama.height}; removed overlaps: {[j["overlapRemoved"] for j in joins]}')


if __name__ == '__main__':
    prepare_background()
