"""Editorial candidate views; does not select final quotations."""
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent
ROOT = ROOT / 'editorial'
data = json.loads((ROOT / 'quote_candidates.json').read_text(encoding='utf-8'))
keywords = {
    'master': r'человек|истин|смерт|трамвай|Аннушк|масл|Воланд|кот|Бездомн|Берлиоз|Пилат|Иешуа|рукопис|москв|черт|сатан|дьявол|деньг|квартир|иностран|голов|сумасш|телеграм|осетр|кров|профессор|луна|бессмерт|счаст|беда|литератур|нарзан|абрикос|страх|свобод|правд',
    'moscow': r'Москв|москв|Хитров|трактир|извозчик|купц|купец|пожар|булоч|Филиппов|Сандун|бан[яиюь]|Охотн|Кремл|Трубн|Неглин|Сухарев|Грачев|Тестов|Елисеев|Столешник|люд[ьи]|писател|Гиля|репорт|газет|журналист|гостеприим|Гиляров|город|Мясницк|художник|Растег|расстег|Сухарёв',
    'sisters': r'Москв|москв|жить|жизн|труд|работ|счаст|любов|любить|будущ|лет|знать|человек|время|вер[аы]|журавл|птиц|смысл|музык|покой|отдых|прошл|страда|наук|культур|воспитан|дерев|школ|одиноч|душ|надеж|осен',
}
for book in ['master', 'moscow', 'sisters']:
    pool = []
    for item in data[book]:
        text = item['text']
        if not re.search(keywords[book], text, re.I):
            continue
        if not 65 <= len(text) <= 235:
            continue
        score = len(re.findall(keywords[book], text, re.I))
        if '—' in text or ' – ' in text or ' - ' in text:
            score -= .4
        if re.search(r'говорил|сказал|ответил|спросил|подумал', text):
            score -= 1
        if re.match(r'^(И |А |Но |Он |Она |Они |Это |Тут |Так |Потом )', text):
            score -= .3
        pool.append((score, item))
    # Review the strongest candidates, with coverage across the whole input.
    chosen = {}
    for score, item in sorted(pool, key=lambda pair: -pair[0])[:140 if book != 'moscow' else 180]:
        chosen[item['candidate']] = item
    for n in range(0, len(data[book]), max(1, len(data[book]) // 45)):
        local = [(score, item) for score, item in pool if n <= item['candidate'] < n + max(1, len(data[book]) // 45)]
        if local:
            _, item = max(local, key=lambda pair: pair[0])
            chosen[item['candidate']] = item
    (ROOT / f'review-{book}.txt').write_text('\n'.join(str(i) + ' | ' + chosen[i]['text'] for i in sorted(chosen)), encoding='utf-8')
