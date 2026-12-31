"""Prepare framed copies of supplied portraits without changing originals."""
from pathlib import Path
from PIL import Image, ImageOps

HERE = Path(__file__).resolve().parent
ASSETS = HERE / 'assets'


def main():
    for name in ['Мария', 'Диана', 'Рустам', 'Евдокия', 'Пётр']:
        source = Image.open(ASSETS / f'{name}.png').convert('RGBA')
        # Ignore almost-transparent export debris when finding the subject.
        bounds = source.getchannel('A').point(lambda alpha: 255 if alpha >= 64 else 0).getbbox()
        assert bounds, name
        cropped = source.crop(bounds)
        # Fill the portrait frame, keeping the top of the head. Any necessary
        # trimming is at the shoulders or lower torso, not the face.
        fitted = ImageOps.fit(cropped, (304, 384), Image.Resampling.LANCZOS, centering=(0.5, 0))
        canvas = Image.new('RGBA', (320, 400))
        canvas.paste(fitted, (8, 8))
        target = ASSETS / f'personal-{name}.png'
        canvas.save(target, optimize=True)
        print(f'Prepared {target.name}: {source.size} -> {canvas.size}')


if __name__ == '__main__':
    main()
