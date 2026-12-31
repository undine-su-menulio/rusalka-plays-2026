"""Collect full source text nodes and explicit JS strings, never substrings."""
import ast
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def normalize(text):
    return re.sub(r'[ \t]+', ' ', text.replace('\u00a0', ' ')).strip()


class Texts(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.texts = []
        self.preserved = 0

    def add(self, text):
        text = normalize(text)
        if re.search('[А-Яа-яЁё]', text) and text not in self.texts:
            self.texts.append(text)

    def handle_data(self, text):
        if not self.preserved:
            self.add(text)

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if self.preserved or attrs.get('translate') == 'no':
            if tag not in {'area','base','br','col','embed','hr','img','input','link','meta','param','source','track','wbr'}:
                self.preserved += 1
            return
        for key in ['aria-label','alt','title','placeholder']:
            self.add(attrs.get(key, ''))
        if tag == 'meta' and attrs.get('name') == 'description':
            self.add(attrs.get('content', ''))

    def handle_endtag(self, tag):
        if self.preserved:
            self.preserved -= 1


def collect(month):
    root = ROOT / 'games' / month
    parser = Texts()
    parser.feed((root / 'index.html').read_text(encoding='utf-8'))
    for name in ['data.js', 'game.js']:
        if not (root / name).exists():
            continue
        source = (root / name).read_text(encoding='utf-8')
        for literal in re.findall(r"'(?:[^'\\\n]|\\.)*'", source):
            if re.search('[А-Яа-яЁё]', literal) and not ast.literal_eval(literal).startswith('assets/'):
                parser.add(ast.literal_eval(literal))
    return parser.texts


if __name__ == '__main__':
    for month in sys.argv[1:] or ['march']:
        sources = collect(month)
        print(f'{month}: {len(sources)} source strings')
        for i, text in enumerate(sources, 1):
            print(f'{i:03}: {text}')
