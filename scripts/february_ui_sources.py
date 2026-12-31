"""February UI inventory, separate from authored narratives and technical data."""
import ast
import json
import re
from pathlib import Path

from collect_game_texts import Texts

ROOT = Path(__file__).resolve().parents[1]
GAME = ROOT / 'games/february'
TEMPLATES = [
    'Анимация: {state}',
    'Вокруг персонажа постепенно проявляется интерьер. {caption}.',
    'ИСТОРИЯ {number} ИЗ 5',
    'История {number} из 5. Вы в этой истории: {role}. {title}.',
    'Ваш выбор: {answer}',
    '{title} {welcome} Ниже — две диаграммы решений и скачивание картинки.',
    '{label}: {count} из 5',
    'В этом действии отмечено: {risks}.',
    'Ценности: {values}.',
    'Отмеченные действия и риски: {risks}.',
]


def collect_ui():
    parser = Texts()
    parser.feed((GAME / 'index.html').read_text(encoding='utf-8'))
    for name in ['game.js', 'results.js', 'interiors.js']:
        source = (GAME / name).read_text(encoding='utf-8')
        for literal in re.findall(r"'(?:[^'\\\n]|\\.)*'", source):
            value = ast.literal_eval(literal)
            if value != 'з':
                parser.add(value)
    patterns = json.loads((GAME / 'patterns-data.js').read_text(encoding='utf-8')
                          .split('=', 1)[1].strip().removesuffix(';'))
    for group in ['support', 'counter']:
        for axis in patterns[group]:
            parser.add(axis['label'])
    for entry in patterns['answers'].values():
        for field in ['other', 'risks']:
            for value in entry[field]:
                parser.add(value)
    for template in TEMPLATES:
        parser.add(template)
    return parser.texts


if __name__ == '__main__':
    print(json.dumps(collect_ui(), ensure_ascii=False, indent=2))
