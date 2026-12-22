import math

from kit import box, curve_tube, garment, lathe, rod, sphere, torus
from palette import brass, cream, gold, ink, red, wood_dark


def build():
    lathe("pole", [(0.05, 0.1), (0.03, 0.16), (0.045, 0.2), (0.022, 0.24), (0.026, 0.9), (0.02, 1.5), (0.034, 1.54), (0.024, 1.6), (0.03, 1.7), (0.04, 1.74)], (0, 0, 0), wood_dark(), 12)
    for i in range(4):
        a = i * math.pi / 2 + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        curve_tube("leg", [(c * 0.03, s * 0.03, 0.22), (c * 0.1, s * 0.1, 0.17), (c * 0.17, s * 0.17, 0.05), (c * 0.215, s * 0.215, 0.02)], [0.02, 0.022, 0.018, 0.024], wood_dark(), steps=2)
        hook = [(c * 0.01, s * 0.01, 1.62), (c * 0.1, s * 0.1, 1.6), (c * 0.15, s * 0.15, 1.65), (c * 0.13, s * 0.13, 1.71)]
        curve_tube("hook", hook, [0.012, 0.01, 0.009, 0.007], brass(), steps=2)
        sphere("tip", 0.014, (c * 0.13, s * 0.13, 1.715), brass(), sides=6)

    # The ringmaster's tailcoat, left hanging by its collar.
    y = -0.08
    garment("chest", 0.17, 0.2, 0.42, (0.02, y, 1.5), red(), folds=3, ripple=0.03, squash=0.55, sides=16)
    garment("tails", 0.2, 0.27, 0.56, (0.02, y + 0.01, 1.09), red(), folds=6, ripple=0.13, squash=0.6, sides=24)
    for side in (-1, 1):
        x = lambda d: 0.02 + side * d
        curve_tube("sleeve", [(x(0.12), y, 1.47), (x(0.21), y - 0.01, 1.4), (x(0.25), y - 0.02, 1.15), (x(0.235), y - 0.05, 0.9)], [0.06, 0.066, 0.055, 0.06], red(), sides=10, steps=2)
        lathe("cuff", [(0.064, 0), (0.068, 0.0), (0.066, 0.07), (0.055, 0.07)], (x(0.235), y - 0.05, 0.885), gold(), 10)
        lathe("epaulette", [(0.085, 0), (0.08, 0.025), (0, 0.04)], (x(0.17), y, 1.475), gold(), 12)
        box("lapel", (0.05, 0.012, 0.26), (x(0.045), y - 0.105, 1.36), ink(), bevel=0.004, rotation=(0.08, side * 0.22, side * 0.25))
        for i in range(4):
            sphere("button", 0.014, (x(0.075 - i * 0.008), y - 0.105 - i * 0.004, 1.27 - i * 0.055), gold(), sides=6)
    box("shirt", (0.07, 0.01, 0.2), (0.02, y - 0.095, 1.4), cream(), bevel=0, rotation=(0.08, 0, 0))
    for i in range(3):
        box("braid", (0.15, 0.006, 0.012), (0.02, y - 0.112 - i * 0.004, 1.27 - i * 0.055), gold(), bevel=0)
    curve_tube("chain", [(0.04, y - 0.125, 1.12), (0.08, y - 0.135, 1.08), (0.13, y - 0.115, 1.11)], 0.004, gold(), sides=4, steps=3)
    torus("collar", 0.075, 0.022, (0.02, y + 0.02, 1.5), red(), sides=6)

    lathe("hat", [(0, 0), (0.12, 0), (0.17, 0.004), (0.165, 0.012), (0.105, 0.016), (0.1, 0.12), (0.115, 0.215), (0.11, 0.225), (0, 0.22)], (0.01, 0, 1.75), ink(), 20)
    lathe("band", [(0.108, 0), (0.105, 0.04)], (0.01, 0, 1.77), red(), 20)
    rod("cane", (0.21, 0.12, 0.02), (0.1, 0.1, 0.98), 0.011, ink())
    sphere("grip", 0.028, (0.098, 0.1, 1.0), gold())
