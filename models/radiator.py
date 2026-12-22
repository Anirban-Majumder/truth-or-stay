import math

from kit import box, curve_tube, cylinder, lathe, prism, rod
from palette import brass, enamel, iron


def build():
    # Cast iron columns, painted over so many times the edges have gone soft.
    paint = enamel()
    n, pitch = 13, 0.069
    for i in range(n):
        x = (i - (n - 1) / 2) * pitch
        foot = 0.0 if i in (0, n - 1) else 0.09
        for y in (-0.055, 0.055):
            box("column", (0.05, 0.062, 0.56), (x, y, 0.4), paint, bevel=0.02)
        for z in (0.135, 0.68):
            box("head", (0.056, 0.17, 0.1), (x, 0, z), paint, bevel=0.024)
        if not foot:
            for y in (-0.06, 0.06):
                box("foot", (0.045, 0.04, 0.1), (x, y, 0.05), paint, bevel=0.01)
    for z in (0.135, 0.68):
        rod("nipple", (-0.45, 0, z), (0.45, 0, z), 0.03, paint, sides=8)
    # Valve and pipe on the right, a bleed plug on the left.
    rod("spur", (0.44, 0, 0.135), (0.485, 0, 0.135), 0.016, brass())
    lathe("valve", [(0.02, 0), (0.024, 0.02), (0.018, 0.05), (0.01, 0.065), (0.01, 0.08), (0.026, 0.084), (0.026, 0.1), (0.01, 0.106)], (0.482, 0, 0.115), brass(), 10)
    rod("pipe", (0.482, 0, 0), (0.482, 0, 0.12), 0.013, iron(), sides=8)
    cylinder("plug", 0.02, 0.03, (-0.455, 0, 0.68), brass(), rotation=(0, math.pi / 2, 0), sides=6)
    cylinder("flange", 0.032, 0.01, (0.482, 0, 0.005), iron(), sides=12)
