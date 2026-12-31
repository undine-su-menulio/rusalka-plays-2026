"""Reviewed prose-style casing for the 55 supplied Onegin excerpts.

Only verse-line initials change. Sentence starts and proper names stay intact;
the verse text and raw source remain available separately for comparison.
Line numbers below are one-based within each selected excerpt.
"""
import re

# Every first line is preserved. These additional lines begin sentences,
# dialogue turns, or (046:8) the proper name Татьяна.
KEEP_INITIAL = {
    6: {4}, 9: {5}, 15: {4}, 23: {3}, 24: {2, 3}, 25: {2},
    26: {2, 3, 5}, 27: {2}, 29: {5}, 31: {5}, 33: {3},
    35: {4}, 40: {2}, 42: {3, 4}, 43: {4}, 44: {5},
    45: {3}, 46: {3, 8}, 47: {3}, 49: {3}, 50: {3}, 54: {5},
}


def onegin_display(quote_id, text):
    number = int(quote_id.removeprefix('onegin-'))
    assert 1 <= number <= 55, 'Review casing for new Onegin excerpts.'
    keep = {1} | KEEP_INITIAL.get(number, set())
    lines = text.splitlines()
    assert all(line <= len(lines) for line in keep), quote_id
    return ' '.join(
        line if index in keep else re.sub(
            r'^(\W*)([А-ЯЁ])', lambda match: match[1] + match[2].lower(), line, count=1
        )
        for index, line in enumerate(lines, 1)
    )
