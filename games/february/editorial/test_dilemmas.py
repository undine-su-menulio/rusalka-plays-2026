"""Run with: python -m unittest test_dilemmas.py"""
import hashlib
import json
import re
import unittest

import prepare_dilemmas as builder


class EditorialTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.source = json.loads((builder.HERE / 'dilemmas.source.json').read_text(encoding='utf-8'))
        cls.output = json.loads((builder.HERE / 'dilemmas.json').read_text(encoding='utf-8'))
        cls.cards = cls.output['cards']
        cls.characters = json.loads((builder.HERE / 'characters.json').read_text(encoding='utf-8'))
        cls.casting = json.loads((builder.HERE / 'character-casting.json').read_text(encoding='utf-8'))['casting']
        cls.markdown = (builder.HERE / 'Дилеммы.md').read_text(encoding='utf-8')

    def test_card_structure(self):
        self.assertEqual([card['id'] for card in self.cards], list(range(1, 101)))
        self.assertTrue(all(len(card['answers']) == 3 for card in self.cards))
        self.assertEqual(len(re.findall(r'^### \d{3}\.', self.markdown, re.M)), 100)
        for letter in 'АБВ':
            self.assertEqual(self.markdown.count(f'- **{letter}:**'), 100)

    def test_visual_casting_is_separate_and_complete(self):
        self.assertEqual(len(self.characters), 12)
        self.assertEqual([item['dilemma_id'] for item in self.casting], list(range(1, 101)))
        ids = {character['id'] for character in self.characters}
        self.assertEqual({item['character_id'] for item in self.casting}, ids)
        for source, card, visual in zip(self.source, self.cards, self.casting):
            self.assertEqual(source['audience'], card['audience'])
            self.assertEqual(source['audience'], visual['role'])
            self.assertNotIn('character_id', card)
            self.assertIn(f"**Герой / контекст:** {source['audience']}.", self.markdown)

    def test_quotations(self):
        raw = builder.SOURCE.read_bytes()
        self.assertEqual(hashlib.sha256(raw).hexdigest(), self.output['source']['sha256'])
        verses = builder.read_verses(raw)
        for source, card in zip(self.source, self.cards):
            quote = card['gospel']
            self.assertEqual(quote, builder.passage(source['ref'], verses))
            self.assertIn(quote['text'], self.markdown)
            for text in [quote['text']] + [verse['text'] for verse in quote['verses']]:
                self.assertNotIn('--', text)
                self.assertTrue(next(char for char in text if char.isalpha()).isupper())
                self.assertIn(text[-1], '.?!')
            match = re.fullmatch(r'(\w+) (\d+):(\d+)(?:-(\d+))?', source['ref'])
            book, chapter, start, end = match.groups()
            original = ' '.join(verses[book, int(chapter), number]
                                for number in range(int(start), int(end or start) + 1))
            self.assertEqual(re.findall(r'\w+', original.casefold()),
                              re.findall(r'\w+', quote['text'].casefold()))

    def test_situations_address_the_player(self):
        for source, card in zip(self.source, self.cards):
            with self.subTest(card=source['id']):
                self.assertRegex(source['situation'], r'(?i)\b(?:вы|вас|вам|вами|ваш\w*)\b')
                self.assertEqual(source['situation'], card['situation'])
                self.assertEqual(card['player_role'], source.get('player_role', source['audience']))
        self.assertEqual(self.cards[31]['player_role'], 'Брат среднего возраста')
        self.assertEqual(self.cards[83]['player_role'], 'Участник семейного пикника')
        self.assertIn('Её супруг обещает измениться', self.cards[33]['situation'])
        self.assertIn('вы не хотите оправдывать', self.cards[74]['situation'].lower())

    def test_adult_age_variants(self):
        by_id = {character['id']: set(character['cards']) for character in self.characters}
        expected_women = {2,8,31,35,37,38,41,43,44,49,52,56,57,61,63,66,67,69,72,73,76,77,78,81,86,88,90,91,94,96,99}
        expected_men = {1,4,6,10,32,33,34,36,42,45,46,48,51,64,65,70,71,75,79,82,84,87,89,93,95,97,100}
        self.assertNotIn('adult-woman', by_id)
        self.assertNotIn('adult-man', by_id)
        self.assertEqual(by_id['adult-woman-35'] | by_id['adult-woman-50'], expected_women)
        self.assertEqual(by_id['adult-man-35'] | by_id['adult-man-50'], expected_men)
        self.assertFalse(by_id['adult-woman-35'] & by_id['adult-woman-50'])
        self.assertFalse(by_id['adult-man-35'] & by_id['adult-man-50'])
        self.assertIn(37, by_id['adult-woman-35'])
        self.assertIn(45, by_id['adult-man-35'])
        self.assertIn(35, by_id['adult-woman-50'])
        self.assertIn(36, by_id['adult-man-50'])
        for character_id, numbers in {
            'girl': {11,20}, 'boy': {12,16}, 'teen-girl': {13,15,18},
            'teen-boy': {7,14,17,19},
            'young-woman': {5,9,21,23,25,26,29,47,54,74,83},
            'young-man': {22,24,27,28,30,50,58,62},
            'older-woman': {3,39,53,59,60},
            'older-man': {40,55,68,80,85,92,98},
        }.items():
            self.assertEqual(by_id[character_id], numbers)

    def test_requested_text_changes(self):
        cards = {card['id']: card for card in self.source}
        self.assertIn('свечу', cards[5]['harm'])
        self.assertNotIn('пожертвование', cards[5]['harm'])
        self.assertIn('друг сочтёт', cards[17]['situation'])
        self.assertIn('лайков и репостов', cards[20]['situation'])
        self.assertIn('магистратуре', cards[23]['situation'])
        self.assertNotIn('унизительно', cards[25]['harm'])
        for card in self.source:
            for field in ('situation', 'harm', 'fair', 'gospel'):
                self.assertNotRegex(card[field], r'(?i)уни[жз]|жесток|злоб|презр|расправ')

    def test_paid_help_is_a_legitimate_agreed_service(self):
        cards = {card['id']: card for card in self.source}
        annotations = json.loads((builder.HERE / 'priority-annotations.source.json').read_text(encoding='utf-8'))
        by_id = {item['id']: item for item in annotations}
        for number, kind in [(8, 'fair'), (32, 'fair'), (55, 'gospel'), (73, 'fair'), (84, 'fair'), (97, 'fair')]:
            self.assertRegex(cards[number][kind], r'оплат|цену|цене')
            self.assertRegex(cards[number][kind], r'соглас|Обсужу')
            self.assertEqual(by_id[number][kind][1], '', f'Paid help is not a risk in {number}')
        self.assertIn('По правилам площадки', cards[84]['situation'])
        self.assertIn('если он откажется, уберу', cards[84]['fair'])
        self.assertIn('без договорённости', cards[84]['harm'])
        self.assertIn('если услуга недоступна', cards[8]['fair'])

    def test_quote_typography(self):
        self.assertEqual(builder.format_quote('и сказал: -- иди;'), 'И сказал: — иди.')
        self.assertEqual(builder.format_quote('почему?'), 'Почему?')
        self.assertEqual(builder.format_quote('сказал,'), 'Сказал.')
        self.assertEqual(builder.format_quote('слушайте!'), 'Слушайте!')
        for ending in [':', ';', '…', '—', '', ',  ']:
            self.assertEqual(builder.format_quote('слово' + ending), 'Слово.')

    def test_answers_use_religiously_inclusive_wording(self):
        for card in self.cards:
            for answer in card['answers']:
                self.assertNotRegex(answer['text'], r'(?i)христиан')


if __name__ == '__main__':
    unittest.main()
