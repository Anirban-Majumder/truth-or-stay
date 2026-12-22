import math

from kit import box, crescent_outline, curve_tube, drape, lathe, material, prism, sphere, star_outline
from palette import brass, bulb, cream, gold, paper, red, velvet, wood_dark


def build():
    cloth = velvet()
    box("top", (1.34, 0.84, 0.035), (0, 0, 0.8), cloth, bevel=0.012)
    # The skirt stops short of the floor, so there is something to see from down low.
    for turn, width, reach in ((0, 1.32, 0.405), (math.pi, 1.32, 0.405), (math.pi / 2, 0.82, 0.655), (-math.pi / 2, 0.82, 0.655)):
        at = (math.sin(turn) * reach, -math.cos(turn) * reach, 0.8)
        folds = 7 if width > 1 else 4
        drape("skirt", width, 0.53, at, cloth, folds=folds, depth=0.016, flare=1.05, rotation=(0, 0, turn))
        gx, gy = at[0] * 1.012, at[1] * 1.012
        box("braid", (width + 0.03, 0.008, 0.022), (gx * 1.02, gy * 1.02, 0.785), gold(), bevel=0, rotation=(0, 0, turn))
        drape("fringe", width * 1.05, 0.045, (gx * 1.012, gy * 1.012, 0.29), gold(), folds=folds, depth=0.016, scallops=folds * 2, drop=0.018, rows=1, rotation=(0, 0, turn))
    # Appliqué night sky on the front.
    prism("moon", crescent_outline(0.1), 0.004, (0, -0.44, 0.55), gold())
    for x, z, r in ((-0.42, 0.6, 0.05), (-0.25, 0.44, 0.032), (0.24, 0.62, 0.032), (0.42, 0.48, 0.05), (-0.55, 0.42, 0.024), (0.57, 0.65, 0.024)):
        prism("star", star_outline(r), 0.004, (x, -0.44, z), gold())
    leg = [(0.022, 0), (0.035, 0.04), (0.02, 0.09), (0.028, 0.3), (0.04, 0.42), (0.024, 0.5), (0.035, 0.6), (0.035, 0.785)]
    for x in (-0.55, 0.55):
        for y in (-0.3, 0.3):
            lathe("leg", leg, (x, y, 0), wood_dark(), 10)

    lathe("stand", [(0.1, 0), (0.105, 0.012), (0.06, 0.03), (0.05, 0.05), (0.085, 0.075), (0.08, 0.085), (0, 0.07)], (0, 0.05, 0.8175), brass(), 16)
    for i in range(3):
        a = i * math.tau / 3 - math.pi / 2
        c, s = math.cos(a), math.sin(a)
        curve_tube("claw", [(c * 0.09, 0.05 + s * 0.09, 0.825), (c * 0.125, 0.05 + s * 0.125, 0.87), (c * 0.115, 0.05 + s * 0.115, 0.92), (c * 0.13, 0.05 + s * 0.13, 0.96)], [0.014, 0.011, 0.009, 0.006], brass(), sides=5, steps=2)
    sphere("ball", 0.125, (0, 0.05, 0.995), material("crystal", (0.35, 0.55, 0.9), 0.08, 0.1, glow=0.8), sides=24)

    for i, (x, y, turn) in enumerate(((-0.45, -0.2, 0.12), (-0.3, -0.24, -0.06), (-0.14, -0.18, 0.2), (0.38, -0.2, -0.25))):
        mat = paper() if i % 2 else cream()
        box("card", (0.105, 0.175, 0.003), (x, y, 0.8195 + i * 0.0005), mat, bevel=0, rotation=(0, 0, turn))
        box("back", (0.08, 0.15, 0.0015), (x, y, 0.822 + i * 0.0005), red() if i % 2 else cloth, bevel=0, rotation=(0, 0, turn))
        prism("pip", star_outline(0.026, points=4 + i), 0.0015, (x, y, 0.8235 + i * 0.0005), gold(), rotation=(-math.pi / 2, 0, turn))
    box("deck", (0.105, 0.175, 0.035), (0.5, 0.02, 0.835), paper(), bevel=0.003, rotation=(0, 0, 0.3))
    # Candles burnt down to different heights.
    for x, y, h in ((-0.5, 0.24, 0.13), (-0.4, 0.3, 0.07), (0.44, 0.27, 0.1)):
        lathe("dish", [(0.035, 0), (0.055, 0.012), (0.05, 0.016), (0.02, 0.01)], (x, y, 0.8175), brass(), 12)
        lathe("candle", [(0.024, 0), (0.02, 0.02), (0.019, h), (0.012, h - 0.004)], (x, y, 0.825), cream(), 8)
        lathe("flame", [(0, 0), (0.007, 0.012), (0, 0.036)], (x, y, 0.825 + h), bulb(), 6)
