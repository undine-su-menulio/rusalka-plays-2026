import hashlib
import json
from pathlib import Path
import unittest

from PIL import Image

HERE = Path(__file__).resolve().parents[1]


class MarchAssetsTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.records = json.loads((HERE / 'asset-manifest.json').read_text(encoding='utf-8'))

    def test_all_sources_are_unchanged(self):
        unique = {row['source']: row['source_sha256'] for row in self.records}
        self.assertEqual(len(unique), 12)
        for name, digest in unique.items():
            self.assertEqual(hashlib.sha256((HERE.parent / name).read_bytes()).hexdigest(), digest, name)

    def test_complete_asset_inventory(self):
        self.assertEqual(len(self.records), 47)
        self.assertEqual(len(list((HERE / 'assets').glob('horse-*.webp'))), 25)
        self.assertEqual(len(list((HERE / 'assets').glob('hero-*.webp'))), 10)
        self.assertEqual(len(list((HERE / 'assets').glob('action-*.webp'))), 7)
        self.assertEqual(len(list((HERE / 'assets').glob('background-*.webp'))), 5)
        for row in self.records:
            with Image.open(HERE / 'assets' / row['output']) as image:
                self.assertGreater(min(image.size), 50)
                image.verify()

    def test_figure_alpha_is_not_a_solid_rectangle(self):
        for pattern in ['horse-*.webp', 'hero-*.webp']:
            for path in (HERE / 'assets').glob(pattern):
                with Image.open(path) as image:
                    self.assertEqual(image.mode, 'RGBA', path.name)
                    self.assertEqual(image.getchannel('A').getextrema()[0], 0, path.name)
                    self.assertGreater(image.getchannel('A').getextrema()[1], 240, path.name)
                    bounds = image.getchannel('A').getbbox()
                    self.assertIsNotNone(bounds, path.name)
                    self.assertGreater(bounds[2] - bounds[0], 30, path.name)

    def test_backgrounds_preserve_original_dimensions(self):
        for number in range(1, 6):
            with Image.open(HERE / 'assets' / f'background-{number}.webp') as output:
                with Image.open(HERE.parent / f'Март_Фон_{number}.png') as source:
                    self.assertEqual(output.size, source.size)

    def test_local_entry_and_epigraph(self):
        html = (HERE / 'index.html').read_text(encoding='utf-8')
        self.assertIn('<h1 id="welcome-title">Дикие<br><em>лошади</em></h1>', html)
        self.assertIn('<p class="epigraph">Υılkı</p>', html)
        self.assertNotRegex(html, r'<(?:script|img)[^>]+src="https?://')
        self.assertNotRegex(html, r'<link[^>]+href="https?://')
        script = (HERE / 'game.js').read_text(encoding='utf-8')
        self.assertNotIn('innerHTML', script)
        self.assertNotIn('fetch(', script)
        self.assertIn('YilkiEngine.play', script)
        self.assertIn('feedback-reasons', script)

    def test_background_draw_is_independent_of_horse(self):
        script = (HERE / 'game.js').read_text(encoding='utf-8')
        data = (HERE / 'data.js').read_text(encoding='utf-8')
        self.assertIn('data.backgrounds[Math.floor(Math.random() * data.backgrounds.length)]', script)
        self.assertNotIn('selected.place', script)
        self.assertNotIn('background-${selected.id}', script)
        self.assertIn('backgrounds:', data)


if __name__ == '__main__':
    unittest.main()
