import math

from kit import box, curve_tube, cylinder, grid, lathe, material, prism, rod, taper
from palette import bakelite, brass, iron, paper, steel, wood, wood_dark


def build():
    dark, light = wood_dark(), wood()
    box("table", (0.6, 0.6, 0.03), (0, 0, 0.735), dark, bevel=0.008)
    box("apron", (0.52, 0.52, 0.06), (0, 0, 0.69), dark, bevel=0)
    for x in (-0.25, 0.25):
        for y in (-0.25, 0.25):
            taper("leg", (0.025, 0.025), (0.042, 0.042), 0.72, (x, y, 0.36), dark, bevel=0.004)
    box("shelf", (0.5, 0.5, 0.018), (0, 0, 0.2), dark, bevel=0.004)
    # Spare cylinders in their card tubes on the shelf, labelled on the lid.
    card = material("tube", (0.2, 0.13, 0.07), 0.9)
    for x, y in ((-0.15, -0.1), (-0.02, -0.12), (0.12, -0.09), (-0.09, 0.03), (0.05, 0.02)):
        cylinder("tube", 0.045, 0.17, (x, y, 0.295), card, bevel=0, sides=10)
        cylinder("lid", 0.048, 0.03, (x, y, 0.385), dark, sides=10)
        cylinder("label", 0.03, 0.002, (x, y, 0.4005), paper(), bevel=0, sides=10)
    # The machine: a dovetailed box with a bed plate, the wax on its mandrel.
    box("base", (0.44, 0.35, 0.025), (0, 0, 0.7625), light, bevel=0.008)
    box("case", (0.4, 0.31, 0.11), (0, 0, 0.83), light, bevel=0.006)
    box("lid", (0.43, 0.34, 0.018), (0, 0, 0.893), dark, bevel=0.007)
    box("plate", (0.34, 0.2, 0.012), (0, -0.01, 0.906), iron(), bevel=0.004)
    side = (0, math.pi / 2, 0)
    wax = material("wax", (0.1, 0.045, 0.02), 0.3)
    cylinder("wax", 0.052, 0.17, (0.02, -0.02, 0.975), wax, rotation=side, bevel=0.003, sides=20)
    for x in (-0.03, 0.015, 0.05):
        cylinder("groove", 0.0525, 0.002, (x, -0.02, 0.975), dark, rotation=side, bevel=0, sides=20)
    rod("mandrel", (-0.14, -0.02, 0.975), (0.15, -0.02, 0.975), 0.012, steel(), sides=8)
    cylinder("pulley", 0.036, 0.018, (-0.12, -0.02, 0.975), brass(), rotation=side, sides=16)
    for x in (-0.145, 0.135):
        taper("mount", (0.02, 0.07), (0.02, 0.03), 0.085, (x, -0.02, 0.95), iron(), bevel=0.004)
    rod("rail", (-0.15, 0.06, 0.97), (0.15, 0.06, 0.97), 0.007, steel(), sides=8)
    # Reproducer and a horn that opens like a flower, facing whoever is made to listen.
    cylinder("sound-box", 0.028, 0.014, (0.01, -0.015, 1.042), steel(), sides=14)
    curve_tube("arm", [(0.01, -0.015, 1.045), (0.01, 0.0, 1.085), (0.01, 0.05, 1.11), (0.01, 0.06, 0.975)], 0.009, brass(), sides=6, steps=3)
    tilt = math.radians(62)
    start = (0.01, 0.03, 1.105)

    def horn(u, v):
        a = -u * math.tau
        petal = 1 + 0.07 * v**3 * abs(math.cos(a * 4))
        r = (0.012 + 0.03 * v + 0.15 * v**3.2) * petal
        x, up, d = math.cos(a) * r, math.sin(a) * r, 0.34 * v
        return (start[0] + x, start[1] - d * math.sin(tilt) + up * math.cos(tilt), start[2] + d * math.cos(tilt) + up * math.sin(tilt))
    grid("horn", horn, 24, 9, brass(), thickness=0.004)
    rod("crank", (0.2, 0, 0.83), (0.265, 0, 0.83), 0.007, steel())
    rod("crank-arm", (0.262, 0, 0.835), (0.262, -0.02, 0.76), 0.006, steel())
    rod("crank-grip", (0.262, -0.02, 0.765), (0.3, -0.02, 0.765), 0.011, dark, sides=8)
    # The speaking tube he dictates into, left hanging.
    curve_tube("tube", [(-0.2, 0.05, 0.93), (-0.26, 0.02, 0.92), (-0.275, -0.06, 0.82), (-0.24, -0.13, 0.765), (-0.2, -0.22, 0.762)], 0.009, bakelite(), sides=6)
    lathe("mouthpiece", [(0.01, 0), (0.013, 0.02), (0.028, 0.045), (0.03, 0.048), (0.024, 0.046), (0, 0.02)], (-0.2, -0.215, 0.765), bakelite(), 12, (math.pi / 2 + 0.1, 0, 0.4))
