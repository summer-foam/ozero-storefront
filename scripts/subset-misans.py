#!/usr/bin/env python3
"""Subset MiSans (or any TTF/OTF) to the Latin glyph range and emit woff2.

The OZERO storefront is an English-first overseas DTC site, so we only need the
Latin subset of MiSans. Shipping the full CJK font as the global default would
add multiple MB to first paint; the Latin subset is typically a few dozen KB.

Usage:
    python scripts/subset-misans.py "C:/path/to/MiSans VF.ttf"
    python scripts/subset-misans.py ./MiSans-Regular.ttf ./MiSans-Bold.ttf
    python scripts/subset-misans.py "MiSans VF.ttf" --output public/fonts/MiSans-Latin.woff2

Requirements:
    pip install fonttools brotli

Output:
    public/fonts/<name>.woff2  (font-family: 'MiSans' once declared in main.css)
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Google Fonts' canonical `latin` unicode-range. Covers basic Latin, Latin-1
# supplement, common punctuation, currency (€), trademark (™), etc.
LATIN_UNICODES = (
    "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,"
    "U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"
)

# Add `latin-ext` on top of `latin` for Western/Central European accents
# (e.g. ā ē ī ō ū ş ž), useful if product/blog copy includes those languages.
LATIN_EXT_UNICODES = (
    "U+0100-024F,U+0259,U+1E00-1EFF,U+2020,U+20A0-20AB,U+20AD-20CF,"
    "U+2113,U+2C60-2C7F,U+A720-A7FF"
)

PROJECT_ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT_DIR = PROJECT_ROOT / "public" / "fonts"


def build_subsetter_args(src: Path, out: Path, unicodes: str) -> list[str]:
    return [
        str(src),
        f"--output-file={out}",
        "--flavor=woff2",
        # Keep all OpenType layout features (kerning, ligatures, etc.).
        "--layout-features=*",
        # Preserve the variable-font weight axis (100-900) if present.
        "--name-IDs=*",
        f"--unicodes={unicodes}",
    ]


def subset_one(src: Path, out: Path, unicodes: str) -> None:
    try:
        from fontTools.subset import main as pyftsubset_main
    except ImportError:
        sys.exit(
            "fonttools is not installed.\n"
            "  Install it with:  pip install fonttools brotli"
        )

    out.parent.mkdir(parents=True, exist_ok=True)
    print(f"  subsetting {src.name} -> {out}")
    pyftsubset_main(build_subsetter_args(src, out, unicodes))

    if out.exists():
        kb = out.stat().st_size / 1024
        print(f"  done: {out.relative_to(PROJECT_ROOT)} ({kb:.1f} KB)")
    else:
        sys.exit(f"  failed: {out} was not produced")


def default_output_name(src: Path) -> Path:
    stem = src.stem.replace(" ", "-")
    # Normalise the common variable-font name to something predictable.
    if stem.lower() in {"misans-vf", "misansvf"}:
        stem = "MiSans-Latin"
    return DEFAULT_OUT_DIR / f"{stem}.woff2"


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Subset a font to the Latin range and write woff2.",
    )
    parser.add_argument(
        "inputs",
        nargs="+",
        help="One or more source font files (.ttf / .otf / .woff2).",
    )
    parser.add_argument(
        "-o",
        "--output",
        help="Output path (only valid with a single input). "
        "Defaults to public/fonts/<name>.woff2.",
    )
    parser.add_argument(
        "--ext",
        action="store_true",
        help="Include latin-ext glyphs (accented chars for European languages).",
    )
    args = parser.parse_args()

    if args.output and len(args.inputs) > 1:
        sys.exit("--output can only be used with a single input file.")

    unicodes = LATIN_UNICODES
    if args.ext:
        unicodes = f"{LATIN_UNICODES},{LATIN_EXT_UNICODES}"

    print(f"Latin{' + latin-ext' if args.ext else ''} subset -> woff2\n")

    for raw in args.inputs:
        src = Path(raw).expanduser().resolve()
        if not src.exists():
            sys.exit(f"input not found: {src}")
        out = Path(args.output).resolve() if args.output else default_output_name(src)
        subset_one(src, out, unicodes)

    print("\nNext steps:")
    print("  1. Confirm the .woff2 file(s) landed in public/fonts/")
    print("  2. Declare @font-face + --font-sans in app/assets/css/main.css")
    print("  3. pnpm dev  and verify the font renders")


if __name__ == "__main__":
    main()
