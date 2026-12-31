"""List display quotations with non-em dash characters for editorial review."""
import json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
data = json.loads((root / 'quotes.json').read_text(encoding='utf-8'))
quotes = [q for q in data['quotes'] if any(c in q['text'] for c in '-–−‒')]
lines = ['# Проверка дефисов и тире', '']
for quote in quotes:
    lines.extend([f"## {quote['id']}", '', quote['text'], ''])
(root / 'editorial' / 'dash-audit.md').write_text('\n'.join(lines), encoding='utf-8')
print(f'Quotations to review: {len(quotes)}')
