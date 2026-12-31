import json
import unittest
import prepare_patterns as patterns
import prepare_priorities as priorities
import prepare_dilemmas as dilemmas


class PatternTests(unittest.TestCase):
    def test_current_complete_mapping(self):
        output = json.loads((patterns.HERE / 'patterns.json').read_text(encoding='utf-8'))
        self.assertEqual(len(output['answers']), 300)
        for name, digest in output['source_sha256'].items():
            self.assertEqual(priorities.digest(patterns.HERE / name), digest)
        known = {axis['id'] for axis in output['support'] + output['counter']}
        for row in output['answers'].values():
            self.assertTrue(set(row['patterns']).issubset(known))
        self.assertIn('control', output['answers']['39/harm']['patterns'])
        self.assertNotIn('control', output['answers']['58/harm']['patterns'])
        self.assertNotIn('favoritism', output['answers']['14/gospel']['patterns'])
        self.assertNotIn('care', output['answers']['53/harm']['patterns'])

    def test_all_quote_contexts_and_full_names(self):
        cards = json.loads((patterns.HERE / 'dilemmas.json').read_text(encoding='utf-8'))['cards']
        for card in cards:
            self.assertGreater(len(card['gospel']['context']), 30)
            self.assertRegex(card['gospel']['label'], r'^Евангелие от (Матфея|Марка|Луки|Иоанна), \d+:\d+')
        refs = {card['gospel']['reference'] for card in cards}
        contexts = json.loads((patterns.HERE / 'quote-contexts.json').read_text(encoding='utf-8'))
        self.assertEqual(set(contexts), refs)

    def test_answers_do_not_depend_on_neighboring_options(self):
        source, _ = priorities.load()
        for card in source:
            for key in priorities.KEYS:
                self.assertNotRegex(card[key], r'^(Сделаю это|Сделаю так же|Поступлю так же)')
                self.assertNotRegex(card[key], r'(?i)теми же|этими же|как в (первом|предыдущем|другом)')

    def test_plain_role_names(self):
        source, _ = priorities.load()
        for card in source:
            self.assertNotIn('организаторниц', card['audience'].lower())


if __name__ == '__main__':
    unittest.main()
