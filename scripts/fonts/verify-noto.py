"""Check generated fonts against upstream sources: coverage, weights, CSS and hashes."""
import hashlib
import json
from pathlib import Path
import re
import sys

from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]


def parse_range(value):
    result = set()
    for part in value.split(','):
        bounds = part.strip().removeprefix('U+').split('-')
        result.update(range(int(bounds[0], 16), int(bounds[-1], 16) + 1))
    return result


def strings(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for child in value.values():
            yield from strings(child)
    elif isinstance(value, list):
        for child in value:
            yield from strings(child)


def main():
    manifest = ROOT / 'config/noto-fonts.json'
    assert manifest.exists(), 'Generated Noto font manifest is missing'
    config = json.loads(manifest.read_text(encoding='utf8'))
    source_dir = Path(sys.argv[1]) if len(sys.argv) > 1 else ROOT / 'tmp/noto-source'
    with TTFont(ROOT / 'public/fonts/MiSans-Latin.woff2') as latin:
        latin_chars = set(latin.getBestCmap())
    for locale, tag in [('ja', 'JP'), ('ko', 'KR')]:
        item = config[locale]
        with TTFont(source_dir / f'NotoSans{tag}[wght].ttf') as source:
            expected = set(source.getBestCmap()) - latin_chars
            axes = [(a.axisTag, a.minValue, a.defaultValue, a.maxValue) for a in source['fvar'].axes]
        css_path = ROOT / 'public' / item['stylesheet'].lstrip('/')
        css = css_path.read_text(encoding='utf8')
        assert hashlib.sha256(css_path.read_bytes()).hexdigest()[:12] in css_path.name
        coverage = set()
        blocks = re.findall(r'@font-face\s*\{([^}]+)\}', css)
        assert len(blocks) == item['files']
        total_bytes = 0
        for block in blocks:
            assert f"font-family: '{item['family']}'" in block
            assert 'font-weight: 100 900;' in block and 'font-display: swap;' in block
            filename = re.search(r"url\('./([^']+)'\)", block)[1]
            font_path = css_path.parent / filename
            assert hashlib.sha256(font_path.read_bytes()).hexdigest()[:12] in filename
            declared = parse_range(re.search(r'unicode-range:\s*([^;]+);', block)[1])
            with TTFont(font_path) as font:
                actual = set(font.getBestCmap())
                assert actual == declared, f'CSS/cmap mismatch: {filename}'
                assert [(a.axisTag, a.minValue, a.defaultValue, a.maxValue) for a in font['fvar'].axes] == axes
                assert 'gvar' in font, f'Lost variable outlines: {filename}'
                assert all(cp in font.getBestCmap() for cp in declared)
            assert not coverage & declared, f'Overlapping unicode ranges: {filename}'
            coverage.update(declared)
            total_bytes += font_path.stat().st_size
        assert coverage == expected, f'{locale}: source glyph coverage changed'
        assert len(coverage) == item['characters'] and total_bytes == item['bytes']
        text = ''.join(s for p in (ROOT / 'i18n/locales' / locale).glob('*.json')
                       for s in strings(json.loads(p.read_text(encoding='utf-8-sig'))))
        missing = sorted({ord(c) for c in text if not c.isspace()} - coverage - latin_chars)
        assert not missing, f'{locale}: missing UI characters: {missing}'
        if locale == 'ko':
            assert set(range(0xAC00, 0xD7A4)) <= coverage
        else:
            assert {0x301C, 0x30FB} <= coverage
        print(f'{locale}: {len(blocks)} files, {len(coverage)} characters, weights 100-900, {total_bytes:,} bytes; verified')


if __name__ == '__main__':
    main()
