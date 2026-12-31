"""Build a source-verifiable quotation bank from the supplied January texts.

No downloads or text reconstruction. Run with Python 3, no dependencies.
"""
from pathlib import Path
import json
import re
import sys

ROOT = Path(__file__).resolve().parent
EDITORIAL = ROOT / 'editorial'
BOOKS = [
    ('onegin', 'Евгений Онегин', 'Александр Пушкин'),
    ('monday', 'Чистый понедельник', 'Иван Бунин'),
    ('master', 'Мастер и Маргарита', 'Михаил Булгаков'),
    ('moscow', 'Москва и москвичи', 'Владимир Гиляровский'),
    ('sisters', 'Три сестры', 'Антон Чехов'),
]

def load(title):
    path = next(p for p in ROOT.parent.glob('Январь_*.txt') if p.stem[7:].casefold() == title.casefold())
    raw = path.read_bytes()
    try:
        return path, raw.decode('utf-8-sig').replace('\r\n', '\n'), 'utf-8-sig'
    except UnicodeDecodeError:
        return path, raw.decode('cp1251').replace('\r\n', '\n'), 'cp1251'

def normalize(text):
    return re.sub(r'\s+', ' ', text).strip()

def candidates():
    all_candidates = {}
    for book_id, title, author in BOOKS:
        path, text, encoding = load(title)
        result = []
        if book_id == 'onegin':
            # Preserve verse lines; offer each intact stanza for editorial review.
            for match in re.finditer(r'(?m)(?:^[ \t]*[^\n]+\n){1,}', text):
                lines = match.group().strip().splitlines()
                if len(lines) >= 4 and sum(line.startswith('\t') for line in match.group().splitlines()) >= 3:
                    result.append({'text': '\n'.join(line.strip() for line in lines), 'offset': match.start(), 'line': text[:match.start()].count('\n') + 1})
        else:
            for para in re.finditer(r'[^\n]+', text):
                p = para.group().strip()
                if len(p) < 42:
                    continue
                # Sentence boundaries; do not split initials or common abbreviations.
                chunks = list(re.finditer(r'.+?(?:[.!?…]+[»”\"]?(?=\s+[А-ЯЁA-Z«\"—-]|$)|$)', p))
                for part in chunks:
                    quote = part.group().strip()
                    if 44 <= len(quote) <= 280 and len(quote.split()) >= 7 and '[' not in quote and ']' not in quote:
                        pos = text.find(quote, para.start(), para.end())
                        if pos >= 0:
                            result.append({'text': quote, 'offset': pos, 'line': text[:pos].count('\n') + 1})
        # Stable indexes in source order, not randomized or automatically selected.
        for i, item in enumerate(result, 1):
            item['candidate'] = i
        all_candidates[book_id] = result
        print(f'{book_id}: {len(result)} candidates, {len(text)} chars, {encoding}')
    EDITORIAL.mkdir(exist_ok=True)
    out = EDITORIAL / 'quote_candidates.json'
    out.write_text(json.dumps(all_candidates, ensure_ascii=False, indent=2), encoding='utf-8')

if __name__ == '__main__':
    candidates()
