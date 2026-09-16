"""Build self-hosted variable Noto JP/KR WOFF2 using pinned Google Fonts ranges.

Install requirements.txt, run download-noto.mjs, then run this script.
Old hashed assets are deliberately retained for open tabs and deployment rollbacks.
"""
import argparse
from concurrent.futures import ProcessPoolExecutor
import hashlib
import json
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[2]
HERE = Path(__file__).resolve().parent


def digest(data):
    return hashlib.sha256(data).hexdigest()


def parse_range(value):
    result = set()
    for part in value.split(','):
        bounds = part.strip().removeprefix('U+').split('-')
        result.update(range(int(bounds[0], 16), int(bounds[-1], 16) + 1))
    return result


def unicode_range(chars):
    runs = []
    for cp in sorted(chars):
        if runs and cp == runs[-1][1] + 1:
            runs[-1][1] = cp
        else:
            runs.append([cp, cp])
    return ','.join(f'U+{start:X}' + (f'-{end:X}' if start != end else '') for start, end in runs)


def make_slices(supported, ranges, excluded, preferred):
    remaining = supported - excluded
    common = preferred & remaining
    slices = [sorted(common)] if common else []
    remaining -= common
    for value in ranges:
        chars = parse_range(value) & remaining
        if chars:
            slices.append(sorted(chars))
            remaining -= chars
    # Upstream TTF and Google's web CSS may differ. Never silently drop the rest.
    rest = sorted(remaining)
    slices.extend(rest[i:i + 200] for i in range(0, len(rest), 200))
    return slices


def text_values(value):
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for child in value.values():
            yield from text_values(child)
    elif isinstance(value, list):
        for child in value:
            yield from text_values(child)


def build_slice(task):
    source, output, chars = task
    options = subset.Options()
    options.flavor = 'woff2'
    options.layout_features = ['*']
    options.name_IDs = ['*']
    options.name_languages = ['*']
    options.recalc_timestamp = False
    with TTFont(source, recalcTimestamp=False) as font:
        subsetter = subset.Subsetter(options=options)
        subsetter.populate(unicodes=chars)
        subsetter.subset(font)
        # Layout/bidi closure may retain extra glyphs. Keep those outlines for
        # shaping, but expose only this slice's assigned Unicode codepoints.
        assigned = set(chars)
        for table in font['cmap'].tables:
            if table.isUnicode() and table.format != 14:
                table.cmap = {cp: glyph for cp, glyph in table.cmap.items() if cp in assigned}
        font.flavor = 'woff2'
        from io import BytesIO
        buffer = BytesIO()
        font.save(buffer)
    data = buffer.getvalue()
    name = digest(data)[:12] + '.woff2'
    (output / name).write_bytes(data)
    return name, unicode_range(chars), len(data)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--source-dir', type=Path, default=ROOT / 'tmp/noto-source')
    parser.add_argument('--workers', type=int, default=2)
    args = parser.parse_args()
    if args.workers < 1:
        parser.error('--workers must be positive')
    sources = json.loads((HERE / 'sources.json').read_text(encoding='utf8'))
    with TTFont(ROOT / 'public/fonts/MiSans-Latin.woff2') as latin:
        excluded = set(latin.getBestCmap())
    manifest = {}
    for locale, tag in [('ja', 'jp'), ('ko', 'kr')]:
        info = sources[tag]
        source = args.source_dir / info['file']
        assert digest(source.read_bytes()) == info['sha256'], f'Source checksum mismatch: {source}'
        ranges_path = HERE / f'ranges-{tag}.json'
        assert digest(ranges_path.read_bytes()) == info['rangesSha256'], 'Range snapshot checksum mismatch'
        ranges = json.loads(ranges_path.read_text(encoding='utf8'))
        with TTFont(source) as font:
            supported = set(font.getBestCmap())
            axes = [(a.axisTag, a.minValue, a.maxValue) for a in font['fvar'].axes]
            assert axes == [('wght', 100, 900)], f'Unexpected variable axes: {axes}'
        preferred = {ord(char) for path in (ROOT / 'i18n/locales' / locale).glob('*.json')
                     for text in text_values(json.loads(path.read_text(encoding='utf-8-sig'))) for char in text}
        slices = make_slices(supported, ranges, excluded, preferred)
        output = ROOT / 'public/fonts/noto' / locale
        output.mkdir(parents=True, exist_ok=True)
        print(f'{locale}: generating {len(slices)} variable subsets', flush=True)
        results = []
        with ProcessPoolExecutor(max_workers=args.workers) as pool:
            for result in pool.map(build_slice, [(source, output, chars) for chars in slices]):
                results.append(result)
                if len(results) % 20 == 0:
                    print(f'{locale}: {len(results)}/{len(slices)}', flush=True)
        family = 'Noto Sans ' + tag.upper()
        css = '/* Generated by scripts/fonts/subset-noto.py. Noto fonts: SIL OFL 1.1. */\n'
        for name, chars, size in results:
            css += (f"@font-face {{\n  font-family: '{family}';\n  font-style: normal;\n"
                    f"  font-weight: 100 900;\n  font-display: swap;\n"
                    f"  src: url('./{name}') format('woff2');\n  unicode-range: {chars};\n}}\n")
        css_data = css.encode('utf8')
        css_name = 'font.' + digest(css_data)[:12] + '.css'
        (output / css_name).write_bytes(css_data)
        license_data = (args.source_dir / f'OFL-{tag}.txt').read_bytes()
        assert digest(license_data) == info['licenseSha256'], 'License checksum mismatch'
        license_path = ROOT / 'public/fonts/noto' / f'OFL-{tag.upper()}.txt'
        license_path.write_bytes(license_data)
        manifest[locale] = {'family': family, 'stylesheet': f'/fonts/noto/{locale}/{css_name}',
                            'files': len(results), 'characters': len(supported - excluded),
                            'bytes': sum(r[2] for r in results)}
        print(f'{locale}: {manifest[locale]}', flush=True)
    (ROOT / 'config/noto-fonts.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf8')


if __name__ == '__main__':
    main()
