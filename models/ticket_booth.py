import math

from kit import box, crescent_outline, curve_tube, lathe, mesh, prism, sphere, star_outline, turned
from palette import blue, brass, bulb, cream, gold, ink, paper, red, wood, wood_dark


def build():
    box("floor", (1.04, 0.94, 0.08), (0, 0.02, 0.04), wood_dark(), bevel=0.01)
    box("front", (1.0, 0.05, 0.94), (0, -0.42, 0.55), red())
    for i in range(5):
        box("stripe", (0.1, 0.012, 0.86), (-0.4 + i * 0.2, -0.448, 0.55), cream(), bevel=0)
    box("back", (1.0, 0.04, 1.86), (0, 0.46, 1.01), red(), bevel=0)
    for s in (-1, 1):
        box("side", (0.04, 0.88, 1.86), (s * 0.48, 0.02, 1.01), red())
        side = [
            *(box("bead", (0.022, 0.014, 0.62), (x, -0.504, 0.53), gold(), bevel=0.004) for x in (-0.3, 0.3)),
            *(box("bead", (0.622, 0.014, 0.022), (0, -0.504, z), gold(), bevel=0.004) for z in (0.22, 0.84)),
            prism("star", star_outline(0.17, centre=(0, 0.53)), 0.012, (0, -0.504, 0), cream()),
            prism("poster", [(-0.22, 1.05), (0.22, 1.05), (0.22, 1.7), (-0.22, 1.7)], 0.004, (0, -0.503, 0), paper()),
            prism("poster-moon", crescent_outline(0.12, centre=(0, 1.42)), 0.004, (0, -0.507, 0), red()),
            box("poster-bar", (0.34, 0.004, 0.05), (0, -0.507, 1.15), blue(), bevel=0),
        ]
        turned(side, (0, 0.02, 0), s * math.pi / 2)
        lathe("column", [(0.04, 0), (0.04, 0.06), (0.026, 0.1), (0.034, 0.45), (0.026, 0.8), (0.04, 0.84), (0.04, 0.9)], (s * 0.45, -0.42, 1.03), gold(), 10)
    # The window: a shelf worn pale by coins, a grille with an arch cut in it, dark inside.
    box("shelf", (1.08, 0.3, 0.04), (0, -0.4, 1.03), wood(), bevel=0.012)
    box("dark", (0.92, 0.02, 0.84), (0, -0.3, 1.47), ink(), bevel=0)
    for i in range(9):
        x = -0.36 + i * 0.09
        low = 1.05 if abs(x) > 0.2 else 1.05 + math.sqrt(0.2**2 - x * x * 0.98) + 0.02
        box("bar", (0.012, 0.012, 1.86 - low), (x, -0.42, (1.86 + low) / 2), brass(), bevel=0)
    curve_tube("arch", [(-0.2, -0.42, 1.05), (-0.17, -0.42, 1.17), (0, -0.42, 1.27), (0.17, -0.42, 1.17), (0.2, -0.42, 1.05)], 0.014, brass(), sides=6, steps=3)
    box("bar", (0.8, 0.014, 0.02), (0, -0.42, 1.5), brass(), bevel=0)
    box("closed", (0.36, 0.012, 0.13), (0, -0.445, 1.62), cream(), 0.003, (0, 0.06, 0))
    # A roll of tickets, a bell and a dish on the shelf.
    lathe("roll", [(0.05, -0.02), (0.05, 0.02)], (0.33, -0.42, 1.1), paper(), 14, (0, math.pi / 2, 0))
    box("strip", (0.035, 0.2, 0.002), (0.33, -0.47, 1.053), paper(), 0, (0, 0, 0.1))
    lathe("bell", [(0.045, 0), (0.042, 0.02), (0.02, 0.04), (0.006, 0.043), (0.006, 0.055), (0, 0.056)], (-0.32, -0.45, 1.05), brass(), 12)
    # Head board and a tented, striped roof.
    head = [(-0.52, 1.88), (0.52, 1.88), (0.52, 2.06), (0.36, 2.09), (0.2, 2.19), (0, 2.22), (-0.2, 2.19), (-0.36, 2.09), (-0.52, 2.06)]
    prism("head", head, 0.05, (0, -0.47, 0), blue(), bevel=0.008)
    box("trim", (1.08, 0.08, 0.03), (0, -0.47, 1.9), gold(), bevel=0.008)
    box("name", (0.72, 0.01, 0.13), (0, -0.498, 2.0), cream(), bevel=0.003)
    prism("star", star_outline(0.045, centre=(0, 2.14)), 0.014, (0, -0.498, 0), gold())
    for x, z in ((-0.46, 2.0), (-0.36, 2.115), (-0.2, 2.21), (0.2, 2.21), (0.36, 2.115), (0.46, 2.0)):
        sphere("bulb", 0.022, (x, -0.5, z), bulb(), sides=8)
    apex, low, half = (0, 0.05, 2.24), 1.94, 0.53
    edge = []
    for a, b in (((-half, -0.44), (half, -0.44)), ((half, -0.44), (half, 0.5)), ((half, 0.5), (-half, 0.5)), ((-half, 0.5), (-half, -0.44))):
        edge += [tuple(p + (q - p) * i / 4 for p, q in zip(a, b)) for i in range(4)]
    for i, a in enumerate(edge):
        b = edge[(i + 1) % len(edge)]
        mesh("roof", [(*a, low), (*b, low), apex], [(0, 1, 2)], cream() if i % 2 else red())
    lathe("finial", [(0.04, 0), (0.018, 0.02), (0.034, 0.045), (0, 0.08)], (0, 0.05, 2.22), gold(), 10)
