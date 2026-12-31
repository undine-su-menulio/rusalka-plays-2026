"""Extract the user's extra-character sheet without changing source RGB."""
from pathlib import Path
import hashlib
import json
from PIL import Image, ImageDraw
from prepare_assets import extract

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / 'Май_Изображения' / 'Май_Дополнительные персонажи.png'
KINDS = ['pigeon', 'butterfly', 'feather', 'sunlight']
ROWS = [0, 300, 540, 780, 1024]
# Measured body pivots, independent of changing wing and feather bounds.
PIVOTS = {
    'pigeon': [(160, 268), (171, 268), (172, 268), (171, 268), (171, 268), (175, 268)],
    'butterfly': [(163, 152), (184, 153), (190, 156), (177, 155), (167, 153), (160, 151)],
    'feather': [(136, 139), (142, 139), (136, 137), (135, 137), (135, 136), (134, 136)],
    'sunlight': [(136, 119)] * 6,
}


def build():
    sheet = Image.open(SOURCE).convert('RGBA')
    records = []
    board = Image.new('RGB', (2112, 1296), '#537781')
    draw = ImageDraw.Draw(board)
    for row, kind in enumerate(KINDS):
        for frame in range(6):
            cell = (frame * 256, ROWS[row], (frame + 1) * 256, ROWS[row + 1])
            cut, crop = extract(sheet.crop(cell))
            anchor = (176, 280) if kind == 'pigeon' else (176, 162)
            pivot = PIVOTS[kind][frame]
            offset = (anchor[0] + crop[0] - pivot[0], anchor[1] + crop[1] - pivot[1])
            canvas = Image.new('RGBA', (352, 324))
            canvas.paste(cut, offset)
            if canvas.getchannel('A').getbbox() in [None]:
                raise ValueError(kind)
            if offset[0] < 4 or offset[1] < 4 or offset[0] + cut.width > 348 or offset[1] + cut.height > 320:
                raise ValueError(f'Clipped frame: {kind} {frame + 1}, {offset}, {cut.size}')
            name = f'find-{kind}-{frame + 1}.webp'
            canvas.save(HERE / 'assets' / name, lossless=True, exact=True)
            records.append(dict(source=SOURCE.name, output=name,
                                source_sha256=hashlib.sha256(SOURCE.read_bytes()).hexdigest(),
                                cell=cell, crop=crop, offset=offset, size=canvas.size,
                                anchor=anchor, processing='alpha-only; native scale'))
            x, y = frame * 352, row * 324
            board.paste(canvas, (x, y), canvas)
            draw.text((x + 8, y + 6), f'{kind} {frame + 1}', fill='white')
    manifest_path = HERE / 'asset-manifest.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    manifest = [r for r in manifest if not r['output'].startswith('find-')] + records
    manifest_path.write_text(json.dumps(manifest, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    board.save(HERE / 'collectibles-review.jpg', quality=95)
    print(f'Prepared {len(records)} extra frames; source unchanged.')


if __name__ == '__main__':
    build()
