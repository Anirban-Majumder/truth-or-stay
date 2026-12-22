import math

from kit import box, curve_tube, cylinder, prism, rod, torus
from palette import iron, red, steel, wood, wood_dark


def build():
    # A pre-war chair: bentwood arms, a high cane back, a tartan rug left on the seat.
    turn = (0, math.pi / 2, 0)
    for side in (-1, 1):
        x = side * 0.34
        torus("tyre", 0.33, 0.02, (x, 0.08, 0.35), iron(), rotation=turn, around=28)
        torus("rim", 0.285, 0.008, (x + side * 0.032, 0.08, 0.35), steel(), rotation=turn, sides=4, around=24)
        cylinder("hub", 0.04, 0.08, (x, 0.08, 0.35), steel(), rotation=turn, bevel=0.006)
        for i in range(12):
            a = i * math.tau / 12
            rod("spoke", (x + side * 0.02 * (-1) ** i, 0.08, 0.35), (x, 0.08 + math.cos(a) * 0.32, 0.35 + math.sin(a) * 0.32), 0.004, steel(), sides=4)
        x = side * 0.272
        torus("castor", 0.07, 0.016, (x, -0.36, 0.086), iron(), rotation=turn, around=14)
        rod("fork", (x, -0.36, 0.09), (x, -0.27, 0.45), 0.014, iron(), sides=8)
        rod("spindle", (x - 0.02, -0.36, 0.086), (x + 0.02, -0.36, 0.086), 0.02, steel(), sides=8)
        curve_tube("arm", [(x, 0.27, 0.74), (x, 0.05, 0.735), (x, -0.14, 0.725), (x, -0.21, 0.66), (x, -0.2, 0.55), (x, -0.22, 0.47)], [0.02, 0.026, 0.026, 0.022, 0.018, 0.018], wood_dark(), sides=8, steps=3)
        curve_tube("post", [(x, 0.22, 0.4), (x, 0.24, 0.7), (x, 0.3, 1.02), (x, 0.36, 1.06), (x, 0.44, 1.06)], [0.018, 0.018, 0.018, 0.016, 0.02], wood_dark(), sides=8, steps=3)
        rod("rail", (x, -0.3, 0.44), (x, 0.24, 0.44), 0.014, iron(), sides=8)
        rod("hanger", (side * 0.18, -0.24, 0.45), (side * 0.18, -0.42, 0.17), 0.012, iron(), sides=6)
        for i in range(3):
            rod("spindle", (x, 0.12 - i * 0.12, 0.49), (x, 0.12 - i * 0.12, 0.725), 0.009, wood(), sides=6)
    rod("axle", (-0.33, 0.08, 0.35), (0.33, 0.08, 0.35), 0.014, iron(), sides=8)
    box("seat", (0.53, 0.5, 0.035), (0, -0.01, 0.47), wood_dark(), bevel=0.01)
    box("cushion", (0.49, 0.44, 0.06), (0, -0.02, 0.515), red(), bevel=0.024)
    # Slatted back between the posts.
    lean = -0.18
    for i in range(7):
        box("slat", (0.045, 0.012, 0.46), (-0.2 + i * 0.0667, 0.275, 0.76), wood(), 0.003, (lean, 0, 0))
    box("crest", (0.56, 0.026, 0.09), (0, 0.317, 0.99), wood_dark(), 0.012, (lean, 0, 0))
    box("rail", (0.53, 0.024, 0.05), (0, 0.232, 0.55), wood_dark(), 0.006, (lean, 0, 0))
    box("footrest", (0.42, 0.16, 0.022), (0, -0.45, 0.165), wood(), 0.006, (0.12, 0, 0))
    # The silver swallow, caught in the spokes.
    swallow = [(0.0, 0.035), (-0.02, 0.012), (-0.075, 0.03), (-0.03, -0.01), (-0.018, -0.06), (0, -0.03), (0.018, -0.06), (0.03, -0.01), (0.075, 0.03), (0.02, 0.012)]
    prism("swallow", swallow, 0.01, (-0.368, -0.06, 0.44), steel(), rotation=(0, 0, math.pi / 2))
