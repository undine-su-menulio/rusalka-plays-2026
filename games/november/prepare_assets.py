"""Rebuild aligned game sprites from the supplied images. Requires Pillow."""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent
FRAMES = [
    ("Ноябрь_анфас.png", "front", 144, 0.50),
    ("Ноябрь_боком.png", "side", 144, 0.55),
    ("Ноябрь_левая нога впереди.png", "run-a", 140, 0.61),
    ("Ноябрь_другая рука впереди.png", "run-b", 140, 0.61),
    ("Ноябрь_прыжок.png", "jump", 150, 0.54),
    ("Ноябрь_приземление.png", "land", 112, 0.58),
]

for filename, name, target_height, body_anchor in FRAMES:
    image = Image.open(SOURCE / filename).convert("RGBA")
    bounds = image.getchannel("A").point(lambda a: 255 if a > 90 else 0).getbbox()
    if not bounds:
        raise ValueError(f"Empty sprite: {filename}")
    image = image.crop(bounds)
    target_width = round(image.width * target_height / image.height)
    image = image.resize((target_width, target_height), Image.Resampling.NEAREST)
    frame = Image.new("RGBA", (192, 192))
    frame.alpha_composite(image, (round(96 - target_width * body_anchor), 180 - target_height))
    frame.save(ROOT / "assets" / f"{name}.png", optimize=True)
    if name == "front":
        frame.crop(frame.getchannel("A").getbbox()).save(ROOT / "assets" / "front-standing.png", optimize=True)

print("Prepared 6 aligned sprites. Backgrounds are used as supplied, without blended seams.")
