"""Prepare supplied October artwork; source files are never modified. Requires Pillow."""
from pathlib import Path
from shutil import copy2
from PIL import Image

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent
ASSETS = ROOT / 'assets'
ASSETS.mkdir(exist_ok=True)
(ASSETS / 'fonts').mkdir(exist_ok=True)
for name in ['comfortaa-regular.ttf', 'comfortaa-semibold.ttf', 'comfortaa-bold.ttf']:
    copy2(SOURCE / 'Ноябрь' / 'assets' / 'fonts' / name, ASSETS / 'fonts' / name)
copy2(SOURCE / 'Ноябрь' / 'assets' / 'fonts' / 'Comfortaa-OFL.txt', ASSETS / 'fonts' / 'OFL.txt')

for kind, label in [('girl', 'девушка'), ('robot', 'робот')]:
    for index in range(1, 7):
        path = SOURCE / f'Октябрь_{label}_{index}.png'
        if path.exists():
            image = Image.open(path).convert('RGBA')
        else:
            sheet = Image.open(SOURCE / 'Октябрь персонаж робот.png').convert('RGBA')
            col, row = (index - 1) % 3, (index - 1) // 3
            image = sheet.crop((col * 512, row * 512, (col + 1) * 512, (row + 1) * 512))
        alpha = image.getchannel('A')
        bounds = alpha.point(lambda value: 255 if value > 60 else 0).getbbox()
        image.putalpha(alpha.point(lambda value: 0 if value < 12 else value))
        image = image.crop(bounds)
        image = image.resize((round(image.width * .5), round(image.height * .5)), Image.Resampling.LANCZOS)
        frame = Image.new('RGBA', (320, 320))
        # Preserve the shorter crouch and lift the airborne pose off the common floor.
        bottom = 266 if index == 6 else 300
        frame.alpha_composite(image, ((320 - image.width) // 2, bottom - image.height))
        frame.save(ASSETS / f'{kind}-{index - 1}.png', optimize=True)

platform = Image.open(SOURCE / 'Октябрь_платформа.png').convert('RGBA')
platform = platform.crop(platform.getchannel('A').point(lambda a: 255 if a > 20 else 0).getbbox())
platform.save(ASSETS / 'platform.png', optimize=True)
copy2(SOURCE / 'Фон_Октябрь.png', ASSETS / 'background.png')
print('Prepared 12 aligned character poses, platform, background and local fonts.')
