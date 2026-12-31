"""Offline regression tests for February editorial validation."""
import copy
import json
import unittest

from check_february_translations import GAME, load_json, placeholders, unique_object, validate_interface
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


if __name__ == '__main__':
    unittest.main()
