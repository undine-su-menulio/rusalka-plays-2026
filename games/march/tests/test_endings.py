import hashlib
import json
from pathlib import Path
import unittest

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[1]


class EmbraceAssetsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.records = json.loads((HERE / 'ending-manifest.json').read_text(encoding='utf-8'))
        cls.source = HERE.parent / 'Март_Объятия.png'

    def test_five_distinct_frames_with_source_hash(self):
        self.assertEqual([r['horse_id'] for r in self.records], [1, 2, 3, 4, 5])
        self.assertEqual(len(list((HERE / 'assets').glob('hug-*.webp'))), 5)
        digest = hashlib.sha256(self.source.read_bytes()).hexdigest()
        outputs = set()
        for row in self.records:
            self.assertEqual(row['source_sha256'], digest)
            outputs.add(hashlib.sha256((HERE / 'assets' / row['output']).read_bytes()).hexdigest())
        self.assertEqual(len(outputs), 5)

    def test_native_pixels_alpha_and_scale_preserved(self):
        with Image.open(self.source) as original:
            original = original.convert('RGBA')
            for row in self.records:
                with Image.open(HERE / 'assets' / row['output']) as image:
                    self.assertEqual(image.size, (520, 580))
                    self.assertEqual(image.mode, 'RGBA')
                    expected = np.array(original.crop(row['crop']))
                    left, top = row['offset']
                    actual = np.array(image.crop((left, top, left + expected.shape[1], top + expected.shape[0])))
                    np.testing.assert_array_equal(actual[:, :, 3], expected[:, :, 3])
                    visible = expected[:, :, 3] > 0
                    np.testing.assert_array_equal(actual[:, :, :3][visible], expected[:, :, :3][visible])
                    # A transparent safety margin surrounds the entire unscaled crop.
                    alpha = np.array(image.getchannel('A'))
                    self.assertFalse(alpha[:top].any())
                    self.assertFalse(alpha[:, :left].any())
                    self.assertGreater((alpha > 128).sum(), 140000)

    def test_every_coat_has_the_matching_ending(self):
        data = (HERE / 'data.js').read_text(encoding='utf-8')
        for number in range(1, 6):
            self.assertRegex(data, rf"id: {number}, coat: '[^']+', endingImage: 'assets/hug-{number}\.webp\?v=1'")


if __name__ == '__main__':
    unittest.main()
