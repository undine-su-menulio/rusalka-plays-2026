"""Measure shared architecture in supplied panoramas; originals are read-only."""
from pathlib import Path
import json
import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
paths = [ROOT.parent / 'Январь_Фон.png'] + [ROOT.parent / f'Январь_Фон_{i}.png' for i in range(2, 6)]
images = [np.array(Image.open(path).convert('RGB')) for path in paths]
detector = cv2.SIFT_create(nfeatures=12000, contrastThreshold=.015)
reports = []
for index, (left, right) in enumerate(zip(images, images[1:]), 1):
    lm = np.zeros(left.shape[:2], np.uint8)
    rm = np.zeros(right.shape[:2], np.uint8)
    lm[150:650, int(left.shape[1]*.60):] = 255
    rm[150:650, :int(right.shape[1]*.42)] = 255
    lk, ld = detector.detectAndCompute(cv2.cvtColor(left, cv2.COLOR_RGB2GRAY), lm)
    rk, rd = detector.detectAndCompute(cv2.cvtColor(right, cv2.COLOR_RGB2GRAY), rm)
    pairs = cv2.BFMatcher().knnMatch(rd, ld, k=2)
    good = [m for m, n in pairs if m.distance < .7*n.distance]
    src = np.float32([rk[m.queryIdx].pt for m in good])
    dst = np.float32([lk[m.trainIdx].pt for m in good])
    matrix, mask = cv2.estimateAffinePartial2D(src, dst, method=cv2.RANSAC, ransacReprojThreshold=4)
    inliers = mask.ravel().astype(bool)
    reports.append({'join':f'{index}-{index+1}', 'matches':len(good), 'inliers':int(inliers.sum()),
                    'matrix':matrix.tolist(),
                    'leftBounds':[dst[inliers].min(axis=0).tolist(), dst[inliers].max(axis=0).tolist()],
                    'rightBounds':[src[inliers].min(axis=0).tolist(), src[inliers].max(axis=0).tolist()],
                    'medianShift':np.median(dst[inliers]-src[inliers],axis=0).tolist()})
(ROOT/'editorial'/'background-alignment.json').write_text(json.dumps(reports, ensure_ascii=False, indent=2), encoding='utf-8')
print(json.dumps(reports, ensure_ascii=True, indent=2))
