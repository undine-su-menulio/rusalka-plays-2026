"""Local alpha-only removal of the pearl horse's paper floor.

Coordinates refer to final 800x540 sprites, not source cells. Masks follow the
soles and stop before the tail. Never recrop, resize, recolor or key white hair.
"""
import cv2
import numpy as np
from PIL import Image

FLOOR = {
    'standing': [[(230, 518), (259, 518), (259, 527), (292, 529),
                  (298, 525), (301, 518), (307, 518), (307, 532),
                  (337, 533), (345, 527), (347, 518), (394, 509),
                  (399, 509), (399, 519), (427, 520), (434, 516),
                  (437, 508), (454, 508), (454, 539), (230, 539)]],
    'angry': [[(248, 520), (263, 520), (263, 525), (293, 526),
               (302, 520), (330, 520), (330, 539), (248, 539)],
              [(440, 527), (462, 527), (462, 533), (492, 534),
               (499, 528), (514, 528), (514, 539), (440, 539)]],
    'happy': [[(240, 523), (298, 517), (300, 524), (316, 525),
               (316, 532), (350, 533), (358, 526), (361, 518),
               (416, 507), (421, 507), (422, 514), (448, 515),
               (455, 510), (467, 511), (468, 520), (497, 521),
               (499, 522), (499, 539), (240, 539)]],
    'curious': [[(205, 524), (220, 524), (221, 532), (251, 533),
                 (258, 526), (261, 518), (301, 513), (304, 523),
                 (336, 524), (344, 518), (438, 505), (445, 505),
                 (445, 515), (474, 516), (481, 510), (509, 509),
                 (509, 539), (205, 539)]],
    'away': [[(351, 520), (360, 520), (361, 532), (399, 533),
              (407, 523), (408, 489), (438, 478), (447, 478),
              (449, 490), (477, 491), (483, 484), (560, 479),
              (560, 539), (351, 539)]],
}


def floor_mask(pose):
    mask = np.zeros((540, 800), np.uint8)
    for polygon in FLOOR[pose]:
        cv2.fillPoly(mask, [np.array(polygon, np.int32)], 255)
    return mask


def clean_pearl_hooves(image, pose):
    if image.size != (800, 540):
        raise ValueError('Review hoof masks before changing sprite dimensions.')
    rgba = np.array(image.convert('RGBA'))
    mask = floor_mask(pose).astype(float) / 255
    # Feather inward only: every pixel outside a hand-reviewed mask is exact.
    weight = np.minimum(mask, cv2.GaussianBlur(mask, (3, 3), .45))
    # A second local safeguard keeps the darker hoof/sole pixels even where
    # their antialiased edge meets the paper floor.
    paper = np.clip((rgba[:, :, :3].astype(float).mean(axis=2) - 214) / 14, 0, 1)
    weight *= paper
    x = np.arange(800)[None, :]
    if pose in ('standing', 'happy', 'curious'):
        limit = {'standing': 455, 'happy': 500, 'curious': 510}[pose]
        weight *= np.clip((limit - x) / 12, 0, 1)
    elif pose == 'away':
        weight *= np.clip((x - 350) / 12, 0, 1)
    rgba[:, :, 3] = np.rint(rgba[:, :, 3] * (1 - weight)).astype(np.uint8)
    return Image.fromarray(rgba)
