"""Audit the in-progress presentation data, without changing game files or saves."""
import hashlib
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
EXPECTED_CASE_IDS = {str(value) for value in range(1, 101)}
BASELINES = {
    'cases.js': '6238322f178f509f04d38284afe398ceba8deff0af02a6b98628d1c0308828cc',
    'engine.js': 'c5c80d74ac4d266bdc15f28fa7e92384585c62d83b79d5c1aa47c5c648f54c79',
    'catalog.js': 'd18f5f017f87ffa48127c62636d4ee87fa6acdf03dd2328e1b1f5dbc4033b9eb',
}


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        assert key not in result, f'Duplicate translation key: {key}'
        result[key] = value
    return result


def assignment(filename, name):
    text = (ROOT / filename).read_text(encoding='utf-8')
    return json.loads(text.split('globalThis.' + name + ' = ', 1)[1].strip().removesuffix(';'),
                      object_pairs_hook=unique_object)


def main():
    for filename, expected in BASELINES.items():
        assert hashlib.sha256((ROOT / filename).read_bytes()).hexdigest() == expected, filename
    cases = {str(case['id']): case for case in assignment('cases.js', 'SeptemberCases')}
    translations = assignment('case-translations.js', 'SeptemberCaseTranslations')
    assert set(translations) == {'en', 'el', 'tr', 'zh'}
    batch = set(translations['en'])
    assert batch == EXPECTED_CASE_IDS and batch == set(cases), 'Expected complete translated bank 001-100'
    scalar = ('name', 'program', 'rule')
    lists = ('credited', 'uncredited', 'ruleBullets', 'criticisms')
    expected_keys = set(scalar + lists + ('choices',))
    count = 0

    def check_text(text, context):
        nonlocal count
        assert isinstance(text, str) and text.strip() == text and text, context
        assert not re.search(r'[\u0400-\u04ff]', text), context
        assert not re.search(r'<[^>]*>|\b(?:TODO|TBD)\b|\ufffd', text), context
        count += 1

    for language, entries in translations.items():
        assert set(entries) == batch, f'Unequal locale coverage: {language}'
        for case_id, entry in entries.items():
            original = cases[case_id]
            assert set(entry) == expected_keys, (language, case_id, 'schema')
            for key in scalar:
                check_text(entry[key], (language, case_id, key))
            for key in lists:
                assert len(entry[key]) == len(original[key]), (language, case_id, key)
                for index, text in enumerate(entry[key]):
                    check_text(text, (language, case_id, key, index))
            assert set(entry['choices']) == {str(choice['id']) for choice in original['choices']}
            for choice_id, choice in entry['choices'].items():
                assert set(choice) == {'text', 'verdict'}, (language, case_id, choice_id)
                for key, text in choice.items():
                    check_text(text, (language, case_id, choice_id, key))
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    for filename in ('case-translations.js', 'catalog-translations.js', 'presentation.js', 'i18n.js'):
        assert filename in html and html.index(filename) < html.index('src="game.js'), 'Required presentation dependency before controller'
    registry = json.loads((ROOT.parents[1] / 'game-locales.json').read_text(encoding='utf-8'))
    assert registry.get('september') == ['ru', 'en', 'el', 'tr', 'zh'], 'September locale order'
    print(f'PASS: {len(batch)}/100 cases x 4 locales, {count} text fields; exact document/choice coverage in batch.')
    metadata = assignment('catalog-translations.js', 'SeptemberCatalogTranslations')
    labels = metadata['labels']
    catalog_source = (ROOT / 'catalog.js').read_text(encoding='utf-8')
    original_labels = re.findall(r"\['([^']+)', \[", catalog_source)
    assert len(labels) == len(original_labels) and {row[0] for row in labels} == set(original_labels)
    before_catalog_count = count
    for row in labels:
        assert len(row) == 5
        for value in row[1:]:
            check_text(value, ('catalog', row[0]))
    people = metadata['people']
    assert len(people) == 100 and {str(row[0]) for row in people} == set(cases)
    for row in people:
        assert len(row) == 9
        for value in row[1:]:
            check_text(value, ('metadata', row[0]))
        for index, language in enumerate(('en', 'el', 'tr', 'zh')):
            if str(row[0]) in translations[language]:
                entry = translations[language][str(row[0])]
                assert [entry['name'], entry['program']] == row[1 + index * 2:3 + index * 2]
    for index in range(4):
        assert len({row[1 + index * 2] for row in people}) == 100, 'Translated names must remain unique'
    print(f'PASS: 100 names/programs and {len(labels)} group/section labels x 4 locales; {count - before_catalog_count} catalog text fields.')
    print('PASS: original bank, engine and catalog hashes unchanged; presentation dependencies precede controller.')
    print('PASS: September registered in RU/EN/EL/TR/ZH order. Integration, visual acceptance and interface data have separate checks.')


if __name__ == '__main__':
    main()
