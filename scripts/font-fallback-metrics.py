#!/usr/bin/env python3
"""Compute size-adjust / *-override values for a metric-matched fallback font.

Before the self-hosted MiSans finishes loading, the browser renders text in a
system fallback. If that fallback has different glyph metrics, swapping in
MiSans causes layout shift (CLS). This script computes the CSS overrides that
make the fallback (Arial) occupy the same space as MiSans, so the swap is
visually seamless.

It mirrors the algorithm used by fontaine / @nuxt/fonts:
  - size-adjust    = frequency-weighted avg glyph width ratio (target / fallback)
  - ascent/descent/line-gap-override = target metric / (unitsPerEm * size-adjust)

Usage:
    python scripts/font-fallback-metrics.py public/fonts/MiSans-Latin.woff2

Output: a ready-to-paste @font-face block for app/assets/css/main.css.

Requirements: pip install fonttools brotli
"""

from __future__ import annotations

import sys
from pathlib import Path

# Arial metrics from @capsizecss/metrics (the same source fontaine uses).
# Arial ships on effectively all Windows/macOS clients, our primary audience.
ARIAL = {
    "unitsPerEm": 2048,
    "ascent": 1854,
    "descent": -434,
    "lineGap": 67,
    "xWidthAvg": 904,  # frequency-weighted average advance, per capsize
}

# English letter-frequency weighting used by fontaine to compute an average
# glyph advance that reflects real prose (space is the most common "glyph").
WEIGHTINGS = {
    "a": 0.0668, "b": 0.0122, "c": 0.0228, "d": 0.0348, "e": 0.1039,
    "f": 0.0182, "g": 0.0165, "h": 0.0499, "i": 0.0570, "j": 0.0013,
    "k": 0.0063, "l": 0.0329, "m": 0.0197, "n": 0.0552, "o": 0.0614,
    "p": 0.0158, "q": 0.0008, "r": 0.0490, "s": 0.0518, "t": 0.0741,
    "u": 0.0226, "v": 0.0080, "w": 0.0193, "x": 0.0012, "y": 0.0162,
    "z": 0.0006, " ": 0.1818,
}


def weighted_x_width_avg(font, units_per_em: int) -> float:
    """Average advance width weighted by English character frequency."""
    cmap = font.getBestCmap()
    hmtx = font["hmtx"]
    total = 0.0
    weight_sum = 0.0
    for char, weight in WEIGHTINGS.items():
        glyph_name = cmap.get(ord(char))
        if glyph_name is None:
            continue
        advance, _ = hmtx[glyph_name]
        total += advance * weight
        weight_sum += weight
    if weight_sum == 0:
        raise SystemExit("could not read any weighted glyph widths from the font")
    return total / weight_sum


def extract_metrics(path: Path) -> dict:
    from fontTools.ttLib import TTFont

    font = TTFont(str(path))
    head = font["head"]
    hhea = font["hhea"]
    os2 = font["OS/2"] if "OS/2" in font else None

    units_per_em = head.unitsPerEm

    # Browsers honour the USE_TYPO_METRICS flag (OS/2 fsSelection bit 7); when
    # set, the typo ascender/descender/linegap are authoritative.
    use_typo = bool(os2 and (os2.fsSelection & (1 << 7)))
    if use_typo and os2 is not None:
        ascent = os2.sTypoAscender
        descent = os2.sTypoDescender
        line_gap = os2.sTypoLineGap
    else:
        ascent = hhea.ascent
        descent = hhea.descent
        line_gap = hhea.lineGap

    return {
        "unitsPerEm": units_per_em,
        "ascent": ascent,
        "descent": descent,
        "lineGap": line_gap,
        "xWidthAvg": weighted_x_width_avg(font, units_per_em),
    }


def pct(value: float) -> str:
    return f"{round(value * 100, 4):g}%"


def main() -> None:
    if len(sys.argv) != 2:
        sys.exit("usage: python scripts/font-fallback-metrics.py <font.woff2>")

    src = Path(sys.argv[1]).expanduser().resolve()
    if not src.exists():
        sys.exit(f"font not found: {src}")

    try:
        m = extract_metrics(src)
    except ImportError:
        sys.exit("fonttools is not installed. Run: pip install fonttools brotli")

    target_ratio = m["xWidthAvg"] / m["unitsPerEm"]
    fallback_ratio = ARIAL["xWidthAvg"] / ARIAL["unitsPerEm"]
    size_adjust = target_ratio / fallback_ratio

    ascent_override = m["ascent"] / (m["unitsPerEm"] * size_adjust)
    descent_override = abs(m["descent"]) / (m["unitsPerEm"] * size_adjust)
    line_gap_override = m["lineGap"] / (m["unitsPerEm"] * size_adjust)

    print(f"# MiSans metrics: {m}\n")
    print("@font-face {")
    print("  font-family: 'MiSans Fallback';")
    print("  src: local('Arial');")
    print(f"  size-adjust: {pct(size_adjust)};")
    print(f"  ascent-override: {pct(ascent_override)};")
    print(f"  descent-override: {pct(descent_override)};")
    print(f"  line-gap-override: {pct(line_gap_override)};")
    print("}")


if __name__ == "__main__":
    main()
