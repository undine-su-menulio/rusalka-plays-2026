"""Align repeated source artwork, choose minimum-error seams, export local tiles."""
from pathlib import Path
import json
import hashlib
import cv2
import numpy as np
from PIL import Image, ImageDraw

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parent / 'Май_Изображения'
WORLD_WIDTH = 20150


def build():
    images = [np.array(Image.open(SOURCE / f'Май_Фон_{i}.png').convert('RGB')) for i in range(1, 16)]
    images.append(np.array(Image.open(SOURCE / 'Май_Фон_Финал.png').convert('RGB')))
    sift = cv2.SIFT_create(nfeatures=6000)
    features = [sift.detectAndCompute(cv2.cvtColor(im, cv2.COLOR_RGB2GRAY), None) for im in images]
    transforms = [np.eye(3)]
    measurements = []
    for i in range(15):
        k, a = features[i]
        l, b = features[i + 1]
        good = [m for m, n in cv2.BFMatcher().knnMatch(a, b, k=2)
                if m.distance < .75 * n.distance and k[m.queryIdx].pt[0] > 887
                and l[m.trainIdx].pt[0] < 887]
        x = np.float32([k[m.queryIdx].pt for m in good])
        y = np.float32([l[m.trainIdx].pt for m in good])
        matrix, inliers = cv2.estimateAffinePartial2D(y, x, ransacReprojThreshold=3)
        if matrix is None or int(inliers.sum()) < 8 or matrix[0, 2] <= 0:
            raise ValueError(f'No reliable forward overlap: {i + 1}')
        transform = np.eye(3)
        transform[:2] = matrix
        transforms.append(transforms[-1] @ transform)
        measurements.append(dict(pair=[i + 1, i + 2],
                                 matches=int(inliers.sum()), affine=matrix.tolist()))
    corners = np.float32([[0, 0], [1774, 0], [1774, 887], [0, 887]])
    bounds = [cv2.transform(corners[None], t[:2])[0] for t in transforms]
    right = int(np.ceil(max(b[:, 0].max() for b in bounds)))
    # Retain the sky and complete buildings. Rectify accumulated camera roll
    # after compositing, rather than cropping to the tiny common-height band.
    top = int(np.floor(min(b[:, 1].min() for b in bounds))) - 2
    bottom = int(np.ceil(max(b[:, 1].max() for b in bounds))) + 2
    height = bottom - top
    panorama = np.zeros((height, right, 3), dtype=np.uint8)
    coverage = np.zeros((height, right), dtype=np.uint8)
    seams = [0]
    for i, (image, transform) in enumerate(zip(images, transforms)):
        t = transform[:2].copy()
        t[1, 2] -= top
        warped = cv2.warpAffine(image, t, (right, height), flags=cv2.INTER_CUBIC)
        mask = cv2.warpAffine(np.full(image.shape[:2], 255, np.uint8), t, (right, height), flags=cv2.INTER_NEAREST) > 0
        if i == 0:
            panorama[mask] = warped[mask]
            coverage[mask] = 1
            continue
        shared = mask & (coverage > 0)
        columns = np.where(shared.sum(axis=0) > height * .35)[0]
        if len(columns) < 8:
            raise ValueError(f'Overlap too narrow for seam {i}')
        left, end = int(columns[0]) + 2, int(columns[-1]) - 2
        # Minimum-error vertical seam, not a dissolve between unaligned scenes.
        a = panorama[:, left:end + 1].astype(np.float32)
        b = warped[:, left:end + 1].astype(np.float32)
        error = np.mean(np.abs(a - b), axis=2)
        error[~shared[:, left:end + 1]] = 0
        # Avoid choosing the extreme boundaries where resampling is least reliable.
        edge = np.minimum(np.arange(error.shape[1]), np.arange(error.shape[1])[::-1])
        error += 8 * np.exp(-edge[None, :] / 12)
        cost = error[0].copy()
        paths = np.zeros(error.shape, dtype=np.int8)
        for row in range(1, height):
            choices = np.stack([np.r_[np.inf, cost[:-1]], cost, np.r_[cost[1:], np.inf]])
            move = np.argmin(choices, axis=0)
            paths[row] = move - 1
            cost = error[row] + choices[move, np.arange(len(cost))]
        seam = np.zeros(height, dtype=np.int32)
        seam[-1] = int(cost.argmin())
        for row in range(height - 1, 0, -1):
            seam[row - 1] = seam[row] + paths[row, seam[row]]
        seam += left
        seams.append(int(np.median(seam)))
        for row in range(height):
            start = max(0, int(seam[row]) - 3)
            stop = min(right, int(seam[row]) + 4)
            alpha = np.linspace(0, 1, stop - start)[:, None]
            both = shared[row, start:stop]
            blend = np.rint(panorama[row, start:stop] * (1 - alpha) + warped[row, start:stop] * alpha).astype(np.uint8)
            panorama[row, start:stop][both] = blend[both]
            use = mask[row, stop:]
            panorama[row, stop:][use] = warped[row, stop:][use]
        new_only = mask & (coverage == 0)
        panorama[new_only] = warped[new_only]
        coverage[mask] = 1
    # One continuous vertical remap removes global roll while keeping every
    # matched seam intact. Weighted panel envelopes retain sky and foreground.
    xs = np.arange(right, dtype=np.float32)
    weights = np.zeros(right, np.float32)
    upper = np.zeros(right, np.float32)
    lower = np.zeros(right, np.float32)
    for b in bounds:
        x0, x1 = b[0, 0], b[1, 0]
        u = np.clip((xs - x0) / (x1 - x0), 0, 1)
        weight = np.where((xs >= x0) & (xs <= x1), np.sin(np.pi * u) ** 2 + .0001, 0)
        upper += weight * (b[0, 1] + u * (b[1, 1] - b[0, 1]) - top + 3)
        lower += weight * (b[3, 1] + u * (b[2, 1] - b[3, 1]) - top - 3)
        weights += weight
    upper /= np.maximum(weights, .00001)
    lower /= np.maximum(weights, .00001)
    # Clamp to actual covered pixels at the very ends.
    valid_top = coverage.argmax(axis=0).astype(np.float32) + 1
    valid_bottom = height - 2 - coverage[::-1].argmax(axis=0).astype(np.float32)
    upper = np.maximum(upper, valid_top)
    lower = np.minimum(lower, valid_bottom)
    map_x = np.broadcast_to(xs, (887, right)).copy()
    map_y = upper[None, :] + np.linspace(0, 1, 887, dtype=np.float32)[:, None] * (lower - upper)[None, :]
    panorama = cv2.remap(panorama, map_x, map_y, cv2.INTER_CUBIC)
    # Keep the source artwork's proportions. Gameplay camera traverses this
    # panorama at a fixed spatial ratio; there is no time-driven background motion.
    target_height = 710
    target_width = round(right * target_height / 887)
    result = Image.fromarray(panorama).resize((target_width, target_height), Image.Resampling.LANCZOS)
    tile_widths = []
    for i in range(15):
        left, end = round(i * target_width / 15), round((i + 1) * target_width / 15)
        tile = result.crop((left, 0, end, target_height))
        tile.save(HERE / 'assets' / f'background-{i + 1}.webp', lossless=True, method=6)
        tile_widths.append(tile.width)
    # Map scene transitions to cat position, accounting for camera anchor.
    ratio = (target_width - 1600) / (WORLD_WIDTH - 1600)
    starts = [0] + [round(s / right * target_width / ratio + 250) for s in seams[1:15]]
    layout = dict(width=target_width, height=target_height, worldWidth=WORLD_WIDTH,
                  tileWidths=tile_widths, sceneStarts=starts, sourceCrop=[0, top, right, bottom],
                  seams=seams, measurements=measurements,
                  endingSource='Май_Фон_Финал.png',
                  endingSha256=hashlib.sha256((SOURCE / 'Май_Фон_Финал.png').read_bytes()).hexdigest())
    (HERE / 'background-layout.json').write_text(json.dumps(layout, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (HERE / 'background-layout.js').write_text('window.MayBackdrop = Object.freeze(' + json.dumps(layout) + ');\n', encoding='utf-8')
    review = result.copy()
    review.thumbnail((4000, 300))
    review.save(HERE / 'background-review.jpg', quality=95)
    manifest_path = HERE / 'asset-manifest.json'
    records = json.loads(manifest_path.read_text(encoding='utf-8'))
    for record in records:
        if record['output'].startswith('background-'):
            record['processing'] = 'aligned panorama tile; 15 route sources and home ending; see background-layout.json'
    manifest_path.write_text(json.dumps(records, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(dict(size=result.size, crop=[top, bottom], sceneStarts=starts), ensure_ascii=False))


if __name__ == '__main__':
    build()
