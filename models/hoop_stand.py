import math

from kit import box, curve_tube, lathe, prism, rod, star_outline, torus
from palette import blue, cream, gold, red, wood_dark


def build():
    for x in (-0.33, 0.33):
        box("foot", (0.06, 0.4, 0.05), (x, 0, 0.025), wood_dark(), bevel=0.012)
        lathe("post", [(0.026, 0), (0.03, 0.05), (0.018, 0.1), (0.022, 0.6), (0.018, 1.2), (0.03, 1.26), (0.018, 1.3), (0.034, 1.36), (0, 1.41)], (x, 0, 0.05), wood_dark(), 10)
    rod("rail", (-0.33, 0, 1.3), (0.33, 0, 1.3), 0.018, wood_dark(), sides=8)
    rod("rail", (-0.33, 0, 0.12), (0.33, 0, 0.12), 0.014, wood_dark(), sides=8)
    for i, x in enumerate((-0.22, -0.07, 0.08, 0.23)):
        curve_tube("peg", [(x, 0, 1.3), (x, -0.06, 1.29), (x, -0.11, 1.32)], 0.01, gold(), sides=5, steps=2)
    # Hoops of three sizes, ribbon wound, and a paper one that nobody has jumped through yet.
    for x, y, r, lean, mats in ((-0.07, -0.05, 0.38, 0.05, (red(), cream())), (0.1, -0.085, 0.32, 0.08, (blue(), gold())), (0.02, 0.05, 0.4, -0.06, (gold(), red()))):
        centre = (x, y, 1.31 - r)
        torus("hoop", r, 0.013, centre, mats[0], rotation=(math.pi / 2 + lean, 0, 0), sides=6, around=28)
        for i in range(10):
            a = i * math.tau / 10
            at = (x + math.cos(a) * r, y - math.sin(lean) * math.sin(a) * r, centre[2] + math.sin(a) * r)
            lathe("wrap", [(0.0155, -0.032), (0.0155, 0.032)], at, mats[1], 6, (0, -a, 0))
    lathe("paper", [(0.2, 0), (0.2, 0.006)], (0.14, -0.19, 0.24), cream(), 24, (math.pi / 2 - 0.25, 0, 0))
    torus("paper-rim", 0.2, 0.012, (0.14, -0.19, 0.24), blue(), rotation=(math.pi / 2 - 0.25, 0, 0), sides=5, around=24)
    prism("star", star_outline(0.13), 0.01, (0.14, -0.194, 0.241), red(), rotation=(-0.25, 0, 0))
