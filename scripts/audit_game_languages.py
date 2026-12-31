"""Inventory the existing explicit source-to-translation dictionaries."""
import ast
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PAIR = re.compile(r"('(?:[^'\\]|\\.)*')\s*:\s*('(?:[^'\\]|\\.)*')")


def existing_words(month):
    source = (ROOT / 'games' / month / 'i18n.js').read_text(encoding='utf-8')
    source = source.split('  const selectors')[0]
    return {ast.literal_eval(key): ast.literal_eval(value) for key, value in PAIR.findall(source)}


def keyed_words(month):
    source = (ROOT / 'games' / month / 'i18n.js').read_text(encoding='utf-8')
    russian = re.split(r'\bru:\s*\{', source, maxsplit=1)[1]
    russian = re.split(r'\n\s*tr:\s*\{', russian, maxsplit=1)[0]
    return {key: ast.literal_eval(value) for key, value in re.findall(r"(\w+):\s*('(?:[^'\\]|\\.)*')", russian)}


if __name__ == '__main__':
    for month in ['april', 'may']:
        words = existing_words(month)
        print(f'\n{month}: {len(words)} source strings')
        for number, text in enumerate(words, 1):
            print(f'{number:02}: {text}')
    for month in ['june', 'july']:
        words = keyed_words(month)
        print(f'\n{month}: {len(words)} keyed strings')
        print(json.dumps(words, ensure_ascii=False, indent=2))
