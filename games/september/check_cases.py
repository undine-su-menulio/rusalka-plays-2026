"""Validate the authored bank; optionally shuffle choices once before delivery."""
from collections import Counter
from pathlib import Path
import json
import random
import re
import sys

HERE = Path(__file__).resolve().parent
SOURCE = HERE / '100-ситуаций.md'
HEADER = re.compile(r'^## (\d{2,3})\. (.+)$', re.M)
CHOICE = re.compile(r'^- \*\*([АБВ])\. (.+)\*\* → \*\*([+−]?\d)\.\*\* (.+)$', re.M)
NAME_POOLS = json.loads((HERE / 'portrait-names.json').read_text(encoding='utf-8'))
NAME_PROFILES = {}
for gender, groups in NAME_POOLS.items():
    for group, names in groups.items():
        for name in names:
            assert name not in NAME_PROFILES, ('Repeated applicant name', name)
            NAME_PROFILES[name] = (gender, [int(value) for value in group.split(',')])
assert len(NAME_PROFILES) == 100, 'Exactly 100 distinct applicant names are required'


def applicant_profile(name, age):
    gender, primary = NAME_PROFILES[name]
    if primary in ([9], [10]):
        assert 40 <= age <= 55, (name, 'Portraits 09 and 10 require age 40–55')
        portraits = primary[:]
    else:
        assert 22 <= age < 40, (name, 'Young portraits must not receive a mature profile')
        general = [8, 11] if gender == 'female' else [4]
        portraits = sorted(set(primary + general))
    # Explicit author-requested pairs take precedence over random alternatives.
    required = {'Алёна': 1, 'Елизавета': 3, 'Евдокия': 1}
    if name in required:
        assert required[name] in primary, (name, 'Required portrait must belong to the name pool')
        portraits = [required[name]]
    return {'name': name, 'gender': gender, 'age': age, 'portraits': portraits}


def main():
    content = SOURCE.read_text(encoding='utf-8')
    assert not re.search(r'\bдруг(?:ой|ая|ое|ие|ого|ому|ую|им|ими|их|ом)\b', content, re.I), 'Replace vague other/another references throughout the bank'
    assert 'Приложены программа и сертификат посещения. Экзамена в программе нет.' in content, 'Economics course: state absence of exam as a separate fact'
    headers = list(HEADER.finditer(content))
    assert len(headers) == 100, len(headers)
    assert [int(h[1]) for h in headers] == list(range(1, 101))
    assert len({h[2] for h in headers}) == 100, 'Repeated title'
    assert {h[2].split(',')[0] for h in headers} == set(NAME_PROFILES), 'The bank must use each of the 100 names exactly once'
    if '--shuffle' in sys.argv:
        # A stable one-time editorial ordering, not a runtime game mechanic.
        rng = random.Random(202709)
        chunks = [content[:headers[0].start()]]
        for n, head in enumerate(headers):
            block = content[head.start():headers[n + 1].start() if n + 1 < len(headers) else len(content)]
            choices = list(CHOICE.finditer(block))
            assert len(choices) == 3
            entries = [(m[2], m[3], m[4]) for m in choices]
            rng.shuffle(entries)
            replacement = '\n'.join(f'- **{letter}. {text}** → **{delta}.** {verdict}'
                                    for letter, (text, delta, verdict) in zip('АБВ', entries))
            chunks.append(block[:choices[0].start()] + replacement + block[choices[-1].end():])
        SOURCE.write_text(''.join(chunks), encoding='utf-8')
        content = SOURCE.read_text(encoding='utf-8')
        headers = list(HEADER.finditer(content))
    positions = Counter()
    maximum = Counter()
    totals = Counter()
    for n, head in enumerate(headers):
        block = content[head.end():headers[n + 1].start() if n + 1 < len(headers) else len(content)]
        profile = re.fullmatch(r'[А-ЯЁ][а-яё]+, (\d+) (год|года|лет)', head[2])
        assert profile, (head[1], 'Titles must contain only an applicant name and age, not an achievement clue')
        age = int(profile[1])
        assert 22 <= age <= 55, (head[1], 'Plausible applicant age')
        suffix = 'лет' if 11 <= age % 100 <= 14 else 'год' if age % 10 == 1 else 'года' if age % 10 in [2, 3, 4] else 'лет'
        assert profile[2] == suffix, (head[1], 'Age agreement')
        assert re.search(r'^\*\*Пол:\*\* (?:женский|мужской)\.$', block, re.M), (head[1], 'Portrait matching metadata')
        applicant = applicant_profile(head[2].split(',')[0], age)
        expected_gender = 'женский' if applicant['gender'] == 'female' else 'мужской'
        assert f'**Пол:** {expected_gender}.' in block, (head[1], 'Name and portrait gender must agree')
        fields = {}
        for label in ['Программа', 'Вступительный экзамен', 'Правило', 'Комиссия']:
            match = re.search(r'^\*\*' + label + r':\*\* (.+)$', block, re.M)
            assert match, (head[1], label)
            fields[label] = match[1]
        criticisms = fields['Комиссия'].rstrip('.').split('; ')
        assert not re.search(r'\bподтверждается\b|\bОпыт подтверждает\b|\bподачу диплома подтверждает\b', fields['Правило']), (head[1], 'State evidence requirements as requirements, not case facts')
        assert len(criticisms) == 3, head[1]
        assert re.fullmatch(r'(?:[89]\d|100)\.', fields['Вступительный экзамен']), head[1]
        portfolio = re.search(
            r'^\*\*Портфолио:\*\*\n'
            r'\*\*☐ Не учтено:\*\*\n(?P<uncredited>(?:- [^\n]+\n)+)'
            r'\*\*☑ Уже начислены баллы:\*\*\n(?P<credited>(?:- [^\n]+\n)+)'
            r'(?=\*\*Правило:)', block, re.M)
        assert portfolio, (head[1], 'Portfolio must have separate status lists')
        assert block.count('**☐ Не учтено:**') == 1, head[1]
        assert block.count('**☑ Уже начислены баллы:**') == 1, head[1]
        for status in ['uncredited', 'credited']:
            entries = portfolio[status].splitlines()
            assert not any(re.search(r'(?:знания|подготовку|намерений), хотя\b|взнос, но собственного доклада', entry) for entry in entries), (head[1], 'Do not imply a contradiction between independent portfolio facts')
            assert all(len(entry) > 4 and entry.endswith('.') for entry in entries), head[1]
            assert not any('** → **' in entry for entry in entries), head[1]
            assert not any(re.search(r'\b(?:друг\w*|тот|той|того|те|тех|такой|такого|этот|этого|эти|этой|этим)\b', entry, re.I) for entry in entries), (head[1], 'Portfolio items must stand alone')
            totals[status + '_items'] += len(entries)
        options = list(CHOICE.finditer(block))
        assert len(options) == 3 and [o[1] for o in options] == list('АБВ'), head[1]
        assert sorted(o[3] for o in options) == ['+2', '0', '−2'], head[1]
        assert len({o[2] for o in options}) == 3, head[1]
        if int(head[1]) == 98:
            correction = next(o for o in options if o[3] == '−2')
            assert 'за участие в форуме' in correction[2] and 'за доклад' not in correction[2], 'Do not invent a volunteer\'s scientific talk'
        totals['criticisms'] += len(criticisms)
        totals['choices'] += len(options)
        totals['verdicts'] += len(options)
        for option in options:
            maximum['option_words'] = max(maximum['option_words'], len(option[2].split()))
            maximum['verdict_words'] = max(maximum['verdict_words'], len(option[4].split()))
            assert len(option[2].split()) <= 40, (head[1], option[2])
            assert ':' in option[2], (head[1], 'Argument must name the claim and its basis', option[2])
            assert re.match(r'^(?:Начислить|Добавить|Повысить|Зачесть|Отдельно зачесть|Повторно начислить) ', option[2]), (head[1], 'Every argument must request an increase')
            assert not re.search(r'сохран|оставить баллы|не снимать', option[2], re.I), (head[1], 'No requests to preserve previous credit')
            if option[3] == '−2':
                assert option[2].startswith(('Добавить баллы', 'Повысить баллы')), head[1]
                assert 'Новых баллов нет;' in option[4], (head[1], 'Explain refused increase and correction of old credit')
                assert option[4].count('Новых баллов нет;') == 1, head[1]
                assert re.search(r'снимаем|отменяем|исключаем', option[4]), (head[1], 'Explicitly correct invalid previous credit')
            assert len(option[4].split()) <= 30, (head[1], option[4])
            if option[3] == '+2':
                positions[option[1]] += 1
        maximum['criticism_words'] = max(maximum['criticism_words'], *(len(c.split()) for c in criticisms))
        # Objections must state the commission's position, not merely a neutral fact.
        # Allow a short explanatory clause while keeping each bullet readable.
        assert all(5 <= len(c.split()) <= 24 for c in criticisms), (head[1], criticisms)
        assert not re.search(r'  |\.\.|!!|\?\?', block), head[1]
    print(json.dumps({'cases': len(headers), **totals, 'correct_positions': dict(positions),
                      'maximum_words': dict(maximum), 'passed': True}, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
