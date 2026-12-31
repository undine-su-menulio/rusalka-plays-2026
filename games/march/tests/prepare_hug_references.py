"""Pack existing full-body horse sprites into one lightweight reference JPG."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

HERE = Path(__file__).resolve().parents[1]


def main():
    width, height = 800, 600
    board = Image.new('RGB', (width * 3, height * 2), '#fffdf8')
    draw = ImageDraw.Draw(board)
    font = ImageFont.truetype(str(HERE / 'assets/fonts/comfortaa-semibold.ttf'), 32)
    for number in range(1, 6):
        row, column = divmod(number - 1, 3)
        horse = Image.open(HERE / f'assets/horse-{number}-happy.webp').convert('RGBA')
        # The prepared sprites share native size and framing; do not resize them.
        board.paste(horse, (column * width, row * height + 50), horse.getchannel('A'))
        draw.text((column * width + 28, row * height + 18), str(number), font=font, fill='#304b3b')
    output = HERE / 'Лошади-для-объятий.jpg'
    board.save(output, quality=91, optimize=True, subsampling=0)
    print(f'{output.name}: {board.width} x {board.height}, {output.stat().st_size // 1024} KB')


if __name__ == '__main__':
    main()
