"""Measure shared artwork without modifying source panels."""
from pathlib import Path
import cv2
import numpy as np

SOURCE = Path(__file__).resolve().parent.parent / 'Май_Изображения'


def analyze():
    sift = cv2.SIFT_create(nfeatures=6000)
    data = []
    for i in range(1, 16):
        image = cv2.imdecode(np.fromfile(SOURCE / f'Май_Фон_{i}.png', dtype=np.uint8), 0)
        data.append(sift.detectAndCompute(image, None))
    for i in range(15):
        k, a = data[i]
        l, b = data[(i + 1) % 15]
        pairs = cv2.BFMatcher().knnMatch(a, b, k=2)
        good = [m for m, n in pairs if m.distance < .75 * n.distance
                and k[m.queryIdx].pt[0] > 887 and l[m.trainIdx].pt[0] < 887]
        x = np.float32([k[m.queryIdx].pt for m in good])
        y = np.float32([l[m.trainIdx].pt for m in good])
        matrix, mask = cv2.estimateAffinePartial2D(y, x, ransacReprojThreshold=3)
        print(i + 1, (i + 1) % 15 + 1, len(good),
              None if matrix is None else matrix.round(3).tolist(),
              None if mask is None else int(mask.sum()))


if __name__ == '__main__':
    analyze()
