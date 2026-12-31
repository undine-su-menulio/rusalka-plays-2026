"""Build four static translations from the Russian homepage and translations.json.

No JavaScript, API calls or remote translation service are needed by the site.
"""
import json
import re
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
LANGUAGES = [('ru', 'Русский'), ('en', 'English'), ('el', 'Ελληνικά'), ('tr', 'Türkçe'), ('zh', '中文')]


def filename(language):
    return 'index.html' if language == 'ru' else f'index.{language}.html'


def replace_content(html, pattern, text):
    html, count = re.subn(pattern, lambda match: match[1] + escape(text) + match[2], html)
    assert count == 1, f'Expected exactly one element: {pattern}'
    return html


def russian_typography(text):
    """Keep short prepositions, conjunctions and particles with the next word."""
    return re.sub(
        r'\b(в|во|на|по|из|от|до|за|к|ко|с|со|у|о|об|обо|без|для|при|про|под|над|перед|через|и|а|но|не|ни) +',
        lambda match: match[1] + '\u00a0', text, flags=re.I,
    )


def main():
    source = (ROOT / 'index.html').read_text(encoding='utf-8')
    translations = json.loads((ROOT / 'translations.json').read_text(encoding='utf-8'))
    descriptions = json.loads((ROOT / 'game-descriptions.json').read_text(encoding='utf-8'))
    game_locales = json.loads((ROOT / 'game-locales.json').read_text(encoding='utf-8'))
    for month in game_locales:
        source = re.sub(fr'(href="games/{month}/index\.html)(?:\?lang=[a-z]+)?(")', r'\1?lang=ru\2', source)
    assert all(len(items) == 12 for items in descriptions.values())
    for number, description in enumerate(descriptions['ru'], 1):
        description = russian_typography(description)
        identity = f'game-description-{number:02}'
        if f'id="{identity}"' in source:
            source = replace_content(source, fr'(<p class="game-description" id="{identity}">).*?(</p>)', description)
        else:
            source, count = re.subn(fr'(<h3 id="title-{number:02}">.*?</h3>)', lambda m: m[1] + f'<p class="game-description" id="{identity}">{escape(description)}</p>', source)
            assert count == 1
        source = re.sub(fr'(aria-labelledby="month-{number:02} title-{number:02}")(?: aria-describedby="[^"]*")?', lambda m: m[1] + f' aria-describedby="{identity}"', source)
    (ROOT / 'index.html').write_text(source, encoding='utf-8')
    for language, data in translations.items():
        html = source.replace('<html lang="ru">', f'<html lang="{language}">')
        for month, supported in game_locales.items():
            if language in supported:
                html = html.replace(f'games/{month}/index.html?lang=ru', f'games/{month}/index.html?lang={language}')
        html = replace_content(html, r'(<title>).*?(</title>)', data['page_title'])
        html = re.sub(r'(<meta name="description" content=")[^"]*(">)', lambda m: m[1] + escape(data['description'], quote=True) + m[2], html)
        nav = [f'    <nav class="language-switch" aria-label="{escape(data["language_label"])}">']
        for code, label in LANGUAGES:
            current = ' aria-current="page"' if code == language else ''
            nav.append(f'      <a href="{filename(code)}" lang="{code}" hreflang="{code}"{current}>{label}</a>')
        nav.append('    </nav>')
        html = re.sub(r'    <!-- languages:start -->.*?    <!-- languages:end -->', lambda _: '\n'.join(nav), html, flags=re.S)
        html = replace_content(html, r'(<a class="skip-link"[^>]*>).*?(</a>)', data['skip'])
        for cls, key in [('eyebrow', 'eyebrow'), ('subtitle', 'subtitle'), ('motto', 'motto')]:
            html = replace_content(html, fr'(<p class="{cls}">).*?(</p>)', data[key])
        html = re.sub(r'(<span class="title-copy">).*?(</span>)', lambda m: m[1] + '<br> '.join(escape(line) for line in data['title_lines']) + m[2], html)
        html = replace_content(html, r'(<h2 id="calendar-title">).*?(</h2>)', data['calendar_title'])
        html = html.replace('Начни с любого месяца', escape(data['calendar_hint']))
        html = html.replace('aria-label="Игры с января по декабрь"', f'aria-label="{escape(data["calendar_label"])}"')
        for number, (month, title) in enumerate(zip(data['months'], data['games']), 1):
            html = replace_content(html, fr'(<span class="month" id="month-{number:02}">).*?(</span>)', month)
            html = replace_content(html, fr'(<h3 id="title-{number:02}">).*?(</h3>)', title)
            html = replace_content(html, fr'(<p class="game-description" id="game-description-{number:02}">).*?(</p>)', descriptions[language][number - 1])
        html = html.replace('Год, полный чудес. В каждом месяце — своя маленькая история.', escape(data['footer']))
        html = html.replace('<span>Мария Казакова</span>', f'<span>{escape(data["author"])}</span>')
        (ROOT / filename(language)).write_text(html, encoding='utf-8')
        print(f'Built {filename(language)}')


if __name__ == '__main__':
    main()
