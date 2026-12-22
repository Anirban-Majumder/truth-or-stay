import math

from kit import box, lathe, prism, star_outline
from palette import brass, gold, green, ink, iron, red, wood_dark


def build():
    # The caravan's under-hatch: boards, a painted panel, and a brass lock with seven letter wheels.
    box("frame", (1.0, 0.04, 1.0), (0, 0.018, 0.5), wood_dark(), bevel=0.005)
    for i in range(5):
        box("board", (0.172, 0.03, 0.88), (-0.352 + i * 0.176, -0.008, 0.5), green(), bevel=0.006)
    for z in (0.045, 0.955):
        box("rail", (1.0, 0.05, 0.09), (0, -0.01, z), red(), bevel=0.006)
    for x in (-0.455, 0.455):
        box("stile", (0.09, 0.052, 0.84), (x, -0.01, 0.5), red(), bevel=0.006)
    for x in (-0.4, 0.4):
        box("line", (0.012, 0.01, 0.8), (x, -0.027, 0.5), gold(), bevel=0)
    for z in (0.1, 0.9):
        box("line", (0.81, 0.01, 0.012), (0, -0.027, z), gold(), bevel=0)
    for x in (-0.455, 0.455):
        for z in (0.045, 0.955):
            prism("star", star_outline(0.032, centre=(x, z)), 0.008, (0, -0.037, 0), gold())
    # Strap hinges on the left.
    for z in (0.26, 0.76):
        prism("strap", [(-0.5, z - 0.03), (-0.2, z - 0.014), (-0.14, z - 0.03), (-0.1, z), (-0.14, z + 0.03), (-0.2, z + 0.014), (-0.5, z + 0.03)], 0.012, (0, -0.04, 0), iron(), bevel=0.003)
        for x in (-0.44, -0.3, -0.16):
            lathe("rivet", [(0.011, 0), (0, 0.008)], (x, -0.045, z), brass(), 6, (math.pi / 2, 0, 0))
    # The lock.
    x0, z0 = 0.1, 0.5
    plate = [(-0.23, -0.05), (-0.2, -0.075), (0.2, -0.075), (0.23, -0.05), (0.23, 0.05), (0.2, 0.075), (-0.2, 0.075), (-0.23, 0.05)]
    prism("plate", [(x0 + x, z0 + z) for x, z in plate], 0.02, (0, -0.033, 0), brass(), bevel=0.004)
    box("window", (0.37, 0.004, 0.085), (x0, -0.0445, z0), ink(), bevel=0)
    along = (0, math.pi / 2, 0)
    for i in range(7):
        x = x0 - 0.156 + i * 0.052
        lathe("wheel", [(0.034, -0.021), (0.038, -0.017), (0.038, 0.017), (0.034, 0.021)], (x, -0.035, z0), gold(), 16, along)
        # Three teeth of knurling above and below keep the middle face clear for its letter.
        for a in (-1.25, -0.9, 0.9, 1.25):
            box("knurl", (0.034, 0.006, 0.005), (x, -0.035 - math.cos(a) * 0.0385, z0 + math.sin(a) * 0.0385), brass(), 0, (-a, 0, 0))
    for s in (-1, 1):
        lathe("screw", [(0.01, 0), (0.007, 0.005)], (x0 + s * 0.205, -0.043, z0), iron(), 8, (math.pi / 2, 0, 0))
    curved = [(0.34, 0.42), (0.38, 0.42), (0.38, 0.58), (0.34, 0.58)]
    prism("bolt-keep", curved, 0.03, (0, -0.045, 0), iron(), bevel=0.004)
