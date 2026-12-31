"""Estimate the beat grid of the supplied track. Requires ffmpeg, numpy and scipy."""
from pathlib import Path
import json
import subprocess
import numpy as np
from scipy import signal, ndimage

track = Path(__file__).resolve().parent.parent / 'ИИ-Диско чеклист.mp3'
raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(track), '-ac', '1', '-ar', '22050', '-f', 'f32le', '-'], capture_output=True, check=True).stdout
audio = np.frombuffer(raw, dtype='<f4')
sr, hop = 22050, 220
freq, times, spec = signal.stft(audio, fs=sr, nperseg=1024, noverlap=1024-hop)
power = np.abs(spec)
flux = np.maximum(0, np.diff(np.log1p(power * 1000), axis=1))
low = flux[(freq >= 35) & (freq <= 220)].mean(axis=0)
all_bands = flux[(freq >= 220) & (freq <= 6000)].mean(axis=0)
onset = low / max(low.std(), 1e-8) + .35 * all_bands / max(all_bands.std(), 1e-8)
onset = np.maximum(0, onset - ndimage.median_filter(onset, size=61))
onset = ndimage.gaussian_filter1d(onset, .8)
t = times[1:]

results = []
for bpm in np.arange(85, 155, .05):
    period = 60 / bpm
    offsets = np.arange(0, period, .005)
    scores = []
    for offset in offsets:
        grid = np.arange(offset + 8 * period, min(t[-1], 75), period)
        scores.append(np.interp(grid, t, onset).mean())
    best = int(np.argmax(scores))
    results.append((scores[best], bpm, offsets[best]))
results.sort(reverse=True)
chosen = []
for score, bpm, offset in results:
    if all(abs(bpm - item[1]) > 1 for item in chosen):
        chosen.append((score, bpm, offset))
    if len(chosen) == 8:
        break
print('Candidate grid: strength, BPM, offset seconds')
for row in chosen:
    print(tuple(round(float(value), 4) for value in row))

peaks, _ = signal.find_peaks(onset, distance=20, prominence=.6)
print('Strong onset times in first 12 seconds:', np.round(t[peaks[t[peaks] < 12]], 3).tolist())
score, bpm, offset = chosen[0]
period = 60 / bpm
for a, b in [(4, 20), (20, 40), (40, 60), (60, 80)]:
    grid = np.arange(offset, b, period)
    grid = grid[grid >= a]
    strong = t[peaks[(t[peaks] >= a) & (t[peaks] < b)]]
    distances = [float(np.min(abs(strong - value))) for value in grid]
    print(f'{a}-{b}s nearest onset median/max:', round(float(np.median(distances)), 4), round(max(distances), 4))

# Snap a stable tempo grid to nearby measured transients. Keep the underlying
# grid during a musical break rather than mistaking offbeat notes for beats.
beats = []
duration = float(subprocess.run(
    ['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'default=nw=1:nk=1', str(track)],
    capture_output=True, text=True, check=True).stdout.strip())
for predicted in np.arange(offset, duration, period):
    near = peaks[abs(t[peaks] - predicted) < .105]
    measured = t[near[np.argmin(abs(t[near] - predicted))]] if len(near) else predicted
    beats.append(round(float(measured), 4))
data = {'bpm': round(float(bpm), 2), 'duration': round(duration, 4), 'beats': beats,
        'file': 'assets/dance-track.mp3', 'title': 'ИИ-Диско чеклист'}
(Path(__file__).resolve().parent / 'track.js').write_text(
    '// Beat grid measured from the user-supplied recording. Times are in seconds.\n'
    + 'window.OctoberTrack = Object.freeze(' + json.dumps(data, ensure_ascii=False) + ');\n', encoding='utf-8')
print('Wrote track.js:', len(beats), 'beats.')
