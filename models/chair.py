import math

from kit import box, curve_tube, cushion, grid, rod
from palette import wood, wood_dark


def build():
    dark, light = wood_dark(), wood()
    # A bentwood office chair: saddled seat, splayed legs, steamed back rail.
    cushion("seat", (0.45, 0.44, 0.05), (0, -0.01, 0.455), light, square=5, cells=(8, 8),
            dent=lambda x, y: 0.014 * (math.exp(-(((abs(x) - 0.4) / 0.35) ** 2) - ((y - 0.1) / 0.6) ** 2)))
    box("apron", (0.37, 0.35, 0.035), (0, -0.01, 0.43), dark, bevel=0.005)
    for x in (-1, 1):
        rod("front-leg", (x * 0.205, -0.21, 0), (x * 0.165, -0.16, 0.45), 0.017, dark, sides=8)
        curve_tube("back-leg", [(x * 0.2, 0.235, 0), (x * 0.18, 0.18, 0.44), (x * 0.18, 0.2, 0.7), (x * 0.17, 0.245, 0.95)], [0.016, 0.019, 0.017, 0.014], dark, sides=8, steps=3)
        rod("stretcher", (x * 0.19, -0.19, 0.18), (x * 0.193, 0.213, 0.18), 0.01, dark)
    rod("cross", (-0.19, 0.0, 0.18), (0.19, 0.0, 0.18), 0.01, dark)
    for z, h in ((0.92, 0.1), (0.7, 0.05)):
        def rail(u, v, z=z, h=h):
            x = (u - 0.5) * 0.38
            lean = 0.2 + max(0, z - 0.7) * 0.18
            return (x, lean + 0.045 * (1 - (2 * u - 1) ** 2), z + (v - 0.5) * h + 0.012 * (1 - (2 * u - 1) ** 2) * v)
        grid("rail", rail, 8, 1, light, thickness=0.018)
    for x in (-0.08, 0, 0.08):
        rod("spindle", (x, 0.235, 0.715), (x, 0.268, 0.885), 0.007, dark)
