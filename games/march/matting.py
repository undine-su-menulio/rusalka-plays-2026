"""Refine paper-colored gaps in the supplied horse hair, not the coat/face.

The five sheets share one pose layout. Regions are in crop-local coordinates;
the protected central anatomy is deliberately excluded from color keying.
No RGB pixels are painted or generated.
"""
import cv2
import numpy as np


# Coordinates refer to the native pose crops in prepare_assets.HORSE_CELLS.
REGIONS = {
    'standing': [
        [(0, 20), (100, 15), (107, 63), (80, 112), (87, 190),
         (143, 255), (150, 450), (0, 480)],
        [(140, 15), (210, 35), (244, 145), (192, 213), (158, 155)],
        [(325, 155), (494, 170), (494, 510), (340, 510), (340, 335)],
    ],
    'angry': [
        [(0, 0), (290, 0), (285, 95), (255, 152), (245, 240),
         (195, 340), (0, 380)],
        [(0, 260), (235, 260), (278, 386), (320, 455), (280, 510), (0, 510)],
    ],
    'happy': [
        [(0, 0), (235, 0), (250, 88), (207, 170), (150, 220),
         (173, 360), (146, 455), (0, 455)],
        [(365, 150), (540, 150), (540, 510), (360, 510), (350, 330)],
    ],
    'curious': [
        [(183, 0), (385, 0), (415, 180), (358, 275),
         (275, 330), (199, 290), (230, 190), (205, 115)],
        [(555, 120), (799, 120), (799, 510), (552, 510), (535, 330)],
    ],
    'away': [
        [(0, 120), (343, 75), (400, 195), (358, 300), (290, 380), (365, 510), (0, 510)],
        [(350, 0), (630, 0), (630, 180), (537, 228), (485, 153), (421, 111)],
    ],
}
PROTECTED = {
    'standing': [(83, 66, 159, 214), (142, 165, 370, 345), (92, 10, 153, 57)],
    'angry': [(283, 18, 408, 138), (224, 153, 385, 344),
              (248, 70, 330, 230), (184, 350, 245, 428)],
    'happy': [(104, 98, 193, 255), (170, 178, 460, 345), (156, 100, 258, 302)],
    'curious': [(90, 30, 243, 145), (258, 165, 653, 350), (205, 70, 373, 320)],
    'away': [(427, 24, 551, 162), (250, 145, 540, 350), (415, 75, 545, 260)],
}


def refine_hair(rgb, alpha, pose):
    h, w = alpha.shape
    # Model the gentle gradient of the actual paper instead of removing white
    # globally. Fit only already-transparent, low-gradient background samples.
    y, x = np.mgrid[:h, :w]
    xn, yn = x / max(w - 1, 1), y / max(h - 1, 1)
    terms = np.stack([np.ones_like(xn), xn, yn, xn * yn, xn * xn, yn * yn], axis=-1)
    samples = (alpha < .025)
    sample_y, sample_x = np.where(samples)
    if len(sample_y) < 40:
        return alpha
    step = max(1, len(sample_y) // 6000)
    sample_y, sample_x = sample_y[::step], sample_x[::step]
    design = terms[sample_y, sample_x]
    colors = rgb[sample_y, sample_x].astype(float)
    fit = np.linalg.lstsq(design, colors, rcond=None)[0]
    for _ in range(3):
        residual = np.linalg.norm(colors - design @ fit, axis=1)
        keep = residual < max(8, np.percentile(residual, 70))
        fit = np.linalg.lstsq(design[keep], colors[keep], rcond=None)[0]
    paper = np.clip(terms @ fit, 0, 255)
    difference = np.linalg.norm(rgb.astype(float) - paper, axis=2)
    # Conservative transition: a luminous ivory strand must not be treated as
    # paper merely for being pale. Only colors very close to the paper vanish.
    key = np.clip((difference - 3) / 15, 0, 1)
    key = key * key * (3 - 2 * key)
    zone = np.zeros((h, w), np.uint8)
    for polygon in REGIONS[pose]:
        cv2.fillPoly(zone, [np.array(polygon, np.int32)], 255)
    for left, top, right, bottom in PROTECTED[pose]:
        cv2.rectangle(zone, (left, top), (right, bottom), 0, -1)
    weight = cv2.GaussianBlur(zone.astype(float) / 255, (7, 7), 1.5)
    return alpha * (1 - weight + weight * key)
