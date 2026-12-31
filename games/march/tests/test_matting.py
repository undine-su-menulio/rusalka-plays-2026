from pathlib import Path
import sys
import unittest

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from matting import refine_hair


class HairMatteTests(unittest.TestCase):
    def setUp(self):
        self.rgb = np.full((512, 495, 3), [249, 235, 230], np.uint8)
        self.alpha = np.zeros((512, 495), float)
        self.alpha[80:400, 30:85] = 1
        self.rgb[80:400, 30:85] = [76, 61, 96]
        # An enclosed paper patch between two dark locks of mane.
        self.rgb[195:240, 45:69] = [249, 235, 230]
        self.alpha[215:300, 210:290] = 1

    def test_enclosed_paper_is_transparent_but_hair_stays(self):
        result = refine_hair(self.rgb, self.alpha, 'standing')
        self.assertLess(result[215, 55], .01)
        self.assertGreater(result[150, 50], .99)

    def test_pale_coat_is_not_globally_color_keyed(self):
        result = refine_hair(self.rgb, self.alpha, 'standing')
        self.assertGreater(result[250, 240], .99)

    def test_only_alpha_is_modified_and_all_poses_supported(self):
        original = self.rgb.copy()
        for pose in ['standing', 'angry', 'happy', 'curious', 'away']:
            result = refine_hair(self.rgb, self.alpha, pose)
            self.assertTrue(np.isfinite(result).all())
            self.assertGreaterEqual(result.min(), 0)
            self.assertLessEqual(result.max(), 1)
        np.testing.assert_array_equal(self.rgb, original)


if __name__ == '__main__':
    unittest.main()
