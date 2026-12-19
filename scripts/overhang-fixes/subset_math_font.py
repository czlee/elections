#!/usr/bin/env python3
"""Makes sites/overhang-fixes/src/lib/assets/fonts/formula-math.woff2: Latin Modern Math (the
OpenType version of LaTeX's maths font) cut down to the characters in the Gallagher formula, with
the glyph variants the browser needs to stretch the radical, brackets and sum, renamed "Formula
Math" (the GUST Font License asks for a new name on modified fonts).

Needs fonttools and brotli (not in requirements.txt: `pip install fonttools brotli`) and
latinmodern-math.otf, from https://mirrors.ctan.org/fonts/lm-math.zip (opentype/). Usage:

    python3 scripts/overhang-fixes/subset_math_font.py latinmodern-math.otf \\
        sites/overhang-fixes/src/lib/assets/fonts/formula-math.woff2

Add any character a new formula uses to `text` (or `extra`, for the mathematical italic letters
that MathML draws single-letter <mi> with) and rerun.
"""
import sys
from fontTools import subset
from fontTools.ttLib import TTFont

src, out = sys.argv[1], sys.argv[2]
text = "GVSi0123456789=()+,.−∑√ "
# MathML renders single-letter <mi> in mathematical italic (U+1D400 block): G, S, V, i.
extra = [0x1D43A, 0x1D446, 0x1D449, 0x1D456, 0x2212, 0x2211, 0x221A, 0x00A0, 0x2061, 0x2062]
opts = subset.Options()
opts.layout_features = ["*"]
opts.flavor = "woff2"
opts.name_IDs = ["*"]
opts.notdef_outline = True
font = TTFont(src, recalcTimestamp=False)  # keep the source's date, so reruns give the same file
sub = subset.Subsetter(opts)
sub.populate(unicodes=[ord(c) for c in text] + extra)
sub.subset(font)
assert "MATH" in font, "MATH table lost"
NAME = "Formula Math"
for rec in font["name"].names:
    if rec.nameID in (1, 16):
        rec.string = NAME
    elif rec.nameID == 4:
        rec.string = NAME
    elif rec.nameID == 6:
        rec.string = "FormulaMath-Regular"
    elif rec.nameID == 3:
        rec.string = "FormulaMath-Regular;subset of Latin Modern Math 1.959"
font.flavor = "woff2"
font.recalcTimestamp = False
font.save(out)
f = TTFont(out)
math = f["MATH"].table
variants = math.MathVariants
names = f.getGlyphOrder()
print(len(names), "glyphs:", " ".join(names))
print("vertical variant coverage:", variants.VertGlyphCoverage.glyphs if variants.VertGlyphCoverage else None)
