"""Light highlights must not go through the destructive paper-color key."""
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(HERE))
from prepare_assets import cutout, HORSE_CELLS, place
from pearl_hooves import clean_pearl_hooves


class LightCoatsTests(unittest.TestCase):
    def test_light_coats_skip_color_key_and_reproduce_assets(self):
        for number in (1, 3, 5):
            with Image.open(HERE.parent / f'Март_Лошадь_{number}.png') as sheet:
                for pose, bounds in HORSE_CELLS.items():
                    with self.subTest(number=number, pose=pose), patch('prepare_assets.refine_hair') as key:
                        crop = cutout(sheet.crop(bounds), existing_alpha=number in (1, 3),
                                      horse_pose=pose, light_coat=True, dappled_croup=number == 5)
                        key.assert_not_called()
                        if pose == 'angry':
                            crop = crop.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
                        prepared = place(crop, (800, 540))
                        if number == 1:
                            prepared = clean_pearl_hooves(prepared, pose)
                        expected = np.array(prepared)
                        with Image.open(HERE / f'assets/horse-{number}-{pose}.webp') as image:
                            actual = np.array(image.convert('RGBA'))
                        np.testing.assert_array_equal(actual[:, :, 3], expected[:, :, 3])
                        visible = expected[:, :, 3] > 0
                        np.testing.assert_array_equal(actual[:, :, :3][visible], expected[:, :, :3][visible])


if __name__ == '__main__':
    unittest.main()
