"""Validate authored February story translations without enabling partial locales."""
import argparse
import hashlib
import json
import re
from collections import Counter
from pathlib import Path
from string import Formatter

from february_ui_sources import collect_ui

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / 'games/february'
LANGUAGES = ('en', 'el', 'tr', 'zh')
FIELDS = {'id', 'theme', 'title', 'audience', 'player_role', 'situation',
          'answers', 'gospel_reference', 'gospel_context', 'comment'}
TEXT_FIELDS = FIELDS - {'id', 'answers', 'gospel_reference'}


def unique_object(pairs):
    result = {}
    for key, value in pairs:
        assert key not in result, f'Duplicate JSON key: {key}'
        result[key] = value
    return result


def load_json(path):
    return json.loads(path.read_text(encoding='utf-8'), object_pairs_hook=unique_object)


def placeholders(text):
    fields = Counter()
    for _, name, spec, conversion in Formatter().parse(text):
        if name is not None:
            assert re.fullmatch(r'[a-z]+', name), f'Invalid template field: {name}'
            assert not spec and conversion is None, 'Formatting directives are not supported'
            fields[name] += 1
    return fields


def validate_interface(data, language, sources):
    assert set(data) == {'schema_version', 'language', 'status', 'dictionary'}
    assert data['schema_version'] == 1 and data['language'] == language
    assert data['status'] in {'complete-interface-draft-not-enabled', 'complete-interface-draft-runtime-review'}
    dictionary = data['dictionary']
    assert isinstance(dictionary, dict), f'{language}: interface dictionary must be an object'
    missing = set(sources) - set(dictionary)
    extra = set(dictionary) - set(sources)
    assert not missing and not extra, f'{language}: UI missing {sorted(missing)}; extra {sorted(extra)}'
    for source, text in dictionary.items():
        assert isinstance(text, str) and text.strip(), f'{language}: empty UI entry: {source}'
        assert text == text.strip(), f'{language}: UI whitespace: {source}'
        assert not re.search(r'[А-Яа-яЁё]|<[^>]+>|\b(?:TODO|TBD)\b', text), f'{language}: invalid UI translation: {source}'
        assert placeholders(source) == placeholders(text), f'{language}: changed UI placeholders: {source}'


def validate_story(story, original):
    assert set(story) == FIELDS, f"Story {original['id']}: missing or extra fields"
    assert story['id'] == original['id']
    assert story['gospel_reference'] == original['gospel']['reference']
    kinds = {answer['kind'] for answer in original['answers']}
    assert set(story['answers']) == kinds, f"Story {story['id']}: changed answer kinds"
    texts = [story[field] for field in TEXT_FIELDS] + list(story['answers'].values())
    for text in texts:
        assert isinstance(text, str) and text.strip(), f"Story {story['id']}: empty translation"
        assert not re.search(r'[А-Яа-яЁё]|<[^>]+>', text), f"Story {story['id']}: Russian fallback or markup"
        assert not re.search(r'\b(?:TODO|TBD)\b', text), f"Story {story['id']}: placeholder"
    assert len(set(story['answers'].values())) == 3, f"Story {story['id']}: duplicated choices"


def main(require_complete=False):
    raw = (GAME / 'data.js').read_bytes()
    cards = json.loads(raw.decode('utf-8').split('=', 1)[1].strip().removesuffix(';'))['cards']
    by_id = {card['id']: card for card in cards}
    digest = hashlib.sha256(raw).hexdigest()
    sources = collect_ui()
    complete = True
    for language in LANGUAGES:
        ui_path = GAME / 'editorial' / f'interface.{language}.json'
        if ui_path.exists():
            validate_interface(load_json(ui_path), language, sources)
            print(f'PASS: {language}, {len(sources)} UI entries; coverage and placeholders preserved')
        else:
            complete = False
            print(f'PENDING: {language}, interface dictionary')
        path = GAME / 'editorial' / f'narratives.{language}.json'
        if not path.exists():
            complete = False
            print(f'PENDING: {language}, 0/{len(cards)} stories')
            continue
        data = load_json(path)
        assert data['source_data_sha256'] == digest, f'{language}: original data changed; review translations'
        assert data['language'] == language
        ids = [story['id'] for story in data['stories']]
        assert len(ids) == len(set(ids)), f'{language}: duplicate story IDs'
        assert set(ids) <= set(by_id), f'{language}: unknown story IDs'
        for story in data['stories']:
            validate_story(story, by_id[story['id']])
        done = len(ids) == len(cards)
        complete = complete and done
        if not done:
            assert data['status'] == 'partial-editorial-draft-not-enabled'
        else:
            assert data['status'] in {'complete-narrative-draft-not-enabled', 'complete-narrative-draft-runtime-review'}
        print(f"PASS: {language}, {len(ids)}/{len(cards)} structured story drafts; IDs, answer kinds and references preserved")
    locales = json.loads((ROOT / 'game-locales.json').read_text(encoding='utf-8'))
    if not complete:
        assert 'february' not in locales, 'Partial February translations must not be advertised as complete'
    if require_complete:
        assert complete, 'February is not fully translated in all four target languages'
    return complete


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--require-complete', action='store_true')
    main(parser.parse_args().require_complete)
