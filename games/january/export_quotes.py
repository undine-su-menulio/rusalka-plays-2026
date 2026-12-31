"""Curated selection and reproducible verification against user-supplied files."""
from pathlib import Path
import json
import re
import hashlib
from collections import Counter
from prepare_quotes import ROOT, EDITORIAL, BOOKS, load, normalize
from onegin_display import onegin_display

# Verse ranges are inclusive, one-based within the candidate stanza.
VERSE = {
    2:(1,4), 6:(1,4), 8:(1,4), 7:(1,8), 18:(1,4), 23:(1,4),
    35:(1,4), 41:(1,7), 49:(8,14), 50:(1,4), 54:(1,2), 56:(1,4),
    63:(1,4), 68:(5,7), 69:(2,8), 75:(1,7), 78:(1,8), 80:(5,8),
    83:(1,7), 84:(1,4), 86:(13,14), 90:(1,4), 103:(1,7), 112:(1,4),
    119:(1,4), 127:(1,7), 128:(1,4), 140:(1,4), 147:(1,6), 149:(12,14),
    155:(9,14), 171:(1,4), 173:(5,8), 182:(1,2), 183:(1,5),
    184:(1,8), 186:(1,8), 187:(1,4), 191:(1,3), 193:(1,4),
    235:(1,4), 243:(3,7), 250:(10,14), 268:(1,7), 269:(1,4),
    280:(1,8), 288:(9,14), 295:(1,8), 300:(1,4), 301:(12,14),
    329:(1,4), 330:(1,8), 348:(1,8), 360:(1,8), 371:(12,14),
}
IDS = {
    'monday': [6,8,10,69,16,32,40,41,43,49,51,55,60,66,63,67,72,75,76,78,85,106,107,124,132],
    'master': [11,16,28,98,99,119,125,137,176,249,266,295,332,345,512,
               626,1721,1722,1892,1921,1925,1942,2124,2250,2451,2787,
               2959,2960,2972,2979,3111,3112,3252,3335,3435,3506,3600,
               3610,3680,3737,4026,4167,4187,4194,4249,4303,4407,4519,
               4728,4917,5068,5222,5230,5315,5324,5412,5414,5490,5649,5699],
    'moscow': [15,76,99,116,202,212,344,519,527,651,657,666,800,947,
               953,954,1277,1411,1617,1915,1974,1990,2035,2054,2139,
               2264,2307,2309,2310,2327,2329,2366,2378,2398,2418,2419,
               2460,2810,2813,2817,2832,2894,3182,3346,3457,3468,3522,
               3591,3597,3600,3605,3615,3900,3908,3952,3953,3954,3995,4203,4206],
    'sisters': [11,12,13,42,43,44,47,54,55,94,95,96,131,133,136,141,
                143,155,175,176,177,179,239,241,254,258,283,284,288,289,
                294,296,298,299,316,361,452,505,583,586,592,600,640,643,
                645,646,653,654,701,704],
}

def clean_verse(value):
    # Footnotes are editorial apparatus, not part of the verse.
    value = re.sub(r'\[\d+\s*-.*?\]', '', value, flags=re.S)
    return '\n'.join(line.strip() for line in value.splitlines()).strip()

def typographic_dashes(value):
    """Unify punctuation dashes without changing lexical hyphens or raw sources."""
    value = re.sub(r'(?<!\S)[-–−‒](?!\S)', '—', value)
    return re.sub(r'(?<=\d)-(?=\d)', '–', value)

def remove_unpaired_quotes(value):
    """Remove only quote marks whose matching partner lies outside the excerpt."""
    pairs = {'«': '»', '„': '“', '“': '”', '‘': '’'}
    stack, remove = [], set()
    for index, char in enumerate(value):
        if stack and char == stack[-1][1]:
            stack.pop()
        elif char == '"':
            stack.append((index, char))
        elif char in pairs:
            stack.append((index, pairs[char]))
        elif char in '»”’':
            remove.add(index)
    remove.update(index for index, _ in stack)
    return ''.join(char for index, char in enumerate(value) if index not in remove)

def display_typography(value):
    return remove_unpaired_quotes(typographic_dashes(value))

def finish_display_text(value):
    """Give displayed excerpts sentence endings; keep archival text untouched."""
    value = re.sub(r'\s+[—–-]\s*$', '', value.rstrip())
    # Keep closing quotation marks after the sentence's punctuation.
    match = re.fullmatch(r'(.*?)([»”\"’\)\]]*)', value, flags=re.S)
    body, closing = match.groups()
    body = re.sub(r'[.,;:…\s]+$', '', body)
    if not body.endswith(('?', '!')):
        body += '.'
    return body + closing

def export():
    candidates = json.loads((EDITORIAL / 'quote_candidates.json').read_text(encoding='utf-8'))
    bank, works = [], []
    for book_id, title, author in BOOKS:
        path, source, encoding = load(title)
        works.append({'id':book_id, 'title':title, 'author':author,
                      'sourceFile':path.name, 'sourceEncoding':encoding,
                      'sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(),
                      'coverage':'Предоставленный полный текст романа, включая эпилог.' if book_id == 'master' else 'Предоставленный текст.'})
        indexed = {item['candidate']:item for item in candidates[book_id]}
        selected = sorted(VERSE) if book_id == 'onegin' else sorted(IDS[book_id])
        for n, candidate_id in enumerate(selected, 1):
            item = indexed[candidate_id]
            raw = item['text']
            if book_id == 'onegin':
                a,b = VERSE[candidate_id]
                raw = '\n'.join(raw.splitlines()[a-1:b])
                # Stop before the next sentence where it shares a verse line.
                if candidate_id == 183:
                    raw = raw.split(' Проснувшись')[0]
                if candidate_id == 235:
                    raw = raw.split(' «Но теперь')[0]
                if candidate_id == 103:
                    raw = raw.split(' Докучны')[0]
                if candidate_id == 78:
                    raw = raw.split(' но любой роман')[0]
                quote = clean_verse(raw)
                # Resolve against actual indented source, not the candidate copy.
                pattern = r'\s+'.join(re.escape(s) for s in raw.split())
                found = re.search(pattern, source[item['offset']:])
                assert found, (book_id, candidate_id)
                start = item['offset'] + found.start()
                end = item['offset'] + found.end()
            else:
                start = item['offset']
                end = start + len(raw)
                # Join adjacent source sentences only where they form one thought.
                if book_id == 'master' and candidate_id in [119,4167]:
                    last = indexed[candidate_id+1]
                    end = last['offset'] + len(last['text'])
                    raw = source[start:end]
                if book_id == 'master' and candidate_id == 1942:
                    start += raw.index('Любовь выскочила')
                    raw = source[start:end]
                if book_id == 'master' and candidate_id == 4249:
                    end = start + len('Рукописи не горят.')
                    raw = source[start:end]
                quote = normalize(raw)
            original = source[start:end]
            expected = clean_verse(original) if book_id == 'onegin' else normalize(original)
            assert normalize(expected) == normalize(quote), (book_id, candidate_id, 'source mismatch')
            quote = display_typography(quote)
            words = len(quote.split())
            bank.append({'id':f'{book_id}-{n:03}', 'workId':book_id, 'work':title,
                         'author':author, 'text':quote,
                         'displayText':finish_display_text(onegin_display(f'{book_id}-{n:03}', quote) if book_id == 'onegin' else quote),
                         'length':len(quote), 'wordCount':words,
                         'readingSeconds':max(3, round(words / 3 + 1)),
                         'pool':'extended' if len(quote)>240 or words>36 else 'short',
                         'source':{'file':path.name, 'lineStart':source.count('\n',0,start)+1,
                                   'lineEnd':source.count('\n',0,end)+1,
                                   'startOffset':start, 'endOffset':end,
                                   'candidateId':candidate_id,
                                   'rawText':original,
                                    'normalization':('Удалены отступы и редакторские сноски; сохранены стихотворные строки.' if book_id=='onegin' else 'Пробельные символы сведены к обычным пробелам.') + ' Пунктуационные дефисы и короткие тире заменены на —; числовые интервалы оформлены через –; дефисы внутри слов сохранены; непарные кавычки удалены.'}})
    counts = Counter(q['workId'] for q in bank)
    assert counts == {'onegin':55,'monday':25,'master':60,'moscow':60,'sisters':50}, counts
    assert len({normalize(q['text']) for q in bank}) == len(bank) == 250
    payload = {'schemaVersion':1, 'language':'ru', 'total':len(bank),
                'notes':['Цитаты взяты только из предоставленных файлов.',
                         'Пунктуационные тире унифицированы до —; числовые интервалы оформлены через –; дефисы внутри слов сохранены. Исходная пунктуация доступна в source.rawText.',
                         'Удалены непарные кавычки, оставшиеся на границах извлечённых фрагментов; парные кавычки сохранены.',
                         'displayText: в «Евгении Онегине» строки соединены, прописные в начале стихотворных строк заменены строчными, кроме начал предложений и имён собственных. text и source.rawText сохраняют исходный регистр.',
                         'displayText: конечные запятые, точки с запятой, двоеточия и многоточия заменены точкой; конечное диалоговое тире убрано. Вопросительные и восклицательные знаки и закрывающие кавычки сохранены. Архивные text и source.rawText не меняются.',
                        '«Мастер и Маргарита»: использован обновленный полный файл, включая эпилог.',
                        'short — основной короткий пул; extended — более длинные фрагменты для отдельного тестирования.',
                        'Реплики отражают позиции персонажей, а не обязательно автора.',
                        'Строки и смещения относятся к декодированному исходнику с переводами строк LF; endOffset исключающий.'],
               'works':works, 'quotes':bank}
    (ROOT/'quotes.json').write_text(json.dumps(payload,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    lines = ['# Январь — 250 цитат', '',
             'Подборка из предоставленных текстов. Текст цитат не пересказан и не дополнен по памяти. Сохранена исходная орфография; редакторские сноски в стихах удалены. Пунктуационные тире унифицированы до длинного тире (—), числовые интервалы оформлены через короткое тире (–); дефисы внутри слов сохранены. Непарные кавычки удалены, парные сохранены. Исходные фрагменты без типографических правок доступны в source.rawText файла quotes.json. Стихотворные строки в этой подборке сохранены для сверки, но в игре цитаты выводятся сплошным текстом без стихотворных переносов.', '',
             '**Важно:** для «Мастера и Маргариты» использован обновлённый полный файл, включая эпилог. Реплики персонажей не следует считать прямыми суждениями автора.', '',
             'Пометка **длинная** означает резерв для тестирования: более 240 знаков или 36 слов. Для минутной игры рекомендуется начать с короткого пула.', '']
    for book_id, title, author in BOOKS:
        group = [q for q in bank if q['workId']==book_id]
        lines.extend([f'## {title} — {author}', '', f'Цитат: {len(group)}.', ''])
        for q in group:
            s=q['source']
            label=' · **длинная**' if q['pool']=='extended' else ''
            lines.extend([f"### {q['id']}{label}", '',
                          '\n'.join('> '+line+('  ' if book_id=='onegin' else '') for line in q['text'].splitlines()), '',
                          f"Источник: `{s['file']}`, строки {s['lineStart']}–{s['lineEnd']}. {q['length']} знаков; ориентировочно {q['readingSeconds']} с.", ''])
    (ROOT/'Цитаты_Январь.md').write_text('\n'.join(lines),encoding='utf-8')
    print('Verified:', len(bank), dict(counts))
    print('Pools:',dict(Counter(q['pool'] for q in bank)))
    print('Longest:',max(q['length'] for q in bank))

def verify_saved():
    payload = json.loads((ROOT/'quotes.json').read_text(encoding='utf-8'))
    sources = {}
    for book_id, title, _ in BOOKS:
        path, text, _ = load(title)
        work = next(w for w in payload['works'] if w['id']==book_id)
        assert hashlib.sha256(path.read_bytes()).hexdigest() == work['sourceSha256'], (book_id,'source changed; review selection again')
        sources[book_id] = text
    for q in payload['quotes']:
        s = q['source']
        text = sources[q['workId']]
        raw = text[s['startOffset']:s['endOffset']]
        assert raw == s['rawText'], q['id']
        display = clean_verse(raw) if q['workId']=='onegin' else normalize(raw)
        assert normalize(display_typography(display)) == normalize(q['text']), q['id']
        expected_display = onegin_display(q['id'], q['text']) if q['workId'] == 'onegin' else q['text']
        assert q['displayText'] == finish_display_text(expected_display), (q['id'], 'display casing and ending')
        assert normalize(expected_display).casefold() == normalize(q['text']).casefold(), (q['id'], 'only casing and line breaks may change before ending normalization')
        assert re.search(r'[.?!][»”\"’\)\]]*$', q['displayText']), (q['id'], 'sentence ending')
        assert remove_unpaired_quotes(q['text']) == q['text'], (q['id'], 'unpaired quotation mark')
        assert not re.search(r'(?<!\S)[-–−‒](?!\S)', q['text']), (q['id'], 'unformatted punctuation dash')
        assert not re.search(r'(?<=\d)-(?=\d)', q['text']), (q['id'], 'unformatted numerical range')
        assert s['lineStart'] == text.count('\n',0,s['startOffset'])+1, q['id']
        assert s['lineEnd'] == text.count('\n',0,s['endOffset'])+1, q['id']
        assert len(q['text']) == q['length'], q['id']
    assert payload['total'] == len(payload['quotes']) == 250
    assert len({q['id'] for q in payload['quotes']})==250
    assert len({normalize(q['text']) for q in payload['quotes']})==250
    print('Saved JSON verified: 250 unique quotations; all source spans, lines and file hashes match.')

if __name__ == '__main__':
    import sys
    if '--check' in sys.argv:
        verify_saved()
    else:
        export()
