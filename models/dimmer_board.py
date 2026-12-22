import math

from kit import box, curve_tube, cylinder, lathe, material, part, prism, rod, sphere, star_outline
from palette import brass, bulb, cream, ink, iron, red, wood, wood_dark

FLAT = (math.pi / 2, 0, 0)


def build():
    slate = material("slate", (0.035, 0.042, 0.05), 0.35)
    for x in (-0.64, 0.64):
        box("post", (0.08, 0.3, 1.55), (x, 0.01, 0.79), wood_dark(), bevel=0.008)
        box("foot", (0.12, 0.35, 0.07), (x, 0, 0.035), wood_dark(), bevel=0.012)
        lathe("finial", [(0.03, 0), (0.018, 0.02), (0.036, 0.055), (0, 0.095)], (x, 0, 1.6), brass(), 10)
    box("back", (1.24, 0.04, 1.45), (0, 0.13, 0.8), wood_dark(), bevel=0)
    box("cap", (1.4, 0.34, 0.05), (0, 0, 1.585), wood(), bevel=0.012)
    prism("crest", [(-0.4, 1.6), (0.4, 1.6), (0.28, 1.66), (0.12, 1.69), (-0.12, 1.69), (-0.28, 1.66)], 0.04, (0, -0.1, 0), wood(), bevel=0.006)
    prism("star", star_outline(0.034, centre=(0, 1.645)), 0.02, (0, -0.118, 0), brass())
    # The live face: polished slate with a slot, a quadrant and a pilot lamp for each circuit.
    box("face", (1.2, 0.03, 0.96), (0, -0.09, 1.04), slate, bevel=0.005)
    for z in (0.545, 1.535):
        box("rail", (1.22, 0.035, 0.03), (0, -0.1, z), brass())
    # Below, a skirt of resistance grids behind a mesh of bars.
    box("grid-back", (1.2, 0.02, 0.42), (0, 0.02, 0.31), ink(), bevel=0)
    for i in range(12):
        rod("coil", (-0.55 + i * 0.1, -0.03, 0.12), (-0.55 + i * 0.1, -0.03, 0.5), 0.022, iron(), sides=8)
    for z in (0.18, 0.31, 0.44):
        box("guard", (1.22, 0.012, 0.018), (0, -0.09, z), iron(), bevel=0)
    box("kick", (1.22, 0.05, 0.08), (0, -0.09, 0.07), wood())
    for i in range(6):
        x = -0.5 + i * 0.2
        for side in (-1, 1):
            box("slot", (0.008, 0.012, 0.44), (x + side * 0.024, -0.109, 0.92), brass(), bevel=0)
            box("clip", (0.018, 0.03, 0.05), (x + side * 0.022, -0.118, 1.22), brass())
        box("gap", (0.036, 0.004, 0.44), (x, -0.107, 0.92), ink(), bevel=0)
        for k in range(5):
            box("mark", (0.022 if k % 2 == 0 else 0.013, 0.003, 0.004), (x + 0.045, -0.1065, 0.74 + k * 0.09), cream(), bevel=0)
        cylinder("bezel", 0.036, 0.018, (x, -0.113, 1.4), brass(), rotation=FLAT, bevel=0.004, sides=14)
        sphere("pilot", 0.024, (x, -0.122, 1.4), red(), sides=10)
        box("tag", (0.09, 0.006, 0.04), (x, -0.108, 1.31), cream(), bevel=0)
        cylinder("pivot", 0.022, 0.08, (x, -0.12, 0.74), iron(), rotation=(0, math.pi / 2, 0), bevel=0.003, sides=10)
        part(
            f"lever_{i + 1}",
            (x, -0.12, 0.74),
            box("blade", (0.02, 0.016, 0.2), (x, -0.135, 0.83), brass(), 0.003, (0.12, 0, 0)),
            rod("shank", (x, -0.145, 0.92), (x, -0.162, 1.02), 0.009, brass(), sides=8),
            lathe("grip", [(0.011, 0), (0.02, 0.02), (0.022, 0.055), (0.014, 0.075), (0, 0.082)], (x, -0.16, 1.005), wood_dark() if i % 2 else red(), 10, (0.17, 0, 0)),
        )
    # Cloth-covered cables out of the top, and a work lamp.
    for i in range(4):
        x = 0.3 + i * 0.07
        curve_tube("cable", [(x, 0.14, 1.2), (x + 0.02, 0.17, 1.45), (0.5 + i * 0.02, 0.165, 1.68)], 0.012, ink(), sides=5, steps=3)
    curve_tube("neck", [(-0.35, -0.05, 1.6), (-0.35, -0.14, 1.68), (-0.35, -0.2, 1.65)], 0.009, brass(), sides=6)
    lathe("shade", [(0.025, -0.01), (0.055, -0.05), (0.05, -0.05), (0.02, -0.015)][::-1], (-0.35, -0.205, 1.66), brass(), 12)
    sphere("glow", 0.02, (-0.35, -0.205, 1.625), bulb(), sides=8)
