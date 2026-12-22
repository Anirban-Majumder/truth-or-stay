import math

from drugs_trolley import castors
from kit import box, curve_tube, cylinder, grid, lathe, rod, strap
from palette import glass, linen, porcelain, rubber, steel


def build():
    castors(0.3, 0.18, 0.04)
    for x in (-0.3, 0.3):
        for y in (-0.18, 0.18):
            rod("post", (x, y, 0.08), (x, y, 0.88), 0.011, steel(), sides=8)
    for z in (0.32, 0.83):
        box("shelf", (0.66, 0.41, 0.01), (0, 0, z), steel(), bevel=0.003)
    for y in (-0.18, 0.18):
        rod("rail", (-0.3, y, 0.88), (0.3, y, 0.88), 0.007, steel())
    for x in (-0.3, 0.3):
        rod("rail", (x, -0.18, 0.88), (x, 0.18, 0.88), 0.007, steel())
    # A cloth laid square, everything on it in order of size. One space is empty.
    def cloth(u, v):
        x, y = -0.24 + 0.4 * u, -0.215 + 0.36 * v
        over = max(0.0, -0.2 - y)
        return (x, y, 0.838 + 0.0012 * math.sin(u * 20) * math.cos(v * 13) - over * 4)
    grid("cloth", cloth, 8, 8, linen())
    z = 0.846
    for i, length in enumerate((0.2, 0.19, 0.175, 0.165, None, 0.14, 0.125)):
        if not length:
            continue
        x = -0.2 + i * 0.047
        strap("blade", [(x, -0.13 + length, z), (x, -0.13 + length * 0.5, z)], 0.009, (1, 0, 0), steel(), 0.003)
        rod("handle", (x, -0.13 + length * 0.5, z), (x, -0.13, z), 0.0045, steel())
        if i in (1, 3):
            for side in (-1, 1):
                curve_tube("loop", [(x, -0.13, z), (x + side * 0.018, -0.14, z), (x + side * 0.014, -0.165, z), (x, -0.15, z)], 0.003, steel(), sides=4, steps=2, closed=True)
    lathe("dish", [(0.045, 0), (0.07, 0.035), (0.073, 0.036), (0.066, 0.036), (0.043, 0.006), (0, 0.006)], (0.235, 0.08, 0.836), porcelain(), 14)
    lathe("jar", [(0.035, 0), (0.038, 0.005), (0.038, 0.1), (0.03, 0.105)], (0.235, -0.09, 0.836), glass(), 12)
    cylinder("lid", 0.04, 0.012, (0.235, -0.09, 0.947), steel(), sides=12)
    # Rubber mouthpiece and a folded gown below.
    curve_tube("bite", [(-0.03, -0.05, 0.337), (-0.07, 0.0, 0.337), (-0.03, 0.05, 0.337)], 0.011, rubber(), steps=3)
    for i in range(2):
        box("gown", (0.26, 0.3, 0.035), (0.13, 0.01, 0.345 + i * 0.036), linen(), bevel=0.014)
    lathe("pail", [(0.075, 0), (0.095, 0.17), (0.1, 0.172), (0.09, 0.172), (0.07, 0.01), (0, 0.01)], (-0.2, 0.03, 0.326), porcelain(), 14)
