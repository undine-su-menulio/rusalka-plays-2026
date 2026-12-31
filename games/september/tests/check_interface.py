"""Audit interface text against original and bound controllers; no saves or network."""
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def normalize(text):
    return re.sub(r'[ \t]+', ' ', text.replace('\u00a0', ' ')).strip()


class InterfaceSources(HTMLParser):
    def __init__(self):
        super().__init__()
        self.sources = set()

    def add(self, text):
        if re.search(r'[\u0400-\u04ff]', text):
            self.sources.add(normalize(text))

    def handle_data(self, text):
        self.add(text)

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key in ('alt', 'aria-label', 'placeholder', 'content'):
                self.add(value or '')


def main():
    text = (ROOT / 'translations.js').read_text(encoding='utf-8')
    rows = json.loads(text.split('globalThis.SeptemberInterfaceRows = ', 1)[1].strip().removesuffix(';'))
    keys = [normalize(row[0]) for row in rows]
    assert len(keys) == len(set(keys)), 'Duplicate normalized source'
    placeholders = lambda value: set(re.findall(r'\{(\w+)\}', value))
    preserved_file = '100-ситуаций.md'
    for row in rows:
        assert len(row) == 5
        for index, value in enumerate(row):
            assert isinstance(value, str) and value and value == value.strip(), row[0]
            assert not re.search(r'<[^>]*>|\b(?:TODO|TBD)\b|\ufffd', value), row[0]
            assert placeholders(value) == placeholders(row[0]), (row[0], index, 'variables')
            if index:
                # This is an actual local source filename, not untranslated UI prose.
                assert not re.search(r'[\u0400-\u04ff]', value.replace(preserved_file, '')), (row[0], index)
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    parser = InterfaceSources()
    parser.feed(html)
    assert len(parser.sources) == 100, 'Update inventory after changing original HTML'
    assert parser.sources <= set(keys), sorted(parser.sources - set(keys))
    assert all(name in html for name in ('translations.js', 'interface.js', 'i18n.js'))
    # Ordinary Russian literals from the original controller must be covered too.
    months = json.loads((ROOT.parents[1] / 'months.json').read_text(encoding='utf-8'))
    original = ROOT.parents[2] / next(month['month'] for month in months if month['slug'] == 'september') / 'game.js'
    # The 9bd423… baseline belongs to the site's pre-i18n controller,
    # which already included declared history/scroll fixes, not this source.
    assert hashlib.sha256(original.read_bytes()).hexdigest() == 'c429ef6c2449cbaf9730165314f181268bc5ec8ea2fcf181d5522a7f13a2e327'
    controller = original.read_text(encoding='utf-8')
    literals = set()
    for value in re.findall(r"'((?:[^'\\]|\\.)*)'", controller):
        value = normalize(value.replace(r'\u00a0', ' '))
        if re.search(r'[\u0400-\u04ff]', value):
            literals.add(value)
    # Fragments become templates; letters are locale-specific; е is RU search folding.
    fragments = {'А', 'Б', 'В', 'е', '· дело №', 'Доступно дел:', 'из', 'Решено:',
                 'Портрет:', 'Специальность:', 'человек', 'человека', 'поступил', 'поступили',
                 'Дополнительные 2 балла помогли подтвердить достижение и пройти конкурс.',
                 'Каждому из них помогли дополнительные 2 балла за подтверждённое достижение.',
                 'Лучший результат на этом устройстве:', 'Рабочий день завершён.', 'баллов из 10.'}
    assert literals - fragments <= set(keys), sorted(literals - fragments - set(keys))
    # Enumerate every Russian template literal too; do not silently miss interpolated UI.
    templates = {
        'Дело ${index + 1} из 5': ['Дело {number} из 5'],
        "Дело ${i + 1}: ${i < round.answers.length ? 'решение принято' : i === index ? 'сейчас открыто' : 'ожидает'}": ['Дело {number}: {status}'],
        "Благодаря вам сегодня в университет ${admitted === 1 ? 'поступил' : 'поступили'} ${admitted} ${people}. ${admitted === 1 ? 'Дополнительные 2 балла помогли подтвердить достижение и пройти конкурс.' : 'Каждому из них помогли дополнительные 2 балла за подтверждённое достижение.'}": [
            'Благодаря вам сегодня в университет поступил {count} человек. Дополнительные 2 балла помогли подтвердить достижение и пройти конкурс.',
            'Благодаря вам сегодня в университет поступили {count} человека. Каждому из них помогли дополнительные 2 балла за подтверждённое достижение.',
            'Благодаря вам сегодня в университет поступили {count} человек. Каждому из них помогли дополнительные 2 балла за подтверждённое достижение.'
        ],
        'Прибавка: ${count(2)} из 5 · Без изменений: ${count(0)} · Исправлено прежних ошибок: ${count(-2)}': [
            'Прибавка: {added} из 5 · Без изменений: {unchanged} · Исправлено прежних ошибок: {corrected}'
        ]
    }
    actual_templates = {value for value in re.findall(r'`([^`]*)`', controller)
                        if re.search(r'[\u0400-\u04ff]', value)}
    assert actual_templates == set(templates), 'Update dynamic interface inventory'
    assert all(key in keys for values in templates.values() for key in values)
    bound = (ROOT / 'game.js').read_text(encoding='utf-8')
    bound_literals = {normalize(value.replace(r'\u00a0', ' ')) for value in re.findall(r"'((?:[^'\\]|\\.)*)'", bound)
                      if re.search(r'[\u0400-\u04ff]', value)}
    assert bound_literals <= set(keys), sorted(bound_literals - set(keys))
    registry = json.loads((ROOT.parents[1] / 'game-locales.json').read_text(encoding='utf-8'))
    assert registry.get('september') == ['ru', 'en', 'el', 'tr', 'zh'], 'September locale order'
    print(f'PASS: {len(rows)} interface rows x 4 locales = {len(rows) * 4} translated fields; all 100 HTML text/attribute sources covered.')
    print('PASS: controller literals and all 4 Russian template literals, placeholder parity, unique normalized sources; only preserved local filename contains Cyrillic.')
    print('PASS: original controller preserved; bound controller literals covered. Live behavior and visual quality have separate tests.')


if __name__ == '__main__':
    main()
