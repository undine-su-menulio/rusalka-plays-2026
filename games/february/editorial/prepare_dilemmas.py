"""Build the editorial list with typographically formatted supplied Gospel verses.

No network access and no changes to the supplied New Testament are needed.
"""
from collections import Counter
from pathlib import Path
import hashlib
import json
import re

HERE = Path(__file__).resolve().parent
SOURCE = HERE.parents[1] / 'Февраль_Новый завет.txt'
BOOKS = {
    'Mt': ('Матфея', 'Мф.'),
    'Mk': ('Марка', 'Мк.'),
    'Lk': ('Луки', 'Лк.'),
    'Jn': ('Иоанна', 'Ин.'),
}


def read_verses(raw):
    # The supplied text is Windows-1251, not damaged UTF-8.
    verses = {}
    book = chapter = None
    for line in raw.decode('cp1251').splitlines():
        line = line.strip()
        if re.fullmatch(r'== [^=]+ ==', line):
            book = next((code for code, (name, _) in BOOKS.items()
                         if line.startswith(f'== От {name} ')), None)
            chapter = None
        elif match := re.fullmatch(r'=== (\d+) ===', line):
            chapter = int(match[1])
        elif book and chapter and (match := re.fullmatch(r'(\d+) (.+)', line)):
            key = (book, chapter, int(match[1]))
            assert key not in verses, f'Duplicate source verse: {key}'
            verses[key] = match[2]
    assert len(verses) == 3779, 'Unexpected Gospel structure in the supplied text'
    return verses


def format_quote(text):
    """Change typography only; retain the supplied words and internal punctuation."""
    text = re.sub(r'-{2,}', '—', text.strip())
    for index, char in enumerate(text):
        if char.isalpha():
            text = text[:index] + char.upper() + text[index + 1:]
            break
    if text[-1] not in '.?!':
        text = text.rstrip(',;:…—–- \t\r\n') + '.'
    return text


def passage(reference, verses):
    match = re.fullmatch(r'(Mt|Mk|Lk|Jn) (\d+):(\d+)(?:-(\d+))?', reference)
    assert match, f'Invalid reference: {reference}'
    book, chapter, start, end = match.groups()
    chapter, start, end = int(chapter), int(start), int(end or start)
    assert start <= end
    selected = [{'verse': number, 'text': format_quote(verses[book, chapter, number])}
                for number in range(start, end + 1)]
    label = f'Евангелие от {BOOKS[book][0]}, {chapter}:{start}'
    if end != start:
        label += f'–{end}'
    contexts = json.loads((HERE / 'quote-contexts.json').read_text(encoding='utf-8'))
    assert reference in contexts, f'Missing editorial context: {reference}'
    return {
        'reference': reference,
        'label': label,
        'context': contexts[reference],
        'text': format_quote(' '.join(verses[book, chapter, number]
                                     for number in range(start, end + 1))),
        'verses': selected,
    }


INTRO = """# Февраль · 100 нравственных ситуаций

Редакционный черновик для согласования. Ситуации и ответы — авторские; цитаты взяты из предоставленного файла `Февраль_Новый завет.txt` (Windows-1251). Слова не осовремениваются и не заменяются. Оформление цитат приведено к единому виду: двойной дефис заменён на длинное тире, первая буква — прописная, конечные точка с запятой или двоеточие заменены точкой; при необходимости добавлен конечный знак. Исходный файл не изменён. Ссылка указана у каждой ситуации. В некоторых случаях выбран целый короткий отрывок, чтобы не обрезать мысль посередине.

## Как читать варианты

- **А · Причинить вред:** обман, жестокость, эксплуатация, месть или сознательное уклонение от ответственности. Вредный ответ иногда прикрыт благочестивыми словами: это намеренная часть замысла.
- **Б · Нравственный, без религиозного обоснования:** честный и ответственный ответ, основанный на справедливости, правах, профессиональном долге и безопасности. Это не плохой, не бездуховный и не неполноценный выбор.
- **В · Евангельский акцент:** авторское прочтение ситуации через милосердие, покаяние, смирение, деятельную любовь и отказ от мести или тщеславия. Порой внешнее действие совпадает с Б, а различие касается мотивации. Человек без религиозной веры также способен выбрать описанное здесь великодушие.

Эти три позиции не являются классификацией людей по религии. «Нехристианский» не означает «злой». Б и В во многих ситуациях совместимы; из Евангелия не всегда следует единственный современный алгоритм действий. Комментарий после цитаты обозначает связь и пределы её применения. Наличие религиозных слов само по себе не делает ответ В.

## Рамка будущей игры

- За игру — пять разных ситуаций, герой начинает в центре. Для разнообразия стоит брать по одной ситуации из пяти разных тематических разделов, не повторяя карточки в партии.
- Направления «влево / центр / вправо» — условная иллюстрация ответов А / Б / В, а не шкала ценности человека. Нравственный выбор Б не следует называть злом или ошибкой.
- А / Б / В и редакционные заголовки вариантов нужны для согласования. В самой игре лучше показывать только тексты ответов, а авторскую классификацию раскрывать в разборе: иначе достаточно всегда выбирать явно подписанный ответ.
- В карточках оставлены только нейтральные метки А / Б / В: смысл вариантов раскрывается в пояснении после цитаты. Оценочные подписи в самих ответах не используются. Повторяющиеся визуальные типажи описаны отдельно в `Персонажи.md`; роли героев в этом документе не унифицируются.
- После ответа — одинаковый для всех вариантов данной ситуации отрывок Евангелия, затем пояснение. Не выдавать выборочную цитату за приговор игроку.
- Ситуации обращаются к игроку на «вы», ответы сформулированы от первого лица. Местоимения третьего лица в ситуациях относятся только к другим участникам. Если исходный контекст называет нескольких людей, отдельное поле `player_role` уточняет, чью роль принимает игрок, не меняя исходное поле `audience`.
- Итог: **«Какие евангельские ценности проявились в этих пяти выборах»** или **«Насколько эти выборы созвучны евангельским ценностям»**. Не использовать «Бог любит вас на X%», «вы спасены», «вы далеки от Бога» или проценты святости. Пять воображаемых ответов не измеряют веру, спасение и действительную близость человека к Богу.
- В финале полезнее кратко назвать проявившиеся темы и предложить один вопрос для размышления. Выбор А не повод объявлять человека безнадёжным: возвращение и исправление остаются возможными.
- Некоторые карточки затрагивают болезнь, семейное насилие и утрату. Они не предназначены для маленьких детей; в будущей игре уместны предупреждение и пропуск без штрафа. Возраст персонажа не означает возраст рекомендуемого игрока.

## Безопасность и богословские оговорки

Лечение проводится медицинскими специалистами с информированным согласием. Молитва не заменяет необходимую помощь. Прощение не требует возвращаться в опасную среду, скрывать преступление, отменять последствия или немедленно восстанавливать доверие. Помощь должна быть посильной; отказ от саморазрушения не является духовным поражением. Забота о детях и зависимых людях не может служить платой за эффектный религиозный жест.

Стихи о милосердии не отменяют защиты пострадавших. Ключевые примеры с «благочестивым» самообманом: 1–10, 46, 63, 67, 70, 92–93, 95, 97, 99. Применение текста — редакционная интерпретация, а не бесспорное толкование от имени всех христианских конфессий. Перед выпуском желательна богословская и педагогическая редактура.

---
"""


def build():
    raw = SOURCE.read_bytes()
    digest = hashlib.sha256(raw).hexdigest()
    verses = read_verses(raw)
    draft = json.loads((HERE / 'dilemmas.source.json').read_text(encoding='utf-8'))
    prepare_characters(draft)
    assert len(draft) == 100
    assert [card['id'] for card in draft] == list(range(1, 101))
    assert len({card['title'] for card in draft}) == 100
    assert len({card['situation'] for card in draft}) == 100
    assert set(Counter(card['theme'] for card in draft).values()) == {10}
    cards = []
    sections = [INTRO]
    current_theme = None
    for card in draft:
        for key in ['theme', 'title', 'audience', 'situation', 'harm', 'fair', 'gospel', 'ref', 'comment']:
            assert isinstance(card[key], str) and card[key].strip(), (card['id'], key)
        assert len({card['harm'], card['fair'], card['gospel']}) == 3
        quote = passage(card['ref'], verses)
        cards.append({
            'id': card['id'], 'theme': card['theme'], 'title': card['title'],
            'audience': card['audience'],
            'player_role': card.get('player_role', card['audience']),
            'situation': card['situation'],
            'answers': [
                {'kind': 'harm', 'text': card['harm']},
                {'kind': 'secular-ethical', 'text': card['fair']},
                {'kind': 'gospel-oriented', 'text': card['gospel']},
            ],
            'gospel': quote, 'comment': card['comment'],
        })
        if card['theme'] != current_theme:
            current_theme = card['theme']
            sections.append(f'\n## {current_theme}\n')
        sections.append(
            f"\n### {card['id']:03d}. {card['title']}\n\n"
            f"**Герой / контекст:** {card['audience']}.\n\n"
            f"**Ваша роль:** {card.get('player_role', card['audience'])}.\n\n"
            f"**Ситуация:** {card['situation']}\n\n"
            f"- **А:** {card['harm']}\n"
            f"- **Б:** {card['fair']}\n"
            f"- **В:** {card['gospel']}\n\n"
            f"**Контекст (редакционное пояснение):** {quote['context']}\n\n"
            f"> {quote['text']}\n>\n> **{quote['label']}**\n\n"
            f"**Связь с ситуацией:** {card['comment']}\n"
        )
    output = {
        'status': 'editorial-draft',
        'source': {'file': SOURCE.name, 'encoding': 'windows-1251', 'sha256': digest,
                   'quotation_formatting': 'Длинное тире вместо двойного дефиса; прописная первая буква; конечный знак — точка, вопросительный знак или запятая. Слова сохранены.'},
        'notice': 'Авторская евангельская интерпретация; не измерение веры, спасения или близости человека к Богу. Нравственный секулярный ответ не является злом. См. редакционную рамку в Дилеммы.md.',
        'cards': cards,
    }
    (HERE / 'dilemmas.json').write_text(json.dumps(output, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (HERE / 'Дилеммы.md').write_text('\n'.join(sections), encoding='utf-8')
    assert hashlib.sha256(SOURCE.read_bytes()).hexdigest() == digest
    print(f'Prepared {len(cards)} dilemmas, {len(set(card["ref"] for card in draft))} distinct Gospel passages, {len(set(card["theme"] for card in draft))} themes.')
    print('All quotations extracted from supplied text with typography normalization; original source unchanged.')


def prepare_characters(draft):
    """Keep visual casting separate from the unchanged narrative roles."""
    characters = json.loads((HERE / 'characters.json').read_text(encoding='utf-8'))
    assert len(characters) == 12, 'Expected eight unchanged types and four adult age variants'
    assert len({character['id'] for character in characters}) == len(characters)
    assigned = [number for character in characters for number in character['cards']]
    assert sorted(assigned) == list(range(1, 101)), 'Each dilemma needs exactly one visual type'
    assert all(len(character['cards']) >= 2 for character in characters)
    by_id = {card['id']: card for card in draft}
    casting = []
    sections = [f'''# Февраль · персонажи для генерации

{len(characters)} повторяющихся визуальных типажей для ста ситуаций. Это библиотека внешности, а не сквозные биографии: один типаж может изображать разных людей в разных профессиях и обстоятельствах. Имена не назначаются. Возраст — ориентир для рисунка; если в ситуации указан точный возраст, он имеет приоритет.

**Роли, возраст и описания героев в `Дилеммы.md` оставлены как есть.** Привязка к типажу хранится отдельно в `character-casting.json`, параметры внешности — в `characters.json`.

## Разделение взрослых персонажей

Прежние `adult-woman` и `adult-man` заменены четырьмя типажами: `adult-woman-35`, `adult-woman-50`, `adult-man-35`, `adult-man-50`. Это младшие и старшие версии удачных генераций, а не новые роли в тексте.

В ситуации 037 указан возраст 32 года, в 045 — 38 лет: им назначены младшие версии. В 035 героине 45 лет: ей назначена старшая версия. Старшие версии также выбраны для отца взрослого сына (036), брата, обсуждающего уход за пожилой матерью (032), и части сюжетов о заботе о старших родственниках. Там, где возраст не указан, распределение — рабочий визуальный выбор, а не вывод о возрасте по профессии, болезни или поведению. Остальные восемь типажей и их карточки не изменены.

## Принцип смены внешности

- При переходе к ситуации игрок видит типаж, соответствующий её герою. Меняются лицо, волосы, возрастной силуэт и базовый костюм, а не только цвет одежды.
- Сохранять узнаваемые черты одного типажа во всех его изображениях. Для конкретной сцены допустимы рабочая форма и предметы роли: медицинский бейдж, фартук, школьный рюкзак, папка, телефон. Они не создают нового базового персонажа.
- Показывать обозначение роли из самой ситуации, а не подменять его названием типажа. Одна и та же внешность в разных карточках не означает общую семью, доход, профессию или историю жизни.
- Внутри одной ситуации внешность не зависит от выбранного ответа. Не обозначать нравственность привлекательностью, цветом кожи, возрастом, инвалидностью, религиозной одеждой или выражением лица. Исходная поза и мимика нейтральные, живые, без заранее заданной виноватости или святости.
- Для будущей партии из пяти карточек желательно выбирать несколько разных типажей, не меняя ради этого героя или смысл ситуации.
- Это описание и привязка для будущей генерации. Изображения и переключение персонажей в игре пока не создавались.

## Базовые типажи
''']
    for character in characters:
        sections.append(
            f"\n### {character['label']} · {character['age']}\n\n"
            f"**Код:** `{character['id']}`.\n\n"
            f"**Постоянная внешность:** {character['appearance']}\n\n"
            f"**Базовый костюм:** {character['base_outfit']}\n\n"
            '**Ситуации и исходные роли:**\n'
        )
        for number in character['cards']:
            card = by_id[number]
            casting.append({'dilemma_id': number, 'character_id': character['id'],
                            'role': card['audience']})
            sections.append(f"- {number:03d}. {card['title']} — {card['audience']}.\n")
    result = {'purpose': 'visual-generation-only',
              'notice': 'Визуальные типажи не заменяют роли и не задают сквозные биографии.',
              'casting': sorted(casting, key=lambda item: item['dilemma_id'])}
    (HERE / 'character-casting.json').write_text(
        json.dumps(result, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (HERE / 'Персонажи.md').write_text('\n'.join(sections), encoding='utf-8')


if __name__ == '__main__':
    build()
