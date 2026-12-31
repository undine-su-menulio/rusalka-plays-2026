"""Structural and regression checks; not an independent semantic validation."""
from copy import deepcopy
import json
import re
import unittest

import prepare_priorities as builder


class PriorityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source, cls.annotations = builder.load()
        cls.rows = builder.compile_rows(cls.source, cls.annotations)
        cls.stats = builder.summarize(cls.rows)

    def test_complete_unique_coverage_and_exact_text(self):
        self.assertEqual(len(self.rows), 300)
        self.assertEqual(len({(row['card_id'], row['answer_key']) for row in self.rows}), 300)
        source = {card['id']: card for card in self.source}
        for row in self.rows:
            card = source[row['card_id']]
            self.assertEqual(row['situation'], card['situation'])
            self.assertEqual(row['answer'], card[row['answer_key']])
            self.assertEqual(row['theme'], card['theme'])
            self.assertGreater(len(row['rationale']), 20)

    def test_invalid_annotations_fail(self):
        for mutation in ('missing', 'duplicate', 'key', 'priority', 'risk', 'rationale', 'conflict'):
            annotations = deepcopy(self.annotations)
            if mutation == 'missing':
                annotations.pop()
            elif mutation == 'duplicate':
                annotations[-1]['id'] = annotations[0]['id']
            elif mutation == 'key':
                del annotations[0]['fair']
            elif mutation == 'priority':
                annotations[0]['fair'][0] = 'invented'
            elif mutation == 'risk':
                annotations[0]['fair'][1] = 'invented'
            elif mutation == 'conflict':
                annotations[0]['fair'][0] = 'care ~care'
            else:
                annotations[0]['fair'][2] = ''
            with self.subTest(mutation=mutation), self.assertRaises(ValueError):
                builder.compile_rows(self.source, annotations)

    def test_claims_not_counted_as_supported_values(self):
        row = next(row for row in self.rows if row['card_id'] == 69 and row['answer_key'] == 'harm')
        self.assertIn('honesty', row['invoked_only'])
        self.assertNotIn('honesty', row['direct'])
        self.assertIn('retaliation', row['direct'])
        self.assertIn('privacy', row['risks'])
        self.assertIn([38, 'harm'], self.stats['without_direct_priority'])
        self.assertIn([53, 'harm'], self.stats['without_direct_priority'])

    def test_priority_and_harm_are_independent(self):
        row = next(row for row in self.rows if row['card_id'] == 20 and row['answer_key'] == 'harm')
        self.assertIn('care', row['direct'])
        self.assertIn('privacy', row['risks'])
        synthetic = deepcopy(self.annotations)
        synthetic[0]['fair'][1] = 'medical'
        synthetic[0]['harm'][1] = ''
        rows = builder.compile_rows(self.source, synthetic)
        self.assertEqual(rows[0]['risks'], [])
        self.assertEqual(rows[1]['risks'], ['medical'])

    def test_religious_support_not_limited_to_legacy_harm_key(self):
        self.assertTrue(any('conviction' in row['direct'] and row['answer_key'] == 'gospel' for row in self.rows))

    def test_statistics_match_rows(self):
        for item in self.stats['frequencies']:
            matching = [row for row in self.rows if item['tag'] in row['direct']]
            self.assertEqual(item['answers'], len(matching))
            self.assertEqual(item['answers'], sum(item['by_theme'].values()))
            self.assertEqual(item['answers'], sum(item['by_answer_key'].values()))
        self.assertEqual(self.stats['covered_by_axes'] + len(self.stats['without_axis']), 300)
        for pair in self.stats['cooccurrences']:
            self.assertEqual(pair['answers'], sum(set(pair['tags']).issubset(row['direct']) for row in self.rows))

    def test_generated_files_and_provenance_are_current(self):
        annotations = json.loads((builder.HERE / 'priority-annotations.json').read_text(encoding='utf-8'))
        stats = json.loads((builder.HERE / 'priority-statistics.json').read_text(encoding='utf-8'))
        self.assertEqual(annotations['answers'], self.rows)
        for name in ('dilemmas.source.json', 'priority-annotations.source.json'):
            self.assertEqual(annotations['source_sha256'][name], builder.digest(builder.HERE / name))
        self.assertEqual(stats['source_sha256'], annotations['source_sha256'])
        self.assertEqual({key: stats[key] for key in self.stats}, self.stats)
        report = (builder.HERE / 'Приоритеты-ответов.md').read_text(encoding='utf-8')
        self.assertEqual(report, builder.markdown(self.rows, self.stats))
        self.assertEqual(len(re.findall(r'^### \d{3}\.', report, re.M)), 100)

    def test_generator_preserves_existing_game_and_editorial_files(self):
        game = builder.HERE.parent
        protected = {path: builder.digest(path) for path in game.rglob('*') if path.is_file()
                     and path.suffix in ('.js', '.css', '.html', '.json', '.md', '.txt')
                     and path.name not in ('priority-annotations.json', 'priority-statistics.json', 'Приоритеты-ответов.md')}
        builder.build()
        self.assertEqual(protected, {path: builder.digest(path) for path in protected})


if __name__ == '__main__':
    unittest.main()
