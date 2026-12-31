"""Offline regression tests for February editorial validation."""
import copy
import json
import unittest

from check_february_translations import GAME, load_json, placeholders, unique_object, validate_interface, validate_story
from february_ui_sources import collect_ui


class InterfaceValidationTests(unittest.TestCase):
    def setUp(self):
        self.data = copy.deepcopy(load_json(GAME / 'editorial/interface.en.json'))
        self.sources = collect_ui()

    def check_invalid(self):
        with self.assertRaises((AssertionError, ValueError)):
            validate_interface(self.data, 'en', self.sources)

    def test_complete_dictionary(self):
        validate_interface(self.data, 'en', self.sources)

    def test_all_present_dictionaries(self):
        for path in sorted((GAME / 'editorial').glob('interface.*.json')):
            language = path.name.split('.')[1]
            with self.subTest(language=language):
                validate_interface(load_json(path), language, self.sources)

    def test_missing_entry(self):
        self.data['dictionary'].pop(self.sources[0])
        self.check_invalid()

    def test_untracked_entry(self):
        self.data['dictionary']['Unknown source'] = 'Extra translation'
        self.check_invalid()

    def test_empty_translation(self):
        self.data['dictionary'][self.sources[0]] = ' '
        self.check_invalid()

    def test_markup(self):
        self.data['dictionary'][self.sources[0]] = '<b>Translation</b>'
        self.check_invalid()

    def test_russian_fallback(self):
        self.data['dictionary'][self.sources[0]] = 'Перевод'
        self.check_invalid()

    def test_unfinished_translation(self):
        self.data['dictionary'][self.sources[0]] = 'TODO'
        self.check_invalid()

    def test_lost_placeholder(self):
        self.data['dictionary']['Ваш выбор: {answer}'] = 'Your choice'
        self.check_invalid()

    def test_renamed_placeholder(self):
        self.data['dictionary']['Ваш выбор: {answer}'] = 'Your choice: {text}'
        self.check_invalid()

    def test_repeated_placeholder(self):
        self.data['dictionary']['Ваш выбор: {answer}'] = '{answer} {answer}'
        self.check_invalid()

    def test_invalid_braces(self):
        self.data['dictionary']['Ваш выбор: {answer}'] = 'Your choice: {answer'
        self.check_invalid()

    def test_unsafe_template_expression(self):
        with self.assertRaises(AssertionError):
            placeholders('{answer.text}')

    def test_duplicate_json_key(self):
        with self.assertRaises(AssertionError):
            json.loads('{"dictionary":{"key":"first","key":"second"}}', object_pairs_hook=unique_object)


class NarrativeValidationTests(unittest.TestCase):
    def setUp(self):
        raw = (GAME / 'data.js').read_text(encoding='utf-8')
        self.cards = json.loads(raw.split('=', 1)[1].strip().removesuffix(';'))['cards']
        self.original = self.cards[0]
        self.story = copy.deepcopy(load_json(GAME / 'editorial/narratives.el.json')['stories'][0])

    def check_invalid(self):
        with self.assertRaises(AssertionError):
            validate_story(self.story, self.original)

    def test_all_present_stories(self):
        originals = {card['id']: card for card in self.cards}
        for path in sorted((GAME / 'editorial').glob('narratives.*.json')):
            for story in load_json(path)['stories']:
                with self.subTest(language=path.name, story=story['id']):
                    validate_story(story, originals[story['id']])

    def test_changed_id(self):
        self.story['id'] = 2
        self.check_invalid()

    def test_changed_reference(self):
        self.story['gospel_reference'] = 'Mt 4:6-7'
        self.check_invalid()

    def test_missing_answer_kind(self):
        self.story['answers'].pop('secular-ethical')
        self.check_invalid()

    def test_duplicate_answers(self):
        self.story['answers']['gospel-oriented'] = self.story['answers']['secular-ethical']
        self.check_invalid()

    def test_unexpected_quotation_field(self):
        self.story['gospel_text'] = 'Quotation must remain separate from narratives'
        self.check_invalid()

    def test_empty_context(self):
        self.story['gospel_context'] = ''
        self.check_invalid()

    def test_russian_fallback(self):
        self.story['comment'] = self.original['comment']
        self.check_invalid()

    def test_markup(self):
        self.story['title'] = '<b>Title</b>'
        self.check_invalid()


if __name__ == '__main__':
    unittest.main()
