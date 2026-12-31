"""Check generated runtime data without accessing external research or services."""
import hashlib
import json
import unittest

from check_february_translations import GAME, LANGUAGES, load_json


def bundle(name, variable):
    return json.loads((GAME / name).read_text(encoding='utf-8').split(
        f'window.{variable} = ', 1)[1].strip().removesuffix(';'))


class RuntimeDataTests(unittest.TestCase):
    def test_dictionaries_match_editorial(self):
        dictionaries = bundle('translations.js', 'FEBRUARY_TRANSLATIONS')
        self.assertEqual(set(dictionaries), set(LANGUAGES))
        for lang in LANGUAGES:
            self.assertEqual(dictionaries[lang], load_json(GAME / 'editorial' / f'interface.{lang}.json')['dictionary'])

    def test_narratives_match_editorial(self):
        narratives = bundle('narratives.js', 'FEBRUARY_NARRATIVES')
        self.assertEqual(set(narratives), set(LANGUAGES))
        for lang in LANGUAGES:
            expected = {str(story['id']): story for story in
                        load_json(GAME / 'editorial' / f'narratives.{lang}.json')['stories']}
            self.assertEqual(narratives[lang], expected)

    def test_published_reference_coverage(self):
        quotes = bundle('gospel-translations.js', 'FEBRUARY_GOSPEL_TRANSLATIONS')
        data = bundle('data.js', 'FEBRUARY_DATA')
        self.assertEqual(set(quotes), {card['gospel']['reference'] for card in data['cards']})
        self.assertEqual(len(quotes), 73)
        for translations in quotes.values():
            self.assertEqual(set(translations), set(LANGUAGES))
            for quote in translations.values():
                self.assertEqual(set(quote), {'text', 'label'})
                self.assertTrue(quote['text'].strip() and quote['label'].strip())

    def test_original_russian_data_unchanged(self):
        self.assertEqual(hashlib.sha256((GAME / 'data.js').read_bytes()).hexdigest(),
                         '1b89d1aff6aae20fd4b92e78a031af7ce0cfb4783454c2b072d9bcf574788ea0')

    def test_turkish_attribution_shipped_with_excerpt_file(self):
        text = (GAME / 'gospel-translations.js').read_text(encoding='utf-8')
        for required in ['© 2023', 'Biblica', 'The Translation Trust', 'OM UK', 'Global Nomads',
                         'https://creativecommons.org/licenses/by-sa/4.0/',
                         'https://www.biblica.com/', 'https://open.bible/', 'wording unchanged']:
            self.assertIn(required, text)

    def test_rights_notice_hidden_by_default(self):
        from html.parser import HTMLParser

        class Notice(HTMLParser):
            attrs = None

            def handle_starttag(self, tag, attrs):
                if dict(attrs).get('id') == 'turkish-quote-rights':
                    self.attrs = dict(attrs)

        parser = Notice()
        parser.feed((GAME / 'index.html').read_text(encoding='utf-8'))
        self.assertIn('hidden', parser.attrs)
        self.assertEqual(parser.attrs['lang'], 'tr')
        self.assertEqual(parser.attrs['translate'], 'no')

    def test_chinese_results_do_not_introduce_a_grade(self):
        dictionaries = bundle('translations.js', 'FEBRUARY_TRANSLATIONS')
        for source, translation in dictionaries['zh'].items():
            if 'Ноль не означает' in source:
                self.assertIn('图中的零', translation)
                self.assertNotIn('零分', translation)

    def test_chinese_author_credit(self):
        dictionaries = bundle('translations.js', 'FEBRUARY_TRANSLATIONS')
        self.assertEqual(dictionaries['zh']['Мария Казакова'], '明月（Maria Kazakova）')


if __name__ == '__main__':
    unittest.main()
