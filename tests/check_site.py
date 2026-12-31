"""Check links, local assets, GitHub file sizes, and copy fidelity without network access."""
import hashlib
import json
import re
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
MONTHS = json.loads((ROOT / 'months.json').read_text(encoding='utf-8'))


class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.refs = []
        self.ids = []

    def handle_starttag(self, tag, attributes):
        attributes = dict(attributes)
        if 'id' in attributes:
            self.ids.append(attributes['id'])
        for key in ('href', 'src', 'poster'):
            if attributes.get(key):
                self.refs.append(attributes[key])


def check_ref(file, reference):
    parsed = urlsplit(reference)
    if parsed.scheme or parsed.netloc or not parsed.path:
        return
    assert not parsed.path.startswith('/'), f'Absolute deployment path: {file}: {reference}'
    target = (file.parent / unquote(parsed.path)).resolve()
    assert target.is_relative_to(ROOT.resolve()), f'Path escapes site: {file}: {reference}'
    assert target.exists(), f'Missing asset: {file.relative_to(ROOT)}: {reference}'
    # Windows accepts case mismatches that fail on GitHub Pages/Linux.
    current = ROOT.resolve()
    for part in target.relative_to(ROOT.resolve()).parts:
        assert part in {entry.name for entry in current.iterdir()}, f'Filename case mismatch: {file.relative_to(ROOT)}: {reference}'
        current /= part


def main():
    html_count = 0
    homepages = [ROOT / 'index.html', *sorted(ROOT.glob('index.*.html'))]
    assert len(homepages) == 5, 'Expected five language versions'
    for file in [*homepages, *(ROOT / 'games').glob('*/index.html')]:
        parser = References()
        parser.feed(file.read_text(encoding='utf-8'))
        assert len(parser.ids) == len(set(parser.ids)), f'Duplicate IDs: {file}'
        for ref in parser.refs:
            check_ref(file, ref)
        html_count += 1
    for file in [ROOT / 'style.css', *(ROOT / 'assets' / 'i18n').glob('*.css'), *(ROOT / 'games').glob('*/*.css')]:
        for ref in re.findall(r'url\(\s*[\'"]?([^\)\'"\s]+)', file.read_text(encoding='utf-8')):
            check_ref(file, ref)
    js_references = 0
    for file in (ROOT / 'games').glob('*/*.js'):
        for _, ref in re.findall(r'''(['"`])(assets/[^'"`\n]+)\1''', file.read_text(encoding='utf-8')):
            if '${' in ref or not re.search(r'\.(?:webp|png|jpe?g|svg|mp3|ogg|ttf|otf|json|js)(?:\?[^\s]*)?$', ref):
                continue
            check_ref(file, ref)
            js_references += 1
    homepage = (ROOT / 'index.html').read_text(encoding='utf-8')
    assert homepage.count('class="month-card') == 12
    descriptions = json.loads((ROOT / 'game-descriptions.json').read_text(encoding='utf-8'))
    for file in homepages:
        text = file.read_text(encoding='utf-8')
        language = re.search(r'<html lang="([^"]+)"', text)[1]
        assert language in descriptions and len(descriptions[language]) == 12
        assert text.count('class="game-description"') == 12, f'Missing descriptions: {file.name}'
        assert text.count('aria-current="page"') == 1, f'Language selection: {file.name}'
    for item in MONTHS:
        assert item['href'] in homepage and (ROOT / item['cover']).exists()
        assert (ROOT / item['href']).is_file()
        assert '../../index.html' in (ROOT / item['href']).read_text(encoding='utf-8')
    files = [f for f in ROOT.rglob('*') if f.is_file() and '.git' not in f.parts]
    oversized = [str(f.relative_to(ROOT)) for f in files if f.stat().st_size >= 100 * 1024 * 1024]
    assert not oversized, f'Files exceed GitHub limit: {oversized}'
    covers = list((ROOT / 'assets' / 'months').glob('*.webp'))
    assert len(covers) == 12
    print(f'PASS: {html_count} entry pages, 12 covers, all HTML/CSS references local and present, no files over 100 MiB.')
    print(f'PASS: filename case matches hosting; {js_references} literal JavaScript asset references checked.')
    print(f'Site files: {len(files)}; total: {sum(f.stat().st_size for f in files) / 1048576:.1f} MiB.')
    source_root = ROOT.parent
    localized = json.loads((ROOT / 'tests' / 'localized-files.json').read_text(encoding='utf-8'))
    for path, reason in localized.items():
        assert reason and (ROOT / 'games' / path).is_file(), f'Invalid localization exception: {path}'
    if all((source_root / m['month']).is_dir() for m in MONTHS):
        checked = 0
        intentional = 0
        for item in MONTHS:
            source = source_root / item['month']
            for original in source.rglob('*'):
                if not original.is_file() or any(part in ('__pycache__', '.git') for part in original.parts) or original.name in ('Thumbs.db', '.DS_Store') or original.suffix == '.pyc':
                    continue
                target = ROOT / 'games' / item['slug'] / original.relative_to(source)
                assert target.is_file(), f'Copy missing: {target}'
                if target.relative_to(ROOT / 'games').as_posix() in localized:
                    intentional += 1
                    continue
                if original.relative_to(source).as_posix() == 'index.html':
                    copied = target.read_text(encoding='utf-8').replace('href="../../index.html"', 'href="./"')
                    assert copied == original.read_text(encoding='utf-8'), f'Unexpected entry-page change: {item["month"]}'
                else:
                    assert hashlib.sha256(original.read_bytes()).digest() == hashlib.sha256(target.read_bytes()).digest(), f'Copy differs: {target}'
                checked += 1
        print(f'PASS: {checked} copied files match originals apart from brand links; {intentional} intentional localization edits listed in tests/localized-files.json.')


if __name__ == '__main__':
    main()
