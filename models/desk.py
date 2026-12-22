import math

from kit import box, curve_tube, cylinder, lathe, part, rod, sphere
from palette import brass, bulb, cream, gold, green, ink, paper, wood, wood_dark


def build():
    box("top", (1.56, 0.8, 0.036), (0, 0, 0.782), wood(), bevel=0.012)
    box("mould", (1.5, 0.75, 0.025), (0, 0, 0.752), wood_dark(), bevel=0.01)
    box("leather", (0.98, 0.6, 0.003), (-0.12, -0.05, 0.801), green(), bevel=0)
    box("blotter", (0.6, 0.4, 0.008), (-0.25, -0.1, 0.804), ink(), bevel=0)
    for x in (-0.545, 0.045):
        box("blotter-end", (0.04, 0.41, 0.012), (x, -0.1, 0.806), brass(), bevel=0.003)
    # The left end: a panelled slab on a plinth.
    box("side", (0.05, 0.68, 0.72), (-0.72, 0, 0.38), wood_dark())
    box("panel", (0.06, 0.48, 0.44), (-0.722, 0, 0.42), wood(), bevel=0.01)
    box("foot", (0.09, 0.74, 0.07), (-0.72, 0, 0.035), wood_dark(), bevel=0.012)
    box("modesty", (1.4, 0.03, 0.45), (0, 0.34, 0.5), wood_dark())
    for x in (-0.36, 0.33):
        box("panel", (0.56, 0.012, 0.3), (x, 0.36, 0.5), wood(), bevel=0.005)
    # The pedestal of drawers: a case with a shallow front, so open drawers show their sides.
    box("case", (0.66, 0.62, 0.68), (0.4, 0.05, 0.4), wood_dark())
    box("plinth", (0.7, 0.68, 0.08), (0.4, 0.04, 0.04), wood_dark(), bevel=0.014)
    for x in (0.085, 0.715):
        lathe("column", [(0.024, 0.08), (0.024, 0.12), (0.015, 0.14), (0.019, 0.4), (0.015, 0.68), (0.024, 0.7), (0.024, 0.74)], (x, -0.275, 0), wood(), 8)
    for name, z, h in (("drawer_top", 0.645, 0.18), ("drawer_bottom", 0.33, 0.38)):
        front = -0.385
        pull = [(0.32, front - 0.018, z + 0.01), (0.335, front - 0.04, z - 0.01), (0.4, front - 0.045, z - 0.022), (0.465, front - 0.04, z - 0.01), (0.48, front - 0.018, z + 0.01)]
        pieces = [
            box("front", (0.57, 0.03, h), (0.4, front, z), wood(), bevel=0.006),
            box("field", (0.47, 0.01, h - 0.085), (0.4, front - 0.017, z), wood_dark(), bevel=0.004),
            box("left", (0.02, 0.38, h * 0.7), (0.14, front + 0.2, z), wood(), bevel=0),
            box("right", (0.02, 0.38, h * 0.7), (0.66, front + 0.2, z), wood(), bevel=0),
            box("back", (0.54, 0.02, h * 0.7), (0.4, front + 0.38, z), wood(), bevel=0),
            box("base", (0.54, 0.38, 0.02), (0.4, front + 0.2, z - h * 0.33), wood(), bevel=0),
            box("slip", (0.2, 0.15, 0.006), (0.34, front + 0.14, z - h * 0.3), paper(), bevel=0),
            curve_tube("pull", pull, 0.007, brass(), steps=2, sides=5),
            box("escutcheon", (0.03, 0.006, 0.045), (0.4, front - 0.023, z + 0.028), brass(), bevel=0),
        ]
        part(name, (0.4, front, z), *pieces)
    for x, y in ((-0.3, -0.12), (-0.12, 0.08)):
        box("sheet", (0.21, 0.28, 0.004), (x, y, 0.811 + 0.002 * (y > 0)), paper(), bevel=0)

    # Vane's clutter: takings, a cigar, an inkwell and quill, unpaid bills on a spike.
    lathe("inkwell", [(0.045, 0), (0.045, 0.02), (0.03, 0.05), (0.018, 0.055), (0.018, 0.065)], (0.12, 0.2, 0.8), ink(), 12)
    rod("quill", (0.12, 0.2, 0.85), (0.19, 0.24, 1.04), 0.004, cream())
    box("vane", (0.035, 0.003, 0.15), (0.178, 0.233, 1.0), cream(), bevel=0, rotation=(-0.2, 0.34, 0.3))
    for i, (x, y, n) in enumerate(((0.55, 0.2, 5), (0.61, 0.17, 3), (0.5, 0.15, 2))):
        cylinder("coins", 0.02, 0.008 * n, (x, y, 0.8 + 0.004 * n), gold(), bevel=0, sides=10)
    lathe("ashtray", [(0.05, 0), (0.06, 0.025), (0.052, 0.025), (0.04, 0.008), (0, 0.008)], (0.42, -0.16, 0.8), brass(), 14)
    rod("cigar", (0.39, -0.17, 0.826), (0.48, -0.13, 0.838), 0.009, wood_dark())
    for i in range(5):
        box("bill", (0.11, 0.16, 0.002), (0.32 + 0.004 * i, 0.22, 0.804 + i * 0.012), paper(), bevel=0, rotation=(0.02, 0, i * 0.45))
    rod("spike", (0.32, 0.22, 0.8), (0.32, 0.22, 0.93), 0.003, brass())

    at = (-0.58, 0.18, 0.8)
    lathe("lamp", [(0.08, 0), (0.082, 0.012), (0.05, 0.025), (0.018, 0.045), (0.012, 0.09), (0.022, 0.12), (0.011, 0.15), (0.01, 0.33)], at, brass(), 14)
    lathe("shade", [(0.135, 0.27), (0.12, 0.31), (0.075, 0.355), (0.03, 0.37), (0.028, 0.366), (0.07, 0.348), (0.115, 0.305), (0.13, 0.27)], at, green(), 18)
    sphere("finial", 0.016, (-0.58, 0.18, 1.18), brass())
    sphere("glow", 0.045, (-0.58, 0.18, 1.085), bulb())
