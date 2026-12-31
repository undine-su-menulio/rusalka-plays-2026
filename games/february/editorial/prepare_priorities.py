"""Editorial analysis only; does not import or write game data or mechanics."""
from collections import Counter
from hashlib import sha256
from itertools import combinations
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent
KEYS = ('harm', 'fair', 'gospel')
PRIORITIES = {
    'care': ('Забота', 'Конкретная помощь, участие и внимание к благополучию другого.'),
    'justice': ('Справедливость', 'Равное отношение, права, соразмерность и согласованные правила распределения.'),
    'honesty': ('Честность', 'Достоверные сведения, признание фактов, отсутствие присвоения авторства и введения в заблуждение.'),
    'responsibility': ('Ответственность', 'Исполнение принятой роли, обещания или обязательства; признание своего вклада и исправление последствий.'),
    'mercy': ('Милосердие', 'Смягчение требований, шанс на восстановление, отказ от мести и пожизненного клейма.'),
    'loyalty': ('Верность близким и своей группе', 'Сохранение отношений, принадлежности и поддержки своих; не обязательно справедливость к посторонним.'),
    'autonomy': ('Свобода выбора и согласие', 'Собственный или чужой добровольный выбор, конфиденциальность, право отказа и пределы участия; не власть над другими.'),
    'safety': ('Безопасность', 'Конкретная защита жизни, здоровья, необходимых средств, от обмана или другого указанного риска; своего или чужого.'),
    'benefit': ('Выгода и удобство', 'Материальное преимущество, карьерная возможность, сохранение ресурсов или сокращение усилий; не обязательно вред.'),
    'recognition': ('Признание и влияние', 'Одобрение, престиж, сохранение авторитета, управление поведением другого; две разные подгруппы, не готовая единая шкала.'),
    'conviction': ('Опора на убеждения и духовную практику', 'Явная религиозная или принципиальная опора: молитва, духовная дисциплина, требование знамения, следование заповеди. Не степень веры и не конфессиональная оценка.'),
    'avoidance': ('Избегание трудного решения или исправления', 'Откладывание признания, разговора, решения или восстановления последствий; не любой отдых или отказ.'),
    'retaliation': ('Возмездие', 'Ответное причинение неудобства, наказание обидчика или желание реванша; не само законное взыскание.'),
}
RISKS = {
    'abuse-influence': 'Использование связей для неправомерного преимущества',
    'appropriation': 'Присвоение денег, труда или авторства',
    'avoid-repair': 'Уклонение от исправления последствий',
    'blame-shift': 'Перенос разговора о своей вине на другого',
    'broken-agreement': 'Нарушение договорённости',
    'broken-promise': 'Нарушение или заведомая невыполнимость обещания',
    'cheating': 'Помощь в экзаменационном обмане',
    'coercion': 'Давление или принуждение',
    'collective-punishment': 'Перенос вины или наказания на непричастных',
    'concealment': 'Сокрытие существенной информации',
    'danger-unaddressed': 'Отказ реагировать на известную опасность',
    'deception': 'Обман',
    'dependency': 'Создание зависимости через помощь',
    'deprivation': 'Лишение помощи или необходимого',
    'discrimination': 'Неравное отношение по нерелевантному признаку',
    'disproportionate': 'Несоразмерность последствий',
    'escalation': 'Усиление конфликта',
    'exclusion': 'Исключение из участия или помощи',
    'exploitation': 'Использование чужой уязвимости',
    'harassment': 'Травля, унижение или преследование',
    'medical': 'Риск из-за отсрочки или подмены необходимой медицинской помощи',
    'misinformation': 'Непроверенные или выдуманные сведения',
    'misrepresentation': 'Искажающее представление фактов',
    'neglect': 'Оставление без необходимого участия или ухода',
    'privacy': 'Нарушение приватности или огласка без согласия',
    'sabotage': 'Намеренный срыв чужой возможности',
    'self-risk': 'Указанный риск для себя',
    'unfair-allocation': 'Несправедливое распределение',
    'unfair-blame': 'Необоснованное обвинение или подозрение',
    'unfair-burden': 'Перекладывание общей нагрузки',
    'unfair-punishment': 'Незаслуженное наказание',
    'unsafe-advice': 'Опасный или непроверенный совет',
    'unsafe-arrangement': 'Небезопасная договорённость',
    'unsafe-work': 'Работа с указанным риском из-за истощения или болезни',
    'unsupported-judgment': 'Безосновательный вывод о духовном превосходстве',
    'withheld-payment': 'Удержание или задержка обещанной оплаты',
}
AXES = ('care', 'justice', 'honesty', 'responsibility', 'autonomy', 'safety')


def digest(path):
    return sha256(path.read_bytes()).hexdigest()


def load():
    source = json.loads((HERE / 'dilemmas.source.json').read_text(encoding='utf-8'))
    annotations = json.loads((HERE / 'priority-annotations.source.json').read_text(encoding='utf-8'))
    return source, annotations


def compile_rows(source, annotations):
    ids = [card['id'] for card in source]
    if len(ids) != 100 or sorted(ids) != list(range(1, 101)):
        raise ValueError('Expected exactly 100 unique source cards')
    if sorted(item['id'] for item in annotations) != sorted(ids):
        raise ValueError('Annotation coverage must match unique source IDs')
    by_id = {item['id']: item for item in annotations}
    rows = []
    for card in source:
        annotation = by_id[card['id']]
        if set(annotation) != {'id', *KEYS}:
            raise ValueError(f"Invalid answer keys: {card['id']}")
        for key in KEYS:
            triple = annotation[key]
            if not isinstance(triple, list) or len(triple) != 3 or not all(isinstance(x, str) for x in triple):
                raise ValueError(f"Expected three annotation strings: {card['id']}/{key}")
            tags, risks, rationale = triple
            tokens, risk_tokens = tags.split(), risks.split()
            direct = [tag for tag in tokens if not tag.startswith('~')]
            invoked = [tag[1:] for tag in tokens if tag.startswith('~')]
            if not tokens or any(tag not in PRIORITIES for tag in direct + invoked):
                raise ValueError(f"Invalid priority: {card['id']}/{key}")
            if len(set(direct + invoked)) != len(tokens):
                raise ValueError(f"Duplicate or contradictory priority: {card['id']}/{key}")
            if len(set(risk_tokens)) != len(risk_tokens) or any(tag not in RISKS for tag in risk_tokens):
                raise ValueError(f"Invalid risk: {card['id']}/{key}")
            if len(rationale.strip()) < 20:
                raise ValueError(f"Missing rationale: {card['id']}/{key}")
            rows.append({
                'card_id': card['id'], 'answer_key': key, 'theme': card['theme'],
                'title': card['title'], 'role': card.get('player_role', card['audience']),
                'situation': card['situation'], 'answer': card[key],
                'direct': direct, 'invoked_only': invoked, 'risks': risk_tokens,
                'rationale': rationale,
            })
    return rows


def summarize(rows):
    frequencies = []
    for tag, (label, _) in PRIORITIES.items():
        matching = [row for row in rows if tag in row['direct']]
        frequencies.append({
            'tag': tag, 'label': label, 'answers': len(matching),
            'cards': len({row['card_id'] for row in matching}),
            'themes': len({row['theme'] for row in matching}),
            'by_theme': dict(sorted(Counter(row['theme'] for row in matching).items())),
            'by_answer_key': {key: sum(row['answer_key'] == key for row in matching) for key in KEYS},
            'invoked_only': sum(tag in row['invoked_only'] for row in rows),
        })
    frequencies.sort(key=lambda item: (-item['answers'], item['tag']))
    pairs = []
    for a, b in combinations(PRIORITIES, 2):
        left = {i for i, row in enumerate(rows) if a in row['direct']}
        right = {i for i, row in enumerate(rows) if b in row['direct']}
        both, union = len(left & right), len(left | right)
        pairs.append({'tags': [a, b], 'answers': both, 'jaccard': round(both / union, 4) if union else 0})
    pairs.sort(key=lambda item: (-item['answers'], item['tags']))
    axes = set(AXES)
    no_axis = [row for row in rows if not axes.intersection(row['direct'])]
    return {
        'cards': len({row['card_id'] for row in rows}), 'answers': len(rows),
        'frequencies': frequencies, 'cooccurrences': pairs,
        'risk_counts': dict(sorted(Counter(tag for row in rows for tag in row['risks']).items())),
        'answers_with_risks': sum(bool(row['risks']) for row in rows),
        'answers_with_risks_by_key': {key: sum(bool(row['risks']) and row['answer_key'] == key for row in rows) for key in KEYS},
        'without_direct_priority': [[row['card_id'], row['answer_key']] for row in rows if not row['direct']],
        'proposed_axes': list(AXES), 'covered_by_axes': len(rows) - len(no_axis),
        'without_axis': [[row['card_id'], row['answer_key']] for row in no_axis],
        'axis_coverage_by_key': {key: sum(row['answer_key'] == key and bool(axes.intersection(row['direct'])) for row in rows) for key in KEYS},
        'within_card_discrimination': {
            tag: sum(len({tag in row['direct'] for row in rows if row['card_id'] == card_id}) > 1
                     for card_id in {row['card_id'] for row in rows}) for tag in AXES
        },
    }


def names(tags):
    return ', '.join(PRIORITIES[tag][0] for tag in tags) or 'не установлен'


def markdown(rows, stats):
    lines = [
        '# Приоритеты выбора: редакционная разметка 300 ответов', '',
        'Статус: исследовательский отчёт первого этапа. Предложение об одном радаре ниже сохранено как основание решения; актуальная реализация двух радаров описана в `Редактура-и-финал.md`. Это ручная интерпретация текстов, не психологический тест и не измерение личности. Второй независимый разметчик не участвовал.', '',
        '## Как читать разметку', '',
        '- Источник смысла — точный ответ вместе с его ситуацией. Заголовок, цитата и комментарий не дописывают отсутствующий мотив.',
        '- В исходнике каждая карточка содержит `id` и три поля `harm`, `fair`, `gospel`: `["теги приоритетов", "теги риска", "обоснование"]`. Это старые технические ключи, не новые диагнозы ответа.',
        '- Прямой тег означает поддержанный текстом приоритет или выбранную опору. Это не одобрение всего поступка: забота, лояльность, безопасность и убеждения тоже могут сочетаться с вредным средством.',
        '- `~tag` означает только заявленное/подразумеваемое оправдание: описанное действие не даёт оснований засчитать защиту этого приоритета. Такие теги считаются отдельно, не попадают в частоты прямых тегов и не дают вклада в ось.',
        '- Риски размечены по действиям и обстоятельствам, а не вычислены из старого ключа `harm`. Метка фиксирует действие или риск, а не доказанный результат и не качество человека. Пустой список не гарантирует отсутствия любого вреда.',
        '- Один ответ может содержать несколько тегов. Это не веса и не ранжирование мотивов внутри ответа. Частоты не складываются в 100%.',
        '- Не приписываем добрый мотив любому вредному решению, но и не отрицаем реальную помощь только из-за вредного средства. Пример: 020/harm получает и заботу (передача продуктов), и нарушение приватности.',
        '- Границы и безопасность относятся как к игроку, так и к другим участникам. Это не ось эгоизма; выгода не равна защите границ.', '',
        '## Словарь приоритетов', '',
    ]
    for tag, (label, description) in PRIORITIES.items():
        lines.append(f'- **{label}** (`{tag}`): {description}')
    lines += ['', '## Частоты', '',
              'Прямые теги; «карточки» — хотя бы один ответ с тегом, «темы» — хотя бы одна такая карточка. Возможность встретить тег не означает возможность содержательно выбрать его вместо альтернатив.', '',
              '| Приоритет | Ответы / 300 | Карточки / 100 | Темы / 10 | Только оправдание |',
              '|---|---:|---:|---:|---:|']
    for item in stats['frequencies']:
        lines.append(f"| {item['label']} | {item['answers']} | {item['cards']} | {item['themes']} | {item['invoked_only']} |")
    lines += ['', '### Совместная встречаемость: десять наиболее частых пар', '',
              'Жаккар = число ответов с обоими тегами / число ответов хотя бы с одним. Совпадение не доказывает тождественность понятий.', '',
              '| Пара | Ответы | Жаккар |', '|---|---:|---:|']
    for pair in stats['cooccurrences'][:10]:
        lines.append(f"| {names(pair['tags'])} | {pair['answers']} | {pair['jaccard']:.3f} |")
    lines += ['', '## Предложение для финального экрана', '',
              '**Шесть наиболее представленных самостоятельных понятий:** забота, справедливость, честность, ответственность, свобода выбора и согласие, безопасность.', '',
              'Пока не объединять честность со справедливостью, ответственность с заботой, а безопасность со свободой: проверка фактов, распределение прав, исполнение обещаний и согласие — разные основания. Милосердие не растворять в заботе: помощь и смягчение требований не одно и то же. Частоты и пары приведены для проверки выбора осей, а не как доказательство валидности шкалы.', '',
              f"**Ограничение этой шестёрки:** она охватывает {stats['covered_by_axes']} из 300 ответов хотя бы одним прямым тегом. Покрытие по старым ключам: " + ', '.join(f"{key}: {stats['axis_coverage_by_key'][key]}/100" for key in KEYS) + '.', '',
              '**Один такой радар недостаточен.** Если показывать только шесть положительно звучащих осей, большинство вредящих выборов снова превратятся в «мало ценностей». Поэтому радар допустим только как часть результата, а не замена всей интерпретации.', '',
              'Рядом нужен равноправный текстовый блок **«Другие основания ваших решений»**: выгода и удобство; признание и влияние; верность своим; опора на убеждения; избегание исправления; возмездие; милосердие. Показывать лишь подтверждённые выбранными ответами основания с примерами, без утверждений «вы такой человек». Не объединять их в одну ось «интересы себя»: месть и влияние не равны удобству, а лояльность может защищать другого.', '',
              'Отдельный блок **«Что это означало для участников»** называет конкретные действия: например, раскрытие личных сведений, обман или лишение помощи. Не суммарный балл вредности и не противовес, который можно «погасить» заботой в другой истории.', '',
              '**Если нужен строго один рисунок без дополнительных блоков, на текущем материале я не рекомендую радар из 5–6 осей.** Честнее показать список подтверждённых оснований выбранных пяти решений либо сначала переработать банк ответов.', '',
              '### Почему не добавить «выгоду» шестой осью вместо безопасности', '',
              'Она представлена достаточно часто, но выпадут конкретные медицинские, финансовые и защитные решения. При этом ось выгоды всё равно не объяснит месть, власть и избегание. Это допустимый иной акцент дизайна, но не решение проблемы полного покрытия.', '',
              '### Что ещё ограничивает диаграмму', '',
              '- Пять историй — максимум пять наблюдений, а не устойчивый профиль. Разные истории дают разные возможности проявить каждый приоритет; случайный набор не позволяет напрямую сравнивать людей или повторные прохождения.',
              '- Предлагаемый заголовок: **«На что вы опирались в этих историях»**. Оговорка: «Это описание выбранных ответов в пяти вымышленных ситуациях, а не оценка личности».',
              '- Если прототипировать числа, показывать количество выборов с тегом (0–5), без процентов нравственности, идеального контура и общей площади как достижения. Несколько тегов в ответе не делят один балл между собой; сумма может превышать пять. Это предложение, не реализованная формула.',
              '- Нужны сведения о возможностях: тег был в выбранном ответе / встречался среди предложенных. Если возможностей не было, писать «не встретилось», а не «0 ценности». Даже условная доля при 1–2 возможностях не даёт надёжного процента.',
              '- Общие теги всех трёх ответов описывают тему, но не различают выбор. В статистике отдельно посчитаны карточки, где наличие каждого из шести тегов различается между ответами; это ещё не доказательство равных возможностей выбора.',
              '- Ноль по всем шести осям не означает отсутствие мотивов: показывать основание вне осей или «приоритет недостаточно определён», с самим ответом. Не дорисовывать его как безопасность.',
              '- Радарная площадь и соседство осей создают визуальные связи, которых разметка не доказывает; порядок осей и масштабы должны быть фиксированными. Для пяти наблюдений горизонтальные счётчики могут быть понятнее радара.',
              '- В банке изначально есть неравенство объёма: многие `gospel`-ответы перечисляют больше действий и поэтому получают больше тегов. Перевод −1/0/+1 в количество «ценностей» не устранит морализаторство. До запуска нужны выравнивание альтернатив и повторное пользовательское тестирование.',
              '- `recognition` смешивает одобрение/статус и контроль/власть; `benefit` — деньги, карьеру и удобство. В текущем редакционном слое это широкие поисковые рубрики. Перед количественным использованием их нужно разделить и повторно разметить, а не считать единой психологической чертой.',
              '- Религиозную опору учитывать и в безопасных решениях, а не только в опасных. Она не означает ни правильность, ни ошибочность решения; обычная молитва не равна отказу от медицины.',
              '- Свобода выбора не является названием для издевательства, саботажа или публикации чужих данных. Милосердие не требует возвращаться к насилию или отказаться от суда; молитва не заменяет лечение.',
              '- Ключи, число тегов и отсутствие риска не измеряют веру, спасение, любовь Бога или ценность человека.', '',
              '### Карточки без установленного прямого приоритета', '']
    for card_id, key in stats['without_direct_priority']:
        row = next(row for row in rows if row['card_id'] == card_id and row['answer_key'] == key)
        lines.append(f"- **{card_id:03d}/{key} — {row['title']}**: {row['rationale']}")
    lines += ['', 'Здесь сохранено только оправдание и действие. Не следует приписывать месть, признание или корысть без текстового основания.', '',
              '### Различимость осей внутри карточки', '',
              '| Ось | Карточек, где наличие тега отличается между ответами / 100 |', '|---|---:|']
    for tag, count in stats['within_card_discrimination'].items():
        lines.append(f'| {PRIORITIES[tag][0]} | {count} |')
    lines += ['', '## Аудит и воспроизведение', '',
              'Запуск из этой папки: `python prepare_priorities.py`, затем `python -m unittest test_priorities.py test_dilemmas.py`.', '',
              '`priority-annotations.json` содержит точные ситуации и ответы с раздельными полями `direct`, `invoked_only`, `risks`; `priority-statistics.json` — частоты по каждой теме и старому ключу, все пары и покрытие. В обоих файлах сохранены SHA-256 исходных текстов и разметки.', '',
              f"Метки действий/риска есть в {stats['answers_with_risks']} ответах. Распределение по старым ключам: " + ', '.join(f"{key}: {stats['answers_with_risks_by_key'][key]}" for key in KEYS) + '. Совпадение с прежней категорией не является независимой валидацией: банк изначально написан с этой структурой, разметчик видел ключи.', '',
              'Проверка программы подтверждает полноту, словарь, точную связь с источником и воспроизводимость. Она не доказывает истинность ручной интерпретации. Нужны независимая повторная разметка, согласование спорных случаев и проверка формулировок участниками.', '',
              'Этот генератор пишет только три редакционных отчёта. После согласования следующего этапа реализованы два радара и PNG; актуальный статус механики и фона см. в `Редактура-и-финал.md`.', '',
              '## Словарь действий и рисков', '']
    for tag, description in RISKS.items():
        lines.append(f"- `{tag}` — {description} ({stats['risk_counts'].get(tag, 0)} ответов).")
    lines += ['', '## Все 300 ответов', '', 'Порядок ниже исходный, не игровой. В игре ответы перемешиваются.', '']
    for index in range(0, len(rows), 3):
        card_rows = rows[index:index + 3]
        first = card_rows[0]
        lines += [f"### {first['card_id']:03d}. {first['title']}", '',
                  f"**Тема:** {first['theme']}. **Роль:** {first['role']}.", '', first['situation'], '',
                  '| Ключ | Точный ответ | Прямые приоритеты | Только оправдание | Действия/риски | Обоснование |',
                  '|---|---|---|---|---|---|']
        for row in card_rows:
            cells = [row['answer_key'], row['answer'], names(row['direct']),
                     names(row['invoked_only']) if row['invoked_only'] else '—',
                     '; '.join(RISKS[tag] for tag in row['risks']) or 'не отмечены', row['rationale']]
            lines.append('| ' + ' | '.join(cell.replace('|', '\\|').replace('\n', '<br>') for cell in cells) + ' |')
        lines.append('')
    return '\n'.join(lines)


def build():
    source, annotations = load()
    rows = compile_rows(source, annotations)
    provenance = {
        'dilemmas.source.json': digest(HERE / 'dilemmas.source.json'),
        'priority-annotations.source.json': digest(HERE / 'priority-annotations.source.json'),
    }
    stats = summarize(rows)
    for filename, content in (
        ('priority-annotations.json', {'schema_version': 1, 'source_sha256': provenance, 'answers': rows}),
        ('priority-statistics.json', {'schema_version': 1, 'source_sha256': provenance, **stats}),
    ):
        (HERE / filename).write_text(json.dumps(content, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    (HERE / 'Приоритеты-ответов.md').write_text(markdown(rows, stats), encoding='utf-8')
    return stats


if __name__ == '__main__':
    result = build()
    print(f"Validated {result['cards']} cards, {result['answers']} answers; six-axis coverage {result['covered_by_axes']}/300.")
