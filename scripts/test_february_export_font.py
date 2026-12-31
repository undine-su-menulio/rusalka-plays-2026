"""Offline identity, licensing and translation coverage checks for PNG fonts."""
import base64
import hashlib
import json
from pathlib import Path
import unittest

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / 'games/february'
SOURCE = ROOT / 'games/november/assets/fonts'


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for entry in value.values():
            yield from strings(entry)
    elif isinstance(value, list):
        for entry in value:
            yield from strings(entry)


class ExportFontTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.script = (GAME / 'export-cjk-font.js').read_text(encoding='utf-8')
        cls.payload = json.loads(cls.script.split('window.FEBRUARY_EXPORT_CJK = ', 1)[1].strip().removesuffix(';'))
        cls.raw = (SOURCE / 'unifont.otf').read_bytes()

    def test_original_font_unchanged(self):
        self.assertEqual(base64.b64decode(self.payload['font'].split(',', 1)[1]), self.raw)

    def test_payload_hash(self):
        self.assertEqual(hashlib.sha256(self.raw).hexdigest(), self.payload['sha256'])

    def test_original_license_included(self):
        self.assertIn((SOURCE / 'Unifont-OFL.txt').read_text(encoding='utf-8'), self.script)
        font = TTFont(SOURCE / 'unifont.otf')
        self.assertIn(next(item.toUnicode() for item in font['name'].names if item.nameID == 0), self.script)

    def test_all_translation_glyphs_available(self):
        coverage = set(TTFont(SOURCE / 'unifont.otf').getBestCmap())
        coverage.update(TTFont(GAME / 'assets/fonts/comfortaa-regular.ttf').getBestCmap())
        for path in sorted((GAME / 'editorial').glob('*.json')):
            if path.name.startswith(('interface.', 'narratives.')):
                with self.subTest(file=path.name):
                    required = {ord(char) for text in strings(json.loads(path.read_text(encoding='utf-8')))
                                for char in text if not char.isspace()}
                    self.assertFalse(required - coverage, sorted(required - coverage))

    def test_no_external_font_dependency(self):
        self.assertTrue(self.payload['font'].startswith('data:font/otf;base64,'))
        loader = (GAME / 'export-fonts.js').read_text(encoding='utf-8')
        self.assertNotIn('https://', loader)
        self.assertNotIn('http://', loader)

    def test_font_not_loaded_at_start(self):
        html = (GAME / 'index.html').read_text(encoding='utf-8')
        self.assertNotIn('src="export-cjk-font.js', html)
        self.assertNotIn('src="export-assets.js', html)


if __name__ == '__main__':
    unittest.main()
