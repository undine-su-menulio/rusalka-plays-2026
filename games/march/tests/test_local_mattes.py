from pathlib import Path
import sys
import unittest

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from prepare_assets import cutout, place, HORSE_CELLS
from pearl_hooves import clean_pearl_hooves, floor_mask
from dappled_croup import restore_croup, croup_band, CURVES


class LocalMatteTests(unittest.TestCase):
    def test_pearl_only_changes_local_floor_alpha_and_preserves_tail(self):
        tails = {'standing': (455, 0, 800, 540), 'angry': (330, 0, 800, 520),
                 'happy': (500, 0, 800, 540), 'curious': (510, 0, 800, 540),
                 'away': (0, 0, 350, 540)}
        with Image.open(HERE.parent / 'Март_Лошадь_1.png') as sheet:
            for pose, bounds in HORSE_CELLS.items():
                with self.subTest(pose=pose):
                    crop = cutout(sheet.crop(bounds), existing_alpha=True,
                                  horse_pose=pose, light_coat=True)
                    if pose == 'angry':
                        crop = crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                    original = place(crop, (800, 540))
                    before = np.array(original)
                    after = np.array(clean_pearl_hooves(original, pose))
                    np.testing.assert_array_equal(before[:, :, :3], after[:, :, :3])
                    np.testing.assert_array_equal(before[floor_mask(pose) == 0], after[floor_mask(pose) == 0])
                    left, top, right, bottom = tails[pose]
                    np.testing.assert_array_equal(before[top:bottom, left:right], after[top:bottom, left:right])
                    self.assertTrue((after[:, :, 3] <= before[:, :, 3]).all())
                    self.assertGreater((after[:, :, 3] < before[:, :, 3]).sum(), 50)
                    # Darker hoof/sole pixels remain exact, even inside a mask.
                    hoof = before[:, :, :3].mean(axis=2) <= 214
                    np.testing.assert_array_equal(before[hoof], after[hoof])

    def test_dappled_only_restores_alpha_inside_local_croup_band(self):
        for pose, bounds in HORSE_CELLS.items():
            shape = (bounds[3] - bounds[1], bounds[2] - bounds[0])
            alpha = np.full(shape, .25)
            restored = restore_croup(alpha, pose)
            band = croup_band(shape, pose)
            np.testing.assert_array_equal(restored[band == 0], alpha[band == 0])
            self.assertTrue((restored >= alpha).all())
            self.assertTrue((restored <= 1).all())
            if pose in CURVES:
                self.assertGreater((restored > alpha).sum(), 500)
            else:
                np.testing.assert_array_equal(restored, alpha)

    def test_dappled_restoration_does_not_shift_crop_or_change_source_rgb(self):
        with Image.open(HERE.parent / 'Март_Лошадь_5.png') as sheet:
            for pose, bounds in HORSE_CELLS.items():
                with self.subTest(pose=pose):
                    cell = sheet.crop(bounds)
                    before = cutout(cell, horse_pose=pose, light_coat=True)
                    after = cutout(cell, horse_pose=pose, light_coat=True, dappled_croup=True)
                    self.assertEqual(before.size, after.size)
                    np.testing.assert_array_equal(np.array(before)[:, :, :3], np.array(after)[:, :, :3])


if __name__ == '__main__':
    unittest.main()
