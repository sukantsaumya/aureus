"""Cuts the small font files the site needs from the @fontsource-variable packages.

  rupee-*.woff2       only the rupee sign, for each of the three Latin faces. In the packages it sits in a
                      20 to 32 KB file of letters this site never shows.
  hindi-switch.woff2  only the word on the language button, so an English page doesn't fetch the whole Hindi font.
                      If that word changes in Base.astro, change it here and run this again.

Run after npm ci: python3 scripts/fonts.py (needs fonttools and brotli)
"""
from pathlib import Path
from fontTools import subset

SITE = Path(__file__).resolve().parents[1]
PACKAGES = SITE / "node_modules/@fontsource-variable"
OUT = SITE / "src/components/ui/fonts"
CUTS = {
    "rupee-playfair": ("playfair-display", "latin-ext", "₹"),
    "rupee-raleway": ("raleway", "latin-ext", "₹"),
    "rupee-source-code": ("source-code-pro", "latin-ext", "₹"),
    "hindi-switch": ("noto-sans-devanagari", "devanagari", "हिन्दी"),
}

OUT.mkdir(parents=True, exist_ok=True)
for name, (package, part, text) in CUTS.items():
    options = subset.Options(flavor="woff2", layout_features=["*"])
    font = subset.load_font(PACKAGES / package / f"files/{package}-{part}-wght-normal.woff2", options)
    cutter = subset.Subsetter(options)
    cutter.populate(text=text)
    cutter.subset(font)
    subset.save_font(font, OUT / f"{name}.woff2", options)

# the licence travels with the files
licences = [(PACKAGES / p / "LICENSE").read_text() for p in dict.fromkeys(c[0] for c in CUTS.values())]
(OUT / "LICENSE").write_text("\n".join(t.splitlines()[0] for t in licences) + "\n" + licences[0].split("\n", 1)[1])
