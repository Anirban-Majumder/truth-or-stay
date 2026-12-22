import math

from kit import box, crescent_outline, curve_tube, disc_outline, lathe, prism, rod, sphere, star_outline, torus
from palette import blue, brass, bulb, cream, gold, green, ink, iron, red, wood_dark

FLAT = (math.pi / 2, 0, 0)


def scroll(x, z, size, flip, y):
    """An acanthus curl: a fat spiral that tapers to a bud."""
    path = [(0, 0), (0.55, 0.08), (0.95, 0.5), (0.75, 0.95), (0.35, 0.85), (0.35, 0.5), (0.58, 0.5)]
    curve_tube("scroll", [(x + flip * u * size, y, z + v * size) for u, v in path], [size * k for k in (0.05, 0.12, 0.13, 0.11, 0.09, 0.07, 0.1)], gold(), sides=5, steps=2)


def build():
    # A parade wagon's steam organ, lifted off its wheels: stage, keyboard, eight brass whistles, gilt everywhere.
    box("plinth", (2.56, 0.94, 0.14), (0, 0.02, 0.07), red(), bevel=0.02)
    box("step", (2.6, 0.98, 0.03), (0, 0.01, 0.15), gold(), bevel=0.01)
    box("case", (2.4, 0.66, 0.74), (0, 0.14, 0.53), red())
    box("shelf", (2.5, 0.82, 0.045), (0, 0.08, 0.92), gold(), bevel=0.014)
    # Painted panels: a sun, a star, a moon.
    for x, w, mat in ((-0.83, 0.62, blue()), (0, 0.86, green()), (0.83, 0.62, blue())):
        box("panel", (w, 0.02, 0.5), (x, -0.196, 0.53), mat, bevel=0)
        for s in (-1, 1):
            box("bead", (0.028, 0.035, 0.56), (x + s * w / 2, -0.2, 0.53), gold(), bevel=0.008)
            box("bead", (w, 0.035, 0.028), (x, -0.2, 0.53 + s * 0.265), gold(), bevel=0.008)
    prism("sun", star_outline(0.19, 0.6, 12, (-0.83, 0.53)), 0.02, (0, -0.21, 0), gold())
    lathe("sun-face", [(0.09, 0), (0.07, 0.02), (0, 0.028)], (-0.83, -0.218, 0.53), cream(), 14, FLAT)
    prism("moon", crescent_outline(0.17, 14, (0.83, 0.53)), 0.024, (0, -0.21, 0), gold())
    prism("moon-star", star_outline(0.06, centre=(0.9, 0.55)), 0.02, (0, -0.21, 0), cream())
    for s in (-1, 1):
        scroll(s * 0.08, 0.36, 0.26, s, -0.21)
        lathe("column", [(0.06, 0), (0.06, 0.06), (0.036, 0.1), (0.05, 0.35), (0.036, 0.62), (0.06, 0.66), (0.06, 0.74)], (s * 1.18, -0.2, 0.165), gold(), 12)
    prism("star", star_outline(0.09, centre=(0, 0.66)), 0.02, (0, -0.21, 0), cream())

    # The keyboard: eight big keys, one to a picture (the signs are added by the game).
    box("keybed", (1.12, 0.26, 0.09), (0, -0.33, 0.9), wood_dark(), bevel=0.012)
    for s in (-1, 1):
        box("cheek", (0.05, 0.28, 0.17), (s * 0.57, -0.33, 0.95), gold(), bevel=0.016)
        curve_tube("bracket", [(s * 0.5, -0.21, 0.62), (s * 0.5, -0.34, 0.68), (s * 0.5, -0.42, 0.84)], [0.03, 0.034, 0.022], gold(), sides=6, steps=3)
    for i in range(8):
        box("key", (0.122, 0.19, 0.03), (-0.4585 + i * 0.131, -0.36, 0.962), cream(), bevel=0.006)
        if i not in (2, 6, 7):
            box("sharp", (0.05, 0.09, 0.035), (-0.393 + i * 0.131, -0.295, 0.99), ink(), bevel=0.005)
    box("desk", (0.96, 0.02, 0.2), (0, -0.2, 1.05), wood_dark(), 0.006, (-0.25, 0, 0))

    # The organ front: an arched gilt frame with the whistles standing inside.
    box("back", (2.1, 0.05, 0.86), (0, 0.36, 1.37), red(), bevel=0)
    arch = disc_outline(1.05, 11, (0, 1.8), 0, math.pi)
    prism("back-arch", [(x, 1.8 + (z - 1.8) * 0.42) for x, z in arch], 0.05, (0, 0.36, 0), red())
    curve_tube("arch", [(1.05, 0.3, 0.95), (1.05, 0.3, 1.8), *[(x, 0.3, 1.8 + (z - 1.8) * 0.42) for x, z in arch[2:-2]], (-1.05, 0.3, 1.8), (-1.05, 0.3, 0.95)], 0.05, gold(), sides=6, steps=2)
    for i in range(9):
        a = math.pi * (i + 0.5) / 9
        sphere("lamp", 0.03, (math.cos(a) * 1.05, 0.245, 1.8 + math.sin(a) * 0.44), bulb(), sides=6)
    for i in range(11):
        a = math.pi * (i + 0.5) / 11
        prism("ray", [(math.cos(a - 0.06) * 0.35, math.sin(a - 0.06) * 0.35), (math.cos(a) * 0.9, math.sin(a) * 0.9), (math.cos(a + 0.06) * 0.35, math.sin(a + 0.06) * 0.35)], 0.012, (0, 0.335, 1.25), gold())
    box("manifold", (2.0, 0.24, 0.1), (0, 0.18, 0.99), brass(), bevel=0.03)
    heights = (0.46, 0.58, 0.72, 0.88, 0.94, 0.78, 0.64, 0.52)
    for i, h in enumerate(heights):
        x = -0.84 + i * 0.24
        r = 0.05 + h * 0.028
        whistle = [(0.028, 0), (0.028, 0.06), (r * 1.15, 0.1), (r * 0.6, 0.14), (r, 0.18), (r, h * 0.96), (r * 1.14, h * 0.97), (r * 1.14, h), (0, h + r * 0.75)]
        lathe("pipe", whistle, (x, 0.18, 1.03), brass(), 12)
        sphere("cap", 0.022, (x, 0.18, 1.03 + h + r * 0.85), gold(), sides=6)
        box("mouth", (r * 1.1, 0.008, 0.07), (x, 0.18 - r, 1.03 + 0.24), ink(), bevel=0)
        torus("valve", 0.03, 0.007, (x, 0.05, 1.08), red(), rotation=FLAT, sides=4, around=10)
        rod("stem", (x, 0.05, 1.08), (x, 0.17, 1.08), 0.008, iron(), sides=6)
    # Crest: a winged star over the arch, scrolls running down both shoulders.
    prism("crest", star_outline(0.17, 0.45, centre=(0, 2.235)), 0.05, (0, 0.26, 0), gold(), bevel=0.006)
    prism("crest-star", star_outline(0.095, 0.45, centre=(0, 2.235)), 0.03, (0, 0.23, 0), red())
    for s in (-1, 1):
        scroll(s * 0.18, 2.16, 0.2, s, 0.28)
        scroll(s * 1.08, 0.96, 0.17, s, 0.02)
        scroll(s * 0.62, 2.02, 0.18, s, 0.28)
        # Boiler drums at both ends, with gauges.
        lathe("drum", [(0.1, 0), (0.115, 0.03), (0.115, 0.5), (0.1, 0.56), (0.03, 0.6), (0.03, 0.64), (0, 0.66)], (s * 1.17, 0.25, 0.94), brass(), 14)
        lathe("gauge", [(0.055, 0), (0.055, 0.02), (0.046, 0.024)], (s * 1.17, 0.14, 1.28), gold(), 14, FLAT)
        lathe("dial", [(0.045, 0.02), (0, 0.027)], (s * 1.17, 0.138, 1.28), cream(), 14, FLAT)
        curve_tube("steam", [(s * 1.17, 0.25, 1.02), (s * 1.0, 0.1, 1.0), (s * 0.95, 0.12, 0.99)], 0.025, brass(), sides=6, steps=3)
