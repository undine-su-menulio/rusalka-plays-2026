import hashlib
import json
from pathlib import Path
import unittest

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[1]


class MayAssetsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.records = json.loads((HERE / 'asset-manifest.json').read_text(encoding='utf-8'))

    def test_original_hashes(self):
        sources = {r['source']: r['source_sha256'] for r in self.records}
        self.assertEqual(len(sources), 18)
        for source, digest in sources.items():
            self.assertEqual(hashlib.sha256((HERE.parent / 'Май_Изображения' / source).read_bytes()).hexdigest(), digest)

    def test_inventory(self):
        self.assertEqual(len(self.records), 62)
        self.assertEqual(len(list((HERE / 'assets').glob('cat-*.webp'))), 15)
        self.assertEqual(len(list((HERE / 'assets').glob('platform-*.webp'))), 8)
        self.assertEqual(len(list((HERE / 'assets').glob('background-*.webp'))), 15)
        self.assertEqual(len(list((HERE / 'assets').glob('find-*.webp'))), 24)
        for r in self.records:
            with Image.open(HERE / 'assets' / r['output']) as image:
                image.verify()

    def test_home_ending_replaces_loop(self):
        layout = json.loads((HERE / 'background-layout.json').read_text(encoding='utf-8'))
        self.assertEqual(layout['measurements'][-1]['pair'], [15, 16])
        source = HERE.parent / 'Май_Изображения' / layout['endingSource']
        self.assertEqual(hashlib.sha256(source.read_bytes()).hexdigest(), layout['endingSha256'])

    def test_greek_university_capitalization(self):
        source = (HERE / 'i18n.js').read_text(encoding='utf-8')
        self.assertNotRegex(source, r'πανεπιστ\w*')
        self.assertIn('Πανεπιστήμιο Αθηνών', source)
        self.assertIn('Σκαλιά του Πανεπιστημίου', source)

    def test_cat_native_scale_rgb_and_complete_alpha(self):
        sheet = Image.open(HERE.parent / 'Май_Изображения/Май_Персонаж.png').convert('RGBA')
        for r in self.records:
            if not r['output'].startswith('cat-'):
                continue
            with self.subTest(pose=r['output']):
                original = np.array(sheet.crop(r['cell']).crop(r['crop']))
                output = Image.open(HERE / 'assets' / r['output']).convert('RGBA')
                self.assertEqual(output.size, (380, 330))
                left, top = r['offset']
                self.assertGreaterEqual(top, 8)
                self.assertGreaterEqual(left, 8)
                actual = np.array(output.crop((left, top, left + original.shape[1], top + original.shape[0])))
                visible = actual[:, :, 3] > 0
                np.testing.assert_array_equal(actual[:, :, :3][visible], original[:, :, :3][visible])
                # Opaque pale fur and pearls must not be color-keyed away.
                pale = (original[:, :, :3].min(axis=2) > 190) & (original[:, :, 3] >= 248)
                self.assertGreater(pale.sum(), 100)
                self.assertTrue((actual[:, :, 3][pale] == 255).all())
                alpha = np.array(output.getchannel('A'))
                self.assertFalse(alpha[:5].any())
                self.assertFalse(alpha[-5:].any())
                self.assertGreater((alpha > 200).sum(), 10000)

    def test_platform_surface_metadata(self):
        for r in self.records:
            if r['output'].startswith('platform-'):
                self.assertGreaterEqual(r['surface_y'], 0)
                self.assertLess(r['surface_y'], r['size'][1] / 3)
        sit = next(r for r in self.records if r['output'] == 'cat-sit.webp')
        self.assertEqual(sit['foot_anchor'], [190, 306])
        roof = next(r for r in self.records if r['output'] == 'platform-2.webp')
        self.assertEqual(roof['surface_y'], 43)

    def test_extra_frames_preserve_native_rgb_and_transparency(self):
        for r in self.records:
            if not r['output'].startswith('find-'):
                continue
            with self.subTest(frame=r['output']):
                source = Image.open(HERE.parent / 'Май_Изображения' / r['source']).convert('RGBA')
                original = np.array(source.crop(r['cell']).crop(r['crop']))
                output = Image.open(HERE / 'assets' / r['output']).convert('RGBA')
                self.assertEqual(output.size, (352, 324))
                x, y = r['offset']
                actual = np.array(output.crop((x, y, x + original.shape[1], y + original.shape[0])))
                visible = actual[:, :, 3] > 0
                np.testing.assert_array_equal(actual[:, :, :3][visible], original[:, :, :3][visible])
                alpha = np.array(output.getchannel('A'))
                self.assertGreater((alpha > 200).sum(), 1000)
                self.assertFalse(alpha[:4].any())
                self.assertFalse(alpha[-4:].any())
                self.assertFalse(alpha[:, :4].any())
                self.assertFalse(alpha[:, -4:].any())

    def test_stitched_panorama(self):
        layout = json.loads((HERE / 'background-layout.json').read_text(encoding='utf-8'))
        self.assertEqual(len(layout['measurements']), 15)
        self.assertEqual(layout['measurements'][-1]['pair'], [15, 16])
        self.assertTrue(all(pair['matches'] >= 8 for pair in layout['measurements']))
        self.assertEqual(sum(layout['tileWidths']), layout['width'])
        self.assertEqual(layout['sceneStarts'], sorted(layout['sceneStarts']))
        self.assertEqual(len(set(layout['sceneStarts'])), 15)
        for i, width in enumerate(layout['tileWidths'], 1):
            image = Image.open(HERE / 'assets' / f'background-{i}.webp').convert('RGB')
            self.assertEqual(image.size, (width, 710))
            pixels = np.array(image)
            black = pixels.max(axis=2) == 0
            self.assertLess(black.mean(), .0005, 'No uncovered areas; isolated dark window details are allowed')
            self.assertFalse(black.all(axis=0).any(), 'No uncovered vertical strips')

    def test_local_only_supplied_music(self):
        html = (HERE / 'index.html').read_text(encoding='utf-8')
        self.assertNotRegex(html, r'<(?:script|img|audio)[^>]+src="https?://')
        self.assertIn('src="assets/Greek Melodies.mp3" preload="none" loop', html)
        self.assertTrue((HERE / 'assets' / 'Greek Melodies.mp3').is_file())
        script = (HERE / 'game.js').read_text(encoding='utf-8')
        self.assertNotIn('innerHTML', script)
        self.assertNotIn('fetch(', script)


if __name__ == '__main__':
    unittest.main()
