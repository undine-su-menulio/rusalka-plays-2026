"""Restore the supplied silver horse's pale croup rim, not its paper backdrop.

Hand-reviewed curves use original pose-cell coordinates. Only alpha in a narrow
band inside the anatomical contour is increased; source RGB is never changed.
"""
import numpy as np

CURVES = {
    'standing': [(185, 171), (200, 174), (215, 177), (230, 179),
                 (240, 177), (250, 174), (265, 169), (280, 166), (295, 164),
                 (310, 164), (325, 165), (340, 169), (355, 174), (370, 181),
                 (385, 190), (397, 200)],
    'happy': [(255, 156), (270, 162), (285, 165), (299, 164),
              (315, 161), (330, 157), (345, 153), (360, 152),
              (375, 153), (390, 156), (405, 162), (420, 169), (435, 178),
              (450, 188), (460, 196)],
    'curious': [(400, 124), (410, 131), (425, 138), (440, 141),
                (455, 141), (470, 138), (485, 134), (500, 130),
                (515, 127), (530, 125), (545, 125), (560, 126), (575, 129),
                (590, 134), (605, 141), (620, 151)],
    'away': [(135, 158), (150, 146), (165, 135), (180, 128),
             (195, 123), (210, 118), (225, 114),
             (240, 111), (255, 110), (270, 110), (285, 111), (300, 113),
             (315, 116), (330, 120), (345, 125)],
}


def croup_band(shape, pose):
    band = np.zeros(shape, float)
    if pose not in CURVES:
        return band  # Rearing pose: croup is covered by the tail; leave intact.
    points = np.array(CURVES[pose], float)
    xs, ys = points.T
    slopes = np.gradient(ys, xs)
    columns = np.arange(int(xs[0]), int(xs[-1]) + 1)
    segments = np.clip(np.searchsorted(xs, columns, side='right') - 1, 0, len(xs) - 2)
    length = xs[segments + 1] - xs[segments]
    t = (columns - xs[segments]) / length
    top = ((2*t**3 - 3*t**2 + 1)*ys[segments]
           + (t**3 - 2*t**2 + t)*length*slopes[segments]
           + (-2*t**3 + 3*t**2)*ys[segments + 1]
           + (t**3 - t**2)*length*slopes[segments + 1])
    depth = np.arange(shape[0])[:, None] - top[None, :]
    rim = np.clip(depth + .5, 0, 1)
    bottom = np.clip((32 - depth) / 6, 0, 1)
    ends = np.minimum(np.clip((columns - xs[0]) / 8, 0, 1),
                      np.clip((xs[-1] - columns) / 8, 0, 1))
    band[:, columns] = rim * bottom * ends
    return band


def restore_croup(alpha, pose):
    return np.maximum(alpha, croup_band(alpha.shape, pose))
